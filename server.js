const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const nodemailer = require('nodemailer');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(ROOT, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const MAIL_CONFIG_PATH = path.join(ROOT, 'mail-config.json');
const PUBLIC_FILES = new Set(['index.html', 'style.css', 'app.js', 'content.js']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf'
};

function loadMailConfig() {
  const fallback = { host: 'smtp.qq.com', port: 465, secure: true, user: '', pass: '', to: '' };
  try {
    return { ...fallback, ...JSON.parse(fs.readFileSync(MAIL_CONFIG_PATH, 'utf8')) };
  } catch {
    return fallback;
  }
}

const mailConfig = loadMailConfig();
mailConfig.pass = process.env.SMTP_PASS || mailConfig.pass;
mailConfig.port = Number(mailConfig.port) || 465;
const mailReady = Boolean(mailConfig.user && mailConfig.pass && mailConfig.to);
const transporter = mailReady ? nodemailer.createTransport({
  host: mailConfig.host,
  port: mailConfig.port,
  secure: mailConfig.secure !== false,
  auth: { user: mailConfig.user, pass: mailConfig.pass },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000
}) : null;

function loadProducts() {
  try {
    const source = fs.readFileSync(path.join(ROOT, 'content.js'), 'utf8');
    return vm.runInNewContext(`${source}\n;({ products })`, {})?.products || [];
  } catch {
    return [];
  }
}
const products = loadProducts();

function readStore() {
  let source;
  try {
    source = fs.readFileSync(STORE_PATH, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { bookings: [], purchases: [], messages: [] };
    throw error;
  }
  const parsed = JSON.parse(source);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
      ['bookings', 'purchases', 'messages'].some(key => Object.hasOwn(parsed, key) && !Array.isArray(parsed[key]))) {
    throw new Error('存储文件结构无效');
  }
  return { bookings: [], purchases: [], messages: [], ...parsed };
}

function writeStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, STORE_PATH);
}

function shortId(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

async function notify(subject, lines, replyTo) {
  if (!transporter) return 'skipped';
  const text = [
    ...lines,
    '',
    `提交时间：${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`
  ].join('\n');
  try {
    await transporter.sendMail({
      from: `"个人网站通知" <${mailConfig.user}>`,
      to: mailConfig.to,
      subject,
      text,
      replyTo: replyTo || undefined
    });
    return 'accepted';
  } catch (error) {
    console.error('[mail] 发送失败：', error.message);
    return 'failed';
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) throw new Error('请求内容过大');
    chunks.push(chunk);
  }
  const body = size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('请求必须是 JSON 对象');
  return body;
}

const recentRequests = new Map();
function rateLimited(req) {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const hits = (recentRequests.get(ip) || []).filter(time => now - time < 10 * 60 * 1000);
  if (hits.length >= 8) {
    recentRequests.set(ip, hits);
    return true;
  }
  hits.push(now);
  recentRequests.set(ip, hits);
  if (recentRequests.size > 5000) recentRequests.clear();
  return false;
}

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function handleApi(req, res, pathname) {
  if (req.method === 'POST' && rateLimited(req)) {
    return sendJson(res, 429, { error: '提交过于频繁，请稍后再试。' });
  }

  if (pathname === '/api/status' && req.method === 'GET') {
    return sendJson(res, 200, {
      booking: true,
      bookingEmail: mailReady,
      purchase: true,
      purchaseEmail: mailReady,
      messages: true
    });
  }

  if (pathname === '/api/messages' && req.method === 'GET') {
    const store = readStore();
    return sendJson(res, 200, store.messages.slice(-100).reverse().map(({ id, sentAt, text: body }) => ({ id, sentAt, text: body })));
  }

  if (pathname === '/api/messages' && req.method === 'POST') {
    let body;
    try { body = await readJson(req); } catch { return sendJson(res, 400, { error: '请求格式错误。' }); }
    const message = text(body.text, 500);
    if (!message) return sendJson(res, 400, { error: '请输入留言内容。' });
    const record = { id: shortId('MSG'), sentAt: new Date().toISOString(), text: message };
    const store = readStore();
    store.messages.push(record);
    store.messages = store.messages.slice(-200);
    writeStore(store);
    const notification = await notify('【个人网站】新留言', ['留言内容：', message, `留言编号：${record.id}`]);
    return sendJson(res, 201, { ...record, notification });
  }

  if (pathname === '/api/bookings' && req.method === 'POST') {
    let body;
    try { body = await readJson(req); } catch { return sendJson(res, 400, { error: '请求格式错误。' }); }
    const name = text(body.name, 80);
    const contact = text(body.contact, 150);
    const date = text(body.date, 10);
    const backup = text(body.backup, 120);
    const style = text(body.style, 40);
    const location = text(body.location, 150);
    const notes = text(body.notes, 1500);
    const styles = ['自然人像', '街头纪实', '复古胶片', '商业 / 品牌', '其他'];
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' });
    if (!name || !contact || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || !styles.includes(style)) {
      return sendJson(res, 400, { error: '请完整填写预约信息并检查拍摄日期。' });
    }
    const record = { id: shortId('BK'), sentAt: new Date().toISOString(), name, contact, date, backup, style, location, notes };
    const store = readStore();
    store.bookings.push(record);
    store.bookings = store.bookings.slice(-500);
    writeStore(store);
    const notification = await notify('【个人网站】拍摄预约', [
      `编号：${record.id}`, `称呼：${name}`, `联系方式：${contact}`, `首选日期：${date}`,
      `备选时间：${backup}`, `拍摄风格：${style}`, `地点和人数：${location}`, `补充说明：${notes}`
    ], /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact) ? contact : '');
    return sendJson(res, 201, { id: record.id, notification });
  }

  if (pathname === '/api/purchase-inquiries' && req.method === 'POST') {
    let body;
    try { body = await readJson(req); } catch { return sendJson(res, 400, { error: '请求格式错误。' }); }
    const product = products.find(item => item.id === text(body.productId, 100));
    const color = text(body.color, 100);
    const contact = text(body.contact, 150);
    const quantity = Number(body.quantity);
    if (!product || !product.variants?.some(variant => variant.name === color) || !contact ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) {
      return sendJson(res, 400, { error: '请检查商品、颜色、数量和联系方式。' });
    }
    const record = { id: shortId('PI'), sentAt: new Date().toISOString(), productId: product.id, color, quantity, contact };
    const store = readStore();
    store.purchases.push(record);
    store.purchases = store.purchases.slice(-500);
    writeStore(store);
    const notification = await notify('【个人网站】购买意向', [
      `编号：${record.id}`, `商品：${product.title}（¥${product.price}）`, `颜色：${color}`,
      `数量：${quantity}`, `联系方式：${contact}`
    ], /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact) ? contact : '');
    return sendJson(res, 201, { id: record.id, notification });
  }

  return sendJson(res, 404, { error: '接口不存在。' });
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const publicAsset = relative.startsWith('assets/') &&
    relative.split('/').every(part => part && !part.startsWith('.') && !/[\\:]/.test(part) && !/[. ]$/.test(part)) &&
    Object.hasOwn(MIME, path.extname(relative).toLowerCase());
  if (!PUBLIC_FILES.has(relative) && !publicAsset) {
    res.writeHead(404).end('Not found');
    return;
  }
  const target = path.join(ROOT, relative);
  fs.stat(target, (error, stats) => {
    if (error || !stats.isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    const type = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stats.size,
      'Cache-Control': type.startsWith('text/') ? 'no-cache' : 'public, max-age=3600'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(target).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    return serveStatic(req, res, pathname);
  } catch (error) {
    console.error('[server]', error);
    if (!res.headersSent) sendJson(res, 500, { error: '服务器错误，请稍后再试。' });
    else res.end();
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`网站已启动：http://0.0.0.0:${PORT} 邮件通知：${mailReady ? '已配置' : '未配置（仅保存数据）'}`);
});

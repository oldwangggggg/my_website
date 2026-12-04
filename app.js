const main = document.querySelector('main');
const viewer = document.querySelector('#viewer');
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const image = (id, alt, eager = false) => {
  const src = size => photoUrl(id,size);
  const sizes = photos[id].startsWith('photo-') ? ' srcset="' + src(480) + ' 480w, ' + src(900) + ' 900w, ' + src(1600) + ' 1600w" sizes="(max-width: 720px) 100vw, 55vw"' : '';
  return '<img src="' + escape(src(900)) + '"' + sizes + ' alt="' + escape(alt) + '" loading="' + (eager ? 'eager' : 'lazy') + '">';
};
function photoUrl(id, size) {
  const photo = photos[id];
  return photo.startsWith('photo-') ? 'https://images.unsplash.com/' + photo + '?auto=format&fit=max&w=' + size + '&q=82' : photo;
}
function tiles(items, group) {
  let photoIndex = 0;
  return items.map(([title,id,note]) => {
    const visual = id == null
      ? '<div class="photo-placeholder">照片待补充</div>'
      : `<button class="photo" data-group="${group}" data-index="${photoIndex++}">${image(id,title)}<span aria-hidden="true">↗</span></button>`;
    return `<article>${visual}<h3>${escape(title)}</h3>${note ? '<p>'+escape(note)+'</p>' : ''}</article>`;
  }).join('');
}
const heading = (en, title, copy) => `<div class="page-heading"><p class="eyebrow">${en}</p><h1 lang="en">${title}</h1><p>${copy}</p></div>`;
const photoDays = [...Map.groupBy(shoots, shoot => shoot.date)]
  .sort(([a],[b]) => b.localeCompare(a));
const collections = {
  hobbies: profile.hobbies.filter(([, id]) => id != null),
  ...Object.fromEntries(outfits.map((outfit,i) => [
    'outfit-'+i, outfit.images.map(id => [outfit.title,id])
  ])),
  ...Object.fromEntries(products.map((product,i) => [
    'product-'+i, product.images.map(id => [product.title,id])
  ])),
  ...Object.fromEntries(shoots.map((shoot,i) => [
    'shoot-'+i, shoot.images.map(id => [shoot.title,id])
  ]))
};
function photoTrackControls(group) {
  if (collections[group].length < 2) return '';
  return `<div class="photo-track-controls"><button type="button" data-track-step="-1" aria-controls="photos-${group}" aria-label="上一张">←</button><button type="button" data-track-step="1" aria-controls="photos-${group}" aria-label="下一张">→</button></div>`;
}
function photoTrack(group, title) {
  return `<div class="photo-track" id="photos-${group}" tabindex="0" aria-label="${escape(title)}的照片">${collections[group].map(([caption,id],i) => `<button type="button" class="photo" data-group="${group}" data-index="${i}" aria-label="放大 ${escape(caption)}，第 ${i+1} 张">${image(id,caption)}</button>`).join('')}</div>`;
}
function outfitAlbums() {
  return outfits.map((outfit,i) => {
    const group = 'outfit-'+i;
    return `<article class="photo-series outfit-album" aria-labelledby="${group}-title">
      <div class="photo-series-heading">
        <div class="photo-day-note"><h3 id="${group}-title">${escape(outfit.title)}</h3><span class="photo-tag">${outfit.images.length} 张</span></div>
        ${photoTrackControls(group)}
      </div>
      ${photoTrack(group,outfit.title)}
    </article>`;
  }).join('');
}
function productCards() {
  return products.map((product,i) => {
    const group = 'product-'+i;
    return `<article class="product-card" aria-labelledby="${group}-title">
      <div class="product-gallery">
        ${photoTrack(group,product.title)}
        <div class="product-gallery-controls"><p>${product.images.length} 张商品照片</p>${photoTrackControls(group)}</div>
      </div>
      <div class="product-info">
        <h3 id="${group}-title">${escape(product.title)}</h3>
        <p class="product-price">¥${escape(product.price)}</p>
        <div class="product-variants">${product.variants.map(variant => `<section class="product-variant">
          <h4><span class="product-swatch" style="--swatch:${escape(variant.color)}" aria-hidden="true"></span>${escape(variant.name)}</h4>
          <p>${escape(variant.note)}</p>
          <dl>
            <div><dt>总长</dt><dd>${escape(variant.length)}</dd></div>
            <div><dt>皮带头到第一个孔</dt><dd>${escape(variant.firstHole)}</dd></div>
            <div><dt>皮带头到最后一个孔</dt><dd>${escape(variant.lastHole)}</dd></div>
            <div><dt>适合腰围（估计）</dt><dd>${escape(variant.waist)}</dd></div>
            <div><dt>男生体重（估计）</dt><dd>${escape(variant.men)}</dd></div>
            <div><dt>女生体重（估计）</dt><dd>${escape(variant.women)}</dd></div>
          </dl>
        </section>`).join('')}</div>
      </div>
    </article>`;
  }).join('');
}
function purchaseForm() {
  return `<section id="purchase" class="split booking" aria-labelledby="purchase-title">
    <div><h2 id="purchase-title">购买意向</h2><p>提交后，我会联系你确认库存、运费和付款方式。</p></div>
    <form id="purchase-request">
      <div class="fields">
        <label class="wide">商品 <select name="productId" required><option value="">请选择商品</option>${products.map(product => `<option value="${escape(product.id)}">${escape(product.title)} · ¥${escape(product.price)}</option>`).join('')}</select></label>
        <label>颜色 <select name="color" required disabled><option value="">请先选择商品</option></select></label>
        <label>数量 <input name="quantity" type="number" min="1" step="1" value="1" required></label>
        <label class="wide">联系方式 <input name="contact" maxlength="150" placeholder="邮箱、微信或手机号" required></label>
      </div>
      <button type="submit" class="button" disabled>提交意向</button>
      <p class="inquiry-status" role="status"></p>
    </form>
  </section>`;
}
async function wirePurchaseForm() {
  const form = main.querySelector('#purchase-request');
  if (!form) return;
  const productField = form.elements.namedItem('productId');
  const colorField = form.elements.namedItem('color');
  const status = form.querySelector('.inquiry-status');
  const button = form.querySelector('button');
  const selectedProduct = () => products.find(product => product.id === productField.value);
  const updateColors = () => {
    const product = selectedProduct();
    colorField.replaceChildren(new Option(product ? '请选择颜色' : '请先选择商品',''));
    if (product) colorField.append(...product.variants.map(variant => new Option(variant.name,variant.name)));
    colorField.disabled = !product;
  };
  productField.addEventListener('change',updateColors);
  updateColors();
  const capabilities = location.protocol === 'file:' ? null : await fetch('/api/status').then(response => response.ok ? response.json() : null).catch(() => null);
  if (!capabilities?.purchase) {
    status.textContent = '当前是预览，需通过网站服务提交意向。';
    return;
  }
  if (!capabilities.purchaseEmail) status.textContent = '邮件通知尚未启用，提交后会先保存购买意向。';
  button.disabled = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const data = new FormData(form);
    const contact = String(data.get('contact')).trim();
    const quantity = Number(data.get('quantity'));
    const color = colorField.value;
    const product = selectedProduct();
    if (!product?.variants.some(variant => variant.name === color) || !contact || !Number.isSafeInteger(quantity) || quantity < 1) {
      status.textContent = '请选择商品和颜色，并填写联系方式和有效数量。';
      return;
    }
    button.disabled = true;
    status.textContent = '正在提交…';
    try {
      const response = await fetch('/api/purchase-inquiries',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({productId:product.id,color,quantity,contact})
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      form.reset();
      updateColors();
      status.textContent = result.notification === 'accepted'
        ? '购买意向已收到，我会联系你确认库存、运费和付款方式。'
        : '购买意向已保存。邮件通知暂未发出，请勿重复提交。';
    } catch {
      status.textContent = '暂时无法提交，请重试。';
    } finally {
      button.disabled = false;
    }
  });
}
function photoTimeline() {
  const tags = [...new Set(shoots.map(shoot => shoot.tag).filter(Boolean))];
  const options = values => values.map(value => `<option value="${escape(value)}">${escape(value)}</option>`).join('');
  return `<section class="photo-timeline" aria-label="摄影作品时间线">
    <div class="photo-filters">
      <label>标签 <select name="photo-tag"><option value="">全部标签</option>${options(tags)}</select></label>
      <label>时间 <select name="photo-date"><option value="">全部时间</option>${options(photoDays.map(([date]) => date))}</select></label>
      <p class="photo-filter-status" role="status"></p>
    </div>
    ${photoDays.map(([date,series]) => {
    return `<article class="photo-day" data-date="${escape(date)}">
      <div class="photo-day-heading"><time datetime="${escape(date)}">${escape(date)}</time></div>
      ${series.map(shoot => {
        const group = 'shoot-'+shoots.indexOf(shoot);
        const trackId = 'photos-'+group;
        const title = escape(shoot.title);
        return `<section class="photo-series" id="album-${group}" data-tag="${escape(shoot.tag || '')}" aria-labelledby="${trackId}-title">
          <div class="photo-series-heading">
            <div class="photo-day-note"><h2 id="${trackId}-title">${title}</h2>${shoot.tag ? `<span class="photo-tag">${escape(shoot.tag)}</span>` : ''}${shoot.note ? `<p>${escape(shoot.note)}</p>` : ''}</div>
            ${photoTrackControls(group)}
          </div>
          ${photoTrack(group,shoot.title)}
        </section>`;
      }).join('')}
    </article>`;
  }).join('')}</section>`;
}
function filterPhotos(timeline) {
  const tag = timeline.querySelector('[name="photo-tag"]').value;
  const date = timeline.querySelector('[name="photo-date"]').value;
  let count = 0;
  for (const month of timeline.querySelectorAll('.photo-day')) {
    let visible = false;
    for (const album of month.querySelectorAll('.photo-series')) {
      album.hidden = Boolean((tag && album.dataset.tag !== tag) || (date && month.dataset.date !== date));
      if (!album.hidden) {
        visible = true;
        count++;
      }
    }
    month.hidden = !visible;
  }
  timeline.querySelector('.photo-filter-status').textContent = count ? `显示 ${count} 组作品` : '没有符合条件的作品。';
}
function featuredPhotography() {
  const links = ['西班牙&荷兰','甘南'].map(title => {
    const i = shoots.findIndex(shoot => shoot.title === title);
    return i < 0 ? '' : `<button type="button" data-featured-album data-section-target="#album-shoot-${i}"><span>${escape(title)}</span><time datetime="${escape(shoots[i].date)}">${escape(shoots[i].date)}</time><span aria-hidden="true">↓</span></button>`;
  }).join('');
  return `<section class="section-detail" aria-labelledby="featured-photo-title">
    <h2 id="featured-photo-title">精选作品</h2>
    <div class="featured-albums">${links}</div>
    <div class="photo-review">
      <h3>作品评价 <span>GPT-6.2 Sol</span></h3>
      <p>西班牙&amp;荷兰这组里，我喜欢你用树荫和近处的人物框住远方的城市。街道的纵深和建筑内饰的细节也让这一组有了远近变化。甘南那张湖边的枯木尤其好，浅色枝干把视线从石滩引向湖面和山脊；经幡的亮色又给大面积的蓝绿和土黄添了一点节奏。你很擅长用一个前景交代自己站在哪里。选图时，可以让最有力的单张先出现，再放同场景的拼图，观众会有更多时间看清你留在画面里的细节。</p>
    </div>
  </section>`;
}
function contact() {
  const email = profile.contact ? `<a href="mailto:${escape(profile.contact)}">${escape(profile.contact)}</a>` : '';
  const qr = profile.wechatQr ? `<a class="wechat-contact" href="${escape(profile.wechatQr)}" target="_blank" rel="noopener noreferrer">
    <img src="${escape(profile.wechatQr)}" alt="微信好友二维码" width="888" height="1131">
    <span><strong>扫码加我好友</strong><small>微信 · 点开查看原图 ↗</small></span>
  </a>` : '';
  return email + qr || '公开联系方式待补充';
}
function socialLinks() {
  if (!profile.socials?.length) return '';
  return `<section class="social-section" aria-labelledby="social-title">
    <h2 id="social-title" lang="en">Social Links</h2>
    <ul class="social-links">${profile.socials.map(({platform, icon, account, url}) => `
      <li><a href="${escape(url)}" target="_blank" rel="noopener noreferrer">
        <span class="social-icon" aria-hidden="true">${escape(icon)}</span>
        <span class="social-label"><span>${escape(platform)}</span><strong>${escape(account)}</strong></span>
        <span class="social-arrow" aria-hidden="true">↗</span>
      </a></li>`).join('')}</ul>
  </section>`;
}
const pages = {
  about: () => `<section class="hero"><div class="hero-copy"><p class="eyebrow">个人档案 / PERSONAL JOURNAL</p><h1><span class="greeting" lang="en">Hi, I’m</span>${escape(profile.name)}</h1><p class="lead">${escape(profile.bio)}</p><div class="actions"><a class="button" href="#photo">查看摄影作品 ↗</a><a class="subtle" href="#contact">联系我 ↓</a></div></div></section>
    <section class="profile"><div class="identity">${profile.avatar ? `<span class="avatar avatar-photo"><img src="${escape(profile.avatar)}" alt="个人头像"></span>` : '<div class="avatar" aria-label="头像待上传">光</div>'}<div><p class="eyebrow">PROFILE</p><h2 lang="en">About Me</h2>${profile.avatar ? '' : '<p>头像待上传</p>'}</div></div><dl><div><dt>昵称</dt><dd>${escape(profile.nickname)}</dd></div><div><dt>职业</dt><dd>${escape(profile.work)}</dd></div><div><dt>MBTI</dt><dd>${escape(profile.mbti)}</dd></div><div id="contact"><dt>联系方式</dt><dd>${contact()}</dd></div></dl></section>
    ${socialLinks()}
    <section class="split" aria-labelledby="timeline-title"><h2 id="timeline-title" lang="en">Timeline</h2><ol class="timeline">${profile.timeline.map(([year,title,note,highlight])=>{
      const safeTitle = escape(title);
      const name = highlight && escape(highlight);
      const heading = name ? safeTitle.replace(name, () => `<span class="timeline-name">${name}</span>`) : safeTitle;
      return `<li><time datetime="${escape(year)}">${escape(year)}</time><div><h3>${heading}</h3><p>${escape(note)}</p></div></li>`;
    }).join('')}<li class="timeline-continuation"><p>未完待续。</p></li></ol></section>
    <section class="section"><p class="eyebrow">OFF THE CLOCK</p><h2 lang="en">Interests</h2><div class="grid">${tiles(profile.hobbies,'hobbies')}</div></section>`,
  photo: () => `${heading('PHOTOGRAPHY','Photography &amp; Booking','人生，是由无数个事件和旅程组成。')}${photoTimeline()}${booking()}`,
  style: () => `${heading('STYLE NOTES','Style','如果每天上班都不穿好看点 那生活真的没什么意思了')}<section class="section"><h2 lang="en">Outfit Notes</h2><div class="outfit-grid">${outfitAlbums()}</div></section><section class="section" id="product-picks"><h2 lang="en">Product Picks</h2>${productCards()}</section><section class="panel future"><h2 lang="en">AI Styling</h2><p>敬请期待</p></section>${purchaseForm()}`,
  projects: () => `${heading('COLLABORATIONS','Projects','欢迎各位大佬交流 可以交流项目也可以交流好吃的好玩的...')}
    <section id="project-list" class="project-section" aria-labelledby="project-list-title">
      <h2 id="project-list-title">在做的项目</h2>
      <div class="grid two project-grid">${projects.map(project => `<article class="panel project-card">
        <div><span class="status">${escape(project.status)}</span><h3>${escape(project.title)}</h3><p>${escape(project.note)}</p></div>
        <div class="project-card-cooperation"><h4>合作方向</h4><p>${escape(project.need)}</p></div>
        <div class="project-links">${project.url ? `<a class="subtle" href="${escape(project.url)}" target="_blank" rel="noopener noreferrer">创构矩阵官网 ↗</a>` : ''}<a class="subtle" href="#contact">合作联系 ↗</a></div>
      </article>`).join('')}</div>
    </section>
    <section id="next-project" class="panel project-section project-exploration" aria-labelledby="next-project-title">
      <div class="exploration-intro"><span class="status">探索中</span><h2 id="next-project-title">${escape(nextProject.title)}</h2><p>${escape(nextProject.note)}</p></div>
      <div class="exploration-body">
        <div class="exploration-paths">${nextProject.paths.map(([title,note]) => `<div><h3>${escape(title)}</h3><p>${escape(note)}</p></div>`).join('')}</div>
        <div class="exploration-next"><h3>下一步</h3><p>${escape(nextProject.step)}</p><p>${escape(nextProject.need)}</p><a class="subtle" href="#contact">聊聊出海 ↗</a></div>
      </div>
    </section>
    <section id="message-board" class="message-board project-section" aria-labelledby="message-title">
      <div class="message-heading"><h2 id="message-title">留言板</h2><p>无需登录，留言会公开显示。</p></div>
      <div class="message-layout">
        <form class="message-compose">
          <label>留言内容<textarea name="message" rows="5" maxlength="500" aria-describedby="message-limit" required></textarea></label>
          <div class="message-actions"><button class="button" type="submit" disabled>发送留言 ↗</button><span id="message-limit"><span class="message-length">0</span> / 500</span></div>
          <p class="message-status" role="status">正在加载留言…</p>
        </form>
        <div class="message-feed"><h3>最新留言</h3><p class="message-empty" hidden>还没有留言。</p><ol class="message-list" aria-label="留言列表"></ol></div>
      </div>
    </section>`
};
async function wireMessageBoard() {
  const board = main.querySelector('#message-board');
  if (!board) return;
  const form = board.querySelector('form');
  const field = form.elements.namedItem('message');
  const button = form.querySelector('button');
  const status = board.querySelector('.message-status');
  const list = board.querySelector('.message-list');
  const empty = board.querySelector('.message-empty');
  const length = board.querySelector('.message-length');
  const updateLength = () => { length.textContent = field.value.length; };
  field.addEventListener('input',updateLength);
  const format = new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Shanghai'});
  const renderMessage = ({sentAt,text}) => {
    const item = document.createElement('li');
    const time = document.createElement('time');
    const content = document.createElement('p');
    time.dateTime = sentAt;
    time.textContent = format.format(new Date(sentAt));
    content.textContent = text;
    item.append(time,content);
    return item;
  };
  try {
    const response = await fetch('/api/messages');
    if (!response.ok) throw new Error();
    const messages = await response.json();
    list.replaceChildren(...messages.map(renderMessage));
    empty.hidden = messages.length > 0;
    status.textContent = '';
    button.disabled = false;
  } catch {
    status.textContent = location.protocol === 'file:' ? '本地文件预览。通过网站服务打开后即可留言。' : '暂时无法加载留言，请刷新页面重试。';
    return;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = field.value.trim();
    if (button.disabled) return;
    if (!text) {
      status.textContent = '请输入留言内容。';
      field.focus();
      return;
    }
    button.disabled = true;
    status.textContent = '正在发送…';
    try {
      const response = await fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
      const message = await response.json();
      if (!response.ok) throw new Error(message.error || '发送失败，请重试。');
      list.prepend(renderMessage(message));
      empty.hidden = true;
      if (field.value.trim() === text) form.reset();
      updateLength();
      status.textContent = '留言已发送。';
    } catch {
      status.textContent = '发送失败，请重试。';
    } finally {
      button.disabled = false;
    }
  });
}
function booking() {
  return `<section id="booking" class="split booking"><div><p class="eyebrow">BOOK A SHOOT</p><h2 lang="en">Book a Shoot</h2><p>提交后由摄影师人工确认档期。</p><p id="form-mode">预览模式，请使用示例联系方式。</p></div>
  <form id="request"><div class="fields"><label>称呼 <input name="name" maxlength="80" required></label><label>联系方式 <input name="contact" maxlength="150" placeholder="邮箱、微信或电话" required></label><label>首选日期 <input name="date" type="date" required></label><label>备选时间 <input name="backup" maxlength="120" placeholder="选填"></label><label>拍摄风格 <select name="style" required><option value="">请选择</option><option>自然人像</option><option>街头纪实</option><option>复古胶片</option><option>商业 / 品牌</option><option>其他</option></select></label><label>地点和人数 <input name="location" maxlength="150" placeholder="选填"></label><label class="wide">补充说明或参考链接 <textarea name="notes" maxlength="1500" rows="4" placeholder="选填"></textarea></label></div><button class="button" type="submit">提交申请 ↗</button><p id="feedback" role="status"></p></form></section>`;
}
async function wireForm() {
  const form = document.querySelector('#request');
  if (!form) return;
  const now = new Date();
  form.elements.namedItem('date').min = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
  const feedback = form.querySelector('#feedback');
  const mode = form.querySelector('button');
  mode.disabled = true;
  const settings = await fetch('/api/status').then(r=>r.ok?r.json():null).catch(()=>null);
  mode.disabled = false;
  if (settings?.booking && form.isConnected) document.querySelector('#form-mode').textContent = settings.bookingEmail
    ? '申请会保存，表单内容会发送到摄影师的邮箱。拍摄时间以双方确认结果为准。'
    : '申请将保存，拍摄时间以双方确认结果为准。';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!settings?.booking) {
      feedback.textContent = '示例表单验证通过。当前预览未发送或保存申请。';
      return;
    }
    mode.disabled = true;
    feedback.textContent = '正在提交…';
    try {
      const response = await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '提交失败，请重试。');
      feedback.textContent = '申请已收到，拍摄时间以双方确认结果为准。编号 ' + result.id;
      if (result.notification === 'failed') feedback.textContent += '。邮件通知暂未发出，申请已保存，请勿重复提交。';
      form.reset();
    } catch (error) {
      feedback.textContent = error.message || '提交失败，请重试。';
    } finally {
      mode.disabled = false;
    }
  });
}
function portrait() {
  const source = profile.portrait || 'assets/portfolio-portrait.png';
  return `<figure class="section-portrait"><img src="${escape(source)}" alt="参考个人照片生成的 3D 人物肖像" fetchpriority="high"></figure>`;
}

function arrangeSection(page) {
  const spread = document.createElement('section');
  spread.className = 'section-spread section-spread-' + page;
  if (page === 'about') {
    const hero = main.querySelector('.hero');
    spread.append(hero.querySelector('.hero-copy'), main.querySelector('.profile'));
    spread.querySelector('.profile').insertAdjacentHTML('beforebegin', portrait());
    hero.replaceWith(spread);
    return;
  }
  const shortcuts = {
    photo: [['作品集','.photo-timeline'],['约拍申请','#booking']],
    style: [['穿搭分享','.section'],['商品推荐','#product-picks'],['AI 穿搭','.future']],
    projects: [['项目详情','#project-list'],['出海探索','#next-project'],['留言板','#message-board'],['联系合作','']]
  };
  const pills = '<div class="section-pills">' + shortcuts[page].map(([label, selector]) => selector
    ? `<button type="button" data-section-target="${selector}">${label}</button>`
    : `<a href="#contact">${label}</a>`).join('') + '</div>';
  spread.dataset.word = {photo:'FRAME',style:'STYLE',projects:'WORK'}[page];
  const heading = main.querySelector('.page-heading');
  main.prepend(spread);
  spread.append(heading);
  heading.insertAdjacentHTML('beforeend', pills);
  if (page === 'photo') heading.insertAdjacentHTML('beforeend', featuredPhotography());
  if (page === 'style') heading.insertAdjacentHTML('beforeend', `<section class="section-detail" aria-labelledby="style-review-title">
    <div class="photo-review">
      <h3 id="style-review-title">穿搭评价 <span>GPT-6.2 Sol</span></h3>
      <p>这几组里，我最喜欢白衬衫配浅卡其阔腿裤的那套。同样是浅色，衬衫的利落和裤腿的垂坠让上下身有区别，黑包又给整套留了一个重心。深蓝上衣敞开叠白内搭、下身配浅蓝牛仔的那套，则靠领口露出的一点白和深浅两种蓝，穿出了层次。你用的颜色不多，但会用裤型和叠穿改变一套衣服的感觉。下一次拍阔腿裤，可以补一张走动时的侧面照，裤腿的垂感和鞋子的比例会更清楚。</p>
    </div>
  </section>`);
  if (page === 'projects') heading.insertAdjacentHTML('beforeend', `<aside class="section-detail project-thoughts" aria-labelledby="project-thoughts-title"><h2 id="project-thoughts-title">我的想法</h2>${projectThoughts.map(note => `<p>${escape(note)}</p>`).join('')}</aside>`);
  spread.insertAdjacentHTML('beforeend', portrait());
}

function render() {
  const hash = location.hash.slice(1);
  const page = hash === 'booking' ? 'photo' : hash === 'contact' ? 'about' : Object.hasOwn(pages,hash) ? hash : 'about';
  main.innerHTML = pages[page]();
  arrangeSection(page);
  document.querySelectorAll('nav a').forEach(a => a.hash === '#'+page ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
  wireForm();
  wireMessageBoard();
  wirePurchaseForm();
  const timeline = main.querySelector('.photo-timeline');
  if (timeline) {
    timeline.querySelector('.photo-filters').addEventListener('change', () => filterPhotos(timeline));
    filterPhotos(timeline);
  }
  requestAnimationFrame(()=> {
    const target = ['booking','contact'].includes(hash) && document.getElementById(hash);
    if (target) target.scrollIntoView(); else window.scrollTo(0,0);
  });
}
let active = [];
let current = 0;
function showPhoto(step = 0) {
  current = (current + step + active.length) % active.length;
  const [title,id] = active[current];
  const img = viewer.querySelector('img');
  img.src = photoUrl(id,1700);
  img.alt = title;
  viewer.querySelector('.controls span').textContent = (current+1) + ' / ' + active.length;
  viewer.querySelectorAll('[data-step]').forEach(b=>b.disabled = active.length < 2);
}
main.addEventListener('click', event => {
  const trackControl = event.target.closest('[data-track-step]');
  if (trackControl) {
    const track = document.getElementById(trackControl.getAttribute('aria-controls'));
    const width = track.firstElementChild.getBoundingClientRect().width;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({left:Number(trackControl.dataset.trackStep)*(width+gap),behavior:reducedMotion.matches?'instant':'smooth'});
    return;
  }
  const shortcut = event.target.closest('[data-section-target]');
  if (shortcut) {
    if (shortcut.hasAttribute('data-featured-album')) {
      const timeline = main.querySelector('.photo-timeline');
      timeline.querySelectorAll('.photo-filters select').forEach(select => { select.value = ''; });
      filterPhotos(timeline);
    }
    const target = main.querySelector(shortcut.dataset.sectionTarget);
    if (target) {
      target.tabIndex = -1;
      target.focus({preventScroll:true});
      target.scrollIntoView({behavior:reducedMotion.matches ? 'instant' : 'smooth', block:'start'});
    }
    return;
  }
  const button = event.target.closest('[data-group]');
  if (!button) return;
  active = collections[button.dataset.group];
  current = Number(button.dataset.index);
  showPhoto();
  viewer.showModal();
});
viewer.querySelector('.close').onclick = () => viewer.close();
viewer.onclick = event => {
  if (event.target === viewer) viewer.close();
  if (event.target.dataset.step) showPhoto(Number(event.target.dataset.step));
};
viewer.onkeydown = event => {
  if (event.key === 'ArrowLeft') showPhoto(-1);
  if (event.key === 'ArrowRight') showPhoto(1);
};
let touchX;
viewer.addEventListener('touchstart', event => touchX = event.changedTouches[0].clientX, {passive:true});
viewer.addEventListener('touchend', event => {
  const dx = event.changedTouches[0].clientX - touchX;
  if (Math.abs(dx)>45) showPhoto(dx<0?1:-1);
}, {passive:true});
const gateway = document.querySelector('#gateway');
const stage = gateway.querySelector('.gateway-stage');
const gatewayTitle = stage.querySelector('.gateway-title');
const gatewayPortrait = gateway.querySelector('.gateway-portrait img');
const gatewayLinks = [...gateway.querySelectorAll('a')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let entering = false;
let titleReveal;

function previewSection(link, reveal = false) {
  titleReveal?.cancel();
  gatewayTitle.textContent = link.textContent;
  stage.classList.toggle('gateway-stage-long', link.hash === '#photo');
  if (reveal && !reducedMotion.matches && typeof gatewayTitle.animate === 'function') {
    titleReveal = gatewayTitle.animate(
      [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],
      {duration:420,easing:'cubic-bezier(.22,.65,.34,1)'}
    );
  }
  gatewayLinks.forEach(item => {
    if (item === link) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  });
}

gatewayLinks.forEach(link => {
  link.addEventListener('pointerenter', event => {
    if (!entering && event.pointerType !== 'touch') previewSection(link, true);
  });
  link.addEventListener('focus', () => { if (!entering) previewSection(link, true); });
  link.addEventListener('click', async event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (entering) return;
    previewSection(link);
    entering = true;
    const animate = !reducedMotion.matches && typeof gateway.animate === 'function';
    const exit = [];
    if (animate) {
      const options = {duration: 270, easing:'cubic-bezier(.4,0,.35,1)', fill:'forwards'};
      exit.push(gatewayTitle.animate([
        {opacity:1, transform:'translateX(0)', filter:'blur(0)'},
        {opacity:0, transform:'translateX(12px)', filter:'blur(5px)'}
      ], options));
      exit.push(gateway.animate([{opacity:1},{opacity:0}], options));
      await Promise.allSettled(exit.map(animation => animation.finished));
    }
    history.pushState(null, '', link.hash);
    renderRoute();
    exit.forEach(animation => animation.cancel());
    if (animate) main.animate([
      {opacity:0, transform:'translateY(8px)'},
      {opacity:1, transform:'translateY(0)'}
    ], {duration:240, easing:'ease-out'});
    main.tabIndex = -1;
    main.focus({preventScroll:true});
    entering = false;
  });
});

function renderRoute() {
  const showGateway = !location.hash;
  if (showGateway && !gatewayPortrait.hasAttribute('src')) {
    gatewayPortrait.src = profile.portrait || 'assets/portfolio-portrait.png';
  }
  gateway.hidden = !showGateway;
  document.body.classList.toggle('at-gateway', showGateway);
  for (const element of document.querySelectorAll('body > header, body > main, body > footer')) element.inert = showGateway;
  if (!showGateway) render();
}

window.addEventListener('hashchange',renderRoute);
renderRoute();

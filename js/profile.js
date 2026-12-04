// Отрисовка страницы-визитки. Используется и на публичной странице, и в предпросмотре кабинета.
// Всё, что вводит клиент, попадает в страницу только через textContent и проверенные ссылки.

export const THEMES = {
  bordo:    { name: 'Бордо',   bg1: '#4A0F1B', bg2: '#16040A', card1: '#5E1424', card2: '#2A0910', text: '#F6EAD9', muted: '#CDB59E', accent: '#D8B57A' },
  graphite: { name: 'Графит',  bg1: '#2B2E35', bg2: '#0C0D10', card1: '#3A3E47', card2: '#15171B', text: '#EEF0F3', muted: '#A6ACB7', accent: '#D3D8E0' },
  emerald:  { name: 'Изумруд', bg1: '#10402F', bg2: '#03120D', card1: '#17583F', card2: '#072319', text: '#EAF3EC', muted: '#A7C4B2', accent: '#D8B57A' },
  sapphire: { name: 'Сапфир',  bg1: '#172D57', bg2: '#050B1A', card1: '#203C70', card2: '#0B1631', text: '#ECF0F8', muted: '#A9B6D0', accent: '#E3C79A' },
  pearl:    { name: 'Жемчуг',  bg1: '#FBF6EE', bg2: '#E9DAC6', card1: '#5E1424', card2: '#2A0910', text: '#2A0910', muted: '#6E4E52', accent: '#8A2432', cardAccent: '#D8B57A', cardText: '#F6EAD9', light: true },
};

export const LINK_TYPES = {
  whatsapp:  { label: 'WhatsApp',    placeholder: '+7 777 123 45 67' },
  instagram: { label: 'Instagram',   placeholder: '@username или ссылка' },
  telegram:  { label: 'Telegram',    placeholder: '@username или ссылка' },
  '2gis':    { label: '2GIS',        placeholder: 'Ссылка на вашу точку в 2GIS' },
  phone:     { label: 'Позвонить',   placeholder: '+7 777 123 45 67' },
  tiktok:    { label: 'TikTok',      placeholder: '@username' },
  youtube:   { label: 'YouTube',     placeholder: 'Ссылка на канал' },
  email:     { label: 'Email',       placeholder: 'name@mail.kz' },
  website:   { label: 'Сайт',        placeholder: 'example.kz' },
  kaspi:     { label: 'Kaspi',       placeholder: 'Ссылка на оплату или магазин' },
  maps:      { label: 'Google Maps', placeholder: 'Ссылка на карту' },
  link:      { label: 'Ссылка',      placeholder: 'https://…' },
};

const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  whatsapp: I('<path d="M4 20l1.3-3.9A8 8 0 1 1 8.2 19z"/><path d="M9.2 8.6c.2 2.9 3 5.6 5.9 5.9l.9-1.3-1.8-.9-.8.7a5 5 0 0 1-2.6-2.6l.7-.8-.9-1.8z"/>'),
  instagram: I('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.1" cy="6.9" r=".7" fill="currentColor"/>'),
  telegram: I('<path d="M20.5 4.5L3.5 11.2l5.6 2 2 5.8 3-3.7 4.4 3.2z"/><path d="M9.1 13.2l11.4-8.7"/>'),
  '2gis': I('<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
  phone: I('<path d="M6 3.5h2.6l1.4 3.9-1.9 1.3a10.5 10.5 0 0 0 7.2 7.2l1.3-1.9 3.9 1.4V18a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4 5.5a2 2 0 0 1 2-2z"/>'),
  tiktok: I('<path d="M13.5 3.5v11a3.5 3.5 0 1 1-3.5-3.5"/><path d="M13.5 3.5c.4 2.5 2.3 4.4 5 4.6"/>'),
  youtube: I('<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.3v5.4l4.6-2.7z"/>'),
  email: I('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.8 7l8.2 6 8.2-6"/>'),
  website: I('<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5"/><path d="M3.5 12h17"/>'),
  kaspi: I('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18M15 15h3"/>'),
  maps: I('<path d="M9 4.5L3.5 6.7v12.8L9 17.3l6 2.2 5.5-2.2V4.5L15 6.7z"/><path d="M9 4.5v12.8M15 6.7v12.8"/>'),
  link: I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1.1 1.1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1.1-1.1"/>'),
  contact: I('<circle cx="10" cy="8.5" r="3.5"/><path d="M3.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/>'),
  chev: I('<path d="M9.5 6l6 6-6 6"/>'),
};

export const NFC_SVG = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M12 19.5a6 6 0 0 1 0 9"/><path d="M18.5 14a13.5 13.5 0 0 1 0 20"/><path d="M25 9a21 21 0 0 1 0 30"/><path d="M31.5 4.5a28 28 0 0 1 0 39"/></svg>';

/* ---------- данные ---------- */

const clip = (s, n) => String(s ?? '').slice(0, n);
export const validHex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '');

export function normalizeProfile(p = {}) {
  const links = Array.isArray(p.links) ? p.links : [];
  return {
    name: clip(p.name, 60),
    subtitle: clip(p.subtitle, 80),
    about: clip(p.about, 240),
    avatar: safeImage(p.avatar),
    theme: THEMES[p.theme] ? p.theme : 'bordo',
    accent: validHex(p.accent),
    font: p.font === 'modern' ? 'modern' : 'classic',
    newyear: p.newyear !== false,
    links: links.slice(0, 20).map((l, i) => ({
      id: clip(l.id || `l${i}${Date.now().toString(36)}`, 24),
      type: LINK_TYPES[l.type] ? l.type : 'link',
      value: clip(l.value, 300),
      label: clip(l.label, 40),
      on: l.on !== false,
    })),
  };
}

export function safeImage(url) {
  const v = String(url || '').trim();
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(v)) return v;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' ? u.href : '';
  } catch { return ''; }
}

export function safeUrl(v) {
  let s = String(v || '').trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname.includes('.')) return null;
    return u.href;
  } catch { return null; }
}

const digitsOf = (v) => String(v || '').replace(/\D/g, '');
function phoneDigits(v) {
  let d = digitsOf(v);
  if (d.length === 11 && d.startsWith('8')) d = '7' + d.slice(1);
  if (d.length === 10) d = '7' + d;
  return d.length >= 10 && d.length <= 15 ? d : '';
}
export function formatPhone(v) {
  const d = phoneDigits(v);
  if (d.length === 11 && d.startsWith('7')) return `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`;
  return d ? '+' + d : '';
}
const looksLikeUrl = (v) => /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+\//.test(v);
function handleOf(v) {
  const m = String(v || '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9._]{1,40}$/.test(m) ? m : '';
}

export function buildHref(type, value) {
  const v = String(value || '').trim();
  if (!v) return null;
  switch (type) {
    case 'whatsapp': {
      if (looksLikeUrl(v)) return safeUrl(v);
      const d = phoneDigits(v);
      return d ? `https://wa.me/${d}` : null;
    }
    case 'phone': {
      const d = phoneDigits(v);
      return d ? `tel:+${d}` : null;
    }
    case 'email':
      return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v) ? `mailto:${v}` : null;
    case 'instagram':
    case 'telegram':
    case 'tiktok': {
      if (looksLikeUrl(v)) return safeUrl(v);
      const h = handleOf(v);
      if (!h) return null;
      const base = { instagram: 'https://instagram.com/', telegram: 'https://t.me/', tiktok: 'https://www.tiktok.com/@' }[type];
      return base + h;
    }
    default:
      return safeUrl(v);
  }
}

export function displayValue(type, value) {
  const v = String(value || '').trim();
  if (type === 'whatsapp' && !looksLikeUrl(v)) return formatPhone(v);
  if (type === 'phone') return formatPhone(v);
  if (type === 'email') return v;
  if (['instagram', 'telegram', 'tiktok'].includes(type) && !looksLikeUrl(v)) return '@' + handleOf(v);
  const href = safeUrl(v);
  if (!href) return '';
  const u = new URL(href);
  if (['instagram', 'telegram', 'tiktok'].includes(type)) {
    const first = u.pathname.split('/').filter(Boolean)[0];
    if (first) return '@' + first.replace(/^@/, '');
  }
  return u.hostname.replace(/^www\./, '');
}

/* ---------- цвета ---------- */

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
function mix(hex, toward, amount) {
  const a = rgb(hex), b = rgb(toward);
  return '#' + a.map((c, i) => Math.round(c + (b[i] - c) * amount).toString(16).padStart(2, '0')).join('');
}

export function themeVars(prof) {
  const t = THEMES[prof.theme] || THEMES.bordo;
  const accent = prof.accent || t.accent;
  const cardAccent = prof.accent || t.cardAccent || accent;
  const cardText = t.cardText || t.text;
  return {
    '--bg1': t.bg1, '--bg2': t.bg2, '--card1': t.card1, '--card2': t.card2,
    '--text': t.text, '--muted': t.muted, '--accent': accent,
    '--accent-hi': mix(accent, '#ffffff', 0.45), '--accent-lo': mix(accent, '#000000', 0.28),
    '--line': rgba(accent, 0.34), '--line-soft': rgba(accent, 0.16), '--wash': rgba(accent, 0.1),
    '--plate': rgba(t.text, t.light ? 0.035 : 0.045),
    '--card-accent': cardAccent, '--card-accent-hi': mix(cardAccent, '#ffffff', 0.5), '--card-accent-lo': mix(cardAccent, '#000000', 0.25),
    '--card-line': rgba(cardAccent, 0.55), '--card-text': cardText,
    '--on-accent': t.light ? '#FBF6EE' : t.bg2,
  };
}

/* ---------- DOM ---------- */

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false || kid === '') continue;
    el.append(kid.nodeType ? kid : String(kid));
  }
  return el;
}
// Только для статичной разметки из этого файла (иконки и узоры), никогда для данных клиента.
function markup(html, cls) {
  const s = document.createElement('span');
  if (cls) s.className = cls;
  s.innerHTML = html;
  return s;
}

const CARD_ARCS = '<svg viewBox="0 0 856 540" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 160 C 150 125 290 60 410 -10"/><path d="M470 560 C 600 455 735 395 870 372"/></svg>';
const PAGE_ARCS = '<svg viewBox="0 0 400 900" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="M-30 250 C 110 205 250 100 330 -20"/><path d="M40 930 C 150 820 290 760 440 735"/></svg>';

function firBranches() {
  // Еловые ветки в стиле линейной золотой графики, как на карточке.
  const lines = [];
  const branch = (x0, y0, cx, cy, x2, y2) => {
    lines.push(`<path d="M${x0} ${y0} Q${cx} ${cy} ${x2} ${y2}"/>`);
    for (let t = 0.06; t < 0.97; t += 0.055) {
      const px = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2;
      const py = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y2;
      let tx = 2 * (1 - t) * (cx - x0) + 2 * t * (x2 - cx);
      let ty = 2 * (1 - t) * (cy - y0) + 2 * t * (y2 - cy);
      const len = Math.hypot(tx, ty); tx /= len; ty /= len;
      const nx = -ty, ny = tx;
      const L = 15 * (1 - t * 0.55);
      for (const s of [1, -1]) {
        const ex = px + (tx * 0.62 + nx * 0.78 * s) * L;
        const ey = py + (ty * 0.62 + ny * 0.78 * s) * L;
        lines.push(`<path d="M${px.toFixed(1)} ${py.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}"/>`);
      }
    }
  };
  branch(8, 22, 78, 14, 150, 50);
  branch(312, 18, 244, 10, 172, 50);
  const bauble = (x, y, r, top) => `<path d="M${x} ${top} L${x} ${y - r - 3}"/><rect x="${x - 3.5}" y="${y - r - 4}" width="7" height="4" rx="1"/><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x - r * 0.55} ${y - r * 0.15} a${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.5} -${r * 0.5}"/>`;
  const star = (x, y, r) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`);
    }
    return `<polygon points="${pts.join(' ')}"/>`;
  };
  return `<svg viewBox="0 0 320 120" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${lines.join('')}${bauble(160, 84, 15, 50)}${bauble(112, 76, 8, 52)}${bauble(214, 72, 9, 46)}${star(160, 14, 9)}</svg>`;
}

function garland() {
  const wrap = h('div', { class: 'bt-garland', 'aria-hidden': 'true' });
  wrap.append(markup('<svg viewBox="0 0 400 50" preserveAspectRatio="none"><path d="M0 6 Q50 44 100 6 Q150 44 200 6 Q250 44 300 6 Q350 44 400 6"/></svg>', 'bt-garland-wire'));
  const colors = ['#F4D58D', '#E8574A', '#FFF1D6', '#5FBF8A'];
  let n = 0;
  for (let s = 0; s < 4; s++) {
    const x0 = s * 100, cx = x0 + 50, x2 = x0 + 100;
    for (const t of [0.2, 0.4, 0.6, 0.8]) {
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2;
      const y = (1 - t) ** 2 * 6 + 2 * (1 - t) * t * 44 + t * t * 6;
      const b = h('span', { class: 'bt-bulb' });
      b.style.left = (x / 4) + '%';
      b.style.top = (y + 1) + 'px';
      b.style.color = colors[n % 4];
      b.style.setProperty('--d', ((n * 0.37) % 2.6).toFixed(2) + 's');
      wrap.append(b);
      n++;
    }
  }
  return wrap;
}

function greeting(date = new Date()) {
  const m = date.getMonth(), y = date.getFullYear();
  if (m >= 10) return `С наступающим ${y + 1}!`;
  if (m <= 1) return `С Новым ${y} годом!`;
  return 'С Новым годом!';
}

function startSnow(canvas, host) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = canvas.getContext('2d');
  let flakes = [], raf = 0, visible = false, w = 0, hgt = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const resize = () => {
    w = host.clientWidth; hgt = host.clientHeight;
    canvas.width = w * dpr; canvas.height = hgt * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(70, Math.round(w / 7));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * hgt,
      r: 0.8 + Math.random() * 1.9, v: 0.25 + Math.random() * 0.6,
      p: Math.random() * Math.PI * 2, a: 0.35 + Math.random() * 0.5,
    }));
    draw();
  };
  const draw = () => {
    ctx.clearRect(0, 0, w, hgt);
    for (const f of flakes) {
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(f.p) * 6, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF8EC';
      ctx.fill();
    }
  };
  const tick = () => {
    for (const f of flakes) {
      f.y += f.v; f.p += 0.012;
      if (f.y > hgt + 4) { f.y = -4; f.x = Math.random() * w; }
    }
    draw();
    raf = visible ? requestAnimationFrame(tick) : 0;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  let io = null;
  if (!reduce) {
    io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(host);
  }
  return () => { ro.disconnect(); io && io.disconnect(); cancelAnimationFrame(raf); visible = false; };
}

function vcard(prof, pageUrl) {
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const tel = prof.links.find((l) => l.on && (l.type === 'phone' || l.type === 'whatsapp') && phoneDigits(l.value));
  const mail = prof.links.find((l) => l.on && l.type === 'email' && buildHref('email', l.value));
  const rows = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(prof.name || 'Контакт')}`];
  if (prof.subtitle) rows.push(`TITLE:${esc(prof.subtitle)}`);
  if (tel) rows.push(`TEL;TYPE=CELL:+${phoneDigits(tel.value)}`);
  if (mail) rows.push(`EMAIL:${esc(mail.value.trim())}`);
  if (pageUrl) rows.push(`URL:${esc(pageUrl)}`);
  if (prof.about) rows.push(`NOTE:${esc(prof.about)}`);
  rows.push('END:VCARD');
  return rows.join('\r\n');
}

/**
 * Рисует страницу-визитку в root. Возвращает функцию остановки анимаций.
 * opts: { animate, preview, sellerPhone, sellerBrand, cabinetUrl, pageUrl, notFound }
 */
export function render(raw, root, opts = {}) {
  const prof = normalizeProfile(raw);
  const t = THEMES[prof.theme];
  const cleanups = [];

  root.className = [
    'bt', t.light && 'bt--light', opts.animate === false && 'bt--still',
    prof.font === 'modern' && 'bt--modern', opts.preview && 'bt--preview',
  ].filter(Boolean).join(' ');
  root.removeAttribute('style');
  for (const [k, v] of Object.entries(themeVars(prof))) root.style.setProperty(k, v);
  root.replaceChildren();

  root.append(markup(PAGE_ARCS, 'bt-page-arcs'));
  const wrap = h('div', { class: 'bt-wrap' });
  root.append(wrap);

  /* Карта */
  const mark = prof.avatar
    ? h('img', { class: 'bt-avatar', src: prof.avatar, alt: prof.name ? `Фото: ${prof.name}` : 'Фото' })
    : h('span', { class: 'bt-nfc' }, markup(NFC_SVG), h('span', { class: 'bt-nfc-word' }, 'NFC'));

  const name = opts.notFound ? 'Страница не найдена' : (prof.name || (opts.preview ? 'Ваше имя' : ''));
  const sub = opts.notFound ? 'Проверьте ссылку или карту' : prof.subtitle;

  const card = h('div', { class: 'bt-card' },
    markup(CARD_ARCS, 'bt-card-arcs'),
    h('div', { class: 'bt-card-body' },
      h('div', { class: 'bt-card-mark' }, mark),
      h('span', { class: 'bt-card-divider', 'aria-hidden': 'true' }),
      h('div', { class: 'bt-card-text' },
        h('h1', { class: 'bt-name' }, name),
        sub ? h('p', { class: 'bt-sub' }, sub) : null,
      ),
    ),
    h('span', { class: 'bt-card-sheen', 'aria-hidden': 'true' }),
  );
  const holder = h('div', { class: 'bt-card-holder' }, card);
  wrap.append(holder);

  if (!opts.preview && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const move = (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
      card.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%');
    };
    const reset = () => { card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg'); };
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', reset);
    card.addEventListener('pointerup', reset);
    card.addEventListener('click', () => {
      card.classList.remove('is-shine'); void card.offsetWidth; card.classList.add('is-shine');
    });
  }

  if (prof.about && !opts.notFound) wrap.append(h('p', { class: 'bt-about' }, prof.about));

  /* Кнопки */
  if (!opts.notFound) {
    const links = prof.links
      .filter((l) => l.on)
      .map((l) => ({ ...l, href: buildHref(l.type, l.value) }))
      .filter((l) => l.href);
    const list = h('nav', { class: 'bt-links', 'aria-label': 'Контакты' });
    links.forEach((l, i) => {
      const http = l.href.startsWith('http');
      const a = h('a', { class: 'bt-link', href: l.href, target: http ? '_blank' : null, rel: http ? 'noopener noreferrer' : null },
        h('span', { class: 'bt-ico' }, markup(ICONS[l.type] || ICONS.link)),
        h('span', { class: 'bt-label' },
          h('b', null, l.label || LINK_TYPES[l.type].label),
          h('small', null, displayValue(l.type, l.value)),
        ),
        markup(ICONS.chev, 'bt-chev'),
      );
      a.style.setProperty('--i', i);
      list.append(a);
    });
    if (!links.length && opts.preview) {
      list.append(h('p', { class: 'bt-empty' }, 'Добавьте кнопки в редакторе — они появятся здесь.'));
    }
    wrap.append(list);

    const canSave = links.some((l) => ['phone', 'whatsapp', 'email'].includes(l.type));
    if (canSave) {
      const save = h('button', { class: 'bt-save', type: 'button' }, markup(ICONS.contact, 'bt-save-ico'), 'Сохранить контакт');
      save.style.setProperty('--i', links.length);
      save.addEventListener('click', () => {
        const blob = new Blob([vcard(prof, opts.pageUrl || location.href)], { type: 'text/vcard;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = h('a', { href: url, download: `${(prof.name || 'contact').replace(/[^\p{L}\p{N}]+/gu, '_')}.vcf` });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      });
      wrap.append(save);
    }
  }

  /* Новый год и «хотите такую же» */
  const end = h('section', { class: 'bt-end' + (prof.newyear ? ' bt-end--ny' : '') });
  if (prof.newyear) {
    const canvas = h('canvas', { class: 'bt-snow', 'aria-hidden': 'true' });
    end.append(garland(), canvas,
      h('div', { class: 'bt-ny' },
        markup(firBranches(), 'bt-fir'),
        h('p', { class: 'bt-ny-title' }, greeting()),
      ));
    cleanups.push(startSnow(canvas, end));
  }

  const phone = phoneDigits(opts.sellerPhone || '');
  if (phone) {
    const who = prof.name && !opts.notFound ? ` как у ${prof.name}` : '';
    const msg = encodeURIComponent(`Здравствуйте! Хочу NFC-визитку${who}.`);
    end.append(h('div', { class: 'bt-promo' },
      h('h2', { class: 'bt-promo-title' }, 'Хотите такую же визитку?'),
      h('p', { class: 'bt-promo-text' }, prof.newyear
        ? 'Карта с NFC-чипом и своей страницей: приложили телефон — и клиент уже у вас в WhatsApp. Хороший подарок к Новому году.'
        : 'Карта с NFC-чипом и своей страницей: приложили телефон — и клиент уже у вас в WhatsApp.'),
      h('div', { class: 'bt-promo-actions' },
        h('a', { class: 'bt-cta', href: `https://wa.me/${phone}?text=${msg}`, target: '_blank', rel: 'noopener noreferrer' },
          markup(ICONS.whatsapp, 'bt-cta-ico'), 'Заказать в WhatsApp'),
        h('a', { class: 'bt-cta bt-cta--ghost', href: `tel:+${phone}` },
          markup(ICONS.phone, 'bt-cta-ico'), formatPhone(phone)),
      ),
    ));
  }
  wrap.append(end);

  const foot = h('footer', { class: 'bt-foot' },
    h('span', null, `NFC-визитка ${opts.sellerBrand || 'BIRTAP'}`),
    opts.cabinetUrl ? h('a', { href: opts.cabinetUrl }, 'Изменить страницу') : null,
  );
  wrap.append(foot);

  return () => cleanups.forEach((fn) => fn());
}

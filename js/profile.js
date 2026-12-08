// Отрисовка страницы-визитки. Используется и на публичной странице, и в предпросмотре кабинета.
// Всё, что вводит клиент, попадает в страницу только через textContent и проверенные ссылки.

import { tr, LANGS, LANG_NAMES, LANG_SHORT } from './i18n.js';

export const THEMES = {
  bordo:    { name: 'Бордо',   bg1: '#4A0F1B', bg2: '#16040A', card1: '#5E1424', card2: '#2A0910', text: '#F6EAD9', muted: '#CDB59E', accent: '#D8B57A' },
  graphite: { name: 'Графит',  bg1: '#2B2E35', bg2: '#0C0D10', card1: '#3A3E47', card2: '#15171B', text: '#EEF0F3', muted: '#A6ACB7', accent: '#D3D8E0' },
  emerald:  { name: 'Изумруд', bg1: '#10402F', bg2: '#03120D', card1: '#17583F', card2: '#072319', text: '#EAF3EC', muted: '#A7C4B2', accent: '#D8B57A' },
  sapphire: { name: 'Сапфир',  bg1: '#172D57', bg2: '#050B1A', card1: '#203C70', card2: '#0B1631', text: '#ECF0F8', muted: '#A9B6D0', accent: '#E3C79A' },
  pearl:    { name: 'Жемчуг',  bg1: '#FBF6EE', bg2: '#E9DAC6', card1: '#5E1424', card2: '#2A0910', text: '#2A0910', muted: '#6E4E52', accent: '#8A2432', cardAccent: '#D8B57A', cardText: '#F6EAD9', light: true },
};

// kind: 'link' — кнопка-ссылка; 'reveal' — по нажатию показывает текст с кнопкой «Скопировать»
// (для Wi-Fi всегда, для чаевых и Kaspi — если вписан не адрес, а номер).
export const LINK_TYPES = {
  whatsapp:  { label: 'WhatsApp',      placeholder: '+7 777 123 45 67' },
  instagram: { label: 'Instagram',     placeholder: '@username или ссылка' },
  '2gis':    { label: '2GIS',          placeholder: 'Ссылка на вашу точку в 2GIS' },
  telegram:  { label: 'Telegram',      placeholder: '@username или ссылка' },
  phone:     { label: 'Позвонить',     kk: 'Қоңырау шалу', placeholder: '+7 777 123 45 67' },
  wifi:      { label: 'Wi-Fi',         placeholder: 'Пароль от Wi-Fi', ssidPlaceholder: 'Название сети' },
  menu:      { label: 'Меню',          kk: 'Мәзір', placeholder: 'Ссылка на меню (сайт, PDF, Google Диск)' },
  tips:      { label: 'Чаевые',        kk: 'Шайпұл', placeholder: 'Ссылка на чаевые или номер для перевода', copy: true },
  kaspi:     { label: 'Kaspi',         placeholder: 'Ссылка Kaspi или номер для перевода', copy: true },
  booking:   { label: 'Онлайн-запись', kk: 'Онлайн жазылу', placeholder: 'Ссылка на запись' },
  price:     { label: 'Прайс-лист',    kk: 'Баға тізімі', placeholder: 'Ссылка на прайс' },
  website:   { label: 'Сайт',          placeholder: 'example.kz' },
  tiktok:    { label: 'TikTok',        placeholder: '@username или ссылка' },
  youtube:   { label: 'YouTube',       placeholder: 'Ссылка на канал' },
  email:     { label: 'Email',         placeholder: 'name@mail.kz' },
  maps:      { label: 'Google Maps',   placeholder: 'Ссылка на карту' },
  link:      { label: 'Ссылка',        kk: 'Сілтеме', placeholder: 'https://…' },
};

/** Стандартная надпись кнопки на нужном языке. */
export const typeLabel = (type, lang = 'ru') => {
  const t = LINK_TYPES[type] || LINK_TYPES.link;
  return (lang === 'kk' && t.kk) || t.label;
};

const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  whatsapp: I('<path d="M4 20l1.3-3.9A8 8 0 1 1 8.2 19z"/><path d="M9.2 8.6c.2 2.9 3 5.6 5.9 5.9l.9-1.3-1.8-.9-.8.7a5 5 0 0 1-2.6-2.6l.7-.8-.9-1.8z"/>'),
  instagram: I('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.1" cy="6.9" r=".7" fill="currentColor"/>'),
  telegram: I('<path d="M20.5 4.5L3.5 11.2l5.6 2 2 5.8 3-3.7 4.4 3.2z"/><path d="M9.1 13.2l11.4-8.7"/>'),
  '2gis': I('<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
  phone: I('<path d="M6 3.5h2.6l1.4 3.9-1.9 1.3a10.5 10.5 0 0 0 7.2 7.2l1.3-1.9 3.9 1.4V18a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4 5.5a2 2 0 0 1 2-2z"/>'),
  wifi: I('<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.6 12.3a9.5 9.5 0 0 1 12.8 0"/><path d="M8.7 15.5a5 5 0 0 1 6.6 0"/><circle cx="12" cy="19" r=".9" fill="currentColor"/>'),
  menu: I('<path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3"/><path d="M17.5 21V3c-2.3 1.2-3.7 3.7-3.7 6.6V13h3.7"/>'),
  tips: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M14.7 9.2c-.5-.9-1.5-1.4-2.7-1.4-1.5 0-2.7.8-2.7 2s1.1 1.7 2.7 2 2.8.8 2.8 2.1-1.2 2.2-2.8 2.2c-1.2 0-2.3-.5-2.9-1.5"/>'),
  kaspi: I('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18M15 15h3"/>'),
  booking: I('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M8.7 14.6l2.2 2 4.4-4.2"/>'),
  price: I('<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.5 1.5 0 0 1 0 2.1l-7 7a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8.2" cy="8.2" r="1.5"/>'),
  tiktok: I('<path d="M13.5 3.5v11a3.5 3.5 0 1 1-3.5-3.5"/><path d="M13.5 3.5c.4 2.5 2.3 4.4 5 4.6"/>'),
  youtube: I('<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.3v5.4l4.6-2.7z"/>'),
  email: I('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.8 7l8.2 6 8.2-6"/>'),
  website: I('<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5"/><path d="M3.5 12h17"/>'),
  maps: I('<path d="M9 4.5L3.5 6.7v12.8L9 17.3l6 2.2 5.5-2.2V4.5L15 6.7z"/><path d="M9 4.5v12.8M15 6.7v12.8"/>'),
  link: I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1.1 1.1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1.1-1.1"/>'),
  clock: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  route: I('<path d="M6 18.5c3.5 0 2.5-6.5 6-6.5s2.5-6.5 6-6.5"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="5.5" r="2"/>'),
  copy: I('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  check: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  chat: I('<path d="M4 5.5h16v11H9.5L4 20.5z"/><path d="M8.5 10h7M8.5 13h4"/>'),
  chev: I('<path d="M9.5 6l6 6-6 6"/>'),
  down: I('<path d="M6 9.5l6 6 6-6"/>'),
};

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.75 5.7 6.25.85-4.57 4.33 1.12 6.2L12 16.9l-5.55 2.98 1.12-6.2L3 9.35l6.25-.85z"/></svg>';

export const NFC_SVG = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M12 19.5a6 6 0 0 1 0 9"/><path d="M18.5 14a13.5 13.5 0 0 1 0 20"/><path d="M25 9a21 21 0 0 1 0 30"/><path d="M31.5 4.5a28 28 0 0 1 0 39"/></svg>';

export const DAYS = tr('ru')('days');

/* ---------- данные ---------- */

const clip = (s, n) => String(s ?? '').slice(0, n);
export const validHex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '');
const validTime = (t) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t || '') ? t : '');

export const SAMPLE_DAYS = () => [
  { open: '09:00', close: '20:00', off: false },
  { open: '09:00', close: '20:00', off: false },
  { open: '09:00', close: '20:00', off: false },
  { open: '09:00', close: '20:00', off: false },
  { open: '09:00', close: '20:00', off: false },
  { open: '10:00', close: '18:00', off: false },
  { open: '10:00', close: '16:00', off: true },
];

export function normalizeProfile(p = {}) {
  const links = Array.isArray(p.links) ? p.links : [];
  const place = p.place || {};
  const days = Array.isArray(place.days) && place.days.length === 7 ? place.days : SAMPLE_DAYS();
  const reviews = p.reviews || {};
  const feedback = p.feedback || {};
  const kk = p.kk || {};
  const lang = p.lang || {};
  const ids = new Set();
  return {
    name: clip(p.name, 60),
    subtitle: clip(p.subtitle, 80),
    about: clip(p.about, 240),
    avatar: safeImage(p.avatar),
    theme: THEMES[p.theme] ? p.theme : 'bordo',
    accent: validHex(p.accent),
    font: p.font === 'modern' ? 'modern' : 'classic',
    buttons: ['glass', 'outline', 'solid'].includes(p.buttons) ? p.buttons : 'glass',
    shape: p.shape === 'pill' ? 'pill' : 'soft',
    links: links.slice(0, 24).map((l, i) => {
      let id = clip(l.id || `l${i}`, 24);
      if (ids.has(id)) id = `${id.slice(0, 20)}-${i}`;
      ids.add(id);
      return {
        id,
        type: LINK_TYPES[l.type] ? l.type : 'link',
        value: clip(l.value, 300),
        ssid: clip(l.ssid, 64),
        label: clip(l.label, 40),
        on: l.on !== false,
      };
    }),
    place: {
      on: place.on !== false,
      address: clip(place.address, 160),
      mapUrl: clip(place.mapUrl, 300),
      allDay: Boolean(place.allDay),
      note: clip(place.note, 120),
      days: days.map((d) => ({
        open: validTime(d && d.open) || '09:00',
        close: validTime(d && d.close) || '18:00',
        off: Boolean(d && d.off),
      })),
    },
    reviews: {
      on: reviews.on !== false,
      title: clip(reviews.title, 60),
      url: clip(reviews.url, 300),
    },
    feedback: {
      on: feedback.on !== false,
      mode: feedback.mode === 'whatsapp' ? 'whatsapp' : 'inbox',
      phone: clip(feedback.phone, 20),
    },
    // Переключатель РУС / ҚАЗ и тексты клиента на казахском (пустое — показываем русский).
    lang: {
      on: lang.on !== false,
      default: lang.default === 'kk' ? 'kk' : 'ru',
    },
    kk: {
      subtitle: clip(kk.subtitle, 80),
      about: clip(kk.about, 240),
      address: clip(kk.address, 160),
      note: clip(kk.note, 120),
      reviewsTitle: clip(kk.reviewsTitle, 60),
      labels: Object.fromEntries(Object.entries(kk.labels && typeof kk.labels === 'object' ? kk.labels : {})
        .filter(([id, v]) => ids.has(id) && String(v || '').trim())
        .map(([id, v]) => [id, clip(v, 40)])),
    },
  };
}

/** Текст клиента на языке страницы: казахский вариант, если он заполнен. */
const local = (prof, lang, key, ru) => (lang === 'kk' && prof.kk[key].trim()) || ru;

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
export function phoneDigits(v) {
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
export const looksLikeUrl = (v) => /^https?:\/\//i.test(String(v || '').trim()) || /^[\w-]+(\.[\w-]+)+\//.test(String(v || '').trim());
function handleOf(v) {
  const m = String(v || '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9._]{1,40}$/.test(m) ? m : '';
}

/** Как кнопка ведёт себя на странице: { kind: 'link', href } | { kind: 'reveal', ... } | null */
export function linkAction(l) {
  const v = String(l.value || '').trim();
  if (l.type === 'wifi') {
    return v || l.ssid ? { kind: 'reveal', wifi: true, ssid: String(l.ssid || '').trim(), text: v } : null;
  }
  if (!v) return null;
  if (LINK_TYPES[l.type]?.copy && !looksLikeUrl(v) && !/^[\w-]+\.[a-z]{2,}$/i.test(v)) {
    return { kind: 'reveal', text: v };
  }
  const href = buildHref(l.type, v);
  return href ? { kind: 'link', href } : null;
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

export function displayValue(type, value, ssid, lang = 'ru') {
  const v = String(value || '').trim();
  const t = tr(lang);
  if (type === 'wifi') return ssid ? t('wifiNet', ssid) : t('wifiTap');
  if (LINK_TYPES[type]?.copy && v && !looksLikeUrl(v) && !/^[\w-]+\.[a-z]{2,}$/i.test(v)) return t('numberTap');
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

/** Ссылка на отзывы в 2GIS: своя, или собранная из ссылки на точку (…/firm/<id> → …/firm/<id>/tab/reviews). */
export function reviewsUrl(prof) {
  const own = safeUrl(prof.reviews.url);
  if (own) return own;
  const gis = prof.links.find((l) => l.on && l.type === '2gis' && safeUrl(l.value));
  if (!gis) return '';
  const href = safeUrl(gis.value);
  const m = href.match(/^(https?:\/\/[^/]*2gis\.[a-z]+\/[^?#]*?\/firm\/\d+)/i);
  return m ? `${m[1]}/tab/reviews` : href;
}

export function mapUrl(prof) {
  const own = safeUrl(prof.place.mapUrl);
  if (own) return own;
  const gis = prof.links.find((l) => l.on && l.type === '2gis' && safeUrl(l.value));
  if (gis && /\/firm\/\d+/.test(gis.value)) return safeUrl(gis.value);
  const a = prof.place.address.trim();
  return a ? `https://2gis.kz/search/${encodeURIComponent(a)}` : '';
}

/* ---------- график ---------- */

const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export function openStatus(place, now = new Date(), lang = 'ru') {
  const t = tr(lang);
  if (place.allDay) return { open: true, text: t('open24') };
  const d = (now.getDay() + 6) % 7;
  const cur = now.getHours() * 60 + now.getMinutes();
  const day = place.days[d];
  const prev = place.days[(d + 6) % 7];
  if (!prev.off && mins(prev.close) <= mins(prev.open) && cur < mins(prev.close)) {
    return { open: true, text: t('openUntil', prev.close) };
  }
  if (!day.off) {
    const o = mins(day.open), c = mins(day.close);
    const overnight = c <= o;
    if ((overnight && cur >= o) || (!overnight && cur >= o && cur < c)) {
      const soon = !overnight && c - cur <= 60;
      return { open: true, soon, text: soon ? t('closesAt', day.close) : t('openUntil', day.close) };
    }
    if (cur < o) return { open: false, text: t('opensAt', day.open) };
  }
  for (let i = 1; i <= 7; i++) {
    const nd = place.days[(d + i) % 7];
    if (!nd.off) return { open: false, text: i === 1 ? t('opensTomorrow', nd.open) : t('opensOn', (d + i) % 7, nd.open) };
  }
  return { open: false, text: t('closedNow') };
}

function groupDays(place) {
  const groups = [];
  place.days.forEach((d, i) => {
    const key = d.off ? 'off' : `${d.open}-${d.close}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.to = i;
    else groups.push({ key, from: i, to: i, day: d });
  });
  return groups;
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

/** Копирует сразу, прямо в обработчике нажатия: нужно, когда следом открывается другая вкладка. */
export function copyNow(text) {
  const t = document.createElement('textarea');
  t.value = text;
  t.setAttribute('readonly', '');
  t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(t);
  t.select();
  t.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  if (!ok && navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => {});
    ok = true;
  }
  return ok;
}

/** Открыть внешнюю ссылку в новой вкладке (если браузер не дал — в этой же). */
export function openExternal(url) {
  const w = window.open(url, '_blank');
  if (w) { try { w.opener = null; } catch { /* другая вкладка */ } } else location.href = url;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

const CARD_ARCS = '<svg viewBox="0 0 856 540" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 160 C 150 125 290 60 410 -10"/><path d="M470 560 C 600 455 735 395 870 372"/></svg>';
const PAGE_ARCS = '<svg viewBox="0 0 400 900" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="M-30 250 C 110 205 250 100 330 -20"/><path d="M40 930 C 150 820 290 760 440 735"/></svg>';

function copyRow(label, value, btnText, t) {
  const btn = h('button', { class: 'bt-copy', type: 'button' }, markup(ICONS.copy, 'bt-copy-ico'), btnText);
  btn.addEventListener('click', async () => {
    const ok = await copyText(value);
    btn.classList.add('is-done');
    btn.lastChild.textContent = ok ? t('copied') : t('copyManual');
    setTimeout(() => { btn.classList.remove('is-done'); btn.lastChild.textContent = btnText; }, 1800);
  });
  return h('div', { class: 'bt-copy-row' },
    h('div', { class: 'bt-copy-text' }, h('small', null, label), h('b', null, value)),
    btn);
}

/** Надпись кнопки: своя (на казахском — если клиент её перевёл) или стандартная. */
export function linkLabel(prof, l, lang = 'ru') {
  if (lang === 'kk' && prof.kk.labels[l.id]) return prof.kk.labels[l.id];
  return l.label || typeLabel(l.type, lang);
}

function linkItem(l, i, action, ctx) {
  const { t, lang, prof, track } = ctx;
  const inner = [
    h('span', { class: 'bt-ico' }, markup(ICONS[l.type] || ICONS.link)),
    h('span', { class: 'bt-label' }, h('b', null, linkLabel(prof, l, lang)), h('small', null, displayValue(l.type, l.value, l.ssid, lang))),
  ];
  if (action.kind === 'link') {
    const http = action.href.startsWith('http');
    const a = h('a', { class: 'bt-link', href: action.href, target: http ? '_blank' : null, rel: http ? 'noopener noreferrer' : null, onclick: () => track(l.type) },
      ...inner, markup(ICONS.chev, 'bt-chev'));
    a.style.setProperty('--i', i);
    return a;
  }
  // Раскрывающаяся кнопка: Wi-Fi, номер для чаевых и т. п.
  const panelId = `bt-reveal-${l.id}`;
  const btn = h('button', { class: 'bt-link bt-link--reveal', type: 'button', 'aria-expanded': 'false', 'aria-controls': panelId },
    ...inner, markup(ICONS.down, 'bt-chev'));
  btn.style.setProperty('--i', i);
  const rows = [];
  if (action.wifi) {
    if (action.ssid) rows.push(copyRow(t('net'), action.ssid, t('copy'), t));
    if (action.text) rows.push(copyRow(t('password'), action.text, t('copyPassword'), t));
  } else {
    rows.push(copyRow(l.type === 'tips' ? t('forTransfer') : t('number'), action.text, t('copy'), t));
  }
  const panel = h('div', { class: 'bt-reveal', id: panelId }, h('div', { class: 'bt-reveal-inner' }, ...rows));
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('is-open', open);
    if (open) track(l.type);
  });
  return h('div', { class: 'bt-item' }, btn, panel);
}

function ratingBlock(prof, opts, ctx) {
  const { t, lang, track } = ctx;
  const url = reviewsUrl(prof);
  const labels = t('rateLabels');
  let rating = 0;

  const caption = h('p', { class: 'bt-stars-caption', 'aria-live': 'polite' }, t('tapStar'));
  const stars = h('div', { class: 'bt-stars', role: 'radiogroup', 'aria-label': t('rateAria') });
  const starBtns = [1, 2, 3, 4, 5].map((n) => {
    const b = h('button', { class: 'bt-star', type: 'button', role: 'radio', 'aria-checked': 'false', 'aria-label': t('starAria', n), tabindex: n === 1 ? '0' : '-1' }, markup(STAR));
    b.style.setProperty('--n', n);
    b.addEventListener('click', () => choose(n));
    b.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); choose(Math.min(5, (rating || 0) + 1)); starBtns[rating - 1].focus(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); choose(Math.max(1, (rating || 2) - 1)); starBtns[rating - 1].focus(); }
    });
    stars.append(b);
    return b;
  });

  const text = h('textarea', { class: 'bt-input', rows: '3', maxlength: '1000', placeholder: t('reviewPh'), 'aria-label': t('reviewAria') });
  const extra = h('div', { class: 'bt-rate-extra' }, h('div', { class: 'bt-rate-extra-inner' }, text));
  const sendKids = [markup(ICONS['2gis'], 'bt-cta-ico'), url ? t('send2gis') : t('sendRating')];
  const send = url
    ? h('a', { class: 'bt-cta bt-send', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-disabled': 'true' }, ...sendKids)
    : h('button', { class: 'bt-cta bt-send', type: 'button', 'aria-disabled': 'true' }, ...sendKids);
  const note = h('p', { class: 'bt-rate-note', 'aria-live': 'polite' });

  function choose(n) {
    rating = n;
    starBtns.forEach((b, i) => {
      b.classList.toggle('is-on', i < n);
      b.setAttribute('aria-checked', String(i === n - 1));
      b.tabIndex = i === n - 1 ? 0 : -1;
    });
    caption.textContent = labels[n];
    send.setAttribute('aria-disabled', 'false');
    extra.classList.add('is-open');
    note.textContent = '';
    if (fb) fb.classList.toggle('is-hint', n <= 3);
  }

  // Подсветка звёзд под курсором (на компьютере).
  stars.addEventListener('pointerover', (e) => {
    const b = e.target.closest('.bt-star');
    if (!b || e.pointerType !== 'mouse') return;
    const n = starBtns.indexOf(b) + 1;
    starBtns.forEach((x, i) => x.classList.toggle('is-hover', i < n));
  });
  stars.addEventListener('pointerleave', () => starBtns.forEach((x) => x.classList.remove('is-hover')));

  send.addEventListener('click', (e) => {
    if (!rating) {
      e.preventDefault();
      note.textContent = t('pickStars');
      starBtns[0].focus();
      return;
    }
    if (opts.preview) {
      e.preventDefault();
      note.textContent = t('previewNoRate');
      return;
    }
    const words = text.value.trim();
    const copied = words ? copyNow(words) : false;
    opts.onRate && opts.onRate(rating);
    if (url) track('review');
    note.textContent = url ? t('rateGo', rating, copied) : t('rateThanks');
  });

  const title = lang === 'kk' ? (prof.kk.reviewsTitle.trim() || t('rateTitle')) : (prof.reviews.title || t('rateTitle'));
  const block = h('section', { class: 'bt-section bt-rate', 'aria-labelledby': 'bt-rate-title' },
    h('h2', { class: 'bt-sec-title', id: 'bt-rate-title' }, title),
    stars, caption, extra, send, note);

  let fb = null;
  if (prof.feedback.on && (opts.onFeedback || opts.preview)) {
    fb = feedbackBlock(prof, opts, () => rating, ctx);
    block.append(fb);
  }
  return block;
}

const FB_ERRORS = { offline: 'fbOffline', too_many: 'fbTooMany', failed: 'fbFail' };

function feedbackBlock(prof, opts, getRating, ctx) {
  const { t, lang } = ctx;
  const msg = h('textarea', { class: 'bt-input', rows: '3', maxlength: '2000', placeholder: t('fbPh'), 'aria-label': t('fbAria'), required: true });
  const contact = h('input', { class: 'bt-input', type: 'text', maxlength: '120', placeholder: t('fbContactPh'), 'aria-label': t('fbContactAria'), autocomplete: 'tel' });
  const status = h('p', { class: 'bt-fb-status', 'aria-live': 'polite' });
  const via = opts.preview ? prof.feedback.mode === 'whatsapp' : opts.feedbackVia === 'whatsapp';
  const send = h('button', { class: 'bt-cta bt-cta--ghost', type: 'submit' }, markup(ICONS.chat, 'bt-cta-ico'), via ? t('fbSendWa') : t('fbSend'));
  const form = h('form', { class: 'bt-fb', novalidate: true },
    h('h3', { class: 'bt-fb-title' }, t('fbTitle')),
    h('p', { class: 'bt-fb-lead' }, via ? t('fbLeadWa') : t('fbLeadInbox')),
    msg, contact, send, status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = msg.value.trim();
    if (!message) { status.textContent = t('fbEmpty'); status.className = 'bt-fb-status is-error'; msg.focus(); return; }
    if (opts.preview) { status.textContent = t('previewNoFb'); status.className = 'bt-fb-status'; return; }
    send.disabled = true;
    status.textContent = t('fbSending');
    status.className = 'bt-fb-status';
    try {
      await opts.onFeedback({ message, contact: contact.value.trim(), rating: getRating() || null });
      if (via) {
        status.textContent = t('fbWaOpened');
        status.className = 'bt-fb-status is-ok';
        send.disabled = false;
      } else {
        form.replaceChildren(h('div', { class: 'bt-fb-done' }, markup(ICONS.check, 'bt-fb-done-ico'), h('p', null, t('fbDone'))));
      }
    } catch (err) {
      const key = FB_ERRORS[err && err.code];
      status.textContent = key ? t(key) : (lang === 'ru' && err && err.message) || t('fbFail');
      status.className = 'bt-fb-status is-error';
      send.disabled = false;
    }
  });
  return form;
}

function placeBlock(prof, ctx) {
  const { t, lang, track } = ctx;
  const p = prof.place;
  const st = openStatus(p, new Date(), lang);
  const route = mapUrl(prof);
  const today = (new Date().getDay() + 6) % 7;
  const dayNames = t('days');
  const address = local(prof, lang, 'address', p.address);
  const block = h('section', { class: 'bt-section bt-place', 'aria-labelledby': 'bt-place-title' },
    h('h2', { class: 'bt-sec-title', id: 'bt-place-title' }, t('placeTitle')));

  if (address) {
    const row = h('div', { class: 'bt-place-row' },
      markup(ICONS['2gis'], 'bt-place-ico'),
      h('p', { class: 'bt-place-addr' }, address));
    if (route) {
      row.append(h('a', { class: 'bt-route', href: route, target: '_blank', rel: 'noopener noreferrer', onclick: () => track('route') },
        markup(ICONS.route, 'bt-route-ico'), t('route')));
    }
    block.append(row);
  }

  const hours = h('div', { class: 'bt-hours' },
    h('p', { class: `bt-status ${st.open ? (st.soon ? 'is-soon' : 'is-open') : 'is-closed'}` },
      h('span', { class: 'bt-status-dot', 'aria-hidden': 'true' }), st.text));
  if (!p.allDay) {
    const list = h('dl', { class: 'bt-week' });
    for (const g of groupDays(p)) {
      const isToday = today >= g.from && today <= g.to;
      const days = g.from === g.to ? dayNames[g.from] : `${dayNames[g.from]}–${dayNames[g.to]}`;
      list.append(h('div', { class: 'bt-week-row' + (isToday ? ' is-today' : '') },
        h('dt', null, days, isToday ? h('span', { class: 'bt-today' }, t('today')) : null),
        h('dd', null, g.day.off ? t('dayOff') : `${g.day.open}–${g.day.close}`)));
    }
    hours.append(list);
  }
  const note = local(prof, lang, 'note', p.note);
  if (note) hours.append(h('p', { class: 'bt-hours-note' }, note));
  block.append(hours);
  return block;
}

function langSwitch(lang, t, onLang) {
  const box = h('div', { class: 'bt-lang', role: 'group', 'aria-label': t('langAria') });
  for (const l of LANGS) {
    const b = h('button', { class: 'bt-lang-btn', type: 'button', lang: l, title: LANG_NAMES[l], 'aria-pressed': String(l === lang) }, LANG_SHORT[l]);
    b.addEventListener('click', () => { if (l !== lang) onLang(l); });
    box.append(b);
  }
  return box;
}

/**
 * Рисует страницу-визитку в root. Возвращает функцию очистки.
 * opts: { animate, preview, home, sellerPhone, sellerBrand, cabinetUrl, notFound,
 *         lang: 'ru' | 'kk', onLang(lang), onTrack(target),
 *         onRate(stars), onFeedback({message, contact, rating}), feedbackVia: 'db' | 'whatsapp' }
 */
export function render(raw, root, opts = {}) {
  const prof = normalizeProfile(raw);
  const theme = THEMES[prof.theme];
  const lang = LANGS.includes(opts.lang) ? opts.lang : prof.lang.default;
  const t = tr(lang);
  const track = (target) => { if (opts.onTrack) opts.onTrack(target); };
  const ctx = { t, lang, prof, track };

  root.className = [
    'bt', theme.light && 'bt--light', opts.animate === false && 'bt--still',
    prof.font === 'modern' && 'bt--modern', opts.preview && 'bt--preview',
    `bt--btn-${prof.buttons}`, prof.shape === 'pill' && 'bt--pill',
  ].filter(Boolean).join(' ');
  root.removeAttribute('style');
  root.lang = lang;
  for (const [k, v] of Object.entries(themeVars(prof))) root.style.setProperty(k, v);
  root.replaceChildren();

  root.append(markup(PAGE_ARCS, 'bt-page-arcs'));
  const wrap = h('div', { class: 'bt-wrap' });
  root.append(wrap);

  /* Язык */
  if (prof.lang.on && opts.onLang) wrap.append(h('div', { class: 'bt-top' }, langSwitch(lang, t, opts.onLang)));

  /* Карта */
  const mark = prof.avatar
    ? h('img', { class: 'bt-avatar', src: prof.avatar, alt: prof.name ? t('photoOf', prof.name) : t('photo') })
    : h('span', { class: 'bt-nfc' }, markup(NFC_SVG), h('span', { class: 'bt-nfc-word' }, 'NFC'));

  const name = opts.notFound ? t('notFound') : (prof.name || (opts.preview ? t('yourName') : ''));
  const sub = opts.notFound ? t('notFoundSub') : local(prof, lang, 'subtitle', prof.subtitle);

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
  wrap.append(h('div', { class: 'bt-card-holder' }, card));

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

  if (opts.notFound) {
    wrap.append(h('p', { class: 'bt-about' }, t('notFoundText')));
  } else {
    const about = local(prof, lang, 'about', prof.about);
    if (about) wrap.append(h('p', { class: 'bt-about' }, about));

    /* Кнопки */
    const items = prof.links
      .filter((l) => l.on)
      .map((l) => ({ l, action: linkAction(l) }))
      .filter((x) => x.action);
    const list = h('nav', { class: 'bt-links', 'aria-label': t('linksAria') });
    items.forEach(({ l, action }, i) => list.append(linkItem(l, i, action, ctx)));
    if (!items.length && opts.preview) {
      list.append(h('p', { class: 'bt-empty' }, t('emptyLinks')));
    }
    wrap.append(list);

    /* Оценка и «что-то пошло не так» */
    if (prof.reviews.on) wrap.append(ratingBlock(prof, opts, ctx));

    /* Адрес и график */
    if (prof.place.on && (prof.place.address || prof.place.days.some((d) => !d.off) || prof.place.allDay)) {
      wrap.append(placeBlock(prof, ctx));
    }
  }

  /* «Хотите такую же визитку?» */
  const phone = phoneDigits(opts.sellerPhone || '');
  if (phone) {
    const msg = encodeURIComponent(t('promoMsg', prof.name && !opts.notFound ? prof.name : ''));
    wrap.append(h('section', { class: 'bt-end' }, h('div', { class: 'bt-promo' },
      h('h2', { class: 'bt-promo-title' }, t('promoTitle')),
      h('p', { class: 'bt-promo-text' }, t('promoText')),
      h('div', { class: 'bt-promo-actions' },
        h('a', { class: 'bt-cta', href: `https://wa.me/${phone}?text=${msg}`, target: '_blank', rel: 'noopener noreferrer', onclick: () => track('promo') },
          markup(ICONS.whatsapp, 'bt-cta-ico'), t('promoOrder')),
        h('a', { class: 'bt-cta bt-cta--ghost', href: `tel:+${phone}`, onclick: () => track('promo') },
          markup(ICONS.phone, 'bt-cta-ico'), formatPhone(phone)),
      ),
      opts.home && opts.cabinetUrl
        ? h('p', { class: 'bt-promo-login' }, t('promoLogin'), h('a', { href: opts.cabinetUrl }, t('promoLoginLink')))
        : null,
    )));
  }

  wrap.append(h('footer', { class: 'bt-foot' },
    h('span', null, t('footBrand', opts.sellerBrand || 'BIRTAP')),
    opts.cabinetUrl ? h('a', { class: 'bt-foot-cab', href: opts.cabinetUrl }, opts.home ? t('footCabinet') : t('footEdit')) : null,
  ));

  return () => {};
}

import { CONFIG, keysAreExample } from './config.js';
import { createStore, SLUG_RE } from './store.js';
import {
  render, normalizeProfile, LINK_TYPES, THEMES, ICONS, NFC_SVG, DAYS, SAMPLE_DAYS,
  displayValue, linkAction, reviewsUrl, mapUrl, safeUrl, phoneDigits, formatPhone, copyText,
} from './profile.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const QR_LIB = new URL('./vendor/qrcode.js', import.meta.url).href;
const MAX_LINKS = 24;
const DAYS_FULL = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const QUICK = ['whatsapp', 'instagram', '2gis', 'wifi', 'menu', 'tips', 'kaspi', 'booking', 'price', 'telegram', 'phone'];

const SVG = (d, w = 1.7) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const UI = {
  up: SVG('<path d="M6 15l6-6 6 6"/>', 1.8),
  down: SVG('<path d="M6 9l6 6 6-6"/>', 1.8),
  eye: SVG('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: SVG('<path d="M4 4l16 16"/><path d="M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 3.9M6.3 7.6A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4-.9"/>'),
  trash: SVG('<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12M9 7V4.5h6V7"/>'),
  plus: SVG('<path d="M12 5v14M5 12h14"/>', 1.9),
};

const BLANK = () => normalizeProfile({
  name: '', subtitle: '', about: '', theme: 'bordo',
  links: ['whatsapp', 'instagram', '2gis', 'wifi', 'menu', 'tips'].map((type) => ({ id: uid(), type, value: '' })),
  place: { on: true, address: '', days: SAMPLE_DAYS() },
  reviews: { on: true },
  feedback: { on: true, mode: 'inbox' },
});

let store;
let me = null;          // { id, email, admin }
let pages = [];         // визитки для экрана «Мои визитки»
let pageId = null;      // открытая визитка; null — новая, ещё не сохранена
let pageOwner;          // владелец новой визитки: undefined — я, null — без клиента (ведёт администратор)
let pageOwnerEmail = '';
let entered = false;    // кабинет уже открыт после входа (вход сообщают и форма, и Supabase)
let slug = '';
let savedSlug = '';
let profile = BLANK();
let dirty = false;
let stopPreview = null;
let firstPreview = true;
let previewTimer = 0;
let authMode = 'signin';
let qrLib = null;

function uid() { return Math.random().toString(36).slice(2, 10); }

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function pageUrl(s = slug) {
  const u = new URL('./', location.href);
  u.search = s ? `?u=${s}` : '';
  return u.href;
}

/* ---------- старт ---------- */

async function init() {
  try {
    store = await createStore();
  } catch (e) {
    console.error(e);
    showAuth();
    setMsg('#auth-msg', 'Не удалось подключиться к базе. Проверьте интернет и ключи в config.js.', 'error');
    return;
  }
  if (store.demo) $(keysAreExample() ? '#keys-note' : '#demo-note').hidden = false;

  store.onAuth((event, session) => {
    if (event === 'PASSWORD_RECOVERY') showRecovery();
    else if (event === 'SIGNED_IN' && session && !entered && $('#recovery').hidden) enter(session);
    else if (event === 'SIGNED_OUT') showAuth();
  });

  bindAuth();
  bindEditor();

  try {
    const session = await store.session();
    if (session) await enter(session);
    else showAuth();
  } catch (e) {
    showAuth();
    setMsg('#auth-msg', e.message, 'error');
  }
}

function show(id) {
  for (const s of ['#auth', '#recovery', '#pages', '#editor']) $(s).hidden = s !== id;
  document.body.classList.toggle('on-pages', id === '#pages');
}

function setMsg(sel, text, kind) {
  const e = $(sel);
  e.textContent = text || '';
  e.classList.toggle('is-error', kind === 'error');
  e.classList.toggle('is-ok', kind === 'ok');
}

/* ---------- вход ---------- */

function showAuth() {
  entered = false;
  show('#auth');
  $('#account').hidden = true;
}

function showRecovery() {
  show('#recovery');
}

function setAuthMode(mode) {
  authMode = mode;
  $$('.cb-tab').forEach((t) => {
    const on = t.dataset.mode === mode;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', String(on));
  });
  $('#auth-submit').textContent = mode === 'signin' ? 'Войти' : 'Создать кабинет';
  $('#auth-form').password.autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
  $('#forgot').hidden = mode !== 'signin';
  setMsg('#auth-msg', '');
}

function bindAuth() {
  $$('.cb-tab').forEach((t) => t.addEventListener('click', () => setAuthMode(t.dataset.mode)));

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const email = f.email.value.trim();
    const password = f.password.value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg('#auth-msg', 'Введите email, например name@mail.kz.', 'error');
    if (password.length < 6) return setMsg('#auth-msg', 'Пароль должен быть не короче 6 символов.', 'error');
    const btn = $('#auth-submit');
    btn.disabled = true;
    setMsg('#auth-msg', authMode === 'signin' ? 'Входим…' : 'Создаём кабинет…');
    try {
      if (authMode === 'signin') {
        const session = await store.signIn(email, password);
        await enter(session);
      } else {
        const res = await store.signUp(email, password);
        if (res.needsConfirm) {
          setMsg('#auth-msg', `Мы отправили письмо на ${email}. Откройте ссылку из письма — кабинет откроется сам.`, 'ok');
        } else {
          await enter(await store.session());
        }
      }
    } catch (err) {
      setMsg('#auth-msg', err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  $('#forgot').addEventListener('click', async () => {
    const email = $('#auth-form').email.value.trim();
    if (!email) return setMsg('#auth-msg', 'Впишите email выше — пришлём ссылку для нового пароля.', 'error');
    try {
      await store.resetPassword(email);
      setMsg('#auth-msg', `Ссылка для нового пароля отправлена на ${email}.`, 'ok');
    } catch (err) {
      setMsg('#auth-msg', err.message, 'error');
    }
  });

  $('#recovery-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = e.currentTarget.password.value;
    if (password.length < 6) return setMsg('#recovery-msg', 'Пароль должен быть не короче 6 символов.', 'error');
    try {
      await store.updatePassword(password);
      setMsg('#recovery-msg', 'Пароль сохранён.', 'ok');
      entered = false;
      await enter(await store.session());
    } catch (err) {
      setMsg('#recovery-msg', err.message, 'error');
    }
  });

  $('#signout').addEventListener('click', async () => {
    if (dirty && !confirm('Есть несохранённые изменения. Всё равно выйти?')) return;
    dirty = false;
    me = null;
    pages = [];
    await store.signOut();
    showAuth();
  });
}

/* ---------- редактор ---------- */

async function enter(session) {
  if (entered) return;
  entered = true;
  $('#account').hidden = false;
  $('#signout').hidden = store.demo;
  try {
    me = await store.me();
    pages = await store.listPages();
  } catch (e) {
    show('#pages');
    setMsg('#pages-msg', e.message, 'error');
    return;
  }
  $('#account-email').textContent = (session?.user?.email || me.email || '') + (me.admin && !store.demo ? ' · администратор' : '');
  if (me.admin || pages.length > 1) return showPages();
  if (pages.length === 0) return openNew();
  return openPage(pages[0].id);
}

/* ---------- экран «Мои визитки» ---------- */

const fmtDay = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });

async function showPages(reload) {
  show('#pages');
  window.scrollTo(0, 0);
  $('#pages-title').textContent = me?.admin ? 'Мои клиенты' : 'Мои визитки';
  $('#pages-lead').textContent = me?.admin
    ? 'Все визитки ваших клиентов. У каждой своя ссылка для NFC-карты. Нажмите на визитку, чтобы изменить её, выдать доступ клиенту или скачать QR-код.'
    : 'Выберите визитку, которую хотите изменить.';
  $('#page-new').hidden = !me?.admin;
  setMsg('#pages-msg', '');
  if (reload) {
    try { pages = await store.listPages(); } catch (e) { setMsg('#pages-msg', e.message, 'error'); }
  }
  renderPages();
}

function renderPages() {
  const q = $('#pages-search').value.trim().toLowerCase();
  const list = $('#pages-list');
  const shown = pages.filter((p) => !q || [p.name, p.slug, p.owner_email].some((v) => String(v || '').toLowerCase().includes(q)));
  $('#pages-count').textContent = pages.length ? (q ? `${shown.length} из ${pages.length}` : `${pages.length} ${plural(pages.length, 'визитка', 'визитки', 'визиток')}`) : '';
  $('#pages-search').hidden = pages.length < 4;
  if (!pages.length) {
    list.replaceChildren(el('li', 'cb-inbox-empty', 'Пока нет ни одной визитки. Нажмите «+ Новая визитка».'));
    return;
  }
  if (!shown.length) {
    list.replaceChildren(el('li', 'cb-inbox-empty', 'Ничего не нашлось.'));
    return;
  }
  list.replaceChildren(...shown.map(pageItem));
}

function pageItem(p) {
  const li = el('li', 'cb-page');
  const open = el('button', 'cb-page-main');
  open.type = 'button';
  const initial = el('span', 'cb-page-mark', (p.name || p.slug || '?').trim().charAt(0).toUpperCase());
  initial.setAttribute('aria-hidden', 'true');
  const text = el('span', 'cb-page-text');
  text.append(el('b', null, p.name || 'Без названия'), el('small', null, `?u=${p.slug}`));
  open.append(initial, text);
  if (me?.admin) {
    const own = p.owner_email && p.owner_email !== me.email;
    open.append(el('span', 'cb-page-owner' + (own ? '' : ' is-none'), own ? p.owner_email : 'ведёте вы'));
  }
  if (p.unread) {
    const b = el('b', 'cb-badge', String(p.unread));
    b.title = `${p.unread} ${plural(p.unread, 'новое сообщение', 'новых сообщения', 'новых сообщений')}`;
    open.append(b);
  }
  if (p.updated_at) open.append(el('span', 'cb-page-date', fmtDay.format(new Date(p.updated_at))));
  open.addEventListener('click', () => openPage(p.id));

  const actions = el('div', 'cb-page-actions');
  const copy = el('button', 'cb-btn cb-btn--quiet', 'Ссылка');
  copy.type = 'button';
  copy.title = 'Скопировать ссылку для NFC-карты';
  copy.addEventListener('click', async () => {
    await copyText(pageUrl(p.slug));
    copy.textContent = 'Скопировано';
    setTimeout(() => { copy.textContent = 'Ссылка'; }, 1500);
  });
  const view = el('a', 'cb-btn cb-btn--quiet', 'Открыть');
  view.href = pageUrl(p.slug);
  view.target = '_blank';
  view.rel = 'noopener';
  actions.append(copy, view);
  li.append(open, actions);
  return li;
}

/* ---------- открыть визитку ---------- */

function editorReady() {
  dirty = false;
  fillForm();
  preview(true);
  loadInbox();
  loadStats();
  syncAccess();
  $('#back-to-pages').hidden = !(me?.admin || pages.length > 1);
  window.scrollTo(0, 0);
}

async function openPage(id) {
  show('#editor');
  setStatus('Загружаем визитку…');
  let p;
  try {
    p = await store.loadPage(id);
  } catch (e) {
    setStatus(e.message, 'error');
    return;
  }
  if (!p) { showPages(true); return; }
  pageId = p.id;
  pageOwner = p.owner;
  pageOwnerEmail = p.owner_email || pages.find((x) => x.id === id)?.owner_email || '';
  slug = savedSlug = p.slug;
  profile = normalizeProfile(p.data);
  editorReady();
  setStatus('Все изменения сохранены.', 'ok');
}

function openNew() {
  pageId = null;
  savedSlug = '';
  pageOwnerEmail = '';
  profile = BLANK();
  if (me?.admin && !store.demo) {
    pageOwner = null;
    slug = '';
  } else {
    pageOwner = undefined;
    const fromEmail = (me?.email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    slug = !pages.length && SLUG_RE.test(fromEmail) ? fromEmail : '';
  }
  show('#editor');
  editorReady();
  setStatus(pages.length ? 'Новая визитка: придумайте адрес ссылки, заполните и нажмите «Сохранить».' : 'Заполните страницу и нажмите «Сохранить».');
}

/* ---------- доступ клиента (только администратор) ---------- */

function syncAccess() {
  const box = $('#s-access');
  box.hidden = !me?.admin;
  if (!me?.admin) return;
  const saved = Boolean(pageId);
  const client = pageOwnerEmail && pageOwnerEmail !== me.email ? pageOwnerEmail : '';
  $('#access-form').hidden = !saved;
  $('#page-delete').hidden = !saved;
  $('#access-take').hidden = !client;
  $('#access-give').textContent = client ? 'Передать другому' : 'Дать доступ';
  $('#access-state').textContent = !saved
    ? 'Сначала сохраните визитку — потом сможете дать к ней доступ клиенту.'
    : client
      ? `Доступ есть у клиента ${client}. Он входит в кабинет со своим email и паролем и сам меняет визитку.`
      : 'Клиент пока не подключён — визитку ведёте вы. Чтобы клиент сам менял её, впишите его email.';
  $('#access-email').value = '';
}

async function giveAccess(email) {
  setMsg('#access-msg', email ? 'Проверяем аккаунт…' : 'Забираем доступ…');
  try {
    const r = await store.assignPage(pageId, email);
    if (r === 'no_user') {
      setMsg('#access-msg', `Аккаунта ${email} пока нет. Пусть клиент зарегистрируется в кабинете (или создайте ему аккаунт в Supabase: Authentication → Users → Add user), потом нажмите «Дать доступ» ещё раз.`, 'error');
      return;
    }
    pageOwnerEmail = email;
    const item = pages.find((x) => x.id === pageId);
    if (item) item.owner_email = email;
    syncAccess();
    setMsg('#access-msg', email ? `Готово: ${email} может войти в кабинет и менять эту визитку.` : 'Доступ забран. Визитку теперь ведёте только вы.', 'ok');
  } catch (e) {
    setMsg('#access-msg', e.message, 'error');
  }
}

function fillForm() {
  $('#slug').value = slug;
  for (const e of $$('[data-field]')) e.value = profile[e.dataset.field] || '';
  $(`#themes input[value="${profile.theme}"]`).checked = true;
  $(`input[name="font"][value="${profile.font}"]`).checked = true;
  $(`input[name="buttons"][value="${profile.buttons}"]`).checked = true;
  $(`input[name="shape"][value="${profile.shape}"]`).checked = true;
  syncAccent();
  syncAvatar();
  syncAbout();
  renderLinks();
  syncSlug();

  const p = profile.place;
  $('#place-on').checked = p.on;
  $('#place-address').value = p.address;
  $('#place-map').value = p.mapUrl;
  $('#place-allday').checked = p.allDay;
  $('#place-note').value = p.note;
  renderDays();
  syncPlace();

  $('#reviews-on').checked = profile.reviews.on;
  $('#reviews-title').value = profile.reviews.title;
  $('#reviews-url').value = profile.reviews.url;
  $('#feedback-on').checked = profile.feedback.on;
  $(`input[name="fb-mode"][value="${profile.feedback.mode}"]`).checked = true;
  $('#feedback-phone').value = profile.feedback.phone;
  syncReviews();
}

function setStatus(text, kind) {
  const e = $('#status');
  e.textContent = text;
  e.className = 'cb-status' + (kind ? ` is-${kind}` : '');
}

function changed() {
  dirty = true;
  setStatus('Есть несохранённые изменения.', 'dirty');
  preview();
}

function preview(immediate) {
  clearTimeout(previewTimer);
  const run = () => {
    stopPreview && stopPreview();
    const screen = $('.cb-screen');
    const top = screen.scrollTop;
    stopPreview = render(profile, $('#preview'), {
      preview: true,
      animate: firstPreview,
      sellerPhone: CONFIG.SELLER_PHONE,
      sellerBrand: CONFIG.SELLER_BRAND,
      pageUrl: pageUrl(),
    });
    screen.scrollTop = top;
    firstPreview = false;
  };
  if (immediate) run(); else previewTimer = setTimeout(run, 140);
}

function syncSlug() {
  const base = pageUrl('');
  const prefix = base.replace(/^https?:\/\//, '') + '?u=';
  const short = prefix.length > 30 ? '…' + prefix.slice(-28) : prefix;
  $('#slug-prefix').textContent = short;
  $('#slug-prefix').title = base + '?u=';

  const ok = SLUG_RE.test(slug);
  const hint = $('#slug-hint');
  if (!slug) {
    hint.textContent = 'Латинские буквы, цифры и дефис, от 3 до 32 символов. Эта ссылка записывается на NFC-карту.';
    hint.classList.remove('is-error');
  } else if (!ok) {
    hint.textContent = slug.length < 3 ? 'Нужно минимум 3 символа.' : 'Только латинские буквы, цифры и дефис; начинается с буквы или цифры.';
    hint.classList.add('is-error');
  } else {
    hint.textContent = store?.demo
      ? 'В демо-режиме ссылка открывается только в этом браузере.'
      : 'Эта ссылка записывается на NFC-карту. Если поменяете её позже — карту придётся перезаписать.';
    hint.classList.remove('is-error');
  }

  const url = ok ? pageUrl() : '';
  for (const a of [$('#page-url'), $('#open-url')]) {
    a.href = url || '#';
    a.toggleAttribute('aria-disabled', !url);
  }
  $('#page-url').textContent = url || 'Придумайте адрес страницы ниже';
  $('#copy-url').disabled = !url;
  updateQr(url);
}

function syncAccent() {
  const theme = THEMES[profile.theme];
  $('#accent').value = profile.accent || theme.accent;
  $('#accent-reset').hidden = !profile.accent;
}

function syncAvatar() {
  const box = $('#avatar-preview');
  if (profile.avatar) {
    box.style.backgroundImage = `url("${profile.avatar.replace(/"/g, '%22')}")`;
    box.innerHTML = '';
  } else {
    box.style.backgroundImage = '';
    box.innerHTML = NFC_SVG;
  }
  $('#avatar-remove').hidden = !profile.avatar;
}

function syncAbout() {
  const n = (profile.about || '').length;
  $('#about-count').textContent = n ? `${n}/240` : '';
}

function setHint(sel, text, kind) {
  const e = $(sel);
  e.textContent = text;
  e.classList.toggle('is-error', kind === 'error');
  e.classList.toggle('is-ok', kind === 'ok');
}

/* ---------- кнопки-ссылки ---------- */

function typeOptions(selected) {
  return Object.entries(LINK_TYPES).map(([k, v]) => {
    const o = document.createElement('option');
    o.value = k; o.textContent = v.label;
    if (k === selected) o.selected = true;
    return o;
  });
}

function iconBtn(svg, label, onClick, extra = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'cb-icon-btn ' + extra;
  b.innerHTML = svg;
  b.setAttribute('aria-label', label);
  b.title = label;
  b.addEventListener('click', onClick);
  return b;
}

function checkLine(l) {
  const p = el('p', 'cb-link-check');
  const v = l.value.trim();
  if (l.type === 'wifi') {
    if (!v && !l.ssid.trim()) {
      p.textContent = 'Впишите название сети и пароль. Пустая кнопка не показывается.';
    } else {
      const parts = [l.ssid.trim() && 'название сети', v && 'пароль'].filter(Boolean).join(' и ');
      p.textContent = `Гость нажмёт кнопку и увидит ${parts} с кнопкой «Скопировать».`;
      p.classList.add('is-ok');
    }
    return p;
  }
  if (!v) {
    p.textContent = 'Пустая кнопка не показывается на странице.';
    return p;
  }
  const act = linkAction(l);
  if (act && act.kind === 'reveal') {
    p.textContent = 'Покажется этот номер с кнопкой «Скопировать». Можно вставить и ссылку на оплату.';
    p.classList.add('is-ok');
  } else if (act) {
    p.textContent = `Откроется: ${displayValue(l.type, v)}`;
    p.classList.add('is-ok');
  } else {
    p.textContent = {
      whatsapp: 'Проверьте номер: нужен номер с кодом страны, например +7 777 123 45 67.',
      phone: 'Проверьте номер: например +7 777 123 45 67.',
      email: 'Проверьте email: например name@mail.kz.',
      instagram: 'Впишите имя профиля (@username) или ссылку.',
      telegram: 'Впишите имя (@username) или ссылку.',
      tiktok: 'Впишите имя профиля (@username).',
    }[l.type] || 'Проверьте ссылку: например https://example.kz.';
    p.classList.add('is-error');
  }
  return p;
}

function textInput(value, placeholder, label, max) {
  const i = document.createElement('input');
  i.type = 'text';
  i.value = value || '';
  i.placeholder = placeholder;
  i.setAttribute('aria-label', label);
  i.autocomplete = 'off';
  i.spellcheck = false;
  if (max) i.maxLength = max;
  return i;
}

function renderLinks(newId) {
  const list = $('#links');
  list.replaceChildren();
  profile.links.forEach((l, i) => {
    const t = LINK_TYPES[l.type];
    const li = el('li', 'cb-link-row' + (l.on ? '' : ' is-off') + (l.id === newId ? ' is-new' : ''));

    const head = el('div', 'cb-link-head');
    const ico = el('span', 'cb-link-ico');
    ico.innerHTML = ICONS[l.type] || ICONS.link;
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Тип кнопки');
    sel.append(...typeOptions(l.type));
    sel.addEventListener('change', () => { l.type = sel.value; renderLinks(); changed(); });
    const up = iconBtn(UI.up, 'Выше', () => move(i, -1));
    const down = iconBtn(UI.down, 'Ниже', () => move(i, 1));
    up.disabled = i === 0;
    down.disabled = i === profile.links.length - 1;
    head.append(ico, sel,
      iconBtn(l.on ? UI.eye : UI.eyeOff, l.on ? 'Скрыть кнопку' : 'Показать кнопку', () => { l.on = !l.on; renderLinks(); changed(); }),
      up, down,
      iconBtn(UI.trash, 'Удалить кнопку', () => { profile.links.splice(i, 1); renderLinks(); changed(); }, 'is-danger'),
    );

    const fields = el('div', 'cb-link-fields' + (l.type === 'wifi' ? ' cb-link-fields--3' : ''));
    let check = checkLine(l);
    const recheck = () => { const next = checkLine(l); check.replaceWith(next); check = next; };

    if (l.type === 'wifi') {
      const ssid = textInput(l.ssid, t.ssidPlaceholder, 'Wi-Fi: название сети', 64);
      ssid.addEventListener('input', () => { l.ssid = ssid.value; recheck(); changed(); });
      fields.append(ssid);
    }
    const val = textInput(l.value, t.placeholder, `${t.label}: ${l.type === 'wifi' ? 'пароль' : 'номер или ссылка'}`, 300);
    if (['phone', 'whatsapp'].includes(l.type)) val.type = 'tel';
    if (l.type === 'email') val.type = 'email';
    val.addEventListener('input', () => { l.value = val.value; recheck(); changed(); });
    const lab = textInput(l.label, `Надпись: ${t.label}`, 'Надпись на кнопке', 40);
    lab.spellcheck = true;
    lab.addEventListener('input', () => { l.label = lab.value; changed(); });
    fields.append(val, lab);

    li.append(head, fields, check);
    list.append(li);
  });
}

function move(i, d) {
  const j = i + d;
  if (j < 0 || j >= profile.links.length) return;
  const [x] = profile.links.splice(i, 1);
  profile.links.splice(j, 0, x);
  renderLinks();
  changed();
}

function addLink(type) {
  if (profile.links.length >= MAX_LINKS) return setStatus(`Можно добавить до ${MAX_LINKS} кнопок.`, 'error');
  const id = uid();
  profile.links.push({ id, type, value: '', ssid: '', label: '', on: true });
  renderLinks(id);
  changed();
  const rows = $$('.cb-link-row');
  const last = rows[rows.length - 1];
  last.scrollIntoView({ behavior: 'smooth', block: 'center' });
  $('.cb-link-fields input', last).focus({ preventScroll: true });
}

/* ---------- адрес и график ---------- */

function timeInput(value, label, onChange) {
  const i = document.createElement('input');
  i.type = 'time';
  i.value = value;
  i.step = 300;
  i.setAttribute('aria-label', label);
  i.addEventListener('change', () => { if (/^\d\d:\d\d$/.test(i.value)) onChange(i.value); });
  return i;
}

function renderDays() {
  const box = $('#days');
  box.replaceChildren();
  profile.place.days.forEach((d, i) => {
    const row = el('div', 'cb-day' + (d.off ? ' is-off' : ''));
    const name = el('span', 'cb-day-name', DAYS[i]);
    name.title = DAYS_FULL[i];
    const open = timeInput(d.open, `${DAYS_FULL[i]}: открытие`, (v) => { d.open = v; changed(); });
    const close = timeInput(d.close, `${DAYS_FULL[i]}: закрытие`, (v) => { d.close = v; changed(); });
    const dash = el('span', 'cb-day-dash', '—');
    dash.setAttribute('aria-hidden', 'true');
    const offLabel = el('label', 'cb-check cb-day-off');
    const off = document.createElement('input');
    off.type = 'checkbox';
    off.checked = d.off;
    off.addEventListener('change', () => {
      d.off = off.checked;
      row.classList.toggle('is-off', d.off);
      open.disabled = close.disabled = d.off;
      changed();
    });
    open.disabled = close.disabled = d.off;
    offLabel.append(off, el('span', null, 'Выходной'));
    row.append(name, open, dash, close, offLabel);
    box.append(row);
  });
}

function copyMonday(upTo) {
  const m = profile.place.days[0];
  for (let i = 1; i <= upTo; i++) profile.place.days[i] = { ...m };
  renderDays();
  changed();
}

function syncPlace() {
  const p = profile.place;
  $('#place-body').classList.toggle('is-collapsed', !p.on);
  $('#days').hidden = $('#days-actions').hidden = p.allDay;
  const own = p.mapUrl.trim();
  if (own && !safeUrl(own)) return setHint('#place-map-hint', 'Проверьте ссылку: например https://2gis.kz/…', 'error');
  const route = mapUrl(profile);
  if (own) setHint('#place-map-hint', `«Маршрут» откроет: ${new URL(route).hostname.replace(/^www\./, '')}`, 'ok');
  else if (route) setHint('#place-map-hint', /\/search\//.test(route) ? 'Без ссылки «Маршрут» найдёт ваш адрес в 2GIS.' : '«Маршрут» откроет вашу точку из кнопки 2GIS.', 'ok');
  else setHint('#place-map-hint', 'Впишите адрес — появится кнопка «Маршрут».');
}

/* ---------- отзывы и обратная связь ---------- */

function syncReviews() {
  $('#reviews-body').classList.toggle('is-collapsed', !profile.reviews.on);
  const own = profile.reviews.url.trim();
  const url = reviewsUrl(profile);
  if (own && !safeUrl(own)) {
    setHint('#reviews-url-hint', 'Проверьте ссылку: она должна начинаться с https://2gis.kz/…', 'error');
  } else if (own) {
    setHint('#reviews-url-hint', /2gis\./i.test(url) ? 'Кнопка «Отправить» откроет эту страницу отзывов.' : 'Кнопка «Отправить» откроет эту ссылку. Убедитесь, что это страница отзывов.', 'ok');
  } else if (/\/tab\/reviews$/.test(url)) {
    setHint('#reviews-url-hint', 'Взяли из кнопки 2GIS: откроется вкладка отзывов вашей точки.', 'ok');
  } else if (url) {
    setHint('#reviews-url-hint', 'Кнопка 2GIS ведёт не на конкретную точку — вставьте сюда ссылку на отзывы, чтобы они открывались сразу.', 'error');
  } else {
    setHint('#reviews-url-hint', 'Без ссылки звёзды попадут только в статистику кабинета.');
  }

  $('#feedback-mode').classList.toggle('is-collapsed', !profile.feedback.on);
  const wa = profile.feedback.mode === 'whatsapp';
  $('#feedback-phone-field').hidden = !profile.feedback.on || !wa;
  $('#inbox-hint').textContent = wa && profile.feedback.on
    ? 'Сейчас сообщения приходят вам в WhatsApp. Чтобы получать их сюда, выберите «В кабинет» в разделе «Оценка».'
    : 'Сообщения из формы «Что-то пошло не так?» на вашей странице. Их видите только вы.';
}

const fmtDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

async function loadInbox() {
  const list = $('#inbox');
  if (!savedSlug) {
    list.replaceChildren(el('li', 'cb-inbox-empty', 'Сохраните страницу — сюда начнут приходить сообщения посетителей.'));
    setBadge(0);
    return;
  }
  let items;
  try {
    items = await store.listFeedback(savedSlug);
  } catch (e) {
    list.replaceChildren(el('li', 'cb-inbox-empty is-error', e.message));
    return;
  }
  setBadge(items.filter((m) => !m.is_read).length);
  if (!items.length) {
    list.replaceChildren(el('li', 'cb-inbox-empty', 'Пока сообщений нет. И это хорошо.'));
    return;
  }
  list.replaceChildren(...items.map(inboxItem));
}

function inboxItem(m) {
  const li = el('li', 'cb-inbox-item' + (m.is_read ? '' : ' is-unread'));
  const meta = el('div', 'cb-inbox-meta');
  if (!m.is_read) meta.append(el('b', 'cb-inbox-new', 'Новое'));
  meta.append(el('time', null, fmtDate.format(new Date(m.created_at))));
  if (m.rating) {
    const r = el('span', 'cb-inbox-stars', '★'.repeat(m.rating) + '☆'.repeat(5 - m.rating));
    r.setAttribute('aria-label', `Оценка ${m.rating} из 5`);
    meta.append(r);
  }
  const text = el('p', 'cb-inbox-text', m.message);
  li.append(meta, text);
  if (m.contact) {
    const c = el('p', 'cb-inbox-contact', 'Контакт: ');
    const d = phoneDigits(m.contact);
    if (d) {
      const a = el('a', null, formatPhone(d));
      a.href = `https://wa.me/${d}`;
      a.target = '_blank';
      a.rel = 'noopener';
      c.append(a);
    } else {
      c.append(m.contact);
    }
    li.append(c);
  }
  const actions = el('div', 'cb-inbox-actions');
  const read = el('button', 'cb-btn cb-btn--quiet', m.is_read ? 'Отметить новым' : 'Прочитано');
  read.type = 'button';
  read.addEventListener('click', async () => {
    try { await store.markRead(m.id, !m.is_read); loadInbox(); } catch (e) { setStatus(e.message, 'error'); }
  });
  const copy = el('button', 'cb-btn cb-btn--quiet', 'Копировать');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    await copyText([m.message, m.contact].filter(Boolean).join('\n'));
    copy.textContent = 'Скопировано';
    setTimeout(() => { copy.textContent = 'Копировать'; }, 1500);
  });
  const del = el('button', 'cb-btn cb-btn--quiet is-danger', 'Удалить');
  del.type = 'button';
  del.addEventListener('click', async () => {
    if (!confirm('Удалить это сообщение?')) return;
    try { await store.deleteFeedback(m.id); loadInbox(); } catch (e) { setStatus(e.message, 'error'); }
  });
  actions.append(read, copy, del);
  li.append(actions);
  return li;
}

function setBadge(n) {
  const b = $('#inbox-badge');
  b.hidden = !n;
  b.textContent = n > 99 ? '99+' : String(n);
  const item = pages.find((x) => x.id === pageId);
  if (item) item.unread = n;
}

async function loadStats() {
  const box = $('#stats');
  if (!savedSlug) { box.hidden = true; return; }
  let s;
  try { s = await store.ratingStats(savedSlug); } catch { box.hidden = true; return; }
  box.hidden = false;
  box.replaceChildren();
  if (!s.count) {
    box.append(el('p', 'cb-hint', 'Оценок пока нет. Здесь появится средняя оценка по всем, кто нажал «Отправить».'));
    return;
  }
  const head = el('div', 'cb-stats-head');
  head.append(el('b', 'cb-stats-avg', s.avg.toFixed(1).replace('.', ',')),
    el('span', 'cb-stats-stars', '★'.repeat(Math.round(s.avg)) + '☆'.repeat(5 - Math.round(s.avg))),
    el('span', 'cb-hint', `${s.count} ${plural(s.count, 'оценка', 'оценки', 'оценок')}`));
  box.append(head);
  for (let i = 4; i >= 0; i--) {
    const row = el('div', 'cb-stats-row');
    const bar = el('span', 'cb-stats-bar');
    const fill = el('i');
    fill.style.width = `${(s.dist[i] / s.count) * 100}%`;
    bar.append(fill);
    row.append(el('span', null, `${i + 1} ★`), bar, el('span', null, String(s.dist[i])));
    box.append(row);
  }
}

function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}

/* ---------- фото ---------- */

async function squareJpeg(file, size = 512) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('Не получилось открыть картинку. Попробуйте JPG или PNG.'));
      im.src = url;
    });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(size, s);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- QR ---------- */

async function loadQr() {
  if (qrLib) return qrLib;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = QR_LIB;
    s.onload = res;
    s.onerror = () => rej(new Error('QR library failed'));
    document.head.append(s);
  });
  qrLib = window.qrcode;
  return qrLib;
}

function qrMatrix(url) {
  const qr = qrLib(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const dark = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) dark.push([x, y]);
  return { n, dark };
}

async function updateQr(url) {
  const box = $('#qr-box');
  if (!url) { box.hidden = true; return; }
  try {
    await loadQr();
  } catch {
    box.hidden = true;
    return;
  }
  const { n, dark } = qrMatrix(url);
  const d = dark.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('');
  $('#qr').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="QR-код ссылки визитки"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#F6EAD9"/><path d="${d}" fill="#2A0910"/></svg>`;
  box.hidden = false;
}

function downloadQr() {
  const url = pageUrl();
  if (!qrLib || !SLUG_RE.test(slug)) return;
  const { n, dark } = qrMatrix(url);
  const scale = 16, pad = 4;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = (n + pad * 2) * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#2A0910';
  for (const [x, y] of dark) ctx.fillRect((x + pad) * scale, (y + pad) * scale, scale, scale);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `qr-${slug}.png`;
  a.click();
}

/* ---------- обработчики ---------- */

function bindEditor() {
  // Темы
  const themes = $('#themes');
  for (const [key, t] of Object.entries(THEMES)) {
    const label = el('label', 'cb-theme');
    const input = document.createElement('input');
    input.type = 'radio'; input.name = 'theme'; input.value = key;
    const chip = el('span', 'cb-theme-chip');
    chip.style.background = `linear-gradient(140deg, ${t.card1}, ${t.card2})`;
    if (t.light) chip.style.boxShadow = `inset 0 0 0 6px ${t.bg1}`;
    chip.innerHTML = `<svg viewBox="0 0 856 540" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 160 C 150 125 290 60 410 -10" stroke="${t.cardAccent || t.accent}"/><path d="M470 560 C 600 455 735 395 870 372" stroke="${t.cardAccent || t.accent}"/></svg>`;
    label.append(input, chip, el('span', null, t.name));
    input.addEventListener('change', () => { profile.theme = key; syncAccent(); changed(); });
    themes.append(label);
  }

  // Поля профиля
  for (const f of $$('[data-field]')) {
    f.addEventListener('input', () => {
      profile[f.dataset.field] = f.value;
      if (f.dataset.field === 'about') syncAbout();
      changed();
    });
  }

  $('#slug').addEventListener('input', (e) => {
    const clean = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (clean !== e.target.value) e.target.value = clean;
    slug = clean;
    syncSlug();
    changed();
  });

  // Оформление
  $('#accent').addEventListener('input', (e) => { profile.accent = e.target.value; $('#accent-reset').hidden = false; changed(); });
  $('#accent-reset').addEventListener('click', () => { profile.accent = ''; syncAccent(); changed(); });
  for (const name of ['font', 'buttons', 'shape']) {
    $$(`input[name="${name}"]`).forEach((r) => r.addEventListener('change', () => { profile[name] = r.value; changed(); }));
  }

  // Кнопки
  $('#add-type').append(...typeOptions('wifi'));
  $('#add-link').addEventListener('click', () => addLink($('#add-type').value));
  const quick = $('#quick-add');
  quick.append(el('span', 'cb-quick-label', 'Быстро добавить:'));
  for (const type of QUICK) {
    const b = el('button', 'cb-chip');
    b.type = 'button';
    const ico = el('span', 'cb-chip-ico');
    ico.innerHTML = ICONS[type];
    b.append(ico, LINK_TYPES[type].label);
    b.addEventListener('click', () => addLink(type));
    quick.append(b);
  }

  // Адрес и график
  $('#place-on').addEventListener('change', (e) => { profile.place.on = e.target.checked; syncPlace(); changed(); });
  $('#place-address').addEventListener('input', (e) => { profile.place.address = e.target.value; syncPlace(); changed(); });
  $('#place-map').addEventListener('input', (e) => { profile.place.mapUrl = e.target.value; syncPlace(); changed(); });
  $('#place-allday').addEventListener('change', (e) => { profile.place.allDay = e.target.checked; syncPlace(); changed(); });
  $('#place-note').addEventListener('input', (e) => { profile.place.note = e.target.value; changed(); });
  $('#days-weekdays').addEventListener('click', () => copyMonday(4));
  $('#days-all').addEventListener('click', () => copyMonday(6));

  // Оценка и обратная связь
  $('#reviews-on').addEventListener('change', (e) => { profile.reviews.on = e.target.checked; syncReviews(); changed(); });
  $('#reviews-title').addEventListener('input', (e) => { profile.reviews.title = e.target.value; changed(); });
  $('#reviews-url').addEventListener('input', (e) => { profile.reviews.url = e.target.value; syncReviews(); changed(); });
  $('#feedback-on').addEventListener('change', (e) => { profile.feedback.on = e.target.checked; syncReviews(); changed(); });
  $$('input[name="fb-mode"]').forEach((r) => r.addEventListener('change', () => {
    profile.feedback.mode = r.value;
    if (r.value === 'whatsapp' && !profile.feedback.phone) {
      const wa = profile.links.find((l) => l.type === 'whatsapp' && phoneDigits(l.value));
      if (wa) { profile.feedback.phone = formatPhone(wa.value); $('#feedback-phone').value = profile.feedback.phone; }
    }
    syncReviews();
    changed();
  }));
  $('#feedback-phone').addEventListener('input', (e) => { profile.feedback.phone = e.target.value; changed(); });

  // Мои визитки
  $('#pages-search').addEventListener('input', renderPages);
  $('#page-new').addEventListener('click', openNew);
  $('#back-to-pages').addEventListener('click', () => {
    if (dirty && !confirm('Есть несохранённые изменения. Выйти без сохранения?')) return;
    dirty = false;
    showPages(true);
  });

  // Доступ клиента
  $('#access-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = $('#access-email').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg('#access-msg', 'Впишите email клиента, например client@mail.kz.', 'error');
    giveAccess(email);
  });
  $('#access-take').addEventListener('click', () => {
    if (confirm(`Забрать доступ у ${pageOwnerEmail}? Клиент больше не сможет менять эту визитку. Сама визитка и ссылка останутся.`)) giveAccess('');
  });
  $('#page-delete').addEventListener('click', async () => {
    const name = profile.name || savedSlug;
    if (!confirm(`Удалить визитку «${name}»?\n\nСсылка ${pageUrl(savedSlug)} перестанет работать, сообщения и оценки удалятся. Отменить это нельзя.`)) return;
    try {
      await store.deletePage(pageId);
      dirty = false;
      pageId = null;
      showPages(true);
    } catch (e) {
      setMsg('#access-msg', e.message, 'error');
    }
  });

  // Входящие
  $('#inbox-refresh').addEventListener('click', () => { loadInbox(); loadStats(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (!$('#editor').hidden && savedSlug) { loadInbox(); loadStats(); }
    else if (!$('#pages').hidden) showPages(true);
  });

  // Если ссылка 2GIS поменялась — обновить подсказки
  $('#links').addEventListener('input', () => { syncReviews(); syncPlace(); });

  // Фото
  $('#avatar-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setMsg('#avatar-msg', 'Выберите картинку: JPG, PNG или WEBP.', 'error');
    setMsg('#avatar-msg', 'Загружаем фото…');
    try {
      const blob = await squareJpeg(file);
      profile.avatar = await store.uploadAvatar(blob);
      syncAvatar();
      setMsg('#avatar-msg', 'Фото загружено. Не забудьте сохранить страницу.', 'ok');
      changed();
    } catch (err) {
      setMsg('#avatar-msg', err.message, 'error');
    }
  });
  $('#avatar-remove').addEventListener('click', () => {
    profile.avatar = '';
    syncAvatar();
    setMsg('#avatar-msg', 'Без фото на карте будет значок NFC.');
    changed();
  });

  // Ссылка
  $('#copy-url').addEventListener('click', async () => {
    await copyText(pageUrl());
    const b = $('#copy-url');
    b.textContent = 'Скопировано';
    setTimeout(() => { b.textContent = 'Копировать'; }, 1600);
  });
  for (const a of [$('#page-url'), $('#open-url')]) {
    a.addEventListener('click', (e) => {
      if (!SLUG_RE.test(slug)) { e.preventDefault(); $('#slug').focus(); return; }
      if (dirty) setStatus('Это сохранённая версия. Нажмите «Сохранить», чтобы обновить страницу.', 'dirty');
    });
  }
  $('#qr-download').addEventListener('click', downloadQr);

  // Навигация по разделам: подсветка текущего
  const navLinks = $$('.cb-nav a');
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${en.target.id}`));
    }
  }, { rootMargin: '-30% 0px -60% 0px' });
  navLinks.forEach((a) => { const t = $(a.getAttribute('href')); if (t) io.observe(t); });

  // Сохранение
  $('#save').addEventListener('click', save);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !$('#editor').hidden) { e.preventDefault(); save(); }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // Предпросмотр на телефоне
  $('#preview-open').addEventListener('click', () => { document.body.classList.add('show-preview'); preview(true); });
  $('#preview-close').addEventListener('click', () => document.body.classList.remove('show-preview'));
}

async function save() {
  if (!SLUG_RE.test(slug)) {
    setStatus('Придумайте адрес страницы: латиница, цифры и дефис, от 3 символов.', 'error');
    $('#slug').focus();
    return;
  }
  if (!profile.name.trim()) {
    setStatus('Впишите имя или название — оно будет на карте.', 'error');
    $('[data-field="name"]').focus();
    return;
  }
  if (profile.feedback.on && profile.feedback.mode === 'whatsapp' && !phoneDigits(profile.feedback.phone)) {
    setStatus('Впишите номер WhatsApp для сообщений «Что-то пошло не так?».', 'error');
    $('#feedback-phone').focus();
    return;
  }
  const btn = $('#save');
  btn.disabled = true;
  setStatus('Сохраняем…');
  try {
    const data = normalizeProfile(profile);
    const res = await store.savePage({ id: pageId, slug, data, owner: pageId ? undefined : pageOwner });
    if (res.slugTaken) {
      setStatus(`Адрес «${slug}» уже занят. Придумайте другой.`, 'error');
      $('#slug').focus();
      return;
    }
    dirty = false;
    const first = !pageId;
    pageId = res.id;
    savedSlug = slug;
    setStatus('Сохранено. Страница по ссылке уже обновилась.', 'ok');
    if (first) { loadInbox(); loadStats(); syncAccess(); }
    store.listPages().then((list) => {
      pages = list;
      $('#back-to-pages').hidden = !(me?.admin || pages.length > 1);
    }).catch(() => {});
  } catch (e) {
    setStatus(e.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

init();

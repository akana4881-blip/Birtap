import { CONFIG } from './config.js';
import { createStore, SLUG_RE } from './store.js';
import { render, normalizeProfile, LINK_TYPES, THEMES, ICONS, NFC_SVG, buildHref, displayValue } from './profile.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const QR_LIB = new URL('./vendor/qrcode.js', import.meta.url).href;

const UI = {
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l16 16"/><path d="M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 3.9M6.3 7.6A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4-.9"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12M9 7V4.5h6V7"/></svg>',
};

const BLANK = () => normalizeProfile({
  name: '', subtitle: '', about: '', theme: 'bordo', newyear: true,
  links: [
    { id: uid(), type: 'whatsapp', value: '' },
    { id: uid(), type: 'instagram', value: '' },
    { id: uid(), type: '2gis', value: '' },
  ],
});

let store;
let slug = '';
let profile = BLANK();
let dirty = false;
let stopPreview = null;
let firstPreview = true;
let previewTimer = 0;
let authMode = 'signin';
let qrLib = null;

function uid() { return Math.random().toString(36).slice(2, 10); }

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
  if (store.demo) $('#demo-note').hidden = false;

  store.onAuth((event, session) => {
    if (event === 'PASSWORD_RECOVERY') showRecovery();
    else if (event === 'SIGNED_IN' && session && $('#editor').hidden && $('#recovery').hidden) openEditor(session);
    else if (event === 'SIGNED_OUT') showAuth();
  });

  bindAuth();
  bindEditor();

  try {
    const session = await store.session();
    if (session) await openEditor(session);
    else showAuth();
  } catch (e) {
    showAuth();
    setMsg('#auth-msg', e.message, 'error');
  }
}

function show(id) {
  for (const s of ['#auth', '#recovery', '#editor']) $(s).hidden = s !== id;
}

function setMsg(sel, text, kind) {
  const el = $(sel);
  el.textContent = text || '';
  el.classList.toggle('is-error', kind === 'error');
  el.classList.toggle('is-ok', kind === 'ok');
}

/* ---------- вход ---------- */

function showAuth() {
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
        await openEditor(session);
      } else {
        const res = await store.signUp(email, password);
        if (res.needsConfirm) {
          setMsg('#auth-msg', `Мы отправили письмо на ${email}. Откройте ссылку из письма — кабинет откроется сам.`, 'ok');
        } else {
          await openEditor(await store.session());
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
      await openEditor(await store.session());
    } catch (err) {
      setMsg('#recovery-msg', err.message, 'error');
    }
  });

  $('#signout').addEventListener('click', async () => {
    if (dirty && !confirm('Есть несохранённые изменения. Всё равно выйти?')) return;
    dirty = false;
    await store.signOut();
    showAuth();
  });
}

/* ---------- редактор ---------- */

async function openEditor(session) {
  show('#editor');
  $('#account').hidden = false;
  $('#account-email').textContent = session?.user?.email || '';
  $('#signout').hidden = store.demo;
  setStatus('Загружаем вашу страницу…');
  try {
    const mine = await store.loadMine();
    if (mine) {
      slug = mine.slug;
      profile = normalizeProfile(mine.data);
      setStatus('Все изменения сохранены.', 'ok');
    } else {
      const fromEmail = (session?.user?.email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
      slug = SLUG_RE.test(fromEmail) ? fromEmail : '';
      profile = BLANK();
      setStatus('Заполните страницу и нажмите «Сохранить».');
    }
  } catch (e) {
    setStatus(e.message, 'error');
  }
  dirty = false;
  fillForm();
  preview(true);
}

function fillForm() {
  $('#slug').value = slug;
  for (const el of $$('[data-field]')) el.value = profile[el.dataset.field] || '';
  $(`#themes input[value="${profile.theme}"]`).checked = true;
  $(`input[name="font"][value="${profile.font}"]`).checked = true;
  $('#newyear').checked = profile.newyear;
  syncAccent();
  syncAvatar();
  syncAbout();
  renderLinks();
  syncSlug();
}

function setStatus(text, kind) {
  const el = $('#status');
  el.textContent = text;
  el.className = 'cb-status' + (kind ? ` is-${kind}` : '');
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
  const p = document.createElement('p');
  p.className = 'cb-link-check';
  const v = l.value.trim();
  if (!v) {
    p.textContent = 'Пустая кнопка не показывается на странице.';
  } else if (buildHref(l.type, v)) {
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

function renderLinks(newId) {
  const list = $('#links');
  list.replaceChildren();
  profile.links.forEach((l, i) => {
    const li = document.createElement('li');
    li.className = 'cb-link-row' + (l.on ? '' : ' is-off') + (l.id === newId ? ' is-new' : '');

    const head = document.createElement('div');
    head.className = 'cb-link-head';
    const ico = document.createElement('span');
    ico.className = 'cb-link-ico';
    ico.innerHTML = ICONS[l.type] || ICONS.link;
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Тип кнопки');
    sel.append(...typeOptions(l.type));
    sel.addEventListener('change', () => { l.type = sel.value; renderLinks(); changed(); });
    head.append(ico, sel,
      iconBtn(l.on ? UI.eye : UI.eyeOff, l.on ? 'Скрыть кнопку' : 'Показать кнопку', () => { l.on = !l.on; renderLinks(); changed(); }),
      iconBtn(UI.up, 'Выше', () => move(i, -1)),
      iconBtn(UI.down, 'Ниже', () => move(i, 1)),
      iconBtn(UI.trash, 'Удалить кнопку', () => {
        profile.links.splice(i, 1); renderLinks(); changed();
      }, 'is-danger'),
    );
    head.children[3].disabled = i === 0;
    head.children[4].disabled = i === profile.links.length - 1;

    const fields = document.createElement('div');
    fields.className = 'cb-link-fields';
    const val = document.createElement('input');
    val.type = ['phone', 'whatsapp'].includes(l.type) ? 'tel' : l.type === 'email' ? 'email' : 'text';
    val.value = l.value;
    val.placeholder = LINK_TYPES[l.type].placeholder;
    val.setAttribute('aria-label', `${LINK_TYPES[l.type].label}: номер или ссылка`);
    val.autocomplete = 'off';
    val.spellcheck = false;
    const lab = document.createElement('input');
    lab.type = 'text';
    lab.value = l.label;
    lab.maxLength = 40;
    lab.placeholder = `Надпись: ${LINK_TYPES[l.type].label}`;
    lab.setAttribute('aria-label', 'Надпись на кнопке');
    fields.append(val, lab);

    let check = checkLine(l);
    val.addEventListener('input', () => {
      l.value = val.value;
      const next = checkLine(l);
      check.replaceWith(next); check = next;
      changed();
    });
    lab.addEventListener('input', () => { l.label = lab.value; changed(); });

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
    const label = document.createElement('label');
    label.className = 'cb-theme';
    const input = document.createElement('input');
    input.type = 'radio'; input.name = 'theme'; input.value = key;
    const chip = document.createElement('span');
    chip.className = 'cb-theme-chip';
    chip.style.background = `linear-gradient(140deg, ${t.card1}, ${t.card2})`;
    if (t.light) chip.style.boxShadow = `inset 0 0 0 6px ${t.bg1}`;
    chip.innerHTML = `<svg viewBox="0 0 856 540" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 160 C 150 125 290 60 410 -10" stroke="${t.cardAccent || t.accent}"/><path d="M470 560 C 600 455 735 395 870 372" stroke="${t.cardAccent || t.accent}"/></svg>`;
    const name = document.createElement('span');
    name.textContent = t.name;
    label.append(input, chip, name);
    input.addEventListener('change', () => { profile.theme = key; syncAccent(); changed(); });
    themes.append(label);
  }

  // Поля профиля
  for (const el of $$('[data-field]')) {
    el.addEventListener('input', () => {
      profile[el.dataset.field] = el.value;
      if (el.dataset.field === 'about') syncAbout();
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

  $('#accent').addEventListener('input', (e) => { profile.accent = e.target.value; $('#accent-reset').hidden = false; changed(); });
  $('#accent-reset').addEventListener('click', () => { profile.accent = ''; syncAccent(); changed(); });
  $$('input[name="font"]').forEach((r) => r.addEventListener('change', () => { profile.font = r.value; changed(); }));
  $('#newyear').addEventListener('change', (e) => { profile.newyear = e.target.checked; changed(); });

  // Кнопки
  $('#add-type').append(...typeOptions('telegram'));
  $('#add-link').addEventListener('click', () => {
    if (profile.links.length >= 20) return setStatus('Можно добавить до 20 кнопок.', 'error');
    const id = uid();
    profile.links.push({ id, type: $('#add-type').value, value: '', label: '', on: true });
    renderLinks(id);
    changed();
    const rows = $$('.cb-link-row');
    const last = rows[rows.length - 1];
    last.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('.cb-link-fields input', last).focus({ preventScroll: true });
  });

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
    const url = pageUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const t = document.createElement('textarea');
      t.value = url; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
    }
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
  const btn = $('#save');
  btn.disabled = true;
  setStatus('Сохраняем…');
  try {
    const data = normalizeProfile(profile);
    const res = await store.saveMine(slug, data);
    if (res.slugTaken) {
      setStatus(`Адрес «${slug}» уже занят. Придумайте другой.`, 'error');
      $('#slug').focus();
      return;
    }
    dirty = false;
    setStatus('Сохранено. Страница по ссылке уже обновилась.', 'ok');
  } catch (e) {
    setStatus(e.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

init();

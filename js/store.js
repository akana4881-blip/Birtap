// Где хранятся визитки клиентов.
// С ключами Supabase в config.js — в базе (вход по email и паролю).
// Без ключей — демо-режим: данные только в localStorage этого браузера.

import { CONFIG, isConfigured } from './config.js';

const DEMO_PAGES = 'birtap:demo-pages';
const DEMO_OLD = 'birtap:demo-profile';
const DEMO_FEEDBACK = 'birtap:demo-feedback';
const DEMO_RATINGS = 'birtap:demo-ratings';
const DEMO_STATS = 'birtap:demo-stats';
const SUPABASE_LIB = new URL('./vendor/supabase.js', import.meta.url).href;

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;

/** Публичная страница: лёгкий запрос без загрузки библиотеки Supabase. */
export async function fetchPublicProfile(slug) {
  if (!SLUG_RE.test(slug)) return null;
  if (!isConfigured()) {
    const page = demoPages().find((p) => p.slug === slug);
    return page ? page.data : null;
  }
  const url = `${apiBase()}/profiles?slug=eq.${encodeURIComponent(slug)}&select=data`;
  const res = await fetch(url, { headers: { apikey: CONFIG.SUPABASE_ANON_KEY } });
  if (!res.ok) throw new Error(`Supabase ответил ${res.status}`);
  const rows = await res.json();
  return rows[0] ? rows[0].data : null;
}

// Публичным запросам хватает заголовка apikey: так работают и старые ключи anon (eyJ…), и новые publishable (sb_publishable_…).
const apiBase = () => CONFIG.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1';
const anonHeaders = () => ({
  apikey: CONFIG.SUPABASE_ANON_KEY,
  'Content-Type': 'application/json',
  Prefer: 'return=minimal',
});

const codeError = (code, message) => Object.assign(new Error(message), { code });

/** «Что-то пошло не так»: сообщение владельцу визитки. Видит его только владелец, в кабинете.
 *  Ошибки с кодом (offline, too_many, failed) страница показывает на языке посетителя. */
export async function sendFeedback(slug, { message, contact, rating }) {
  const row = {
    page_slug: slug,
    message: String(message || '').slice(0, 2000),
    contact: String(contact || '').slice(0, 120) || null,
    rating: rating >= 1 && rating <= 5 ? rating : null,
  };
  if (!isConfigured()) {
    const list = readList(DEMO_FEEDBACK);
    list.unshift({ id: `d${Date.now()}`, ...row, is_read: false, created_at: new Date().toISOString() });
    writeList(DEMO_FEEDBACK, list.slice(0, 300));
    return;
  }
  let res;
  try {
    res = await fetch(`${apiBase()}/feedback`, { method: 'POST', headers: anonHeaders(), body: JSON.stringify(row) });
  } catch {
    throw codeError('offline', 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (/too_many/.test(text)) throw codeError('too_many', 'Слишком много сообщений подряд. Попробуйте через несколько минут.');
    throw codeError('failed', 'Не получилось отправить. Попробуйте ещё раз.');
  }
}

/** Оценка звёздами: для статистики в кабинете. Ошибки не мешают посетителю. */
export function sendRating(slug, stars) {
  if (!(stars >= 1 && stars <= 5)) return;
  if (!isConfigured()) {
    const list = readList(DEMO_RATINGS);
    list.unshift({ page_slug: slug, stars, created_at: new Date().toISOString() });
    writeList(DEMO_RATINGS, list.slice(0, 1000));
    return;
  }
  fetch(`${apiBase()}/ratings`, {
    method: 'POST', headers: anonHeaders(),
    body: JSON.stringify({ page_slug: slug, stars }),
  }).catch(() => {});
}

/* ---------- статистика ---------- */

const TARGET_RE = /^[a-z0-9_-]{0,24}$/;

/** Дата по времени Алматы: '2026-12-08'. */
export function almatyDay(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  } catch {
    return new Date(date.getTime() + 5 * 3600e3).toISOString().slice(0, 10);
  }
}
export function shiftDay(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Посетитель открыл визитку (kind 'view') или нажал кнопку ('click', target — тип кнопки). Ошибки не мешают посетителю. */
export function trackEvent(slug, kind, target = '') {
  if (!SLUG_RE.test(slug) || !['view', 'click'].includes(kind) || !TARGET_RE.test(target)) return;
  if (!isConfigured()) {
    const day = almatyDay();
    const t = kind === 'view' ? '' : target;
    const rows = readList(DEMO_STATS);
    const row = rows.find((r) => r.page_slug === slug && r.day === day && r.kind === kind && r.target === t);
    if (row) row.hits += 1;
    else rows.push({ page_slug: slug, day, kind, target: t, hits: 1 });
    writeList(DEMO_STATS, rows.slice(-5000));
    return;
  }
  fetch(`${apiBase()}/rpc/track_event`, {
    method: 'POST',
    headers: { apikey: CONFIG.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_slug: slug, p_kind: kind, p_target: target }),
  }).catch(() => {});
}

/** Счётчики → цифры для кабинета: по дням за 30 дней, сегодня / 7 / 30 дней, всего, нажатия по кнопкам. */
export function summarizeStats(views, clicks, today = almatyDay()) {
  const byDay = new Map();
  let total = 0;
  for (const r of views) {
    const n = Number(r.hits) || 0;
    byDay.set(r.day, (byDay.get(r.day) || 0) + n);
    total += n;
  }
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const day = shiftDay(today, -i);
    days.push({ day, views: byDay.get(day) || 0 });
  }
  const last = (n) => days.slice(-n).reduce((a, x) => a + x.views, 0);
  const byTarget = new Map();
  for (const r of clicks) byTarget.set(r.target, (byTarget.get(r.target) || 0) + (Number(r.hits) || 0));
  const list = [...byTarget].map(([target, hits]) => ({ target, hits })).filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits);
  return { days, today: last(1), week: last(7), month: last(30), total, clicks: list };
}

function demoStats(slug) {
  const today = almatyDay();
  const from = shiftDay(today, -29);
  const rows = readList(DEMO_STATS).filter((r) => r.page_slug === slug);
  return summarizeStats(rows.filter((r) => r.kind === 'view'), rows.filter((r) => r.kind === 'click' && r.day >= from), today);
}

function readList(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
function writeList(key, list) { localStorage.setItem(key, JSON.stringify(list)); }

/** Визитки демо-режима (с переносом из старого формата, где визитка была одна). */
function demoPages() {
  let pages = readList(DEMO_PAGES);
  if (!pages.length) {
    try {
      const old = JSON.parse(localStorage.getItem(DEMO_OLD) || 'null');
      if (old && old.slug) {
        pages = [{ id: 'demo-1', owner: 'demo', slug: old.slug, data: old.data, updated_at: new Date().toISOString() }];
        writeList(DEMO_PAGES, pages);
        localStorage.removeItem(DEMO_OLD);
      }
    } catch { /* пусто */ }
  }
  return pages;
}

export function summarize(rows) {
  const dist = [0, 0, 0, 0, 0];
  for (const r of rows) if (r.stars >= 1 && r.stars <= 5) dist[r.stars - 1]++;
  const count = dist.reduce((a, b) => a + b, 0);
  const avg = count ? dist.reduce((a, n, i) => a + n * (i + 1), 0) / count : 0;
  return { count, avg, dist };
}

function loadScript(src) {
  if (document.querySelector(`script[src="${src}"]`)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = () => reject(new Error('Не удалось загрузить библиотеку Supabase.'));
    document.head.append(el);
  });
}

/** Хранилище для кабинета. */
export async function createStore() {
  return isConfigured() ? supabaseStore() : demoStore();
}

/*
 * Общий вид хранилища:
 *   me()                 → { id, email, admin }
 *   listPages()          → [{ id, slug, name, updated_at, owner_email, unread }]
 *   loadPage(id)         → { id, slug, data, owner }
 *   savePage(page)       → { id } | { slugTaken: true }      page: { id?, slug, data, owner? }
 *   deletePage(id), assignPage(id, email) → 'ok' | 'no_user' | 'unassigned'
 *   listFeedback(slug), markRead(id, read), deleteFeedback(id), ratingStats(slug), pageStats(slug)
 */

function demoStore() {
  const user = { id: 'demo', email: 'демо-режим' };
  const unreadOf = (slug) => readList(DEMO_FEEDBACK).filter((f) => f.page_slug === slug && !f.is_read).length;
  return {
    demo: true,
    async session() { return { user }; },
    onAuth() {},
    async signIn() { return { user }; },
    async signUp() { return { user, needsConfirm: false }; },
    async resetPassword() { return {}; },
    async updatePassword() { return {}; },
    async signOut() {},
    async me() { return { id: user.id, email: user.email, admin: true }; },
    async listPages() {
      return demoPages()
        .slice()
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
        .map((p) => ({ id: p.id, slug: p.slug, name: p.data?.name || '', updated_at: p.updated_at, owner_email: p.owner_email || '', unread: unreadOf(p.slug), views_30: demoStats(p.slug).month }));
    },
    async loadPage(id) {
      const p = demoPages().find((x) => x.id === id);
      return p ? { id: p.id, slug: p.slug, data: p.data, owner: p.owner || null, owner_email: p.owner_email || '' } : null;
    },
    async savePage(page) {
      const pages = demoPages();
      if (pages.some((p) => p.slug === page.slug && p.id !== page.id)) return { slugTaken: true };
      const now = new Date().toISOString();
      const i = pages.findIndex((p) => p.id === page.id);
      if (i >= 0) {
        const oldSlug = pages[i].slug;
        pages[i] = { ...pages[i], slug: page.slug, data: page.data, updated_at: now };
        if (oldSlug !== page.slug) {
          writeList(DEMO_FEEDBACK, readList(DEMO_FEEDBACK).map((f) => (f.page_slug === oldSlug ? { ...f, page_slug: page.slug } : f)));
          writeList(DEMO_RATINGS, readList(DEMO_RATINGS).map((r) => (r.page_slug === oldSlug ? { ...r, page_slug: page.slug } : r)));
          writeList(DEMO_STATS, readList(DEMO_STATS).map((r) => (r.page_slug === oldSlug ? { ...r, page_slug: page.slug } : r)));
        }
        writeList(DEMO_PAGES, pages);
        return { id: page.id };
      }
      const id = `demo-${Date.now().toString(36)}`;
      pages.push({ id, owner: page.owner === undefined ? 'demo' : page.owner, slug: page.slug, data: page.data, updated_at: now });
      writeList(DEMO_PAGES, pages);
      return { id };
    },
    async deletePage(id) {
      const pages = demoPages();
      const p = pages.find((x) => x.id === id);
      writeList(DEMO_PAGES, pages.filter((x) => x.id !== id));
      if (p) {
        writeList(DEMO_FEEDBACK, readList(DEMO_FEEDBACK).filter((f) => f.page_slug !== p.slug));
        writeList(DEMO_RATINGS, readList(DEMO_RATINGS).filter((r) => r.page_slug !== p.slug));
        writeList(DEMO_STATS, readList(DEMO_STATS).filter((r) => r.page_slug !== p.slug));
      }
    },
    async assignPage(id, email) {
      const pages = demoPages().map((p) => (p.id === id ? { ...p, owner_email: String(email || '').trim() } : p));
      writeList(DEMO_PAGES, pages);
      return String(email || '').trim() ? 'ok' : 'unassigned';
    },
    async listFeedback(slug) {
      return readList(DEMO_FEEDBACK).filter((f) => f.page_slug === slug);
    },
    async markRead(id, read = true) {
      writeList(DEMO_FEEDBACK, readList(DEMO_FEEDBACK).map((f) => (f.id === id ? { ...f, is_read: read } : f)));
    },
    async deleteFeedback(id) {
      writeList(DEMO_FEEDBACK, readList(DEMO_FEEDBACK).filter((f) => f.id !== id));
    },
    async ratingStats(slug) {
      return summarize(readList(DEMO_RATINGS).filter((r) => r.page_slug === slug));
    },
    async pageStats(slug) {
      return demoStats(slug);
    },
    async uploadAvatar(blob) {
      return await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(new Error('Не удалось прочитать файл'));
        r.readAsDataURL(blob);
      });
    },
  };
}

async function supabaseStore() {
  await loadScript(SUPABASE_LIB);
  const { createClient } = window.supabase;
  const sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  const fail = (error) => { if (error) throw new Error(ruError(error)); };
  const uid = async () => {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new Error('Войдите в кабинет заново.');
    return data.session.user;
  };
  let adminCache = null;

  return {
    demo: false,
    async session() {
      const { data, error } = await sb.auth.getSession();
      fail(error);
      return data.session;
    },
    onAuth(cb) { sb.auth.onAuthStateChange((event, session) => { adminCache = null; cb(event, session); }); },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      fail(error);
      return data.session;
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({
        email, password, options: { emailRedirectTo: location.href.split('#')[0] },
      });
      fail(error);
      return { user: data.user, needsConfirm: !data.session };
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
      fail(error);
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      fail(error);
    },
    async signOut() { adminCache = null; await sb.auth.signOut(); },

    async me() {
      const user = await uid();
      if (adminCache === null) {
        const { data, error } = await sb.rpc('is_admin');
        adminCache = !error && data === true;
      }
      return { id: user.id, email: user.email, admin: adminCache };
    },
    async listPages() {
      const me = await this.me();
      if (me.admin) {
        const { data, error } = await sb.rpc('admin_pages');
        fail(error);
        return (data || []).map((p) => ({ ...p, name: p.name || '', owner_email: p.owner_email || '', unread: Number(p.unread) || 0, views_30: p.views_30 == null ? null : Number(p.views_30) }));
      }
      const { data, error } = await sb.from('profiles').select('id,slug,data,updated_at').eq('owner', me.id).order('updated_at', { ascending: false });
      fail(error);
      const unread = {};
      const { data: fb } = await sb.from('feedback').select('page_slug').eq('is_read', false).limit(1000);
      for (const f of fb || []) unread[f.page_slug] = (unread[f.page_slug] || 0) + 1;
      return (data || []).map((p) => ({ id: p.id, slug: p.slug, name: p.data?.name || '', updated_at: p.updated_at, owner_email: me.email, unread: unread[p.slug] || 0 }));
    },
    async loadPage(id) {
      const { data, error } = await sb.from('profiles').select('id,slug,data,owner').eq('id', id).maybeSingle();
      fail(error);
      return data;
    },
    async savePage(page) {
      const user = await uid();
      const now = new Date().toISOString();
      if (page.id) {
        const { data, error } = await sb.from('profiles')
          .update({ slug: page.slug, data: page.data, updated_at: now })
          .eq('id', page.id).select('id');
        if (error && error.code === '23505') return { slugTaken: true };
        fail(error);
        if (!data || !data.length) throw new Error('Нет прав менять эту визитку. Войдите под аккаунтом её владельца.');
        return { id: page.id };
      }
      const { data, error } = await sb.from('profiles')
        .insert({ slug: page.slug, data: page.data, owner: page.owner === undefined ? user.id : page.owner, updated_at: now })
        .select('id').single();
      if (error && error.code === '23505') return { slugTaken: true };
      fail(error);
      return { id: data.id };
    },
    async deletePage(id) {
      const { error } = await sb.from('profiles').delete().eq('id', id);
      fail(error);
    },
    async assignPage(id, email) {
      const { data, error } = await sb.rpc('admin_assign_page', { page_id: id, client_email: email || '' });
      fail(error);
      return data;
    },
    async listFeedback(slug) {
      const { data, error } = await sb.from('feedback')
        .select('id,message,contact,rating,is_read,created_at')
        .eq('page_slug', slug)
        .order('created_at', { ascending: false })
        .limit(200);
      fail(error);
      return data || [];
    },
    async markRead(id, read = true) {
      const { error } = await sb.from('feedback').update({ is_read: read }).eq('id', id);
      fail(error);
    },
    async deleteFeedback(id) {
      const { error } = await sb.from('feedback').delete().eq('id', id);
      fail(error);
    },
    async ratingStats(slug) {
      const { data, error } = await sb.from('ratings').select('stars').eq('page_slug', slug).order('created_at', { ascending: false }).limit(5000);
      fail(error);
      return summarize(data || []);
    },
    async pageStats(slug) {
      const today = almatyDay();
      const [v, c] = await Promise.all([
        sb.from('page_stats').select('day,hits').eq('page_slug', slug).eq('kind', 'view').order('day', { ascending: false }).limit(1000),
        sb.from('page_stats').select('target,hits').eq('page_slug', slug).eq('kind', 'click').gte('day', shiftDay(today, -29)).limit(1000),
      ]);
      fail(v.error);
      fail(c.error);
      return summarizeStats(v.data || [], c.data || [], today);
    },
    async uploadAvatar(blob) {
      const user = await uid();
      const path = `${user.id}/avatar-${Date.now()}.jpg`;
      const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      fail(error);
      return sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
    },
  };
}

function ruError(error) {
  const m = String(error.message || error);
  if (/Invalid login credentials/i.test(m)) return 'Неверный email или пароль.';
  if (/Email not confirmed/i.test(m)) return 'Подтвердите email: откройте ссылку из письма.';
  if (/User already registered/i.test(m)) return 'Этот email уже зарегистрирован. Войдите.';
  if (/Password should be at least/i.test(m)) return 'Пароль должен быть не короче 6 символов.';
  if (/email_address_not_authorized|not authorized/i.test(m)) return 'Письмо на этот email отправить нельзя. В Supabase выключите Confirm email (Authentication → Sign In / Providers → Email).';
  if (/rate limit/i.test(m)) return 'Слишком много попыток. Подождите минуту.';
  if (/not_admin/i.test(m)) return 'Это может только администратор.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Нет связи с сервером. Проверьте интернет.';
  if (/relation .*(feedback|ratings|admins|page_stats).* does not exist|Could not find the (table|function)|column .*owner.* does not exist/i.test(m)) {
    return 'База устарела: запустите заново supabase/schema.sql в Supabase (SQL Editor → Run).';
  }
  return m;
}

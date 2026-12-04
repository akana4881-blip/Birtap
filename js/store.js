// Где хранятся страницы клиентов.
// С ключами Supabase в config.js — в базе (вход по email и паролю).
// Без ключей — демо-режим: данные только в localStorage этого браузера.

import { CONFIG, isConfigured } from './config.js';

const DEMO_KEY = 'birtap:demo-profile';
const DEMO_FEEDBACK = 'birtap:demo-feedback';
const DEMO_RATINGS = 'birtap:demo-ratings';
const SUPABASE_LIB = new URL('./vendor/supabase.js', import.meta.url).href;

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;

/** Публичная страница: лёгкий запрос без загрузки библиотеки Supabase. */
export async function fetchPublicProfile(slug) {
  if (!SLUG_RE.test(slug)) return null;
  if (!isConfigured()) {
    const saved = readDemo();
    return saved && saved.slug === slug ? saved.data : null;
  }
  const url = `${CONFIG.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/profiles?slug=eq.${encodeURIComponent(slug)}&select=data`;
  const res = await fetch(url, {
    headers: { apikey: CONFIG.SUPABASE_ANON_KEY },
  });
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

/** «Что-то пошло не так»: сообщение владельцу страницы. Видит его только владелец, в кабинете. */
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
    localStorage.setItem(DEMO_FEEDBACK, JSON.stringify(list.slice(0, 200)));
    return;
  }
  let res;
  try {
    res = await fetch(`${apiBase()}/feedback`, { method: 'POST', headers: anonHeaders(), body: JSON.stringify(row) });
  } catch {
    throw new Error('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (/too_many/.test(text)) throw new Error('Слишком много сообщений подряд. Попробуйте через несколько минут.');
    throw new Error('Не получилось отправить. Попробуйте ещё раз.');
  }
}

/** Оценка звёздами: для статистики в кабинете. Ошибки не мешают посетителю. */
export function sendRating(slug, stars) {
  if (!(stars >= 1 && stars <= 5)) return;
  if (!isConfigured()) {
    const list = readList(DEMO_RATINGS);
    list.unshift({ page_slug: slug, stars, created_at: new Date().toISOString() });
    localStorage.setItem(DEMO_RATINGS, JSON.stringify(list.slice(0, 500)));
    return;
  }
  fetch(`${apiBase()}/ratings`, {
    method: 'POST', headers: anonHeaders(), keepalive: true,
    body: JSON.stringify({ page_slug: slug, stars }),
  }).catch(() => {});
}

function readList(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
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

function readDemo() {
  try { return JSON.parse(localStorage.getItem(DEMO_KEY) || 'null'); } catch { return null; }
}

/** Хранилище для кабинета. */
export async function createStore() {
  return isConfigured() ? supabaseStore() : demoStore();
}

function demoStore() {
  const user = { id: 'demo', email: 'демо-режим' };
  return {
    demo: true,
    async session() { return { user }; },
    onAuth() {},
    async signIn() { return { user }; },
    async signUp() { return { user, needsConfirm: false }; },
    async resetPassword() { return {}; },
    async updatePassword() { return {}; },
    async signOut() {},
    async loadMine() { return readDemo(); },
    async saveMine(slug, data) {
      localStorage.setItem(DEMO_KEY, JSON.stringify({ slug, data }));
      return {};
    },
    async listFeedback() {
      const mine = readDemo();
      return readList(DEMO_FEEDBACK).filter((f) => !mine || f.page_slug === mine.slug);
    },
    async markRead(id, read = true) {
      const list = readList(DEMO_FEEDBACK).map((f) => (f.id === id ? { ...f, is_read: read } : f));
      localStorage.setItem(DEMO_FEEDBACK, JSON.stringify(list));
    },
    async deleteFeedback(id) {
      localStorage.setItem(DEMO_FEEDBACK, JSON.stringify(readList(DEMO_FEEDBACK).filter((f) => f.id !== id)));
    },
    async ratingStats() {
      const mine = readDemo();
      return summarize(readList(DEMO_RATINGS).filter((r) => !mine || r.page_slug === mine.slug));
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

  return {
    demo: false,
    async session() {
      const { data, error } = await sb.auth.getSession();
      fail(error);
      return data.session;
    },
    onAuth(cb) { sb.auth.onAuthStateChange((event, session) => cb(event, session)); },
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
    async signOut() { await sb.auth.signOut(); },
    async loadMine() {
      const { data: s } = await sb.auth.getSession();
      if (!s.session) return null;
      const { data, error } = await sb.from('profiles').select('slug,data').eq('id', s.session.user.id).maybeSingle();
      fail(error);
      return data;
    },
    async saveMine(slug, payload) {
      const { data: s } = await sb.auth.getSession();
      if (!s.session) throw new Error('Войдите в кабинет заново.');
      const { error } = await sb.from('profiles').upsert({
        id: s.session.user.id, slug, data: payload, updated_at: new Date().toISOString(),
      });
      if (error && error.code === '23505') return { slugTaken: true };
      fail(error);
      return {};
    },
    async listFeedback() {
      const { data, error } = await sb.from('feedback')
        .select('id,message,contact,rating,is_read,created_at')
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
    async ratingStats() {
      const { data, error } = await sb.from('ratings').select('stars').order('created_at', { ascending: false }).limit(5000);
      fail(error);
      return summarize(data || []);
    },
    async uploadAvatar(blob) {
      const { data: s } = await sb.auth.getSession();
      const path = `${s.session.user.id}/avatar-${Date.now()}.jpg`;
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
  if (/rate limit/i.test(m)) return 'Слишком много попыток. Подождите минуту.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Нет связи с сервером. Проверьте интернет.';
  if (/relation .*(feedback|ratings).* does not exist|Could not find the table/i.test(m)) return 'В базе нет таблиц для отзывов: запустите заново supabase/schema.sql (шаг 1 в README).';
  return m;
}

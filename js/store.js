// Где хранятся страницы клиентов.
// С ключами Supabase в config.js — в базе (вход по email и паролю).
// Без ключей — демо-режим: данные только в localStorage этого браузера.

import { CONFIG, isConfigured } from './config.js';

const DEMO_KEY = 'birtap:demo-profile';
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
    headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${CONFIG.SUPABASE_ANON_KEY}` },
  });
  if (!res.ok) throw new Error(`Supabase ответил ${res.status}`);
  const rows = await res.json();
  return rows[0] ? rows[0].data : null;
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
  return m;
}

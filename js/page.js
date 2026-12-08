import { CONFIG } from './config.js';
import { render, normalizeProfile, phoneDigits, openExternal } from './profile.js';
import { fetchPublicProfile, sendFeedback, sendRating, trackEvent } from './store.js';
import { LANGS } from './i18n.js';

const root = document.getElementById('page');
const params = new URLSearchParams(location.search);
const slug = (params.get('u') || params.get('id') || CONFIG.DEFAULT_SLUG || '').trim().toLowerCase();
const LANG_KEY = 'birtap:lang';

const opts = {
  sellerPhone: CONFIG.SELLER_PHONE,
  sellerBrand: CONFIG.SELLER_BRAND,
  cabinetUrl: 'cabinet.html',
  pageUrl: location.href,
};

const storage = (area) => { try { return window[area]; } catch { return null; } };

/** Язык: ?lang=kk в ссылке → выбор посетителя → язык телефона → язык по умолчанию из кабинета. */
function pickLang(prof) {
  const fromUrl = params.get('lang');
  if (LANGS.includes(fromUrl)) return fromUrl;
  if (!prof.lang.on) return prof.lang.default;
  const saved = storage('localStorage')?.getItem(LANG_KEY);
  if (LANGS.includes(saved)) return saved;
  const phone = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
  if (phone.some((l) => /^kk\b/i.test(l))) return 'kk';
  return prof.lang.default;
}

/** Телефон, где вошли в кабинет (владелец визитки или вы): его открытия и нажатия не считаем. */
function isOwnerDevice() {
  try {
    const ls = storage('localStorage');
    if (!ls) return false;
    for (let i = 0; i < ls.length; i++) if (/^sb-.+-auth-token$/.test(ls.key(i) || '')) return true;
  } catch { /* нет доступа к хранилищу */ }
  return false;
}

/** Каждое открытие и каждая кнопка считаются один раз за визит. */
function tracker(pageSlug) {
  if (!pageSlug || isOwnerDevice()) return () => {};
  const done = new Set();
  return (kind, target = '') => {
    const key = `${kind}:${target}`;
    if (done.has(key)) return;
    done.add(key);
    if (kind === 'view') {
      const ss = storage('sessionStorage');
      const seen = `birtap:seen:${pageSlug}`;
      try {
        if (ss?.getItem(seen)) return;
        ss?.setItem(seen, '1');
      } catch { /* приватный режим */ }
    }
    trackEvent(pageSlug, kind, target);
  };
}

/** Куда уходят оценки и сообщения «Что-то пошло не так». */
function feedbackOptions(prof, pageSlug) {
  const fbPhone = phoneDigits(prof.feedback.phone) || (pageSlug ? '' : phoneDigits(CONFIG.SELLER_PHONE));
  const out = {};
  if (pageSlug) out.onRate = (stars) => sendRating(pageSlug, stars);

  if (prof.feedback.mode === 'whatsapp' || !pageSlug) {
    if (!fbPhone) return out;
    out.feedbackVia = 'whatsapp';
    out.onFeedback = ({ message, contact, rating }) => {
      // Сообщение читает владелец — оно всегда по-русски.
      const lines = [
        `Сообщение со страницы «${prof.name || 'NFC-визитка'}» (что-то пошло не так):`,
        message,
        rating ? `Оценка: ${rating} из 5` : '',
        contact ? `Контакт: ${contact}` : '',
      ].filter(Boolean);
      openExternal(`https://wa.me/${fbPhone}?text=${encodeURIComponent(lines.join('\n'))}`);
    };
    return out;
  }
  out.feedbackVia = 'db';
  out.onFeedback = (payload) => sendFeedback(pageSlug, payload);
  return out;
}

function show(profile, extra, lang, animate) {
  render(profile, root, {
    ...opts,
    ...extra,
    lang,
    animate,
    onLang: (next) => {
      try { storage('localStorage')?.setItem(LANG_KEY, next); } catch { /* приватный режим */ }
      show(profile, extra, next, false);
    },
  });
  document.documentElement.lang = lang;
}

async function main() {
  let profile = null;
  let pageSlug = '';
  if (slug) {
    try {
      profile = await fetchPublicProfile(slug);
      if (profile) pageSlug = slug;
    } catch (e) {
      console.error(e);
    }
    if (!profile && !params.get('u') && !params.get('id')) profile = CONFIG.DEFAULT_PROFILE;
  } else {
    profile = CONFIG.DEFAULT_PROFILE;
  }

  if (!profile) {
    const blank = { theme: 'bordo' };
    show(blank, { notFound: true }, pickLang(normalizeProfile(blank)), undefined);
    document.title = 'Страница не найдена — NFC-визитка';
    return;
  }

  const prof = normalizeProfile(profile);
  const track = tracker(pageSlug);
  // Главная (без ?u=) — страница продавца: на ней заметнее вход в кабинет.
  const home = !params.get('u') && !params.get('id');
  show(profile, { home, onTrack: (target) => track('click', target), ...feedbackOptions(prof, pageSlug) }, pickLang(prof), undefined);
  track('view');

  if (prof.name) document.title = `${prof.name} — NFC-визитка`;
  const desc = document.querySelector('meta[name="description"]');
  if (desc && prof.subtitle) desc.setAttribute('content', `${prof.name}: ${prof.subtitle}`);
}

main();

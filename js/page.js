import { CONFIG } from './config.js';
import { render, normalizeProfile, phoneDigits, openExternal } from './profile.js';
import { fetchPublicProfile, sendFeedback, sendRating } from './store.js';

const root = document.getElementById('page');
const params = new URLSearchParams(location.search);
const slug = (params.get('u') || params.get('id') || CONFIG.DEFAULT_SLUG || '').trim().toLowerCase();

const opts = {
  sellerPhone: CONFIG.SELLER_PHONE,
  sellerBrand: CONFIG.SELLER_BRAND,
  cabinetUrl: 'cabinet.html',
  pageUrl: location.href,
};

/** Куда уходят оценки и сообщения «Что-то пошло не так». */
function feedbackOptions(profile, pageSlug) {
  const prof = normalizeProfile(profile);
  const fbPhone = phoneDigits(prof.feedback.phone) || (pageSlug ? '' : phoneDigits(CONFIG.SELLER_PHONE));
  const out = {};
  if (pageSlug) out.onRate = (stars) => sendRating(pageSlug, stars);

  if (prof.feedback.mode === 'whatsapp' || !pageSlug) {
    if (!fbPhone) return out;
    out.feedbackVia = 'whatsapp';
    out.onFeedback = ({ message, contact, rating }) => {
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

async function main() {
  let profile = null;
  let pageSlug = '';
  let notFound = false;
  if (slug) {
    try {
      profile = await fetchPublicProfile(slug);
      if (profile) pageSlug = slug;
    } catch (e) {
      console.error(e);
    }
    if (!profile && !params.get('u') && !params.get('id')) profile = CONFIG.DEFAULT_PROFILE;
    if (!profile) notFound = true;
  } else {
    profile = CONFIG.DEFAULT_PROFILE;
  }

  if (notFound) {
    render({ theme: 'bordo' }, root, { ...opts, notFound: true });
    document.title = 'Страница не найдена — NFC-визитка';
    return;
  }
  // Главная (без ?u=) — страница продавца: на ней заметнее вход в кабинет.
  const home = !params.get('u') && !params.get('id');
  render(profile, root, { ...opts, home, ...feedbackOptions(profile, pageSlug) });
  if (profile.name) document.title = `${profile.name} — NFC-визитка`;
  const desc = document.querySelector('meta[name="description"]');
  if (desc && profile.subtitle) desc.setAttribute('content', `${profile.name}: ${profile.subtitle}`);
}

main();

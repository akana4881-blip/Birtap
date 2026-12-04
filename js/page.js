import { CONFIG, isConfigured } from './config.js';
import { render } from './profile.js';
import { fetchPublicProfile } from './store.js';

const root = document.getElementById('page');
const params = new URLSearchParams(location.search);
const slug = (params.get('u') || params.get('id') || CONFIG.DEFAULT_SLUG || '').trim().toLowerCase();

const opts = {
  sellerPhone: CONFIG.SELLER_PHONE,
  sellerBrand: CONFIG.SELLER_BRAND,
  cabinetUrl: isConfigured() ? 'cabinet.html' : '',
  pageUrl: location.href,
};

async function main() {
  let profile = null;
  let notFound = false;
  if (slug) {
    try {
      profile = await fetchPublicProfile(slug);
    } catch (e) {
      console.error(e);
    }
    if (!profile && !params.get('u') && !params.get('id')) profile = CONFIG.DEFAULT_PROFILE;
    if (!profile) notFound = true;
  } else {
    profile = CONFIG.DEFAULT_PROFILE;
  }

  if (notFound) {
    render({ theme: 'bordo', newyear: true }, root, { ...opts, notFound: true });
    document.title = 'Страница не найдена — NFC-визитка';
    return;
  }
  render(profile, root, opts);
  if (profile.name) document.title = `${profile.name} — NFC-визитка`;
  const desc = document.querySelector('meta[name="description"]');
  if (desc && profile.subtitle) desc.setAttribute('content', `${profile.name}: ${profile.subtitle}`);
}

main();

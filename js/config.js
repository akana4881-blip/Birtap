// Настройки сайта BIRTAP.
// Меняйте только значения в кавычках.

export const CONFIG = {
  // 1. Подключение базы Supabase (инструкция в README.md).
  //    Пока поля пустые, сайт работает в демо-режиме:
  //    кабинет сохраняет страницу только в этом браузере.
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // 2. Ваш номер для блока «Хотите такую же визитку?» внизу каждой страницы.
  SELLER_PHONE: '+77759147798',
  SELLER_BRAND: 'BIRTAP',

  // 3. Какая страница открывается по адресу сайта без ?u=...
  //    Если зарегистрируете в кабинете свою страницу (например, с адресом birtap),
  //    впишите сюда 'birtap' — и главная будет показывать её из базы.
  DEFAULT_SLUG: '',

  // Эта страница показывается, пока DEFAULT_SLUG пустой.
  // Впишите свои Instagram и ссылку на 2GIS — пустые кнопки не показываются.
  DEFAULT_PROFILE: {
    name: 'NFC BIRTAP',
    subtitle: 'NFC-визитки для бизнеса',
    about: 'Одно касание телефона — и клиент уже у вас в WhatsApp, Instagram и 2GIS.',
    avatar: '',
    theme: 'bordo',
    accent: '',
    font: 'classic',
    newyear: true,
    links: [
      { id: 'd1', type: 'whatsapp', value: '+77759147798', label: '', on: true },
      { id: 'd2', type: 'instagram', value: '', label: '', on: true },
      { id: 'd3', type: '2gis', value: '', label: '', on: true },
      { id: 'd4', type: 'phone', value: '+77759147798', label: '', on: true },
    ],
  },
};

export const isConfigured = () => Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

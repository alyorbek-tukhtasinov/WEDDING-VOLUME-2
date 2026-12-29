import { NY_TEMPLATES } from './newyear.js';

// Taklifnoma shablonlari. Har bir mijoz config'ida `template` maydoni bilan tanlanadi
// (yozilmagan bo'lsa — volume2). Panel yangi to'y yaratishda shu ro'yxatni ko'rsatadi.

export const TEMPLATES = [
  {
    id: 'volume2',
    title: 'Volume 2',
    description: 'Krem-tilla, ochiladigan konvert, to‘y dasturi, dress-kod, onlayn javob va tilaklar',
    // Panelda ochiladigan bo'limlar
    features: ['program', 'dressCode', 'contacts', 'gallery', 'giftNote', 'background', 'rsvp', 'wishes'],
  },
  {
    id: 'yz',
    title: 'Yusuf & Zulayho',
    description: 'Qora-tilla kinematik uslub, o‘zbek/rus tillari, 6 ta suratli bo‘lim, sovg‘a kartasi',
    features: ['ru', 'photos', 'giftCard', 'mapEmbed', 'rsvp'],
  },
  {
    id: 'osmon',
    title: 'To‘y kechasining osmoni',
    description: 'To‘y kechasining haqiqiy yulduzli osmoni, ismlar — yulduz turkumi, tilaklar — osmondagi yulduzlar',
    features: ['program', 'dressCode', 'contacts', 'sky', 'rsvp', 'wishes'],
  },
  {
    id: 'suzani',
    title: 'Tirik suzani',
    description: 'O‘zbek suzanisi: igna naqshlarni ko‘z oldingizda tikadi, anorlar yoriladi, tilaklar gul bo‘lib tikiladi',
    features: ['program', 'dressCode', 'contacts', 'rsvp', 'wishes'],
  },
  {
    id: 'chimildiq',
    title: 'Chimildiq',
    description: 'Xonatlas parda: mehmon uni barmog‘i bilan ochadi, ortidan atlas iplaridan to‘qilgan ismlar chiqadi; har bo‘lim atlasning bitta rangida, tilaklar matoga yo‘l bo‘lib qo‘shiladi',
    features: ['program', 'dressCode', 'contacts', 'rsvp', 'wishes'],
  },
  {
    id: 'saroy',
    title: 'Saroy',
    description: 'Zarhal saroy eshigi ochiladi, mehmon qandilli malaxit zalga kiradi; ismlar katta zarhal ramkada, sana saroy soatida, dastur qizil gilamli zinada',
    features: ['program', 'dressCode', 'contacts', 'rsvp', 'wishes'],
  },
  {
    id: 'kitob',
    title: '3D sehrli kitob',
    description: 'Charm muqovali kitob: varaqlar 3D aylanadi, har sahifada pop-up manzara, emoji-stikerlar, mehmonlar tilaklari devori',
    features: ['program', 'dressCode', 'contacts', 'rsvp', 'wishes'],
  },
  {
    id: 'bulut',
    title: 'Bulutlar ustida',
    description: 'Yorug‘ kunduzgi osmon: samolyot chiptasi, bulutlar orasidan parvoz, samolyotlar ismlarni osmonga tutun bilan yozadi, havo sharlari va qog‘oz samolyotcha-tilaklar',
    features: ['program', 'dressCode', 'contacts', 'rsvp', 'wishes'],
  },
  {
    id: 'volume3',
    title: 'Volume 3',
    description: 'To‘q ko‘k konvert va tilla muhr, ko‘k kartush ichida ismlar, haftalik taqvim, saroy surati, sanoq, javob va mehmonlar kitobi (o‘zbek/rus)',
    features: ['program', 'dressCode', 'rsvp', 'wishes'],
  },
  {
    id: 'volume4',
    title: 'Volume 4',
    description: 'Volume 3 ning pushti ko‘rinishi: gulli fon, pushti ranglar, xira oynali kartochkalar, sanoq, javob va mehmonlar kitobi (o‘zbek/rus)',
    features: ['program', 'dressCode', 'rsvp', 'wishes'],
  },
  {
    id: 'volume5',
    title: 'Volume 5',
    description: 'Zaytun-bej “Our Story”: konvert ochilish videosi, raqsga tushayotgan juftlik, to‘lqinli to‘y dasturi, 3 kunlik taqvim, anketa va tilaklar',
    features: ['program', 'dressCode', 'contacts', 'giftNote', 'photos', 'rsvp', 'wishes'],
  },
  // Tug'ilgan kun shablonlari (kind: 'birthday'): yigit sevgan qiziga yuboradigan romantik tabrik.
  // Kelin-kuyov o'rniga `person` (qizning ismi, tug'ilgan sanasi), suratlar panelda yuklanadi (panel/birthday.js).
  {
    id: 'tort',
    kind: 'birthday',
    title: 'Tug‘ilgan kun: sehrli tort',
    description: '🎂 Tug‘ilgan kun (sevgan qizga): qorong‘i xonada shamlar yonadi, qiz tilak tilab shamlarni puflaydi — konfetti va sharlar; folga sharlardagi ism, “biz birgamiz N kun”, maktub, polaroid suratlar, yoriladigan tilak sharlari, sovg‘a qutisi va javob maktubi',
    features: ['photos', 'rsvp', 'wishes', 'giftNote'],
  },
  {
    id: 'yulduz',
    kind: 'birthday',
    title: 'Yulduzlardan yaralgan',
    description: '🎂 Tug‘ilgan kun (sevgan qizga): 10 mingta jonli yulduz — u tug‘ilgan kechaning haqiqiy Oyi, aylanayotgan galaktika, keyin QIZNING O‘Z SURATI yulduzlardan yig‘iladi (barmoq tekkizsa tarqaladi); ismi, yoshi, yurak, xotira suratlari, uchar yulduz-tilaklar, “Seni sevaman”',
    features: ['photos', 'giftNote'],
  },
  {
    id: 'sevgi',
    kind: 'birthday',
    title: 'Sevgi kundaligi',
    description: '🎂 Tug‘ilgan kun (sevgan qizga): qora-tilla kinematik “sevgi kundaligi” — har sahifa birgalikdagi surat ustida: ilk uchrashuv, kulgili lahza, minnatdorlik, bizning yo‘limiz, tilaklar va sovg‘a',
    features: ['photos', 'giftNote'],
  },
  // Bazmga taklifnoma (party: manzil, dastur, javob formasi va mehmonlar tilaklari bilan)
  {
    id: 'klassik',
    kind: 'birthday',
    party: true,
    title: 'Tug‘ilgan kun: klassik',
    description: '🎂 Yigitning tug‘ilgan kun bazmiga taklifnoma — yorug‘ fonda sokin klassik uslub: monogrammali kirish kartasi, sana va taqvim, sanoq, kecha dasturi, manzil, kiyinish uslubi, javob formasi va tilaklar',
    features: ['program', 'dressCode', 'contacts', 'photos', 'rsvp', 'wishes'],
  },
  // Yangi yil tabriklari (kind: 'newyear') — taklifnoma emas, shaxsiy tabrik sayti (src/lib/newyear.js)
  ...NY_TEMPLATES.map((t) => ({ id: t.id, kind: 'newyear', title: `Yangi yil: ${t.title}`, description: `🎄 Yangi yil tabrigi: ${t.about}`, features: ['photos'] })),
];

export const DEFAULT_TEMPLATE = 'volume2';
export const findTemplate = (id) => TEMPLATES.find((t) => t.id === (id || DEFAULT_TEMPLATE)) || null;
export const templateOf = (config) => config?.template || DEFAULT_TEMPLATE;
/** Tug'ilgan kun shabloni (kelin-kuyov o'rniga `person`). */
export const isBirthday = (config) => findTemplate(config?.template)?.kind === 'birthday';

// «Yangi yil osmoni» matnlari: «Kimga?» tanloviga (src/lib/newyear.js — RELATIONS) qarab butun sayt o'zgaradi —
// murojaat (sen/siz), har bir bo'lim matni, tilaklar, yulduzlardan yig'iladigan shakl va salyut ranglari.
//
// shakl — 100×100 maydonda: tilak — 6 ta bosiladigan yulduz; chiziq — [a, b, oraliq nuqtalar] (ikkala yulduz yonganda
// chiziladi); yakun — oltinchi yulduzdan keyin qo'shiladigan chiziqlar.

const yoy = (cx, cy, r, a, b, n) => Array.from({ length: n }, (_, i) => {
  const t = ((a + ((b - a) * (i + 1)) / (n + 1)) * Math.PI) / 180;
  return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
});

const SHAKL = {
  yurak: {
    tilak: [[50, 93], [11, 42], [30, 13], [50, 31], [70, 13], [89, 42]],
    chiziq: [[0, 1, [[28, 71]]], [1, 2, [[15, 23]]], [2, 3, [[43, 18]]], [3, 4, [[57, 18]]], [4, 5, [[85, 23]]], [5, 0, [[72, 71]]]],
    yakun: [],
  },
  uzuk: {
    tilak: [[9, 52], [36, 25], [36, 79], [64, 25], [64, 79], [91, 52]],
    chiziq: [
      [0, 1, yoy(36, 52, 27, 180, 270, 2)], [0, 2, yoy(36, 52, 27, 180, 90, 2)], [1, 2, yoy(36, 52, 27, -90, 90, 5)],
      [3, 4, yoy(64, 52, 27, 270, 90, 5)], [3, 5, yoy(64, 52, 27, -90, 0, 2)], [4, 5, yoy(64, 52, 27, 90, 0, 2)],
    ],
    yakun: [],
  },
  lola: {
    tilak: [[24, 16], [50, 8], [76, 16], [77, 42], [50, 62], [23, 42]],
    chiziq: [[0, 1, [[38, 29]]], [1, 2, [[62, 29]]], [2, 3, []], [3, 4, [[67, 57]]], [4, 5, [[33, 57]]], [5, 0, []]],
    yakun: [[[50, 62], [50, 97]], [[50, 92], [34, 84], [26, 66], [42, 74], [50, 92]], [[50, 92], [66, 84], [74, 66], [58, 74], [50, 92]]],
  },
  tog: {
    tilak: [[3, 84], [27, 46], [40, 60], [62, 14], [80, 48], [97, 84]],
    chiziq: [[0, 1, []], [1, 2, []], [2, 3, []], [3, 4, []], [4, 5, []], [5, 0, [[66, 88], [34, 88]]]],
    yakun: [[[51, 37], [56, 31], [61, 41], [66, 31], [73.5, 36]], [[20, 57], [26, 54], [31, 58], [35, 54.6]]],
  },
  uy: {
    tilak: [[50, 9], [94, 46], [82, 91], [50, 58], [18, 91], [6, 46]],
    chiziq: [[0, 1, []], [1, 2, [[82, 46]]], [2, 4, []], [4, 5, [[18, 46]]], [5, 0, []]],
    yakun: [[[38, 46], [62, 46], [62, 70], [38, 70], [38, 46]], [[50, 46], [50, 70]], [[38, 58], [62, 58]], [[72, 27.5], [72, 13], [80, 13], [80, 34]]],
  },
  chinor: {
    tilak: [[50, 97], [50, 62], [10, 44], [50, 6], [90, 44], [50, 34]],
    chiziq: [[0, 1, []], [1, 2, [[27, 65], [13, 57]]], [2, 3, [[14, 25], [31, 10]]], [3, 4, [[69, 10], [86, 25]]], [4, 1, [[87, 57], [73, 65]]], [1, 5, []]],
    yakun: [[[50, 50], [33, 34]], [[50, 50], [67, 34]], [[50, 34], [42, 20]], [[50, 34], [58, 20]], [[38, 97], [50, 90], [62, 97]]],
  },
  varrak: {
    tilak: [[50, 4], [80, 32], [50, 70], [20, 32], [50, 32], [66, 97]],
    chiziq: [[0, 1, []], [1, 2, []], [2, 3, []], [3, 0, []], [0, 4, []], [4, 2, []], [3, 4, []], [4, 1, []], [2, 5, [[42, 78], [56, 87]]]],
    yakun: [[[42, 78], [35, 74], [37, 83], [42, 78]], [[56, 87], [63, 82], [62, 91], [56, 87]]],
  },
  kapalak: {
    tilak: [[50, 26], [9, 12], [22, 84], [50, 80], [78, 84], [91, 12]],
    chiziq: [[0, 1, [[33, 10]]], [1, 2, [[7, 36], [38, 50], [14, 64]]], [2, 3, [[37, 86]]], [3, 4, [[63, 86]]], [4, 5, [[86, 64], [62, 50], [93, 36]]], [5, 0, [[67, 10]]], [0, 3, []]],
    yakun: [[[50, 26], [43, 14], [38, 4]], [[50, 26], [57, 14], [62, 4]]],
  },
  choynak: {
    tilak: [[46, 12], [96, 32], [64, 90], [28, 90], [4, 48], [25, 38]],
    chiziq: [[5, 0, [[39, 25]]], [0, 1, [[53, 25], [67, 38], [73, 50], [84, 44]]], [1, 2, [[86, 60], [75, 68]]], [2, 3, []], [3, 4, [[18, 72], [8, 66]]], [4, 5, [[8, 34]]]],
    yakun: [[[25, 38], [67, 38]], [[25, 38], [16, 54], [18, 72]], [[30, 58], [38, 50], [46, 58], [54, 50], [62, 58]]],
  },
  yulduz: {
    tilak: [[50, 4], [97, 38], [79, 94], [21, 94], [3, 38], [50, 53]],
    chiziq: [[0, 1, [[61, 38]]], [1, 2, [[68, 60]]], [2, 3, [[50, 74]]], [3, 4, [[32, 60]]], [4, 0, [[39, 38]]]],
    yakun: [[[50, 53], [61, 38]], [[50, 53], [68, 60]], [[50, 53], [50, 74]], [[50, 53], [32, 60]], [[50, 53], [39, 38]]],
  },
  yelkan: {
    tilak: [[50, 4], [82, 60], [92, 72], [50, 94], [8, 72], [20, 60]],
    chiziq: [[0, 1, [[72, 30]]], [0, 5, [[34, 34]]], [5, 1, []], [2, 3, [[78, 94]]], [3, 4, [[22, 94]]], [4, 2, []]],
    yakun: [[[50, 4], [50, 72]]],
  },
};

const RANG = {
  gul: [[255, 122, 150], [255, 214, 160], [255, 176, 196]],
  oltin: [[255, 206, 120], [255, 236, 196], [255, 158, 92]],
  moviy: [[132, 190, 255], [255, 224, 170], [196, 226, 255]],
  yorqin: [[255, 138, 92], [116, 214, 226], [255, 220, 120], [224, 130, 220]],
};

/** Hammaga umumiy matnlar: birinchisi — «sen», ikkinchisi — «siz» */
const UMUMIY = {
  sen: {
    tabrik: 'Yangi yiling muborak',
    yoq: 'Archani yoq',
    bos: 'Yulduzlarni birma-bir bos: har birida senga bitta tilak bor.',
    osmon: 'Bu osmon bezak emas. Yulduzlar, Oy va sayyoralar 1-yanvar soat 00:00 da Toshkent ustida qanday tursa, shunday chizilgan.',
    salyut: 'Yana salyut ot',
    boshidan: 'Boshidan koʻr',
  },
  siz: {
    tabrik: 'Yangi yilingiz muborak',
    yoq: 'Archani yoqing',
    bos: 'Yulduzlarni birma-bir bosing: har birida sizga bitta tilak bor.',
    osmon: 'Bu osmon bezak emas. Yulduzlar, Oy va sayyoralar 1-yanvar soat 00:00 da Toshkent ustida qanday tursa, shunday chizilgan.',
    salyut: 'Yana salyut oting',
    boshidan: 'Boshidan koʻring',
  },
};

export const ODAMLAR = {
  sevgilim: {
    murojaat: 'sen', shakl: 'yurak', rang: 'gul',
    kirish: 'Bu kecha osmon sen uchun yonadi',
    xat: 'Yuragimdan senga',
    shaklNomi: 'Yulduzlardan yurak',
    tilaklar: [
      'Har tonging mening «xayrli tong»im bilan boshlansin.',
      'Kulging hech qachon soʻnmasin, sababi esa koʻpincha men boʻlay.',
      'Orzularingni aytishdan qoʻrqma, birga yetamiz.',
      'Sovuq kunlarda qoʻling doim qoʻlimda boʻlsin.',
      'Birga koʻrmagan shaharlarimiz kamayib borsin.',
      'Kelasi Yangi yilni ham yonma-yon kutib olaylik.',
    ],
    yakun: 'Bu yurak seniki.',
    osmonNomi: 'Ikkimizning tepamizdagi osmon',
    osmonIzoh: 'Qayerda boʻlsang ham yuqoriga qara. Men ham shu yulduzlarga qarab turaman.',
    surat: 'Ikkimizning lahzalarimiz',
    oxiri: 'Eng yorugʻ yulduzim sensan',
  },
  jufti: {
    murojaat: 'sen', shakl: 'uzuk', rang: 'gul',
    kirish: 'Yana bir yilni birga kutib olamiz',
    xat: 'Umr yoʻldoshimga',
    shaklNomi: 'Ikki halqa, bitta hayot',
    tilaklar: [
      'Uyimizdan kulgi va choy hidi arimasin.',
      'Charchagan kuning yelkam doim yoningda boʻlsin.',
      'Sogʻliging mustahkam, koʻngling xotirjam boʻlsin.',
      'Ikkimizga ham koʻproq dam olish kunlari tilayman.',
      'Boshlagan har bir ishimizga baraka kirsin.',
      'Yillar oʻtsa ham bir-birimizga birinchi kundagidek qaraylik.',
    ],
    yakun: 'Sen bilan har yil qadrliroq.',
    osmonNomi: 'Uyimiz ustidagi osmon',
    osmonIzoh: 'Yulduzlar yil boʻyi joyini almashtiradi, sening yoningdagi joyim esa oʻzgarmaydi.',
    surat: 'Birga oʻtgan yoʻlimiz',
    oxiri: 'Bir umr birga boʻlaylik',
  },
  onam: {
    murojaat: 'siz', shakl: 'lola', rang: 'gul',
    kirish: 'Bu kecha osmon siz uchun yonadi, onajon',
    xat: 'Onajonimga',
    shaklNomi: 'Sizga yulduzlardan bir lola',
    tilaklar: [
      'Sogʻligingiz mustahkam, qadamingiz yengil boʻlsin.',
      'Koʻnglingiz tinch, uyqungiz shirin boʻlsin.',
      'Farzandlaringizdan faqat yaxshi xabar eshiting.',
      'Bizga bergan mehringiz oʻzingizga ming karra qaytsin.',
      'Dasturxoningiz atrofi doim toʻla boʻlsin.',
      'Koʻp yillar yonimizda, kulib yuring.',
    ],
    yakun: 'Bu gul soʻlmaydi, onajon.',
    osmonNomi: 'Duolaringiz yetgan osmon',
    osmonIzoh: 'Bolaligimda yulduzlarni birinchi boʻlib siz koʻrsatgansiz. Endi navbat menga.',
    surat: 'Siz bilan oʻtgan kunlar',
    oxiri: 'Bizning baxtimizga sogʻ boʻling',
  },
  otam: {
    murojaat: 'siz', shakl: 'tog', rang: 'oltin',
    kirish: 'Bu kecha osmon siz uchun yonadi, otajon',
    xat: 'Otajonimga',
    shaklNomi: 'Suyanchigʻimiz boʻlgan togʻ',
    tilaklar: [
      'Kuchingiz va sogʻligingiz doim oʻzingizga yor boʻlsin.',
      'Qilgan mehnatingizning rohatini koʻring.',
      'Koʻnglingiz toʻq, yuzingiz yorugʻ boʻlsin.',
      'Bizdan faqat faxrlanib yuring.',
      'Shoshilmay dam oladigan kunlaringiz koʻpaysin.',
      'Koʻp yillar oilamiz boshida omon boʻling.',
    ],
    yakun: 'Biz shu toqqa suyanib ulgʻaydik.',
    osmonNomi: 'Uyimiz ustidagi osmon',
    osmonIzoh: 'Yoʻl yoʻqotgan odam yulduzga qarab topadi. Biz esa sizga qarab topganmiz.',
    surat: 'Siz bilan oʻtgan kunlar',
    oxiri: 'Doim yonimizda, sogʻ-omon boʻling',
  },
  otaona: {
    murojaat: 'siz', shakl: 'uy', rang: 'oltin',
    kirish: 'Bu kecha osmon ikkingiz uchun yonadi',
    xat: 'Aziz ota-onamga',
    shaklNomi: 'Chirogʻi doim yoniq uy',
    tilaklar: [
      'Ikkingizga ham mustahkam sogʻliq tilayman.',
      'Bir-biringizga suyanib, uzoq umr koʻring.',
      'Uyingiz farzand va nevaralar ovoziga toʻlsin.',
      'Koʻnglingizdan tashvish uzoq boʻlsin.',
      'Duolaringiz ijobat boʻlganini oʻz koʻzingiz bilan koʻring.',
      'Dasturxoningizdan baraka, xonadoningizdan fayz arimasin.',
    ],
    yakun: 'Qayerda boʻlsak ham, uyimiz siz bor joyda.',
    osmonNomi: 'Ota uyimiz ustidagi osmon',
    osmonIzoh: 'Uzoqda boʻlsak ham, bosh ustimizdagi yulduzlar bitta.',
    surat: 'Oilamiz lahzalari',
    oxiri: 'Bizning baxtimizga omon boʻling',
  },
  buvibobo: {
    murojaat: 'siz', shakl: 'chinor', rang: 'oltin',
    kirish: 'Bu kecha osmon siz uchun yonadi',
    xat: 'Hurmat va sogʻinch bilan',
    shaklNomi: 'Ildizi siz boʻlgan chinor',
    tilaklar: [
      'Belingiz baquvvat, qadamingiz dadil boʻlsin.',
      'Nevara va evaralaringiz davrangizdan ketmasin.',
      'Har tongni ogʻriqsiz, kulib qarshi oling.',
      'Aytgan duolaringiz oʻzingizga ham yetsin.',
      'Choyingiz issiq, suhbatdoshingiz koʻp boʻlsin.',
      'Yana koʻp Yangi yillarni birga kutib olaylik.',
    ],
    yakun: 'Biz shu daraxtning shoxlarimiz.',
    osmonNomi: 'Siz koʻp bora koʻrgan osmon',
    osmonIzoh: 'Bu yulduzlar siz yosh boʻlganingizda ham shu yerda edi. Ertaklaringizdagi yulduzlar shular.',
    surat: 'Siz bilan oʻtgan kunlar',
    oxiri: 'Duolaringiz bizga yoʻldosh boʻlsin',
  },
  akauka: {
    murojaat: 'sen', shakl: 'varrak', rang: 'moviy',
    kirish: 'Bu kecha osmon sen uchun yonadi, jigarim',
    xat: 'Jigarimga',
    shaklNomi: 'Bolaligimizdagi varrak',
    tilaklar: [
      'Boshlagan ishing oxirigacha yursin.',
      'Hamyoning toʻla, boshing gʻavgʻosiz boʻlsin.',
      'Sogʻliging temirdek boʻlsin.',
      'Yoningda faqat ishonchli odamlar yursin.',
      'Kulishga vaqting, dam olishga kuning topilsin.',
      'Nima boʻlsa ham bilib qoʻy: orqangda men borman.',
    ],
    yakun: 'Endi sening navbating, balandroq uch.',
    osmonNomi: 'Tomga chiqib qaragan osmonimiz',
    osmonIzoh: 'Yulduzlar oʻsha-oʻsha. Faqat biz biroz ulgʻaydik.',
    surat: 'Esdaliklarimiz',
    oxiri: 'Omad doim sen tomonda boʻlsin',
  },
  opasingil: {
    murojaat: 'sen', shakl: 'kapalak', rang: 'gul',
    kirish: 'Bu kecha osmon sen uchun yonadi, jigarim',
    xat: 'Eng yaqin sirdoshimga',
    shaklNomi: 'Yulduzlardan kapalak',
    tilaklar: [
      'Kayfiyating doim bayramdagidek boʻlsin.',
      'Koʻnglingdagi sirli niyating shu yil amalga oshsin.',
      'Yuzingdan tabassum, atrofingdan mehr arimasin.',
      'Oʻzingga ham vaqt ajrat, sen bunga loyiqsan.',
      'Yoningda seni qadrlaydigan odamlar boʻlsin.',
      'Uzun suhbatlarimiz hech qachon tugamasin.',
    ],
    yakun: 'Doim shunday yengil va yorugʻ boʻl.',
    osmonNomi: 'Derazadan birga qaragan osmon',
    osmonIzoh: 'Bittasini tanla-da, niyat qil. Men hech kimga aytmayman.',
    surat: 'Esdaliklarimiz',
    oxiri: 'Doim shunday porlab yur',
  },
  qarindosh: {
    murojaat: 'siz', shakl: 'choynak', rang: 'oltin',
    kirish: 'Bu kecha osmon xonadoningiz uchun yonadi',
    xat: 'Aziz qarindoshimizga',
    shaklNomi: 'Bizni yigʻadigan choynak',
    tilaklar: [
      'Xonadoningizga tinchlik va xotirjamlik tilaymiz.',
      'Dasturxoningiz toʻkin, mehmoningiz koʻp boʻlsin.',
      'Oilangizda hamma sogʻ-salomat boʻlsin.',
      'Toʻy va xursandchilikda koʻp uchrashaylik.',
      'Farzandlaringizning kamolini koʻring.',
      'Orada masofa boʻlsa ham, mehr kamaymasin.',
    ],
    yakun: 'Choy tayyor, sizni kutamiz.',
    osmonNomi: 'Hammamizni birlashtirgan osmon',
    osmonIzoh: 'Uylarimiz har joyda, tepamizdagi osmon esa bitta.',
    surat: 'Birga oʻtgan kunlar',
    oxiri: 'Mehr rishtamiz uzilmasin',
  },
  dost: {
    murojaat: 'sen', shakl: 'yulduz', rang: 'yorqin',
    kirish: 'Bu kecha osmon sen uchun yonadi, doʻstim',
    xat: 'Qadrdon doʻstimga',
    shaklNomi: 'Senga bitta yulduz',
    tilaklar: [
      'Rejalaring «ertaga»ga qolmasin.',
      'Omad seni oʻzi qidirib topsin.',
      'Telefoning quvvati ham, oʻzingniki ham tugamasin.',
      'Kulgidan qorning ogʻriydigan kunlar koʻp boʻlsin.',
      'Anchadan beri gapirgan sayohatimiz nihoyat boʻlsin.',
      'Doʻstligimizga hech qanday masofa taʼsir qilmasin.',
    ],
    yakun: 'Bu yulduz bugundan seniki.',
    osmonNomi: 'Yarim tundagi osmonimiz',
    osmonIzoh: 'Yarim kechasi gaplashib oʻtirganimizda tepamizda shular yonib turadi.',
    surat: 'Bizning kadrlar',
    oxiri: 'Yangi sarguzashtlarda koʻrishguncha',
  },
  hamkasb: {
    murojaat: 'siz', shakl: 'yelkan', rang: 'moviy',
    kirish: 'Yangi yil osmoni siz uchun yonadi',
    xat: 'Hurmat va samimiyat bilan',
    shaklNomi: 'Yangi marralar sari yelkan',
    tilaklar: [
      'Har bir loyihangiz kutilganidan yaxshi yakunlansin.',
      'Mehnatingiz oʻz vaqtida va munosib qadrlansin.',
      'Yangi gʻoyalarga kuch va ilhom yetarli boʻlsin.',
      'Yoningizda ishonchli jamoa boʻlsin.',
      'Ishdan keyin oilangizga ham vaqt qolsin.',
      'Sihat-salomatlik va xotirjamlik hamrohingiz boʻlsin.',
    ],
    yakun: 'Shamol doim yelkaningizga essin.',
    osmonNomi: 'Yangi yilning ilk osmoni',
    osmonIzoh: 'Dengizchilar yoʻlni yulduzlarga qarab topgan. Sizga ham yangi yilda aniq yoʻnalish tilaymiz.',
    surat: 'Birga ishlagan kunlarimiz',
    oxiri: 'Yangi yilda yangi yutuqlar tilaymiz',
  },
};

/** Tanlangan odam uchun sahifaning barcha matnlari, shakli va ranglari */
export function matnlar(relation) {
  const o = ODAMLAR[relation] || ODAMLAR.dost;
  return { ...UMUMIY[o.murojaat], ...o, shakl: SHAKL[o.shakl], rang: RANG[o.rang] };
}

/** Namunada «Kim uchun?» almashtirilganda ko'rsatiladigan ism, imzo, tugma yozuvi va bankdagi matn tartibi */
export const NAMUNA = {
  sevgilim: ['Madina', 'Doim yoningdagi Jasur', 'Sevgilimga'],
  jufti: ['Nilufar', 'Umr yoʻldoshing Sardor', 'Turmush oʻrtogʻimga'],
  onam: ['Oyijon', 'Oʻgʻlingiz Jasur', 'Onamga'],
  otam: ['Dadajon', 'Qizingiz Madina', 'Otamga', 7],
  otaona: ['Ota-onajon', 'Farzandlaringiz', 'Ota-onamga', 1],
  buvibobo: ['Buvijon', 'Nevarangiz Aziza', 'Buvi-bobomga'],
  akauka: ['Sherzod', 'Ukang Bobur', 'Aka-ukamga'],
  opasingil: ['Shahnoza', 'Singling Dilnoza', 'Opa-singlimga'],
  qarindosh: ['Karim amaki', 'Rahimovlar oilasi', 'Qarindoshimga'],
  dost: ['Bekzod', 'Doʻsting Otabek', 'Doʻstimga'],
  hamkasb: ['Anvar Karimovich', 'Jamoangiz', 'Hamkasbimga'],
};

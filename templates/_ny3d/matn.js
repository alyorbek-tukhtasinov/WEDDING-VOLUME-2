// 3D yangi yil saytlari (globus, sovga, milliy) matnlari: «Kimga?» tanloviga qarab murojaat (sen/siz), sarlavha va tilaklar.
//   globus — har silkitishda bitta tilak (5 ta); sovga — har qutidan [buyum, tilak] (6 ta); milliy — har xurmoda bitta tilak (6 ta).
// Sovg'a buyumlari: yurak, yulduz, uy, quyosh, kalit, oy, samolyot, barg, toj, soat, nota, gul (templates/sovga/sahna.js).

export const ODAMLAR = {
  sevgilim: {
    murojaat: 'sen',
    globus: {
      kirish: 'Ikkimizning kichkina dunyomiz',
      xat: 'Faqat senga',
      tilaklar: [
        'Qor qancha yogʻmasin, yoningda sovqotmaslikni oʻrganib oldim.',
        'Shu shisha ichidagi uy kabi, bizning ham chirogʻimiz oʻchmasin.',
        'Har qishning birinchi qorini sen bilan kutib olay.',
        'Jim turgan paytimiz ham senga boʻlgan mehrimni aytib tursin.',
        'Yil oʻzgaradi, qoʻlingni ushlagan qoʻlim oʻzgarmaydi.',
      ],
      yakun: 'Mening butun dunyom sensan',
    },
    sovga: {
      kirish: 'Buni faqat sen ochishing mumkin',
      xat: 'Qutidagi eng muhim narsa',
      tilaklar: [
        ['yurak', 'Yuragim. Ehtiyot qil, u bitta va seniki.'],
        ['kalit', 'Hamma sirlarimning kaliti. Senga ishonaman.'],
        ['samolyot', 'Ikki kishilik chipta. Qayerga uchishni sen tanla.'],
        ['quyosh', 'Bulutli kunlaring uchun bitta quyosh. Zaxirada tursin.'],
        ['nota', 'Qoʻshigʻimiz. Eshitganingda meni esla va kulib qoʻy.'],
        ['soat', 'Vaqtim. Yangi yilda ham eng koʻpi senga.'],
      ],
      yakun: 'Eng katta sovgʻam oʻzingsan',
    },
    milliy: {
      kirish: 'Bu eshik ortida seni bahor kutyapti',
      xat: 'Koʻnglimdagi soʻzlar',
      tilaklar: [
        'Umrimiz shu xurmodek qishda ham shirin boʻlsin.',
        'Bir piyola choyni umr boʻyi baham koʻraylik.',
        'Yuzingdagi nur hech qachon xiralashmasin.',
        'Orzu qilgan toʻylarimizga birga yetaylik.',
        'Kelgan har mehmon bizning baxtimizga havas qilsin.',
        'Alloh bizni bir-birimizga koʻp koʻrmasin.',
      ],
      yakun: 'Koʻnglim eshigi senga doim ochiq',
    },
  },
  jufti: {
    murojaat: 'sen',
    globus: {
      kirish: 'Biz qurgan iliq dunyo',
      xat: 'Umr yoʻldoshimga',
      tilaklar: [
        'Uyimizga qaytish hamisha eng yoqimli yoʻl boʻlsin.',
        'Tashqarida boʻron boʻlsa ham, ichkarimiz tinch tursin.',
        'Charchagan kuningda yelkam doim yoningda boʻlsin.',
        'Bolalar kulgisi derazamizdan koʻchaga eshitilib tursin.',
        'Yana oʻnlab qishlarni shu dasturxon atrofida kutaylik.',
      ],
      yakun: 'Uyim degani sen degani',
    },
    sovga: {
      kirish: 'Senga atab oʻzim tayyorladim',
      xat: 'Rahmat xati',
      tilaklar: [
        ['uy', 'Uyimiz. Uni uy qilgan sening mehring.'],
        ['soat', 'Oʻzingga atalgan bir kun. Uy ishlari menda.'],
        ['yurak', 'Toʻyimizdagi yurak. Hali ham oʻshandek uradi.'],
        ['gul', 'Sababsiz gul. Yangi yilda bular koʻproq boʻladi.'],
        ['samolyot', 'Anchadan beri kechiktirgan sayohatimiz.'],
        ['quyosh', 'Erta tonglar. Choy damlash endi mening navbatim.'],
      ],
      yakun: 'Yana bir yil, yana sen bilan',
    },
    milliy: {
      kirish: 'Ostonamizdan yangi yil kirib kelyapti',
      xat: 'Umr yoʻldoshimga ikki ogʻiz soʻz',
      tilaklar: [
        'Roʻzgʻorimizdan baraka, oramizdan mehr ketmasin.',
        'Farzandlarimizning kamolini birga koʻraylik.',
        'Qoʻsha qarigan juftlardan boʻlaylik.',
        'Mehnating doim qadrlansin, avvalo mendan.',
        'Koʻngling toʻq, yuzing yorugʻ yursin.',
        'Uyimizdan mehmon va yaxshi xabar arimasin.',
      ],
      yakun: 'Bu uyning fayzi sensan',
    },
  },
  onam: {
    murojaat: 'siz',
    globus: {
      kirish: 'Bolaligimning eng iliq uyi',
      xat: 'Onajonimga',
      tilaklar: [
        'Derazangizdagi chiroq yonib tursa, dunyoda hammasi joyida.',
        'Qoʻllaringiz hech qachon sovqotmasin, endi ularni biz isitamiz.',
        'Yoʻlimga qarab kutgan kechalaringiz uchun ming rahmat.',
        'Uyqungiz tinch, tonglaringiz yengil boʻlsin.',
        'Shu qor donalari sanogʻicha kun sogʻ-salomat yashang.',
      ],
      yakun: 'Siz bor uy doim iliq, onajon',
    },
    sovga: {
      kirish: 'Bir umr bizga berdingiz, endi navbat sizga',
      xat: 'Farzandingizdan',
      tilaklar: [
        ['gul', 'Bahorni kutmaydigan gul. Siz kulsangiz, u ochiladi.'],
        ['soat', 'Mening vaqtim. Koʻproq kelaman, uzoqroq oʻtiraman.'],
        ['quyosh', 'Ogʻriqsiz, yorugʻ tonglar.'],
        ['toj', 'Toj. Uyimizning malikasi doim siz edingiz.'],
        ['yurak', 'Farzandlaringizning mehri. Hammasi shu qutiga sigʻmadi.'],
        ['oy', 'Tinch kechalar. Endi bizdan xavotir olmay uxlang.'],
      ],
      yakun: 'Siz borsiz, demak bayram bor',
    },
    milliy: {
      kirish: 'Onajon, eshikni oching, bayram keldi',
      xat: 'Onajonimga ehtirom ila',
      tilaklar: [
        'Boshimizdan soyangiz arimasin.',
        'Duolaringiz bizga, rohati oʻzingizga qaytsin.',
        'Nevaralar bagʻringizni toʻldirsin.',
        'Dasturxoningizdan non hidi, uyingizdan kulgi ketmasin.',
        'Dardlar sizdan uzoq, quvonchlar yaqin yursin.',
        'Oyogʻingiz ostidagi jannatni qadrlash bizga nasib etsin.',
      ],
      yakun: 'Umringiz uzoq boʻlsin, onajon',
    },
  },
  otam: {
    murojaat: 'siz',
    globus: {
      kirish: 'Siz qurgan mustahkam uy',
      xat: 'Otajonimga',
      tilaklar: [
        'Boʻron koʻp boʻldi, lekin siz qurgan uy qimirlamadi.',
        'Yelkangizdagi yukni endi bizga bering.',
        'Izingizdan yurgan yoʻlim hech qachon adashtirmadi.',
        'Sogʻligingiz qishki archadek baquvvat boʻlsin.',
        'Peshonangizdagi ajinlar endi faqat kulgidan boʻlsin.',
      ],
      yakun: 'Suyanchimiz omon boʻlsin, otajon',
    },
    sovga: {
      kirish: 'Oʻzingiz uchun hech narsa soʻramagansiz',
      xat: 'Farzandingizdan',
      tilaklar: [
        ['soat', 'Shoshilmaydigan kunlar. Siz dam olishga loyiqsiz.'],
        ['uy', 'Siz tiklagan uy. Chirogʻini biz oʻchirmaymiz.'],
        ['kalit', 'Hayotdagi eng toʻgʻri eshiklarni siz ochib bergansiz.'],
        ['toj', 'Oilamizning boshi. Bu oʻrin faqat sizniki.'],
        ['barg', 'Baquvvat sogʻliq, chinor bargidek yashil.'],
        ['yulduz', 'Yoʻl koʻrsatgan yulduz. Adashsam, sizni oʻylayman.'],
      ],
      yakun: 'Faxrimiz siz bilan, otajon',
    },
    milliy: {
      kirish: 'Otajon, darvozadan yangi yil kirib kelyapti',
      xat: 'Otajonimga ehtirom ila',
      tilaklar: [
        'Belingiz baquvvat, qadamingiz salmoqli boʻlsin.',
        'Halol mehnatingizning rohatini uzoq yillar koʻring.',
        'Davrangiz toʻrida doim oʻzingiz oʻtiring.',
        'Farzandlaringiz yuzingizni yorugʻ qilsin.',
        'Bir ogʻiz duoingiz bizga umr boʻyi yetadi.',
        'Togʻdek turgan qomatingiz egilmasin.',
      ],
      yakun: 'Umringiz uzoq boʻlsin, otajon',
    },
  },
  otaona: {
    murojaat: 'siz',
    globus: {
      kirish: 'Hammasi shu uydan boshlangan',
      xat: 'Aziz ota-onamga',
      tilaklar: [
        'Ikki deraza, ikki chiroq: biri siz, biri siz sevgan insoningiz.',
        'Biz qayerda boʻlsak ham, yoʻlimiz shu uyga olib keladi.',
        'Bir-biringizga damlagan choyingiz hech sovimasin.',
        'Ostonangizda nevaralar poyabzali saf tortib tursin.',
        'Qish uzoq, umringiz undan ham uzoq boʻlsin.',
      ],
      yakun: 'Siz bor joy bizning uyimiz',
    },
    sovga: {
      kirish: 'Ikkingizga bitta katta rahmat',
      xat: 'Farzandlaringizdan',
      tilaklar: [
        ['uy', 'Toʻla uy. Bayramda hammamiz yetib boramiz.'],
        ['yurak', 'Bir-biringizga boʻlgan mehringiz. Bizga eng yaxshi dars.'],
        ['samolyot', 'Ikkingizga sayohat. Bir umr «keyin» degandingiz.'],
        ['barg', 'Mustahkam sogʻliq. Ikkingizga teng boʻlingan.'],
        ['quyosh', 'Tashvishsiz tonglar va shirin choy.'],
        ['soat', 'Birga oʻtadigan uzun, sokin yillar.'],
      ],
      yakun: 'Bizning baxtimiz sizdan boshlangan',
    },
    milliy: {
      kirish: 'Ota hovlimiz eshigi yana ochilyapti',
      xat: 'Aziz ota-onamga ehtirom ila',
      tilaklar: [
        'Hovlingiz toʻla, koʻnglingiz xotirjam boʻlsin.',
        'Qoʻsha-qoʻsha nabiralar toʻyini koʻring.',
        'Duoda ochilgan qoʻllaringiz dard koʻrmasin.',
        'Dasturxoningizdan baraka arimasin.',
        'Bir-biringizga tayanch boʻlib, uzoq yashang.',
        'Bizdan faqat yaxshi xabarlar eshiting.',
      ],
      yakun: 'Ostonangiz bizga tabarruk',
    },
  },
  buvibobo: {
    murojaat: 'siz',
    globus: {
      kirish: 'Ertaklaringizdagi qorli uy',
      xat: 'Mehribonlarimga',
      tilaklar: [
        'Ertaklaringiz tugamagan, biz hali ham eshitishni istaymiz.',
        'Pechkangiz issiq, eshigingiz nevaralarga ochiq boʻlsin.',
        'Oppoq sochingiz shu qordek toza va nurli.',
        'Yurganda tizzangiz, kulganda koʻzingiz charchamasin.',
        'Yana koʻp qishlarni bizga aytib bering.',
      ],
      yakun: 'Ertagimizning eng yaxshi joyi siz',
    },
    sovga: {
      kirish: 'Nevaralaringizdan katta quti',
      xat: 'Nevarangizdan',
      tilaklar: [
        ['quyosh', 'Issiq quyosh. Derazangiz tagidan ketmasin.'],
        ['yurak', 'Nevaralar mehri. Koʻp, shovqinli va samimiy.'],
        ['oy', 'Shirin uyqu va xayrli tushlar.'],
        ['barg', 'Yengil qadam, ogʻrimaydigan tizzalar.'],
        ['soat', 'Shoshmay ichiladigan choy va uzun suhbat.'],
        ['yulduz', 'Eng yorugʻ yulduz. Bizni duo qilganingiz uchun.'],
      ],
      yakun: 'Sizga nevara boʻlish katta baxt',
    },
    milliy: {
      kirish: 'Bobo hovlining eshigi hamisha ochiq',
      xat: 'Tabarruklarimga ehtirom ila',
      tilaklar: [
        'Yuz yoshni qoralab, sogʻ-omon yuring.',
        'Oq fotihangiz hammamizga yetsin.',
        'Choyingiz achchiq, umringiz shirin boʻlsin.',
        'Evaralar qoʻlingizdan yetaklab yursin.',
        'Xurmo pishgan har kuzni sogʻ-omon qarshi oling.',
        'Toʻrimizning koʻrki boʻlib yuravering.',
      ],
      yakun: 'Duoingiz ustimizdan arimasin',
    },
  },
  akauka: {
    murojaat: 'sen',
    globus: {
      kirish: 'Qorboʻron oʻynagan koʻchamiz',
      xat: 'Jigarimga',
      tilaklar: [
        'Birinchi qorboʻronni kim otganini hali ham eslayman. Sen eding.',
        'Chanani navbat bilan uchardik, omad esa navbatsiz kelsin.',
        'Yiqilsang turgʻazaman, faqat avval bir kulib olaman.',
        'Mashinang qishda ham bir kalitda oʻt olsin.',
        'Sendek jigari borga hech qaysi qish qoʻrqinchli emas.',
      ],
      yakun: 'Ulgʻaysak ham, oʻsha bolalarmiz',
    },
    sovga: {
      kirish: 'Ochaver, bu safar hazil emas',
      xat: 'Jigarimdan yashirmayman',
      tilaklar: [
        ['kalit', 'Yangi mashina kaliti. Hozircha faqat kaliti, xafa boʻlma.'],
        ['toj', 'Uyning eng zoʻri unvoni. Bir yilga berdim.'],
        ['yulduz', 'Omad. Kerak boʻlganda aynan vaqtida yonadi.'],
        ['samolyot', 'Birga sayohat. Yoʻl puli teng boʻlinadi.'],
        ['soat', 'Yarim kechasi ham olinadigan telefonim.'],
        ['quyosh', 'Yengil kayfiyat. Dushanba kunlari ham ishlaydi.'],
      ],
      yakun: 'Orqangda men borman, bilib qoʻy',
    },
    milliy: {
      kirish: 'Kir, jigarim, toʻrda joying tayyor',
      xat: 'Jigarimga chin dildan',
      tilaklar: [
        'Ishing oʻngidan, yoʻling ochiqidan kelsin.',
        'Halol topganing koʻpaysin, barakasi undan ham koʻp boʻlsin.',
        'Ota-onamizga birga suyanch boʻlaylik.',
        'Davrangda mard va sadoqatli doʻstlar boʻlsin.',
        'Osh damlasak, qozon boshida ikkalamiz turaylik.',
        'Bir-birimizning toʻyimizda charchaguncha xizmat qilaylik.',
      ],
      yakun: 'Bir daraxtning ikki shoxi biz',
    },
  },
  opasingil: {
    murojaat: 'sen',
    globus: {
      kirish: 'Sirlarimiz yashiringan qorli dunyo',
      xat: 'Eng yaqin sirdoshimga',
      tilaklar: [
        'Koʻrpa ostida pichirlashgan kechalarimiz hech unutilmasin.',
        'Qor malikasi kim boʻlishini talashardik. Endi tan olaman: sen.',
        'Yigʻlaging kelsa, menga qoʻngʻiroq qil. Kulging kelsa ham.',
        'Oʻzingni sevishni hech qachon keyinga qoldirma.',
        'Kiyimlarimni olaver, faqat baxtingni menga ham koʻrsat.',
      ],
      yakun: 'Sirdoshim ham, bayramim ham sen',
    },
    sovga: {
      kirish: 'Taxmin qilma, ochib koʻr',
      xat: 'Sirdoshingdan',
      tilaklar: [
        ['toj', 'Toj. Oynaga qara va taqib ol.'],
        ['gul', 'Gullar. Hech qanday sababsiz.'],
        ['oy', 'Tungi suhbatlarimiz. Yangi yilda davomi bor.'],
        ['nota', 'Baland ovozda aytiladigan qoʻshiq. Qoʻshnilar chidaydi.'],
        ['yulduz', 'Bitta tilak. Ovoz chiqarmay tila, albatta boʻladi.'],
        ['yurak', 'Quchogʻim. Masofa bilmaydi.'],
      ],
      yakun: 'Sen kulsang, uyimiz bayram',
    },
    milliy: {
      kirish: 'Atlasingni kiy, bayram boshlandi',
      xat: 'Jonajonimga chin dildan',
      tilaklar: [
        'Atlas kabi rang-barang kunlar koʻrgin.',
        'Baxting anordek donasi koʻp boʻlsin.',
        'Seni asrab-avaylaydigan insonlar yoningda boʻlsin.',
        'Qoʻling gul, ishing hunar boʻlib yursin.',
        'Onamizning kulgisi yuzingda umr boʻyi qolsin.',
        'Gaplashib toʻymaydigan choylarimiz koʻp boʻlsin.',
      ],
      yakun: 'Hovlimizning guli oʻzingsan',
    },
  },
  qarindosh: {
    murojaat: 'siz',
    globus: {
      kirish: 'Hammamiz sigʻadigan iliq uy',
      xat: 'Aziz qarindoshimizga',
      tilaklar: [
        'Xonadoningiz chirogʻi doim yoniq tursin.',
        'Masofa uzoq boʻlsa ham, koʻnglimiz bir uyda.',
        'Bolalar shovqini, kattalar suhbati kamaymasin.',
        'Eshigingizdan faqat yaxshi xabar kirsin.',
        'Yana katta davrada, toʻliq tarkibda yigʻilaylik.',
      ],
      yakun: 'Bitta oilamiz, bitta dunyomiz',
    },
    sovga: {
      kirish: 'Oilangizga bizdan bir quti quvonch',
      xat: 'Bizning xonadondan',
      tilaklar: [
        ['uy', 'Xonadoningizga tinchlik va fayz.'],
        ['quyosh', 'Yorugʻ kunlar, yengil kayfiyat.'],
        ['yurak', 'Bizdan salom va mehr. Hammangizga yetadi.'],
        ['barg', 'Kichikdan kattagacha sogʻliq.'],
        ['nota', 'Toʻylar va bayramlar kuyi. Tez-tez yangrasin.'],
        ['soat', 'Mehmonga kelish uchun vaqt. Kutamiz.'],
      ],
      yakun: 'Quvonchda koʻp uchrashaylik',
    },
    milliy: {
      kirish: 'Xush kelibsiz, dasturxon tayyor',
      xat: 'Qadrli qarindoshimizga',
      tilaklar: [
        'Dasturxoningiz toʻkin, davrangiz katta boʻlsin.',
        'Farzandlaringizning toʻyida xizmat qilaylik.',
        'Xonadoningizga qut-baraka yogʻilsin.',
        'Qarindoshlik rishtamiz ipakdek mustahkam boʻlsin.',
        'Kattalarimiz omon, kichiklarimiz barkamol boʻlsin.',
        'Bordi-keldimiz hech uzilmasin.',
      ],
      yakun: 'Eshigimiz sizga doim ochiq',
    },
  },
  dost: {
    murojaat: 'sen',
    globus: {
      kirish: 'Qor yogʻsa, sarguzasht boshlanadi',
      xat: 'Qadrdonimga',
      tilaklar: [
        'Bu qorbobo senga oʻxshaydi. Hazil. Bir oz oʻxshaydi.',
        'Rejalaring erib ketmasin, muammolaring erib ketsin.',
        'Keyingi qishda haqiqiy togʻda koʻrishamiz, gap tamom.',
        'Kulgimiz qoʻshnilarni bezovta qiladigan kunlar koʻp boʻlsin.',
        'Yuzlab tanishlar orasida bittagina sen borsan.',
      ],
      yakun: 'Sendek doʻst bilan qish ham issiq',
    },
    sovga: {
      kirish: 'Silkitma, ichida omading bor',
      xat: 'Doʻstingdan',
      tilaklar: [
        ['yulduz', 'Omad. Qaytarib berish shart emas.'],
        ['samolyot', 'Oʻsha mashhur sayohatimiz. Bu yil aniq.'],
        ['quyosh', 'Yaxshi kayfiyat, muddati cheklanmagan.'],
        ['kalit', 'Katta imkoniyat kaliti. Eshigini oʻzing topasan.'],
        ['nota', 'Mashinada birga baqirib aytadigan qoʻshiq.'],
        ['toj', 'Yilning eng zoʻr doʻsti sovrini. Raqib boʻlmadi.'],
      ],
      yakun: 'Doʻstlik esa qutiga sigʻmadi',
    },
    milliy: {
      kirish: 'Taqillatmasang ham boʻladi, kiraver',
      xat: 'Qadrdon doʻstimga',
      tilaklar: [
        'Choyxona davramiz hech tarqamasin.',
        'Osh sendan, gurung mendan, barakasi Allohdan.',
        'Niyating xolis, yoʻling ravon boʻlsin.',
        'Toʻyingda karnaychidan ham baland ovoz chiqaray.',
        'Yaxshi kuningda ham, qiyin kuningda ham yoningdaman.',
        'Omad qushi yelkangga qoʻnsin va uchib ketmasin.',
      ],
      yakun: 'Doʻst uchun toʻrda joy doim bor',
    },
  },
  hamkasb: {
    murojaat: 'siz',
    globus: {
      kirish: 'Shoshilinch ishlar orasida bir lahza sokinlik',
      xat: 'Samimiyat ila',
      tilaklar: [
        'Yangi yilda rejalar aniq, natijalar quvonarli boʻlsin.',
        'Mehnatingiz har doim oʻz egasini topsin.',
        'Ish stolingizdagi tartib kabi koʻnglingiz ham xotirjam boʻlsin.',
        'Dam olish kunlaringiz haqiqiy dam olish boʻlsin.',
        'Birga ishlash imkoniyatidan mamnunmiz.',
      ],
      yakun: 'Sokin va samarali yil tilaymiz',
    },
    sovga: {
      kirish: 'Mehnatingizga munosib kichik minnatdorlik',
      xat: 'Jamoa nomidan',
      tilaklar: [
        ['yulduz', 'Yangi yutuqlar. Sizga yarashadi.'],
        ['kalit', 'Har qanday murakkab vazifaga yechim.'],
        ['soat', 'Oila va oʻzingiz uchun yetarli vaqt.'],
        ['quyosh', 'Ilhom bilan boshlanadigan tonglar.'],
        ['barg', 'Sihat-salomatlik va barqarorlik.'],
        ['toj', 'Yetakchilik. Siz unga munosibsiz.'],
      ],
      yakun: 'Siz bilan ishlash sharaf',
    },
    milliy: {
      kirish: 'Yangi yil, yangi eshiklar',
      xat: 'Yuksak ehtirom ila',
      tilaklar: [
        'Har bir ochilgan eshik yangi imkoniyat boʻlsin.',
        'Obroʻyingiz yuksak, soʻzingiz oʻtkir boʻlsin.',
        'Ishingizda rivoj, oilangizda tinchlik boʻlsin.',
        'Atrofingizda fidoyi insonlar koʻpaysin.',
        'Mehnatingiz mevasi shu xurmodek shirin boʻlsin.',
        'Yaxshi niyatlaringiz birin-ketin roʻyobga chiqsin.',
      ],
      yakun: 'Yangi yil barokatli kelsin',
    },
  },
};

/** Hammaga umumiy matnlar */
const UMUMIY = {
  sen: {
    tabrik: 'Yangi yiling muborak',
    boshidan: 'Boshidan koʻr',
    globus: { och: 'Silkit', yana: 'Yana silkit', bos: 'Sharni silkit: har qor yogʻishida senga bitta tilak chiqadi.' },
    sovga: { och: 'Lentani tort', biri: 'Qutini och', bos: 'Qutilarni birma-bir och.', salyut: 'Yana sochil' },
    milliy: { och: 'Eshikni och', biri: 'Xurmo uz', bos: 'Xurmolarni birma-bir uz: har birida bitta tilak bor.', salyut: 'Kaptarlarni uchir' },
  },
  siz: {
    tabrik: 'Yangi yilingiz muborak',
    boshidan: 'Boshidan koʻring',
    globus: { och: 'Silkiting', yana: 'Yana silkiting', bos: 'Sharni silkiting: har qor yogʻishida sizga bitta tilak chiqadi.' },
    sovga: { och: 'Lentani torting', biri: 'Qutini oching', bos: 'Qutilarni birma-bir oching.', salyut: 'Yana sochilsin' },
    milliy: { och: 'Eshikni oching', biri: 'Xurmo uzing', bos: 'Xurmolarni birma-bir uzing: har birida bitta tilak bor.', salyut: 'Kaptarlarni uchiring' },
  },
};

/** Tanlangan odam uchun shu shablonning barcha matnlari */
export function matnlar(sayt, kim) {
  const o = ODAMLAR[kim] || ODAMLAR.qarindosh;
  const u = UMUMIY[o.murojaat];
  return { murojaat: o.murojaat, tabrik: u.tabrik, boshidan: u.boshidan, ...u[sayt], ...o[sayt] };
}

/** Namunada odam almashtirilganda: [ism, kimdan, tugma, bankdagi nechanchi matn] */
export const NAMUNA = {
  sevgilim: ['Madina', 'Doim yoningdagi Jasur', 'Sevgilimga', 0],
  jufti: ['Nilufar', 'Umr yoʻldoshing Sardor', 'Turmush oʻrtogʻimga', 1],
  onam: ['Oyijon', 'Oʻgʻlingiz Aziz', 'Onamga', 0],
  otam: ['Dadajon', 'Qizingiz Malika', 'Otamga', 7],
  otaona: ['Ota-onajon', 'Farzandlaringiz', 'Ota-onamga', 1],
  buvibobo: ['Buvijon', 'Nevarangiz Kamola', 'Buvi-bobomga', 0],
  akauka: ['Bekzod', 'Akang Sherzod', 'Aka-ukamga', 1],
  opasingil: ['Sevinch', 'Opang Zilola', 'Opa-singlimga', 0],
  qarindosh: ['Karimovlar oilasi', 'Rahimovlar oilasi', 'Qarindoshlarga', 0],
  dost: ['Jamshid', 'Doʻsting Otabek', 'Doʻstimga', 0],
  hamkasb: ['Anvar Karimovich', 'Jamoangiz', 'Hamkasbimga', 0],
};

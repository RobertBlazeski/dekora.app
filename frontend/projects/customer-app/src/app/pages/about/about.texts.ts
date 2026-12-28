import { Locale } from '../../i18n/locale';

/** `**…**` in a text is shown bold. */
export interface AboutTexts {
  seoTitle: string;
  seoDesc: string;
  eyebrow: string;
  title: string;
  story: string[];
  whoTitle: string;
  marija: string;
  roki: string;
  end: string;
  facts: string[];
  cta: string;
  alt: { us: string; hands: string; table: string; first: string; badnik: string };
}

export const ABOUT: Record<Locale, AboutTexts> = {
  mk: {
    seoTitle: 'За нас: рачно изработени подароци од Тетово | Dekora',
    seoDesc: 'Роки и Марија, пар од Тетово, рачно изработуваат букети од сатенски рози, кутии и персонализирани балони. Досега над 1.000 нарачки.',
    eyebrow: 'За нас',
    title: 'Роки, Марија и многу сатенски рози',
    story: [
      'Ние сме пар од Тетово. Марија неколку месеци работеше во продавница за подароци и таму ни се роди идејата да почнеме нешто свое.',
      'За вистинско цвеќе не бевме спремни, затоа што венее. Па почнавме со сатенски рози, една по една. Вежбавме, објавувавме и пак вежбавме, а првата нарачка дојде за помалку од еден месец.',
      'Потоа дојде 8 Март: **50 нарачки за една недела.** По тоа вложивме во машина за изработка на натписи, и за матурите веќе правевме персонализирани балони, букети и кутии.',
    ],
    whoTitle: 'Кој што прави?',
    marija:
      '**Марија** ги изработува повеќето подароци. Има око за тоа што е убаво и безброј пати го направила невозможното. Најмногу сака кога ќе ѝ пратат слика направена со вештачка интелигенција и ќе прашаат: „Може вака?“ (Лага.) Опуштена е, понекогаш нешто ќе заборави, но кај неа сѐ си има свое место.',
    roki:
      '**Роки** сака секој подарок да е совршен и на време, но избегнува да ги прави со изговор дека има дебели прсти за таа работа. А плус зад себе секогаш остава хаос. Тој е задолжен за сликите, пораките, залихите и оваа веб-страница. (Здраво!)',
    end: 'Некако функционира. Досега **над 1.000 нарачки**, секоја направена во Тетово рачно и со љубов, дури понекогаш и во 4 наутро за да стигне навреме.',
    facts: ['1.000+ нарачки', 'Рачно изработено', 'Од Тетово'],
    cta: 'Погледнете ги букетите',
    alt: { us: 'Роки и Марија', hands: 'Раце што прават сатенска роза', table: 'Нашата работна маса', first: 'Нашите први букети', badnik: 'Роки и Марија во костими за Бадник' },
  },
  en: {
    seoTitle: 'About us: handmade gifts from Tetovo | Dekora',
    seoDesc: 'Roki and Marija, a couple from Tetovo, make satin rose bouquets, gift boxes and personalised balloons by hand. Over 1,000 orders so far.',
    eyebrow: 'About us',
    title: 'Roki, Marija and a lot of satin roses',
    story: [
      "We're a couple from Tetovo. Marija spent a few months working in a gift shop, and that's where we got the idea to start something of our own.",
      "We weren't ready for real flowers, because they wilt. So we started with satin roses, one at a time. We practised, posted and practised again, and the first order came in less than a month.",
      'Then came 8 March: **50 orders in one week.** After that we invested in a lettering machine, and by graduation season we were already making personalised balloons, bouquets and boxes.',
    ],
    whoTitle: 'Who does what?',
    marija:
      "**Marija** makes most of the gifts. She has an eye for what looks beautiful and has done the impossible more times than we can count. Her favourite thing is when someone sends her an AI-made picture and asks: “Can you do it like this?” (That's a lie.) She's laid-back and sometimes forgets things, but with her everything has its place.",
    roki:
      '**Roki** wants every gift to be perfect and on time, but avoids making them, claiming his fingers are too thick for the job. On top of that, he always leaves chaos behind him. He takes care of the photos, the messages, the stock and this website. (Hi!)',
    end: 'Somehow it works. **Over 1,000 orders** so far, each one made by hand in Tetovo, with love, sometimes even at 4 in the morning so it arrives on time.',
    facts: ['1,000+ orders', 'Handmade', 'From Tetovo'],
    cta: 'See the bouquets',
    alt: { us: 'Roki and Marija', hands: 'Hands making a satin rose', table: 'Our work table', first: 'Our first bouquets', badnik: 'Roki and Marija in costumes for Badnik' },
  },
  sq: {
    seoTitle: 'Rreth nesh: dhurata të punuara me dorë nga Tetova | Dekora',
    seoDesc: 'Roki dhe Marija, një çift nga Tetova, punojnë me dorë buqeta me trëndafila sateni, kuti dhe balona të personalizuara. Deri tani mbi 1.000 porosi.',
    eyebrow: 'Rreth nesh',
    title: 'Roki, Marija dhe shumë trëndafila sateni',
    story: [
      'Jemi një çift nga Tetova. Marija punoi disa muaj në një dyqan dhuratash dhe aty na lindi ideja të nisim diçka tonën.',
      'Për lule të vërteta nuk ishim gati, sepse vyshken. Kështu nisëm me trëndafila sateni, një nga një. Praktikuam, postuam dhe prapë praktikuam, dhe porosia e parë erdhi për më pak se një muaj.',
      'Pastaj erdhi 8 Marsi: **50 porosi për një javë.** Pas kësaj investuam në një makinë për mbishkrime, dhe për maturat tashmë bënim balona, buqeta dhe kuti të personalizuara.',
    ],
    whoTitle: 'Kush çfarë bën?',
    marija:
      '**Marija** punon shumicën e dhuratave. Ka sy për të bukurën dhe e ka bërë të pamundurën më shumë herë sesa mund t’i numërojmë. Më së shumti i pëlqen kur i dërgojnë një foto të bërë me inteligjencë artificiale dhe pyesin: „A mund të bëhet kështu?“ (Gënjeshtër.) Është e qetë, ndonjëherë harron diçka, por te ajo çdo gjë e ka vendin e vet.',
    roki:
      '**Roki** do që çdo dhuratë të jetë e përsosur dhe në kohë, por i shmanget punimit të tyre, me arsyetimin se ka gishta shumë të trashë për atë punë. Për më tepër, pas vetes lë gjithmonë rrëmujë. Ai merret me fotot, mesazhet, stokun dhe këtë faqe interneti. (Përshëndetje!)',
    end: 'Disi funksionon. Deri tani **mbi 1.000 porosi**, secila e bërë në Tetovë, me dorë dhe me dashuri, ndonjëherë edhe në 4 të mëngjesit që të arrijë në kohë.',
    facts: ['1.000+ porosi', 'Punuar me dorë', 'Nga Tetova'],
    cta: 'Shihni buqetat',
    alt: { us: 'Roki dhe Marija', hands: 'Duar që punojnë një trëndafil sateni', table: 'Tavolina jonë e punës', first: 'Buqetat tona të para', badnik: 'Roki dhe Marija me kostume për Badnikun' },
  },
};

/**
 * The photos, as files in public/about/. A place without a file here is not shown.
 * Only our own photos: no stock or made-up pictures.
 */
export const ABOUT_PHOTOS: Partial<Record<keyof AboutTexts['alt'], string>> = {};

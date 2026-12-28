import { Rel } from './people.service';

type Loc = 'mk' | 'en' | 'sq';

/** Words for the ribbon: the name alone first, then what people usually write for somebody like that. */
export function ribbonIdeas(loc: string, name: string, rel: Rel | null, max: number): string[] {
  const l = (loc in RIBBON ? loc : 'mk') as Loc, r = RIBBON[l], n = name.trim();
  const own = rel ? (r.rel[rel] ?? []) : [], named = r.named.map((s) => s.replace('{n}', n));
  // For a wife the anniversary comes first, for everybody else the birthday.
  const out = [...(n ? [n, ...(rel === 'wife' ? [r.anniv.replace('{n}', n), ...named.slice(1), ...own, named[0]] : [...named, ...own])] : own), ...r.any];
  return [...new Set(out)].filter((s) => s.length <= max).slice(0, 7);
}
/** A few lines to start a card with; each is a whole message that can go as it is. */
export function cardIdeas(loc: string, rel: Rel | null): string[] {
  const c = CARD[(loc in CARD ? loc : 'mk') as Loc];
  return [...((rel && c.rel[rel]) || []), ...c.any].slice(0, 4);
}

interface Words { any: string[]; rel: Partial<Record<Rel, string[]>> }
const RIBBON: Record<Loc, Words & { named: string[]; anniv: string }> = {
  mk: {
    named: ['Среќен роденден, {n}', 'Само за {n}'], anniv: 'Среќна годишнина, {n}',
    any: ['Среќен роденден', 'Те сакам', 'Ти благодарам', 'Среќна годишнина', 'Честито'],
    rel: { gf: ['Те сакам', 'Само твој', 'Засекогаш'], wife: ['Среќна годишнина', 'Засекогаш'], mom: ['За најдобрата мама', 'Те сакам, мамо'], daughter: ['Најдобрата ќерка', 'Те сакаме'], friend: ['Најдобра другарка'], sis: ['Најдобра сестра'], kid: ['Среќен прв роденден'], him: ['Само за тебе'] },
  },
  en: {
    named: ['Happy birthday, {n}', 'Just for {n}'], anniv: 'Happy anniversary, {n}',
    any: ['Happy birthday', 'I love you', 'Thank you', 'Happy anniversary', 'Congratulations'],
    rel: { gf: ['I love you', 'Forever yours'], wife: ['Happy anniversary', 'Forever'], mom: ['Best mum ever', 'Love you, mum'], daughter: ['Best daughter', 'We love you'], friend: ['Best friend'], sis: ['Best sister'], kid: ['Happy first birthday'], him: ['Just for you'] },
  },
  sq: {
    named: ['Gëzuar, {n}', 'Vetëm ti, {n}'], anniv: 'Gëzuar përvjetorin, {n}',
    any: ['Gëzuar ditëlindjen', 'Të dua', 'Faleminderit', 'Gëzuar përvjetorin', 'Urime'],
    rel: { gf: ['Të dua', 'Përgjithmonë'], wife: ['Gëzuar përvjetorin', 'Përgjithmonë'], mom: ['Për mamin më të mirë', 'Të dua, mami'], daughter: ['Vajza më e mirë', 'Të duam'], friend: ['Shoqja më e mirë'], sis: ['Motra më e mirë'], kid: ['Gëzuar 1 vjeçin'], him: ['Vetëm për ty'] },
  },
};
const CARD: Record<Loc, Words> = {
  mk: {
    any: ['Среќен роденден! Да ти се исполни сè што посакуваш.', 'Без повод. Само затоа што си ти.', 'Ти благодарам за сè.', 'Мислев на тебе, па еве.'],
    rel: {
      gf: ['Те сакам. Секој ден малку повеќе.', 'Да имаш нешто што ќе те потсетува на мене.'],
      wife: ['Со тебе сè е подобро. Среќна годишнина, љубов.', 'За сите денови што ги направи убави.'],
      mom: ['Мамо, фала ти за сè. Те сакам.', 'За најдобрата мама на светот.'],
      friend: ['Среќа е да имаш ваква другарка. Јас ја имам.', 'За сите кафиња и сите тајни.'],
      daughter: ['Среќен роденден, ќерко! Те сакаме.', 'Си ја исполнуваш куќата со радост.'],
      sis: ['Сестро, никој не ме знае како ти. Те сакам.'],
      kid: ['Среќен роденден! Расти голем и насмеан.', 'За најслаткото дете на светот.'],
      him: ['Знам дека не бараш ништо. Затоа ова.', 'Среќен роденден! Остани ваков каков што си.'],
    },
  },
  en: {
    any: ['Happy birthday! May everything you wish for come true.', 'No occasion. Just because it is you.', 'Thank you for everything.', 'I was thinking of you, so here it is.'],
    rel: {
      gf: ['I love you. A little more every day.', 'So you have something that reminds you of me.'],
      wife: ['Everything is better with you. Happy anniversary, love.', 'For all the days you made beautiful.'],
      mom: ['Mum, thank you for everything. I love you.', 'For the best mum in the world.'],
      friend: ['Lucky are those with a friend like you. I am one of them.', 'For all the coffees and all the secrets.'],
      daughter: ['Happy birthday, sweetheart! We love you.', 'You fill our home with joy.'],
      sis: ['Sister, nobody knows me like you do. I love you.'],
      kid: ['Happy birthday! Grow big and keep smiling.', 'For the sweetest child in the world.'],
      him: ['I know you never ask for anything. So here is this.', 'Happy birthday! Stay just the way you are.'],
    },
  },
  sq: {
    any: ['Gëzuar ditëlindjen! T’u plotësofshin të gjitha dëshirat.', 'Pa ndonjë rast. Vetëm sepse je ti.', 'Faleminderit për gjithçka.', 'Mendova për ty, prandaj ja.'],
    rel: {
      gf: ['Të dua. Çdo ditë pak më shumë.', 'Që të kesh diçka që të të kujtojë mua.'],
      wife: ['Me ty gjithçka është më mirë. Gëzuar përvjetorin, zemër.', 'Për të gjitha ditët që i bëre të bukura.'],
      mom: ['Mami, faleminderit për gjithçka. Të dua.', 'Për mamin më të mirë në botë.'],
      friend: ['Lum kush ka një shoqe si ti. Unë e kam.', 'Për të gjitha kafetë dhe të gjitha sekretet.'],
      daughter: ['Gëzuar ditëlindjen, bija ime! Të duam.', 'Ti e mbush shtëpinë me gëzim.'],
      sis: ['Motër, askush nuk më njeh si ti. Të dua.'],
      kid: ['Gëzuar ditëlindjen! U rritsh me buzëqeshje.', 'Për fëmijën më të ëmbël në botë.'],
      him: ['E di që nuk kërkon asgjë. Prandaj kjo.', 'Gëzuar ditëlindjen! Mbetu ashtu siç je.'],
    },
  },
};

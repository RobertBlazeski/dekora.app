/**
 * Colour and colour-group names in the shop's three languages. Products store them in Macedonian
 * (orders keep that); customers see them in their own language. Hand-written names first (they
 * read better than machine translation: "Пудра" is "Powder pink", not "Powder"), then the
 * translation saved with the product, then the Macedonian as written.
 */
const WORDS: Record<string, [en: string, sq: string]> = {
  // Dekora's palette (same as the balloon designer)
  'бела': ['White', 'E bardhë'], 'слонова коска': ['Ivory', 'Fildish'], 'крем': ['Cream', 'Krem'], 'песок': ['Sand', 'Rërë'],
  'беж': ['Beige', 'Bezhë'], 'нуд': ['Nude', 'Nude'], 'карамела': ['Caramel', 'Karamel'], 'кафеава': ['Brown', 'Kafe'],
  'чоколадна': ['Chocolate', 'Çokollatë'], 'сива': ['Grey', 'Gri'], 'графит': ['Graphite', 'Grafit'], 'црна': ['Black', 'E zezë'],
  'бледо розова': ['Pale pink', 'Rozë e zbehtë'], 'пудра': ['Powder pink', 'Rozë pudër'], 'прашлива роза': ['Dusty rose', 'Rozë e pluhurosur'],
  'праска': ['Peach', 'Pjeshkë'], 'корал пудра': ['Powder coral', 'Koral pudër'], 'корал': ['Coral', 'Koral'], 'розова': ['Pink', 'Rozë'],
  'бонбона': ['Candy pink', 'Rozë karamele'], 'фуксија': ['Fuchsia', 'Fuksia'], 'теракота': ['Terracotta', 'Terrakota'],
  'црвена': ['Red', 'E kuqe'], 'бордо': ['Burgundy', 'Bordo'], 'вино': ['Wine', 'Ngjyrë vere'],
  'бебе сина': ['Baby blue', 'Blu bebe'], 'небесна': ['Sky blue', 'Blu qielli'], 'прашлива сина': ['Dusty blue', 'Blu e pluhurosur'],
  'кралска сина': ['Royal blue', 'Blu mbretërore'], 'морнарска': ['Navy', 'Blu detare'], 'тиркиз': ['Turquoise', 'Bruz'],
  'мента': ['Mint', 'Mente'], 'јоргован': ['Lilac', 'Jargavan'], 'лаванда': ['Lavender', 'Livando'], 'виолетова': ['Purple', 'Vjollcë'],
  'евкалиптус': ['Eucalyptus', 'Eukalipt'], 'жалфија': ['Sage', 'Sherebelë'], 'маслинеста': ['Olive', 'Ulli'],
  'шумска': ['Forest green', 'Jeshile pylli'], 'лимета': ['Lime', 'Limetë'], 'жолта': ['Yellow', 'E verdhë'], 'сенф': ['Mustard', 'Mustardë'],
  'портокалова': ['Orange', 'Portokalli'], 'злато': ['Gold', 'Ari'], 'шампањ': ['Champagne', 'Shampanjë'],
  'розево злато': ['Rose gold', 'Ari rozë'], 'сребро': ['Silver', 'Argjend'],
  // Other everyday colour words
  'розева': ['Pink', 'Rozë'], 'сина': ['Blue', 'Blu'], 'светло сина': ['Light blue', 'Blu e çelët'], 'темно сина': ['Dark blue', 'Blu e errët'],
  'зелена': ['Green', 'Jeshile'], 'темно зелена': ['Dark green', 'Jeshile e errët'], 'светло зелена': ['Light green', 'Jeshile e çelët'],
  'сребрена': ['Silver', 'Argjendi'], 'златна': ['Gold', 'Ari'], 'тиркизна': ['Turquoise', 'Bruz'], 'лила': ['Lilac', 'Lila'],
  'кафена': ['Brown', 'Kafe'], 'бежова': ['Beige', 'Bezhë'], 'крафт': ['Kraft', 'Kraft'], 'шарена': ['Multicolour', 'Shumëngjyrëshe'],
  'провидна': ['Clear', 'Transparente'], 'транспарентна': ['Clear', 'Transparente'], 'светло розова': ['Light pink', 'Rozë e çelët'],
  'темно розова': ['Dark pink', 'Rozë e errët'], 'темно црвена': ['Dark red', 'E kuqe e errët'], 'мешано': ['Mixed', 'E përzier'],
  // Group names
  'рози': ['Roses', 'Trëndafila'], 'роза': ['Rose', 'Trëndafil'], 'хартија': ['Paper', 'Letër'], 'лента': ['Ribbon', 'Shirit'],
  'машна': ['Bow', 'Fjongo'], 'панделка': ['Bow', 'Fjongo'], 'кутија': ['Box', 'Kutia'], 'балони': ['Balloons', 'Balona'],
  'балон': ['Balloon', 'Balonë'], 'букет': ['Bouquet', 'Buqeta'], 'мече': ['Teddy', 'Arushi'], 'цвеќиња': ['Flowers', 'Lule'],
  'боја': ['Colour', 'Ngjyra'], 'боја на машната': ['Bow colour', 'Ngjyra e fjongos'], 'боја на лентата': ['Ribbon colour', 'Ngjyra e shiritit'],
  'боја на хартијата': ['Paper colour', 'Ngjyra e letrës'], 'боја на розите': ['Rose colour', 'Ngjyra e trëndafilave'],
  'боја на кутијата': ['Box colour', 'Ngjyra e kutisë'], 'боја на балоните': ['Balloon colour', 'Ngjyra e balonave'],
};

// Word forms: "Бели", "Бело", "Бел" all find "Бела" (the ending vowel is dropped on both sides).
const stem = (s: string) => s.replace(/[аеиоу]$/u, '');
const BY_STEM = new Map<string, [string, string]>();
for (const [k, v] of Object.entries(WORDS)) if (!BY_STEM.has(stem(k))) BY_STEM.set(stem(k), v);

export function colourName(locale: string, item: { name: string; nameEn?: string | null; nameSq?: string | null }): string {
  if (locale !== 'en' && locale !== 'sq') return item.name;
  const key = item.name.trim().toLowerCase().replace(/\s+/g, ' ');
  const hit = WORDS[key] ?? BY_STEM.get(stem(key));
  if (hit) return locale === 'en' ? hit[0] : hit[1];
  const saved = locale === 'en' ? item.nameEn : item.nameSq;
  return saved?.trim() || item.name;
}

const SIZES: Record<string, [string, string]> = {
  'мал': ['Small', 'E vogël'], 'мала': ['Small', 'E vogël'], 'мало': ['Small', 'E vogël'], 'среден': ['Medium', 'E mesme'], 'средна': ['Medium', 'E mesme'], 'средно': ['Medium', 'E mesme'],
  'голем': ['Large', 'E madhe'], 'голема': ['Large', 'E madhe'], 'големо': ['Large', 'E madhe'], 'голем сет': ['Large set', 'Set i madh'], 'мини сет': ['Mini set', 'Set mini'], 'еден букет': ['One bouquet', 'Një buqetë'],
};
/** A chosen size in the visitor's language (the bag keeps the shop's own name for it): "Среден" → "Medium", "51 рози" → "51 roses". */
export function sizeName(locale: string, name: string): string {
  if (locale !== 'en' && locale !== 'sq') return name;
  const k = name.trim().toLowerCase();
  const n = /^(\d+)\s+роз[аи]$/.exec(k);
  if (n) return locale === 'en' ? `${n[1]} roses` : `${n[1]} trëndafila`;
  return SIZES[k]?.[locale === 'en' ? 0 : 1] ?? name;
}

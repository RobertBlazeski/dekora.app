/**
 * Dekora's colour palette: the same colours (and names) as the balloon designer, so a product's
 * roses, paper or ribbon use the same shades everywhere. Keep in step with COLGROUPS / MIXES in
 * customer-app/public/designer.
 */
export interface PaletteColour {
  name: string;
  hexValue: string;
}
export interface ColourFamily {
  name: string;
  colors: PaletteColour[];
}

const fam = (name: string, list: [string, string][]): ColourFamily => ({ name, colors: list.map(([n, h]) => ({ name: n, hexValue: h })) });

export const COLOUR_FAMILIES: ColourFamily[] = [
  fam('Неутрални', [['Бела', '#F6F2EC'], ['Слонова коска', '#F3EAD8'], ['Крем', '#EFE3CF'], ['Песок', '#E2CDB2'], ['Беж', '#D4BFA3'], ['Нуд', '#D9B39A'], ['Карамела', '#C99A6E'], ['Кафеава', '#8A5A3C'], ['Чоколадна', '#5E3B2C'], ['Сива', '#B9B6B2'], ['Графит', '#5A5758'], ['Црна', '#262224']]),
  fam('Розови и црвени', [['Бледо розова', '#F4D6D8'], ['Пудра', '#EBC2C5'], ['Прашлива роза', '#C98A8E'], ['Праска', '#F6C1A4'], ['Корал пудра', '#F2A5A0'], ['Корал', '#F07F6E'], ['Розова', '#E58FA7'], ['Бонбона', '#F06BA0'], ['Фуксија', '#C2185B'], ['Теракота', '#C1684A'], ['Црвена', '#C8102E'], ['Бордо', '#8E1330'], ['Вино', '#5C1A2B']]),
  fam('Сини и виолетови', [['Бебе сина', '#AFCBE8'], ['Небесна', '#7FB3E0'], ['Прашлива сина', '#8EA8C3'], ['Кралска сина', '#2649A6'], ['Морнарска', '#1F2E55'], ['Тиркиз', '#57B7B0'], ['Мента', '#A8DCC8'], ['Јоргован', '#C8A2C8'], ['Лаванда', '#B9A6D8'], ['Виолетова', '#7B5BA6']]),
  fam('Зелени и жолти', [['Евкалиптус', '#A7BBA6'], ['Жалфија', '#8FAE8B'], ['Маслинеста', '#6E8F3A'], ['Шумска', '#3F6B4A'], ['Лимета', '#B8D45A'], ['Жолта', '#F2D16B'], ['Сенф', '#D3A13A'], ['Портокалова', '#F08A3C']]),
  fam('Сјајни', [['Злато', '#C9A36A'], ['Шампањ', '#DCC9A4'], ['Розево злато', '#D8A39A'], ['Сребро', '#C3C6CB']]),
];

export const PALETTE_COLOURS: PaletteColour[] = COLOUR_FAMILIES.flatMap((f) => f.colors);

const byHex = new Map(PALETTE_COLOURS.map((c) => [c.hexValue, c]));
const mix = (name: string, hexes: string[]) => ({ name, colors: hexes.map((h) => byHex.get(h)!).filter(Boolean) });

/** Ready combinations from the designer: one tap adds all of them. */
export const COLOUR_MIXES: { name: string; colors: PaletteColour[] }[] = [
  mix('Бордо и злато', ['#8E1330', '#F6F2EC', '#C9A36A']),
  mix('Пудра', ['#F6F2EC', '#EBC2C5', '#E58FA7']),
  mix('Црвено и злато', ['#C8102E', '#C9A36A', '#F6F2EC']),
  mix('Нуд и злато', ['#F6F2EC', '#D9B39A', '#C9A36A']),
  mix('Розево злато', ['#F4D6D8', '#F6F2EC', '#D8A39A']),
  mix('Бебе сина', ['#F6F2EC', '#AFCBE8', '#C3C6CB']),
  mix('Девојче', ['#F4D6D8', '#F06BA0', '#F6F2EC']),
  mix('Момче', ['#7FB3E0', '#F6F2EC', '#1F2E55']),
  mix('Жалфија и крем', ['#8FAE8B', '#EFE3CF', '#F6F2EC']),
  mix('Лаванда сон', ['#B9A6D8', '#F4D6D8', '#F6F2EC', '#C3C6CB']),
  mix('Матура', ['#262224', '#C9A36A', '#F6F2EC']),
  mix('Шампањ', ['#F6F2EC', '#DCC9A4', '#E2CDB2']),
];

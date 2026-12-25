import { Base, Occ } from './designs';

/** What things are called, wherever decorations are shown. */
export const DECOR = {
  mk: {
    occ: { bday: 'Роденден', first: 'Прв роденден', christ: 'Крштевка', wed: 'Свадба', baby: 'За бебе', grad: 'Матура', biz: 'За бизнис', other: 'Друго' } as Record<Occ, string>,
    base: { arch1: 'Панел', arch2: 'Два панела', ring: 'Круг', sign: 'Табла', mirror: 'Огледало', door: 'Врата', pillars: 'Столбови' } as Record<Base, string>,
    style: { columns: 'Два столба', corner: 'Преку врвот', sides: 'Две страни', base: 'Само долу', full: 'Наоколу', cascade: 'Каскада', bottom: 'Само долу', side: 'Од страна', crescent: 'Полумесечина', corners: 'По агли', pool: 'Страна и под', frame: 'Лак и под', spiral: 'Спирала', organic: 'Мешани големини', stripes: 'Ленти', mixed: 'Измешани бои' } as Record<string, string>,
    recolour: 'Бои: {n}', scene: 'Декорација: {base}, {pal}',
  },
  en: {
    occ: { bday: 'Birthday', first: 'First birthday', christ: 'Christening', wed: 'Wedding', baby: 'For a baby', grad: 'Prom', biz: 'For a business', other: 'Other' } as Record<Occ, string>,
    base: { arch1: 'Panel', arch2: 'Two panels', ring: 'Circle', sign: 'Board', mirror: 'Mirror', door: 'Door', pillars: 'Pillars' } as Record<Base, string>,
    style: { columns: 'Two columns', corner: 'Over the top', sides: 'Two sides', base: 'Only below', full: 'All around', cascade: 'Cascade', bottom: 'Only below', side: 'On the side', crescent: 'Half moon', corners: 'At the corners', pool: 'Side and floor', frame: 'Arch and floor', spiral: 'Spiral', organic: 'Mixed sizes', stripes: 'Stripes', mixed: 'Mixed colours' } as Record<string, string>,
    recolour: 'Colours: {n}', scene: 'Decoration: {base}, {pal}',
  },
  sq: {
    occ: { bday: 'Ditëlindje', first: 'Ditëlindja e parë', christ: 'Pagëzim', wed: 'Dasmë', baby: 'Për bebe', grad: 'Maturë', biz: 'Për biznes', other: 'Tjetër' } as Record<Occ, string>,
    base: { arch1: 'Panel', arch2: 'Dy panele', ring: 'Rreth', sign: 'Tabelë', mirror: 'Pasqyrë', door: 'Derë', pillars: 'Shtylla' } as Record<Base, string>,
    style: { columns: 'Dy shtylla', corner: 'Mbi krye', sides: 'Dy anë', base: 'Vetëm poshtë', full: 'Rreth e rrotull', cascade: 'Kaskadë', bottom: 'Vetëm poshtë', side: 'Anash', crescent: 'Gjysmëhënë', corners: 'Në qoshe', pool: 'Anash dhe poshtë', frame: 'Hark dhe poshtë', spiral: 'Spirale', organic: 'Madhësi të përziera', stripes: 'Shirita', mixed: 'Ngjyra të përziera' } as Record<string, string>,
    recolour: 'Ngjyrat: {n}', scene: 'Dekorim: {base}, {pal}',
  },
};
export const OCCS: readonly Occ[] = ['bday', 'first', 'christ', 'wed', 'baby', 'grad', 'biz', 'other'];
export const SHAPES: readonly Base[] = ['arch1', 'arch2', 'ring', 'sign', 'mirror', 'door', 'pillars'];
/** Every layout of the balloons except the one drawn with a finger (that one lives in the full editor). */
export const LAYOUTS: Record<Base, string[]> = {
  arch1: ['columns', 'corner', 'sides', 'base', 'full'], arch2: ['corner', 'sides', 'base', 'full'], ring: ['cascade', 'side', 'crescent', 'bottom', 'full'],
  sign: ['cascade', 'corners', 'pool', 'frame'], mirror: ['side', 'corner', 'base'], door: ['spiral', 'organic', 'corners'], pillars: ['spiral', 'stripes', 'mixed'],
};

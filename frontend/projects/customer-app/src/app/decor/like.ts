import { DecorItem } from '../core/api/decor-items.api';
import { Base, Occ } from './designs';
import { OCCS } from './words';

const SHAPE: [RegExp, Base][] = [[/круг|обрач/i, 'ring'], [/табла/i, 'sign'], [/огледало/i, 'mirror'], [/два\s+(лачни\s+)?панел/i, 'arch2'], [/врата/i, 'door'], [/столбови за влез/i, 'pillars'], [/панел/i, 'arch1']];
const COLOUR: [RegExp, string][] = [[/сафари/i, 'safari'], [/жалфија/i, 'sage'], [/циклама|фуксија/i, 'fuchsia'], [/црвен/i, 'red'], [/бордо/i, 'wine'], [/нуд/i, 'nude'], [/корал/i, 'coral'], [/сина|сино/i, 'baby'], [/розов|розев|рози/i, 'powder']];

/** The drawn cousin of a photographed decoration: what to open in the designer for "one like this". */
export function like(i: DecorItem): Record<string, string> {
  const t = i.title, all = `${t} ${i.description}`, q: Record<string, string> = {}, base = SHAPE.find(([r]) => r.test(t))?.[1], pal = (COLOUR.find(([r]) => r.test(t)) ?? COLOUR.find(([r]) => r.test(all)))?.[1];
  if ((OCCS as readonly string[]).includes(i.occasion)) q['occ'] = i.occasion as Occ;
  if (base) q['base'] = base;
  if (pal) q['pal'] = pal;
  return q;
}

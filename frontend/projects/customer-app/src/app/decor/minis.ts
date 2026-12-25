import { Design } from './designs';
import * as E from './engine';

const kept = new Map<string, string>();
/** A small still picture of a design, for the choices (without words: no lettering inside an image). Drawn once, then only shown. */
export function mini(d: Design, room = true): string {
  const k = JSON.stringify([room, d.base, d.style[d.base], d.cols, d.dens, d.seed, d.panel, d.sign.bg, d.orient, d.vin.lines, d.sign.lines, d.mirror, d.drape, d.ringBack, d.ringPrint.fill, d.neon, d.num, d.numPos, d.peds, d.flo, d.hand ? d.fstrokes[d.base] : d.fstrokes[d.base]?.length, d.strokes[d.base], d.rub?.[d.base], d.biz, d.scene, d.wall]);
  let u = kept.get(k);
  if (!u) {
    u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-20 36 440 416" width="264" height="250">${(E.drawMini(d, { room }) as string).replace(/<text[\s\S]*?<\/text>/g, '')}</svg>`);
    if (kept.size > 80) kept.clear();
    kept.set(k, u);
  }
  return u;
}

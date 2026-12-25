import { fill as plain } from '../core/texts';

const FAMILIES = ['400 20px "Great Vibes"', '400 20px "Marck Script"', '600 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"', '700 20px Manrope', '800 20px Manrope'];
let sheet: Promise<void> | null = null;
/** The vinyl lettering fonts, asked for only where a decoration is drawn; `said` = the letters that will be needed. */
export async function lettering(said = 'Аa'): Promise<void> {
  await (sheet ??= new Promise((ok) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'designer/fonts/lettering.css';
    l.onload = l.onerror = () => ok();
    document.head.append(l);
  }));
  await Promise.all(FAMILIES.map((f) => document.fonts.load(f, said).catch(() => null)));
}

let css: Promise<string> | null = null;
/** The same fonts as text, for a drawing that has to carry them inside. */
export function carried(): Promise<string> {
  return (css ??= (async () => {
    const base = new URL('designer/fonts/', document.baseURI).href;
    let t = await (await fetch(base + 'lettering.css')).text();
    const files = [...new Set([...t.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]))];
    const data = await Promise.all(files.map(async (f) => dataUrl(await (await fetch(base + f)).blob())));
    files.forEach((f, i) => (t = t.split(`url(${f})`).join(`url(${data[i]})`)));
    return t;
  })().catch(() => { css = null; return ''; }));
}
export const dataUrl = (b: Blob): Promise<string> =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = no;
    r.readAsDataURL(b);
  });

/** `fill` that also accepts {name+} (a name in the form Albanian needs after "për"); the plain name where that form isn't known. */
export const fill = (s: string, v: Record<string, string | number>): string => plain(s, v).replaceAll('{name+}', String(v['name'] ?? ''));

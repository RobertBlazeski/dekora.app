/** "балони", "baloni", "декорација", "decoration", "balona": the person is after a balloon decoration. */
export function isDecorQuery(q: string): boolean {
  return /(^|\s)(бал|bal|декор|dekor|decor|лак|arch|роденденска)/i.test(q.trim());
}

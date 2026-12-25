// What a browser has and the test environment doesn't.
class Quiet {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): [] {
    return [];
  }
}
const g = globalThis as unknown as Record<string, unknown>;
g['IntersectionObserver'] ??= Quiet;
g['ResizeObserver'] ??= Quiet;
g['matchMedia'] ??= (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

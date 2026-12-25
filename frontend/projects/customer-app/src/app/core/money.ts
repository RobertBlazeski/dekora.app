export function formatDen(n: number): string {
  return Math.round(n).toLocaleString('en-US').replace(/,/g, '.');
}

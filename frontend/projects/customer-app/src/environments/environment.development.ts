// Dev: talk to the API on whatever host the page was opened from, so the same build works on
// this PC (localhost) and from a phone on the same Wi-Fi (http://<PC-IP>:4200). SSR runs in
// Node (no window) and uses localhost. Plain HTTP: Node doesn't trust the dev HTTPS cert.
const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

export const environment = {
  production: false,
  apiUrl: `http://${host}:5297/api`,
  siteUrl: 'https://dekora.mk',
};
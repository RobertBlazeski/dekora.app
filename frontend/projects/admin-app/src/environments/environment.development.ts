// Dev: same-host API/shop so the dashboard also works from a phone on the same Wi-Fi.
const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

export const environment = {
  production: false,
  apiUrl: `http://${host}:5297/api`,
  shopUrl: `http://${host}:4200/mk`,
};
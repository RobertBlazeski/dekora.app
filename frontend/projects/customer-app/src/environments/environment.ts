// __API_URL__ / __SITE_URL__ are substituted at build time (Docker: projects/customer-app/Dockerfile,
// Netlify: scripts/netlify-build.sh). The API URL must be absolute — Node's fetch during SSR has
// no browser "current origin" to resolve a relative path against.
export const environment = {
  production: true,
  apiUrl: '__API_URL__',
  /** The shop's public address (canonical links, structured data). */
  siteUrl: '__SITE_URL__',
};

import { bootstrapApplication } from '@angular/platform-browser';
import { configureImages } from '@dekora/shared';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { environment } from './environments/environment';

// On the real shop (dekora.mk) photos load from the shop's own address, where Cloudflare keeps
// them close to the visitor; in development straight from the API. Cards ask for 640px copies.
const host = typeof window !== 'undefined' ? window.location.hostname : '';
configureImages({
  origin: environment.production && /(^|\.)dekora\.mk$/.test(host) ? window.location.origin : null,
  defaultWidth: 640,
});

bootstrapApplication(App, appConfig).catch((err) => console.error(err));

import { bootstrapApplication } from '@angular/platform-browser';
import { configureImages } from '@dekora/shared';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Lists and previews in the dashboard need small copies, not the full photo.
configureImages({ defaultWidth: 640 });

bootstrapApplication(App, appConfig).catch((err) => console.error(err));

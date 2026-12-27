import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { configureImages } from '@dekora/shared';
import { App } from './app/app';
import { config } from './app/app.config.server';

// The page the server sends asks for the same 640px photos as the browser (main.ts), so a phone
// never starts downloading the full-size originals before the page takes over.
configureImages({ defaultWidth: 640 });

const bootstrap = (context: BootstrapContext) => bootstrapApplication(App, config, context);

export default bootstrap;

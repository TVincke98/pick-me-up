import { bootstrapApplication } from '@angular/platform-browser';
import { provideServiceWorker } from '@angular/service-worker';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [
    provideServiceWorker('ngsw-worker.js', {
      enabled: !/localhost|127\.0\.0\.1/.test(location.hostname),
      registrationStrategy: 'registerWhenStable:30000'
    })
  ]
}).catch((error: unknown) => console.error(error));

import { Injectable, effect, inject } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class PrivateMediaService {
  private readonly auth = inject(AuthService);
  private readonly cache = new Map<string, Blob>();
  private readonly limit = 32 * 1024 * 1024;
  private bytes = 0;

  constructor() {
    effect(() => {
      if (!this.auth.authorized()) {
        this.cache.clear();
        this.bytes = 0;
      }
    });
  }

  async load(input: string, signal: AbortSignal): Promise<Blob> {
    if (!this.auth.authorized()) throw new Error('Geen toegang.');
    // Ondersteunt zowel de oude assetpaden als nieuwe bucketpaden.
    const path = input.replace(/^\/?assets\//, '');
    if (!/^(photos|videos)\//.test(path) ||
        path.split('/').some(part => part === '..' || part === '.' || !part) ||
        /[\\?#]/.test(path)) {
      throw new Error('Ongeldig mediapad.');
    }

    // Alleen in deze reeds geautoriseerde, geopende app.
    // Geen IndexedDB, localStorage of service-worker-cache voor de media.
    if (!navigator.onLine) {
      const cached = this.cache.get(path);
      if (cached) return cached;
      throw new Error('Deze herinnering is nog niet offline beschikbaar.');
    }

    // Online altijd opnieuw server-side controleren; nooit terugvallen
    // op een cache bij geweigerde toegang of een mislukte aanvraag.
    this.remove(path);
    const blob = await this.auth.downloadPrivateMedia(path, signal);
    if (signal.aborted || !this.auth.authorized()) {
      throw new Error('Deze aanvraag is niet meer actief.');
    }
    if (blob.size <= this.limit) {
      this.remove(path); // Ook correct bij overlappende aanvragen.
      while (this.bytes + blob.size > this.limit && this.cache.size) {
        const oldest = this.cache.keys().next().value;
        if (oldest === undefined) break;
        this.remove(oldest);
      }
      this.cache.set(path, blob);
      this.bytes += blob.size;
    }
    return blob;
  }

  private remove(path: string): void {
    const old = this.cache.get(path);
    if (old) this.bytes -= old.size;
    this.cache.delete(path);
  }
}

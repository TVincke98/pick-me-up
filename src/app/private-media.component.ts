import { Component, Input, OnChanges, OnDestroy, inject, signal } from '@angular/core';
import { PrivateMediaService } from './private-media.service';

@Component({
  selector: 'app-private-media',
  standalone: true,
  template: `
    <div [class]="type === 'video' ? 'video-placeholder' : 'photo-placeholder'">
      @if (mediaUrl(); as url) {
        @if (type === 'video') {
          <video [src]="url" loop autoplay playsinline
                 controls preload="metadata" (error)="onMediaError()"></video>
        } @else {
          <img [src]="url" [alt]="alt" (error)="onMediaError()">
        }
      } @else {
        <div class="photo-fallback" role="status">
          <span aria-hidden="true">♡</span>
          @if (loading()) {
            <small>Even je herinnering ophalen…</small>
          } @else {
            <small>{{ message() }}</small>
            <button type="button" class="primary-button" (click)="reload()">
              Probeer opnieuw
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .photo-fallback { padding: 16px; text-align: center; }
    .photo-fallback small { overflow-wrap: anywhere; }
  `]
})
export class PrivateMediaComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) path!: string;
  @Input({ required: true }) type!: 'photo' | 'video';
  @Input() alt = '';

  private readonly media = inject(PrivateMediaService);
  private controller?: AbortController;
  readonly mediaUrl = signal<string | null>(null);
  readonly loading = signal(false);
  readonly message = signal('');

  ngOnChanges(): void {
    void this.reload();
  }

  async reload(): Promise<void> {
    this.controller?.abort();
    this.releaseUrl();

    const controller = new AbortController();
    this.controller = controller;
    this.loading.set(true);
    this.message.set('');

    try {
      const blob = await this.media.load(this.path, controller.signal);
      if (controller.signal.aborted || this.controller !== controller) return;
      this.mediaUrl.set(URL.createObjectURL(blob));
    } catch (error) {
      if (controller.signal.aborted || this.controller !== controller) return;
      // Geef geen tokens, objectpaden of serverdetails op het scherm weer.
      this.message.set(navigator.onLine
        ? 'Deze herinnering kon niet worden geladen.'
        : 'Deze herinnering is offline nog niet beschikbaar.');
    } finally {
      if (this.controller === controller) this.loading.set(false);
    }
  }

  onMediaError(): void {
    this.releaseUrl();
    this.message.set('Dit bestand kon niet worden afgespeeld of getoond.');
  }

  private releaseUrl(): void {
    const url = this.mediaUrl();
    this.mediaUrl.set(null);
    if (url) URL.revokeObjectURL(url);
  }

  ngOnDestroy(): void {
    this.controller?.abort();
    this.controller = undefined;
    this.releaseUrl();
  }
}

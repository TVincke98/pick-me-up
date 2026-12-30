import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { PICK_ME_UPS } from './pick-me-up.data';
import { AuthService } from './auth.service';
import { PickMeUp } from './pick-me-up.model';
import { PrivateMediaComponent } from './private-media.component';
import { SudokuComponent } from './sudoku/sudoku.component';

type View = 'home' | 'item' | 'favorites' | 'sudoku';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, PrivateMediaComponent, SudokuComponent],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit, OnDestroy {
  readonly view = signal<View>('home');
  readonly currentItem = signal<PickMeUp | null>(null);
  public readonly authService = inject(AuthService);
  private readonly itemBackView = signal<'home' | 'favorites'>('home');
  readonly favorites = signal<string[]>(this.readFavorites());
  readonly shakeEnabled = signal(false);
  readonly motionMessage = signal('');
  readonly items = PICK_ME_UPS;
  private lastShakeAt = 0;
  private lastIds: string[] = [];
  private motionHandler?: (event: DeviceMotionEvent) => void;
  private hasReceivedMotion = false;
  private lastAcceleration: { x: number; y: number; z: number } | null = null;
  readonly showWelcome = signal(!this.hasSeenWelcome());
  public inviteCode = '';

  get favoriteItems(): PickMeUp[] {
    return this.items.filter(item => this.favorites().includes(item.id));
  }

  private hasSeenWelcome(): boolean {
    try {
      return localStorage.getItem('pick-me-up-welcome-seen') === 'true';
    } catch {
      return false;
    }
  }

  continueFromWelcome(): void {
    try {
      localStorage.setItem('pick-me-up-welcome-seen', 'true');
    } catch {
      // De app blijft bruikbaar als localStorage niet beschikbaar is.
    }

    this.showWelcome.set(false);
  }

  async enableShake(): Promise<void> {
    if (!window.isSecureContext) {
      this.motionMessage.set(
        'De bewegingssensor vereist een beveiligde HTTPS-verbinding. Open de app via HTTPS.'
      );
      return;
    }

    if (typeof DeviceMotionEvent === 'undefined') {
      this.motionMessage.set(
        'Deze browser ondersteunt geen bewegingssensor.'
      );
      return;
    }

    try {
      const motionEvent = DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };

      if (typeof motionEvent.requestPermission === 'function') {
        const permission = await motionEvent.requestPermission();

        if (permission !== 'granted') {
          this.motionMessage.set(
            'Toegang tot de bewegingssensor geweigerd. Controleer de browserinstellingen.'
          );
          return;
        }
      }

      this.hasReceivedMotion = false;
      this.lastAcceleration = null;

      this.attachMotionListener();
      this.shakeEnabled.set(true);
      this.motionMessage.set('Sensor geactiveerd. Beweeg je gsm even.');

    } catch (error) {
      console.error('Motion permission error:', error);
      this.motionMessage.set(
        'De bewegingssensor kon niet geactiveerd worden.'
      );
    }
  }

  private attachMotionListener(): void {
    if (this.motionHandler) return;

    this.motionHandler = (event: DeviceMotionEvent) => {
      const direct = event.acceleration;
      const gravity = event.accelerationIncludingGravity;
      const acceleration =
        direct?.x != null && direct.y != null && direct.z != null
          ? direct
          : gravity;

      if (
        !acceleration ||
        acceleration.x == null ||
        acceleration.y == null ||
        acceleration.z == null
      ) {
        return;
      }

      const current = {
        x: acceleration.x,
        y: acceleration.y,
        z: acceleration.z
      };

      if (!this.hasReceivedMotion) {
        this.hasReceivedMotion = true;
        this.motionMessage.set(
          'Bewegingssensor werkt! Schud zachtjes met je gsm.'
        );
      }

      if (this.lastAcceleration) {
        const dx = current.x - this.lastAcceleration.x;
        const dy = current.y - this.lastAcceleration.y;
        const dz = current.z - this.lastAcceleration.z;

        const change = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const now = Date.now();

        if (change > 12 && now - this.lastShakeAt > 1400) {
          this.lastShakeAt = now;
          this.showRandomItem();
        }
      }

      this.lastAcceleration = current;
    };

    window.addEventListener('devicemotion', this.motionHandler, {
      passive: true
    });
  }

  showRandomItem(): void {
    if (!this.items.length) return;
    if (this.view() !== 'item') this.itemBackView.set('home');
    const id = this.currentItem()?.id
    if (id)
      this.lastIds.push(id);
    if (this.lastIds.length > 20 || this.lastIds.length >= this.items.length)
      this.lastIds.shift()

    const choices = this.items.length > 1 ? this.items.filter(item => !this.lastIds.includes(item?.id)) : this.items;
    const next = choices[Math.floor(Math.random() * choices.length)];
    this.currentItem.set(next);
    this.view.set('item');
  }

  toggleFavorite(item: PickMeUp): void {
    const next = this.favorites().includes(item.id)
      ? this.favorites().filter(id => id !== item.id)
      : [...this.favorites(), item.id];
    this.favorites.set(next);
    try { localStorage.setItem('pick-me-up-favorites', JSON.stringify(next)); } catch { /* private browsing can block storage */ }
  }

  isFavorite(item: PickMeUp): boolean {
    return this.favorites().includes(item.id);
  }

  openFavorites(): void { this.view.set('favorites'); }
  goHome(): void { this.view.set('home'); }

  openFavoriteItem(item: PickMeUp): void {
    this.currentItem.set(item);
    this.itemBackView.set('favorites');
    this.view.set('item');
  }

  openSudoku(): void { this.view.set('sudoku'); }

  goBackFromItem(): void { this.view.set(this.itemBackView()); }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    if (this.view() === 'item') this.goBackFromItem();
    else this.goHome();
  }

  private readFavorites(): string[] {
    try {
      const saved = localStorage.getItem('pick-me-up-favorites');
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch { return []; }
  }

  async submitInvite(): Promise<void> {
    const activated =
      await this.authService.activateInvite(this.inviteCode);

    if (activated) {
      this.inviteCode = '';
    }
  }

  ngOnInit(): void {
    this.authService.initialize();
  }

  ngOnDestroy(): void {
    if (this.motionHandler) window.removeEventListener('devicemotion', this.motionHandler);
  }
}

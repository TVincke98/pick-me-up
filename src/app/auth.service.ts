import { Injectable, signal } from '@angular/core';
import {
  createClient,
  SupabaseClient
} from '@supabase/supabase-js';

import {
  SUPABASE_URL,
  SUPABASE_KEY
} from './supabase.config';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private supabase: SupabaseClient = createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    }
  );

  readonly authorized = signal(false);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  async initialize(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      // Lees de uitnodigingscode uit de URL.
      const url = new URL(window.location.href);
      const invite = url.searchParams.get('invite');

      // Verwijder de code meteen uit de zichtbare URL.
      if (invite) {
        url.searchParams.delete('invite');
        window.history.replaceState({}, '', url.toString());
      }

      // Kijk of er al een sessie bestaat.
      const { data: sessionData } =
        await this.supabase.auth.getSession();

      if (!sessionData.session) {
        if (!invite) {
          this.authorized.set(false);
          return;
        }

        // Automatisch account aanmaken.
        const { error } =
          await this.supabase.auth.signInAnonymously();

        if (error) {
          throw error;
        }
      }

      // Uitnodigingscode activeren.
      if (invite) {
        const { data, error } = await this.supabase.rpc(
          'claim_invite',
          { invite_code: invite }
        );

        if (error || !data) {
          this.error.set('Deze uitnodiging is ongeldig of al gebruikt.');
          this.authorized.set(false);
          return;
        }
      }

      // Controleer of dit account toegang heeft.
      const { data: userData, error: userError } =
        await this.supabase.auth.getUser();

      if (userError || !userData.user) {
        this.authorized.set(false);
        return;
      }

      const { data: device, error: deviceError } =
        await this.supabase
          .from('allowed_devices')
          .select('user_id')
          .eq('user_id', userData.user.id)
          .maybeSingle();

      this.authorized.set(!!device);
    } catch (error) {
      console.error(error);
      this.error.set('Er kon geen toegang worden verleend.');
      this.authorized.set(false);
    } finally {
      this.loading.set(false);
    }
  }

  async downloadPrivateMedia(
    path: string,
    signal: AbortSignal
  ): Promise<Blob> {
    if (!this.authorized()) {
      throw new Error('Geen toegang.');
    }

    const { data, error } = await this.supabase.storage
      .from('pick-me-up-media')
      .download(path, {}, { cache: 'no-store', signal });

    if (error) throw error;
    if (!data || !this.authorized()) {
      throw new Error('Geen toegang of bestand ontbreekt.');
    }
    return data;
  }
}
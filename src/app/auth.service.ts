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
      const url = new URL(window.location.href);
      const invite = url.searchParams.get('invite');

      // Ondersteuning voor bestaande uitnodigingslinks.
      if (invite) {
        const activated = await this.activateInvite(invite);

        if (activated) {
          url.searchParams.delete('invite');
          window.history.replaceState({}, '', url.toString());
        }

        return;
      }

      // Controleer of dit apparaat al toegang heeft.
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

      if (deviceError) {
        throw deviceError;
      }

      this.authorized.set(!!device);
    } catch (error) {
      console.error('Auth error:', error);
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

  async activateInvite(inviteCode: string): Promise<boolean> {
    const invite = inviteCode.trim();

    if (!invite) {
      this.error.set('Vul een uitnodigingscode in.');
      return false;
    }

    this.loading.set(true);
    this.error.set(null);

    try {
      const { data: sessionData, error: sessionError } =
        await this.supabase.auth.getSession();

      if (sessionError) {
        throw sessionError;
      }

      // Maak een anonieme gebruiker aan indien nodig.
      if (!sessionData.session) {
        const { error } =
          await this.supabase.auth.signInAnonymously();

        if (error) {
          throw error;
        }
      }

      // Claim de uitnodiging.
      const { data, error } = await this.supabase.rpc(
        'claim_invite',
        { invite_code: invite }
      );

      if (error) {
        throw error;
      }

      if (!data) {
        this.error.set(
          'Deze uitnodiging is ongeldig of al gebruikt.'
        );
        this.authorized.set(false);
        return false;
      }

      this.authorized.set(true);
      return true;
    } catch (error) {
      console.error('Invite error:', error);

      this.error.set(
        error instanceof Error
          ? error.message
          : 'Er kon geen toegang worden verleend.'
      );

      this.authorized.set(false);
      return false;
    } finally {
      this.loading.set(false);
    }
  }
}
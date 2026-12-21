import { Component, inject, output, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe } from './i18n';
import { Icon } from './icons';
import { LangPicker } from './widgets';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

@Component({
  selector: 'b-auth', standalone: true, imports: [Icon, TPipe, LangPicker],
  template: `
  <main class="auth">
    <div class="auth-top">
      <button type="button" class="btn ghost" (click)="back.emit()"><b-icon name="chevron-left" [size]="17"></b-icon>{{ 'a.backSite' | t }}</button>
      <b-lang></b-lang>
    </div>
    <section class="auth-card" aria-labelledby="a-title">
      <div class="auth-brand"><span class="mark"><b-icon name="router" [size]="22"></b-icon></span><strong>{{ providerName() }}</strong></div>
      @switch (mode()) {
        @case ('login') {
          <h1 id="a-title">{{ 'a.login' | t }}</h1>
          <p class="muted">{{ 'a.loginHint' | t }}</p>
          <form class="stack" (submit)="$event.preventDefault(); login()">
            <div class="field"><label class="fl" for="a-email">{{ 'f.email' | t }}</label><input id="a-email" class="inp" name="email" type="email" autocomplete="email" required [value]="form.email" (input)="form.email = val($event)"></div>
            <div class="field"><label class="fl" for="a-pass">{{ 'f.password' | t }}</label>
              <div class="pw"><input id="a-pass" class="inp" name="password" [type]="reveal() ? 'text' : 'password'" autocomplete="current-password" required [value]="form.password" (input)="form.password = val($event)">
                <button type="button" class="icon-btn" [attr.aria-label]="'a.reveal' | t" [attr.aria-pressed]="reveal()" (click)="reveal.set(!reveal())"><b-icon [name]="reveal() ? 'eye-off' : 'eye'" [size]="18"></b-icon></button></div></div>
            @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ 'a.enter' | t }}</button>
          </form>
          <div class="row between">
            <button type="button" class="link" (click)="go('forgot')">{{ 'a.forgot' | t }}</button>
            <button type="button" class="link" (click)="go('register')">{{ 'a.register' | t }}</button>
          </div>
        }
        @case ('register') {
          <h1 id="a-title">{{ 'a.register' | t }}</h1>
          <p class="muted">{{ 'a.registerHint' | t }}</p>
          <form class="stack" (submit)="$event.preventDefault(); register()">
            <div class="field"><label class="fl" for="r-name">{{ 'f.name' | t }}</label><input id="r-name" class="inp" name="name" autocomplete="name" required [value]="form.name" (input)="form.name = val($event)"></div>
            <div class="field"><label class="fl" for="r-prov">{{ 'f.providerName' | t }}</label><input id="r-prov" class="inp" name="providerName" required [value]="form.providerName" (input)="form.providerName = val($event)"></div>
            <div class="field"><label class="fl" for="r-email">{{ 'f.email' | t }}</label><input id="r-email" class="inp" name="email" type="email" autocomplete="email" required [value]="form.email" (input)="form.email = val($event)"></div>
            <div class="field"><label class="fl" for="r-whats">{{ 'f.whatsapp' | t }}</label><input id="r-whats" class="inp mono" name="whatsapp" autocomplete="tel" [value]="form.whatsapp" (input)="form.whatsapp = val($event)"></div>
            <div class="field"><label class="fl" for="r-pass">{{ 'f.password' | t }}</label>
              <div class="pw"><input id="r-pass" class="inp" name="password" [type]="reveal() ? 'text' : 'password'" autocomplete="new-password" required [value]="form.password" (input)="form.password = val($event)">
                <button type="button" class="icon-btn" [attr.aria-label]="'a.reveal' | t" [attr.aria-pressed]="reveal()" (click)="reveal.set(!reveal())"><b-icon [name]="reveal() ? 'eye-off' : 'eye'" [size]="18"></b-icon></button></div>
              <small class="hint">{{ 'a.passHint' | t }}</small></div>
            @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ 'a.createAccount' | t }}</button>
          </form>
          <button type="button" class="link" (click)="go('login')">{{ 'a.haveAccount' | t }}</button>
        }
        @case ('forgot') {
          <h1 id="a-title">{{ 'a.forgot' | t }}</h1>
          <p class="muted">{{ 'a.forgotHint' | t }}</p>
          <form class="stack" (submit)="$event.preventDefault(); forgot()">
            <div class="field"><label class="fl" for="f-email">{{ 'f.email' | t }}</label><input id="f-email" class="inp" name="email" type="email" autocomplete="email" required [value]="form.email" (input)="form.email = val($event)"></div>
            @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ 'a.sendReset' | t }}</button>
          </form>
          <button type="button" class="link" (click)="go('login')">{{ 'a.backLogin' | t }}</button>
        }
        @default {
          <h1 id="a-title">{{ 'a.newPass' | t }}</h1>
          <form class="stack" (submit)="$event.preventDefault(); reset()">
            <div class="field"><label class="fl" for="n-pass">{{ 'a.newPass' | t }}</label><input id="n-pass" class="inp" name="password" type="password" autocomplete="new-password" required [value]="form.password" (input)="form.password = val($event)"><small class="hint">{{ 'a.passHint' | t }}</small></div>
            @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ 'a.savePass' | t }}</button>
          </form>
        }
      }
    </section>
  </main>`,
})
export class AuthView {
  api = inject(Api);
  i18n = inject(I18n);
  back = output<void>();
  done = output<void>();
  mode = signal<Mode>(new URLSearchParams(location.search).get('reset') ? 'reset' : 'login');
  error = signal('');
  reveal = signal(false);
  form = { name: '', providerName: '', email: '', whatsapp: '', password: '' };
  val(event: Event): string { return (event.target as HTMLInputElement).value; }
  providerName(): string { return this.api.pub().provider?.name || 'Bremilo'; }
  go(mode: Mode): void { this.error.set(''); this.mode.set(mode); }
  async login(): Promise<void> {
    this.error.set('');
    const out = await this.api.attempt(() => this.api.post('/api/auth/login', this.form));
    if (!out.ok) { this.error.set(out.error); return; }
    await this.api.loadMe(); this.done.emit();
  }
  async register(): Promise<void> {
    this.error.set('');
    const out = await this.api.attempt(() => this.api.post('/api/auth/register', this.form));
    if (!out.ok) { this.error.set(out.error); return; }
    await this.api.refresh(); await this.api.loadMe(); this.done.emit();
  }
  async forgot(): Promise<void> {
    this.error.set('');
    const out = await this.api.attempt(() => this.api.post('/api/auth/forgot', { email: this.form.email }));
    if (!out.ok) { this.error.set(out.error); return; }
    this.api.notify(String(out.data['message'] || ''));
  }
  async reset(): Promise<void> {
    this.error.set('');
    const token = new URLSearchParams(location.search).get('reset') || '';
    const out = await this.api.attempt(() => this.api.post('/api/auth/reset', { token, password: this.form.password }));
    if (!out.ok) { this.error.set(out.error); return; }
    this.api.notify(this.i18n.t('a.passChanged')); this.form.password = ''; this.mode.set('login');
  }
}

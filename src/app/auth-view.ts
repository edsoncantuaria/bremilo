import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './api';
import { dict, type Lang } from './i18n';

@Component({
  selector: 'z-auth', standalone: true, imports: [FormsModule],
  template: `
  <main class="auth-wrap">
    <section class="auth-card">
      <button type="button" class="linklike" (click)="back.emit()">← {{ t('backSite') }}</button>
      <div class="brand dark"><span class="brand-mark">Z</span><strong>Zelink</strong></div>
      @if (mode() === 'login') {
        <h1>{{ t('login') }}</h1>
        <form (ngSubmit)="login()">
          <label>{{ t('email') }}<input name="email" type="email" autocomplete="email" required [(ngModel)]="form.email"></label>
          <label>{{ t('password') }}<input name="password" type="password" autocomplete="current-password" required [(ngModel)]="form.password"></label>
          <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ t('login') }}</button>
        </form>
        <div class="row between">
          <button type="button" class="linklike" (click)="mode.set('forgot')">{{ t('forgot') }}</button>
          <button type="button" class="linklike" (click)="mode.set('register')">{{ t('register') }}</button>
        </div>
      } @else if (mode() === 'register') {
        <h1>{{ t('register') }}</h1>
        <p class="muted">Crio a conta do meu provedor e já cadastro planos e bairros de cobertura.</p>
        <form (ngSubmit)="register()">
          <label>{{ t('name') }}<input name="name" autocomplete="name" required [(ngModel)]="form.name"></label>
          <label>{{ t('providerName') }}<input name="providerName" required [(ngModel)]="form.providerName"></label>
          <label>{{ t('email') }}<input name="email" type="email" autocomplete="email" required [(ngModel)]="form.email"></label>
          <label>WhatsApp do provedor<input name="whatsapp" autocomplete="tel" [(ngModel)]="form.whatsapp"></label>
          <label>{{ t('password') }}<input name="password" type="password" autocomplete="new-password" required [(ngModel)]="form.password"></label>
          <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ t('register') }}</button>
        </form>
        <button type="button" class="linklike" (click)="mode.set('login')">{{ t('login') }}</button>
      } @else if (mode() === 'forgot') {
        <h1>{{ t('forgot') }}</h1>
        <form (ngSubmit)="forgot()">
          <label>{{ t('email') }}<input name="email" type="email" autocomplete="email" required [(ngModel)]="form.email"></label>
          <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ t('sendReset') }}</button>
        </form>
        <button type="button" class="linklike" (click)="mode.set('login')">{{ t('login') }}</button>
      } @else {
        <h1>{{ t('newPassword') }}</h1>
        <form (ngSubmit)="reset()">
          <label>{{ t('newPassword') }}<input name="password" type="password" autocomplete="new-password" required [(ngModel)]="form.password"></label>
          <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ t('savePassword') }}</button>
        </form>
      }
    </section>
  </main>`,
})
export class AuthView {
  api = inject(Api);
  @Input() lang: Lang = 'pt-BR';
  @Output() back = new EventEmitter<void>();
  @Output() done = new EventEmitter<void>();
  mode = signal<'login' | 'register' | 'forgot' | 'reset'>(new URLSearchParams(location.search).get('reset') ? 'reset' : 'login');
  form = { name: '', providerName: '', email: '', whatsapp: '', password: '' };
  t(key: string): string { return dict[this.lang][key] ?? key; }
  async login(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/auth/login', this.form));
    if (result) { await this.api.loadMe(); this.done.emit(); }
  }
  async register(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/auth/register', this.form));
    if (result) { await this.api.refresh(); await this.api.loadMe(); this.done.emit(); }
  }
  async forgot(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/auth/forgot', { email: this.form.email }));
    if (result) this.api.notify(String(result['message'] || ''));
  }
  async reset(): Promise<void> {
    const token = new URLSearchParams(location.search).get('reset') || '';
    const result = await this.api.run(() => this.api.post('/api/auth/reset', { token, password: this.form.password }));
    if (result) { this.api.notify('Senha trocada. Eu entro com a nova senha.'); this.mode.set('login'); }
  }
}

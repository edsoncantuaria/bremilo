import { Component, inject, signal } from '@angular/core';
import { Api } from './api';
import { Landing } from './landing';
import { AuthView } from './auth-view';
import { AdminView } from './admin-view';
import { AdminOps } from './admin-ops';
import { SubscriberView } from './subscriber-view';
import type { Lang } from './i18n';

interface NavItem { id: string; label: string; }

@Component({
  selector: 'z-root', standalone: true,
  imports: [Landing, AuthView, AdminView, AdminOps, SubscriberView],
  template: `
    @if (!ready()) {
      <main class="auth-wrap"><p class="coverage-result ok" role="status">Carregando o Zelink…</p></main>
    } @else if (screen() === 'site') {
      <z-landing [lang]="lang()" (langChange)="lang.set($event)" (enter)="enter()"></z-landing>
    } @else if (screen() === 'auth') {
      <z-auth [lang]="lang()" (back)="goSite()" (done)="afterAuth()"></z-auth>
    } @else {
      <div class="app-shell">
        <header class="app-top">
          <button type="button" class="brand dark" (click)="screen.set('site')">
            @if (providerLogo()) { <img [src]="providerLogo()" alt=""> } @else { <span class="brand-mark">Z</span> }
            <strong>{{ providerName() }}</strong>
          </button>
          <div class="row">
            <span class="who">{{ api.user()?.name }} · {{ api.user()?.role === 'admin' ? 'provedor' : 'assinante' }}</span>
            <button type="button" class="btn ghost small" (click)="logout()">Sair</button>
          </div>
        <nav class="coverage-strip app-strip" aria-label="Navegação do sistema">
          @for (item of navItems(); track item.id) {
            <button type="button" [class.on]="view() === item.id" (click)="openView(item.id)">{{ item.label }}</button>
          }
        </nav>
        </header>
        <main class="app-main">
          @if (api.user()?.role === 'admin') {
            @if (['mapa','cobertura','leads'].includes(view())) { <z-admin [view]="view()" (navigate)="openView($event.view, $event.filter)"></z-admin> }
            @else { <z-admin-ops [view]="view()" [filter]="viewFilter()" (navigate)="openView($event.view, $event.filter)"></z-admin-ops> }
          } @else {
            <z-subscriber [view]="view()"></z-subscriber>
          }
        </main>
      </div>
    }
    @if (api.toast()) {
      <div class="toast" role="status"><span>{{ api.toast() }}</span>
        @if (api.toastAction(); as act) {
          <button type="button" class="toast-action" (click)="act.run(); api.toast.set('')">{{ act.label }}</button>
        }
      </div>
    }
  `,
})
export class App {
  api = inject(Api);
  screen = signal<'site' | 'auth' | 'app'>('site');
  view = signal('mapa');
  viewFilter = signal('');
  lang = signal<Lang>('pt-BR');
  ready = signal(false);
  openView(nextView: string, filter = ''): void {
    this.viewFilter.set(filter);
    this.view.set(nextView);
  }
  constructor() {
    void this.api.run(async () => {
      await this.api.loadPublic();
      await this.api.loadMe();
      if (location.hash === '#campanha') {
        window.setTimeout(() => document.getElementById('campanha')?.scrollIntoView(), 300);
      }
      this.ready.set(true);
    });
  }
  providerName(): string {
    return this.api.admin()?.provider.name || this.api.sub()?.provider.name || this.api.pub().provider?.name || 'Zelink';
  }
  providerLogo(): string {
    return this.api.admin()?.provider.logo || this.api.sub()?.provider.logo || this.api.pub().provider?.logo || '';
  }
  navItems(): NavItem[] {
    if (this.api.user()?.role === 'admin') {
      return [
        { id: 'mapa', label: 'Mapa e planos' }, { id: 'cobertura', label: 'Cobertura' },
        { id: 'leads', label: 'Pedidos' }, { id: 'assinantes', label: 'Assinantes' },
        { id: 'faturas', label: 'Faturas' }, { id: 'chamados', label: 'Chamados' },
        { id: 'provedor', label: 'Provedor' },
      ];
    }
    return [
      { id: 'inicio', label: 'Fibra' }, { id: 'faturas', label: 'Faturas' },
      { id: 'suporte', label: 'Suporte' }, { id: 'velocidade', label: 'Velocidade' },
    ];
  }
  enter(): void {
    if (this.api.user()) { this.afterAuth(); } else { queueMicrotask(() => this.screen.set('auth')); }
  }
  goSite(): void { queueMicrotask(() => this.screen.set('site')); }
  afterAuth(): void {
    this.viewFilter.set('');
    this.view.set(this.api.user()?.role === 'admin' ? 'mapa' : 'inicio');
    queueMicrotask(() => this.screen.set('app'));
    window.scrollTo(0, 0);
  }
  async logout(): Promise<void> {
    await this.api.post('/api/auth/logout', {}).catch(() => undefined);
    this.api.user.set(null); this.api.admin.set(null); this.api.sub.set(null);
    queueMicrotask(() => this.screen.set('site'));
  }
}

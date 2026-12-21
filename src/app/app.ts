import { Component, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe } from './i18n';
import { Nav } from './nav';
import { Icon, type IconName } from './icons';
import { LangPicker, Modal } from './widgets';
import { Landing } from './landing';
import { AuthView } from './auth-view';
import { OpsView } from './ops-view';
import { NetworkView } from './network-view';
import { PlansView } from './plans-view';
import { SubscribersView } from './subscribers-view';
import { BillingView } from './billing-view';
import { SupportView } from './support-view';
import { ReportsView, AccountView } from './reports-view';
import { SubscriberView } from './subscriber-view';

interface NavItem { id: string; label: string; icon: IconName; }
const STORE_SIDE = 'bremilo.side';

@Component({
  selector: 'b-root', standalone: true,
  imports: [
    Icon, TPipe, LangPicker, Modal, Landing, AuthView, OpsView, NetworkView, PlansView, SubscribersView,
    BillingView, SupportView, ReportsView, AccountView, SubscriberView,
  ],
  template: `
    @if (!ready()) {
      <main class="boot" role="status"><b-icon name="router" [size]="22"></b-icon><span>{{ 'c.loading' | t }}</span></main>
    } @else if (screen() === 'site') {
      <b-landing (enter)="enter()"></b-landing>
    } @else if (screen() === 'auth') {
      <b-auth (back)="goSite()" (done)="afterAuth()"></b-auth>
    } @else {
      <div class="shell" [class.collapsed]="collapsed()">
        <aside class="side" [attr.aria-label]="'nav.main' | t">
          <div class="side-brand">
            @if (logo()) { <img class="brand-logo" [src]="logo()" alt=""> } @else { <span class="mark"><b-icon name="router" [size]="20"></b-icon></span> }
            <span class="side-name">{{ providerName() }}</span>
          </div>
          <nav class="side-nav">
            @for (item of items(); track item.id) {
              <button type="button" class="side-item" [class.on]="nav.view() === item.id" [attr.aria-current]="nav.view() === item.id ? 'page' : null"
                [attr.aria-label]="item.label" [attr.data-tip]="collapsed() ? item.label : null" (click)="nav.go(item.id)">
                <b-icon [name]="item.icon" [size]="20"></b-icon><span class="side-label">{{ item.label }}</span>
              </button>
            }
          </nav>
          <div class="side-foot">
            <button type="button" class="side-item" [attr.aria-label]="(collapsed() ? 'nav.expand' : 'nav.collapse') | t"
              [attr.data-tip]="collapsed() ? ('nav.expand' | t) : null" (click)="toggleSide()">
              <b-icon [name]="collapsed() ? 'panel-left-open' : 'panel-left-close'" [size]="20"></b-icon><span class="side-label">{{ 'nav.collapse' | t }}</span>
            </button>
            <b-lang [dark]="true" [up]="true"></b-lang>
            <div class="side-user">
              <span class="side-who"><strong>{{ api.user()?.name }}</strong><small>{{ (api.user()?.role === 'admin' ? 'role.admin' : 'role.subscriber') | t }}</small></span>
              <button type="button" class="side-item compact" [attr.aria-label]="'c.signout' | t" [attr.data-tip]="'c.signout' | t" (click)="logout()"><b-icon name="log-out" [size]="19"></b-icon></button>
            </div>
          </div>
        </aside>

        <div class="work">
          <header class="work-top">
            <span class="brand-sm">
              @if (logo()) { <img class="brand-logo" [src]="logo()" alt=""> } @else { <span class="mark sm"><b-icon name="router" [size]="18"></b-icon></span> }
              <strong>{{ providerName() }}</strong>
            </span>
            <span class="row">
              <b-lang></b-lang>
              @if (api.user()?.role === 'subscriber') {
                <button type="button" class="icon-btn" [attr.aria-label]="'c.signout' | t" (click)="logout()"><b-icon name="log-out" [size]="18"></b-icon></button>
              }
            </span>
          </header>
          <main class="work-main" id="conteudo">
            @if (api.user()?.role === 'admin') {
              @switch (nav.view()) {
                @case ('ops') { <b-ops></b-ops> }
                @case ('network') { <b-network></b-network> }
                @case ('plans') { <b-plans></b-plans> }
                @case ('subscribers') { <b-subscribers></b-subscribers> }
                @case ('billing') { <b-billing></b-billing> }
                @case ('support') { <b-support></b-support> }
                @case ('reports') { <b-reports></b-reports> }
                @case ('account') { <b-account></b-account> }
              }
            } @else {
              <b-subscriber [view]="nav.view()"></b-subscriber>
            }
          </main>
        </div>

        <nav class="bottombar" [attr.aria-label]="'nav.main' | t">
          @for (item of barItems(); track item.id) {
            <button type="button" class="bar-item" [class.on]="nav.view() === item.id" [attr.aria-current]="nav.view() === item.id ? 'page' : null" (click)="nav.go(item.id)">
              <b-icon [name]="item.icon" [size]="21"></b-icon><span>{{ item.label }}</span>
            </button>
          }
          @if (moreItems().length) {
            <button type="button" class="bar-item" [class.on]="moreActive()" (click)="more.set(true)">
              <b-icon name="menu" [size]="21"></b-icon><span>{{ 'nav.more' | t }}</span>
            </button>
          }
        </nav>
      </div>
      @if (more()) {
        <b-modal [heading]="'nav.more' | t" (closed)="more.set(false)">
          <div class="more-list">
            @for (item of moreItems(); track item.id) {
              <button type="button" class="more-item" [class.on]="nav.view() === item.id" (click)="nav.go(item.id); more.set(false)">
                <b-icon [name]="item.icon" [size]="20"></b-icon>{{ item.label }}
              </button>
            }
            <button type="button" class="more-item" (click)="more.set(false); logout()"><b-icon name="log-out" [size]="20"></b-icon>{{ 'c.signout' | t }}</button>
          </div>
        </b-modal>
      }
    }
    @if (api.toast()) {
      <div class="toast" role="status" aria-live="polite">
        <span>{{ api.toast() }}</span>
        @if (api.toastAction(); as act) { <button type="button" class="toast-act" (click)="act.run(); api.dismiss()">{{ act.label }}</button> }
        <button type="button" class="toast-x" [attr.aria-label]="'c.close' | t" (click)="api.dismiss()"><b-icon name="x" [size]="16"></b-icon></button>
      </div>
    }
  `,
})
export class App {
  api = inject(Api);
  nav = inject(Nav);
  i18n = inject(I18n);
  screen = signal<'site' | 'auth' | 'app'>('site');
  ready = signal(false);
  more = signal(false);
  collapsed = signal(this.readSide());

  constructor() {
    void this.api.run(async () => {
      await this.api.loadPublic();
      await this.api.loadMe();
      if (new URLSearchParams(location.search).get('reset')) this.screen.set('auth');
      this.ready.set(true);
    });
  }
  private readSide(): boolean { try { return localStorage.getItem(STORE_SIDE) === '1'; } catch { return false; } }
  toggleSide(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    try { localStorage.setItem(STORE_SIDE, next ? '1' : '0'); } catch { /* ignora */ }
  }
  providerName(): string {
    return this.api.admin()?.provider.name || this.api.sub()?.provider.name || this.api.pub().provider?.name || 'Bremilo';
  }
  logo(): string {
    return this.api.admin()?.provider.logo || this.api.sub()?.provider.logo || '';
  }
  items(): NavItem[] {
    const t = (k: string): string => this.i18n.t(k);
    if (this.api.user()?.role === 'admin') {
      return [
        { id: 'ops', label: t('nav.ops'), icon: 'layout-list' }, { id: 'network', label: t('nav.network'), icon: 'network' },
        { id: 'plans', label: t('nav.plans'), icon: 'package' }, { id: 'subscribers', label: t('nav.subscribers'), icon: 'users' },
        { id: 'billing', label: t('nav.billing'), icon: 'receipt' }, { id: 'support', label: t('nav.support'), icon: 'headset' },
        { id: 'reports', label: t('nav.reports'), icon: 'chart-column' }, { id: 'account', label: t('nav.account'), icon: 'settings' },
      ];
    }
    return [
      { id: 'home', label: t('nav.home'), icon: 'wifi' }, { id: 'invoices', label: t('nav.invoices'), icon: 'receipt' },
      { id: 'help', label: t('nav.help'), icon: 'headset' }, { id: 'speed', label: t('nav.speed'), icon: 'gauge' },
    ];
  }
  barItems(): NavItem[] { const all = this.items(); return all.length > 5 ? all.slice(0, 4) : all; }
  moreItems(): NavItem[] { const all = this.items(); return all.length > 5 ? all.slice(4) : []; }
  moreActive(): boolean { return this.moreItems().some((i) => i.id === this.nav.view()); }
  enter(): void { if (this.api.user()) this.afterAuth(); else queueMicrotask(() => this.screen.set('auth')); }
  goSite(): void { queueMicrotask(() => this.screen.set('site')); }
  afterAuth(): void {
    this.nav.go(this.api.user()?.role === 'admin' ? 'ops' : 'home');
    queueMicrotask(() => this.screen.set('app'));
    window.scrollTo(0, 0);
  }
  async logout(): Promise<void> {
    await this.api.post('/api/auth/logout', {}).catch(() => undefined);
    this.api.user.set(null); this.api.admin.set(null); this.api.sub.set(null);
    this.api.dismiss();
    queueMicrotask(() => this.screen.set('site'));
  }
}

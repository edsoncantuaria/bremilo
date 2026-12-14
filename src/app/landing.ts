import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './api';
import { dict, money, cepMask, type Lang } from './i18n';
import { ZCalendar, ZInfo, ZLanguagePicker, ZSelect, ZStateIcon, type Option } from './widgets';
import type { Plan } from '../../shared/types';

@Component({
  selector: 'z-landing', standalone: true, imports: [FormsModule, ZCalendar, ZInfo, ZLanguagePicker, ZSelect, ZStateIcon],
  template: `
  <div class="landing">
    <header class="land-top">
      <a class="brand" href="#" (click)="go($event,'top')">
        @if (api.pub().provider?.logo) { <img [src]="api.pub().provider!.logo" alt=""> } @else { <span class="brand-mark">Z</span> }
        <strong>{{ providerName() }}</strong>
      </a>
      <div class="land-actions">
        <z-language-picker [value]="lang" (valueChange)="setLang($event)"></z-language-picker>
        <button type="button" class="btn lime" (click)="enter.emit()">{{ t('subscriberArea') }}</button>
      </div>
    </header>

    <section class="hero" id="top">
      <div class="coverage-map hero-map">
        <svg viewBox="0 0 1120 460" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mapa de cobertura com nós de fibra ligados por linhas tracejadas">
          <defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(234,247,239,0.08)"/></pattern></defs>
          <rect width="1120" height="460" fill="url(#grid)"/>
          @for (line of fiberLines; track line; let li = $index) {
            <path [attr.d]="line" class="fiber-line"/>
            @for (p of pulses[li]; track $index) {
              <circle [attr.cx]="p.x" [attr.cy]="p.y" r="3" class="fiber-pulse" [style.animation-delay.ms]="li * 400 + $index * 900"/>
            }
          }
          @for (node of nodes(); track node.label) {
            <g class="fiber-node"><circle [attr.cx]="node.x" [attr.cy]="node.y" r="4.5"/><circle [attr.cx]="node.x" [attr.cy]="node.y" r="10" class="node-ring"/>
            <text [attr.x]="node.x > 900 ? node.x - 18 : node.x + 18" [attr.y]="node.y + 4" [attr.text-anchor]="node.x > 900 ? 'end' : 'start'">{{ node.label }}</text></g>
          }
        </svg>
      </div>
      <div class="hero-overlay">
        <p class="eyebrow">{{ providerName() }} · fibra óptica</p>
        <h1>{{ t('tagline') }}</h1>
        <p class="hero-sub">{{ t('coverageText') }}</p>
        <form class="cep-form" (ngSubmit)="checkCep()">
          <label class="sr" for="cep">{{ t('cepPlaceholder') }}</label>
          <input id="cep" name="cep" inputmode="numeric" autocomplete="postal-code" [placeholder]="t('cepPlaceholder')" [(ngModel)]="cep">
          <button type="submit" class="btn hero-cta">{{ t('checkCep') }}</button>
        </form>
        @if (coverageResult()) {
          <p class="coverage-result" [class.ok]="coverageResult()!.covered" role="status">
            {{ coverageResult()!.covered ? t('covered') + ' ' + coverageResult()!.area : t('notCovered') }}
          </p>
        }
        <div class="speed-ruler" aria-hidden="true">
          @for (plan of api.pub().plans; track plan.id) {
            <div class="ruler-row"><span>{{ plan.downMbps }} Mbps</span><i [style.width.%]="rulerWidth(plan)"></i></div>
          }
        </div>
      </div>
      <div class="map-caption">{{ t('coverageTitle') }} · {{ api.pub().coverage.length }} bairros cadastrados
        <z-info text="Cada nó é um bairro cadastrado pelo provedor. A consulta por CEP confere a faixa registrada, sem estimativa."></z-info>
      </div>
    </section>

    <section class="band" id="planos">
      <div class="band-head"><h2>{{ t('plansTitle') }}</h2><p>{{ t('plansText') }}</p></div>
      @if (!api.pub().plans.length) { <p class="empty">{{ t('empty') }}</p> }
      <div class="plan-ruler">
        @for (plan of api.pub().plans; track plan.id) {
          <article class="plan-row" [class.featured]="plan.featured">
            <div class="plan-speed"><strong>{{ plan.downMbps }}</strong><span>Mbps {{ t('down') }} · {{ plan.upMbps }} {{ t('up') }}</span>
              <i [style.width.%]="rulerWidth(plan)"></i></div>
            <div class="plan-main">
              <h3>{{ plan.name }} @if (plan.featured) { <em>{{ t('featured') }}</em> }</h3>
              <p>{{ plan.benefits }}</p>
              <p class="plan-meta">{{ plan.equipment }} · {{ t('install') }} {{ plan.installCents ? money(plan.installCents) : t('free') }} · {{ t('loyalty') }} {{ plan.loyaltyMonths }} {{ t('months') }}</p>
            </div>
            @if (plan.photo) { <img class="plan-photo" [src]="plan.photo" [alt]="plan.equipment"> }
            <div class="plan-price"><strong>{{ money(plan.priceCents) }}</strong><span>{{ t('month') }}</span>
              <button type="button" class="btn primary" (click)="choosePlan(plan)">{{ t('hire') }}</button></div>
          </article>
        }
      </div>
    </section>

    <section class="band alt" id="cobertura">
      <div class="band-head"><h2>{{ t('coverageTitle') }}</h2><p>{{ t('coverageText') }}</p></div>
      <div class="coverage-list">
        @for (area of api.pub().coverage; track area.id) {
          <div class="coverage-item"><span class="node-dot" aria-hidden="true"></span>
            <strong>{{ area.district }}</strong><span>{{ area.city }}</span>
            <span class="tabular">CEP {{ cepMask(area.cepStart) }} – {{ cepMask(area.cepEnd) }}</span></div>
        } @empty { <p class="empty">{{ t('empty') }}</p> }
      </div>
    </section>

    <section class="band campaign" id="campanha">
      <p class="eyebrow">{{ t('campaign') }}</p>
      <h2>{{ api.pub().provider?.campaignTitle || t('campaign') }}</h2>
      <p>{{ api.pub().provider?.campaignText }}</p>
      <div class="row">
        <button type="button" class="btn lime" (click)="choosePlan(api.pub().plans[0])">{{ t('hire') }}</button>
        @if (whatsappLink()) { <a class="btn ghost-light" [href]="whatsappLink()" target="_blank" rel="noopener" (click)="track('whatsapp-campanha')">{{ t('talkWhats') }}</a> }
      </div>
    </section>

    <section class="band" id="contratar">
      <div class="band-head"><h2>{{ t('hire') }}</h2><p>Dados, escolha do dia e confirmação do provedor.</p></div>
      <form class="lead-form" (ngSubmit)="sendLead()">
        <label>{{ t('name') }}<input name="name" autocomplete="name" required [(ngModel)]="lead.name"></label>
        <label>{{ t('email') }}<input name="email" type="email" autocomplete="email" required [(ngModel)]="lead.email"></label>
        <label>{{ t('phone') }}<input name="phone" autocomplete="tel" required [(ngModel)]="lead.phone"></label>
        <label>CEP<input name="leadCep" inputmode="numeric" required [(ngModel)]="lead.cep"></label>
        <label class="wide">{{ t('address') }}<input name="address" autocomplete="street-address" required [(ngModel)]="lead.address"></label>
        <label>{{ t('choosePlan') }}<z-select [options]="planOptions()" [value]="lead.planId" (valueChange)="lead.planId = $event"></z-select></label>
        <label>{{ t('installDay') }}<z-select [options]="windowOptions()" [value]="lead.window" (valueChange)="lead.window = $event"></z-select></label>
        <div class="wide"><z-calendar [value]="lead.installDate" (valueChange)="lead.installDate = $event"></z-calendar></div>
        <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ t('sendLead') }}</button>
        @if (leadResult()) { <p class="coverage-result ok" role="status">{{ leadResult() }}</p> }
      </form>
    </section>

    <section class="band alt" id="faq">
      <div class="band-head"><h2>{{ t('faq') }}</h2></div>
      <div class="faq-list">
        @for (item of faqItems(); track item.q) {
          <div class="faq-item"><button type="button" [attr.aria-expanded]="openFaq() === item.q" (click)="openFaq.set(openFaq() === item.q ? '' : item.q)">{{ item.q }}<z-state-icon variant="plus" [open]="openFaq() === item.q"></z-state-icon></button>
          @if (openFaq() === item.q) { <p>{{ item.a }}</p> }</div>
        }
      </div>
    </section>

    <footer class="land-foot">
      <div><strong>{{ providerName() }}</strong><p>{{ api.pub().provider?.legalName }} {{ api.pub().provider?.cnpj }}</p><p>{{ api.pub().provider?.address }}</p></div>
      <div><p>{{ api.pub().provider?.email }} · {{ api.pub().provider?.phone }}</p>
      @if (whatsappLink()) { <a [href]="whatsappLink()" target="_blank" rel="noopener" (click)="track('whatsapp-rodape')">{{ t('talkWhats') }}</a> }</div>
    </footer>
    <nav class="coverage-strip" aria-label="Atalhos">
      <button type="button" (click)="scrollTo('planos')">{{ t('plans') }}</button>
      <button type="button" (click)="scrollTo('cobertura')">{{ t('coverage') }}</button>
      <button type="button" (click)="scrollTo('contratar')">{{ t('hire') }}</button>
      <button type="button" (click)="enter.emit()">{{ t('subscriberArea') }}</button>
    </nav>
  </div>`,
})
export class Landing {
  api = inject(Api);
  @Input() lang: Lang = 'pt-BR';
  @Output() langChange = new EventEmitter<Lang>();
  @Output() enter = new EventEmitter<void>();
  cep = '';
  lead = { name: '', email: '', phone: '', cep: '', address: '', planId: '', installDate: '', window: 'manhã' };
  coverageResult = signal<{ covered: boolean; area: string } | null>(null);
  leadResult = signal('');
  openFaq = signal('');
  fiberLines = [
    'M480 390 C610 310 660 280 760 210 S960 110 1050 75',
    'M480 390 C640 370 740 360 860 295 S990 235 1060 190',
    'M760 210 C820 265 840 285 860 295',
    'M620 110 C680 155 720 185 760 210',
  ];
  /** pontos amostrados sobre cada curva de fibra: o pulso percorre a linha (só opacity/transform) */
  pulses: { x: number; y: number }[][] = [
    [{ x: 579, y: 329 }, { x: 656, y: 281 }, { x: 879, y: 142 }, { x: 981, y: 101 }],
    [{ x: 610, y: 373 }, { x: 720, y: 351 }, { x: 945, y: 252 }, { x: 1010, y: 219 }],
    [{ x: 804, y: 251 }, { x: 833, y: 277 }, { x: 851, y: 290 }],
    [{ x: 669, y: 147 }, { x: 711, y: 177 }, { x: 742, y: 198 }],
  ];
  money = money; cepMask = cepMask;
  t(key: string): string { return dict[this.lang][key] ?? key; }
  providerName(): string { return this.api.pub().provider?.name || 'Zelink'; }
  setLang(value: string): void { this.lang = value as Lang; this.langChange.emit(this.lang); }
  go(event: Event, id: string): void { event.preventDefault(); this.scrollTo(id); }
  scrollTo(id: string): void { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }
  rulerWidth(plan: Plan): number { const max = Math.max(1, ...this.api.pub().plans.map((p) => p.downMbps)); return Math.max(8, (plan.downMbps / max) * 100); }
  nodes(): { x: number; y: number; label: string }[] {
    const spots = [[560, 355], [760, 210], [985, 95], [860, 295], [1005, 200], [620, 110], [670, 330], [910, 145]];
    const areas = this.api.pub().coverage.slice(0, spots.length);
    return areas.map((area, i) => ({ x: spots[i][0], y: spots[i][1], label: areas.filter((a) => a.district === area.district).length > 1 ? `${area.district} · ${area.city}` : area.district }));
  }
  whatsappLink(): string {
    const whats = this.api.pub().provider?.whatsapp;
    return whats ? `https://wa.me/${whats}?text=${encodeURIComponent('Olá, gostaria de consultar a disponibilidade de fibra.')}` : '';
  }
  planOptions(): Option[] { return this.api.pub().plans.map((p) => ({ value: String(p.id), label: `${p.name} · ${money(p.priceCents)}${this.t('month')}` })); }
  windowOptions(): Option[] { return [{ value: 'manhã', label: this.t('morning') }, { value: 'tarde', label: this.t('afternoon') }]; }
  faqItems(): { q: string; a: string }[] { return [1, 2, 3].map((i) => ({ q: this.t(`faq${i}q`), a: this.t(`faq${i}a`) })); }
  async track(kind: string): Promise<void> { await this.api.post('/api/conversions', { kind, slug: this.api.pub().provider?.slug }).catch(() => undefined); }
  async checkCep(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/coverage/check', { cep: this.cep, slug: this.api.pub().provider?.slug }));
    if (result) {
      const area = result['area'] as { district?: string; city?: string } | null;
      this.coverageResult.set({ covered: result['covered'] === true, area: area ? `${area.district}, ${area.city}.` : '' });
      this.lead.cep = this.cep;
    }
  }
  choosePlan(plan: Plan | undefined): void {
    if (plan) this.lead.planId = String(plan.id);
    void this.track('cta-contratar');
    this.scrollTo('contratar');
  }
  async sendLead(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/leads', { ...this.lead, planId: Number(this.lead.planId) || null, slug: this.api.pub().provider?.slug }));
    if (result) { this.leadResult.set(String(result['message'] || '')); this.api.notify(this.leadResult()); }
  }
}

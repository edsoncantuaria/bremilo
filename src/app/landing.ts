import { Component, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, StatusPipe, MoneyPipe, CepPipe, cepMask } from './i18n';
import { Icon } from './icons';
import {
  Calendar, Check, LangPicker, Ruler, Segmented, SignalBars, type Option,
} from './widgets';
import type { CoverageArea, Plan } from '../../shared/types';

interface CoverageResult { covered: boolean; area: CoverageArea | null; cep: string; }

@Component({
  selector: 'b-landing', standalone: true,
  imports: [Icon, TPipe, StatusPipe, MoneyPipe, CepPipe, LangPicker, Calendar, Check, Ruler, Segmented, SignalBars],
  template: `
  <div class="land">
    <header class="land-top">
      <a class="brand" href="#topo" (click)="go($event, 'topo')">
        @if (api.pub().provider?.logo) { <img class="brand-logo" [src]="api.pub().provider!.logo" alt=""> } @else { <span class="mark"><b-icon name="router" [size]="20"></b-icon></span> }
        <strong>{{ providerName() }}</strong>
      </a>
      <nav class="land-links" [attr.aria-label]="'nav.main' | t">
        <a href="#planos" (click)="go($event, 'planos')">{{ 'l.nav.plans' | t }}</a>
        <a href="#cobertura" (click)="go($event, 'cobertura')">{{ 'l.nav.coverage' | t }}</a>
        <a href="#perguntas" (click)="go($event, 'perguntas')">{{ 'l.nav.faq' | t }}</a>
      </nav>
      <div class="row">
        <b-lang></b-lang>
        <button type="button" class="btn ghost" (click)="enter.emit()"><b-icon name="user-round" [size]="17"></b-icon><span class="hide-sm">{{ 'l.area' | t }}</span><span class="show-sm">{{ 'l.areaShort' | t }}</span></button>
      </div>
    </header>

    <section class="photo-band" id="topo">
      <img class="photo" src="images/hero-fiber.jpg" width="1280" height="960" [alt]="'l.photoAlt' | t" fetchpriority="high">
      <span class="photo-tint" aria-hidden="true"></span>
      <small class="photo-credit">{{ 'l.photoCredit' | t }}</small>
    </section>

    <section class="console" id="consulta" aria-labelledby="h-consulta">
      <div class="console-head">
        <p class="eyebrow">{{ 'l.eyebrow' | t: { name: providerName() } }}</p>
        <h1 id="h-consulta">{{ 'l.h1' | t }}</h1>
        <p class="lead">{{ 'l.sub' | t }}</p>
      </div>

      <div class="proof">
        <form class="step" (submit)="$event.preventDefault(); check()">
          <h2 class="step-title"><span class="step-dot" [class.done]="!!result()"><b-icon [name]="result() ? 'check' : 'map-pin'" [size]="14" [stroke]="2.25"></b-icon></span>{{ 'l.step.cep' | t }}</h2>
          <div class="step-body">
            <label class="field"><span class="fl">{{ 'l.cep' | t }}</span>
              <input #cepInput class="inp mono" name="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9" [placeholder]="'l.cepPh' | t" [value]="cep()" (input)="onCep($event)" required>
            </label>
            <div class="chips" role="group" [attr.aria-label]="'l.examples' | t">
              @for (ex of examples(); track ex.cep) {
                <button type="button" class="chip" (click)="useExample(ex.cep)"><span>{{ ex.label | t }}</span> <b class="mono">{{ ex.cep | cep }}</b></button>
              }
            </div>
            <button type="submit" class="btn primary big" [disabled]="api.busy()">{{ (api.busy() ? 'l.checking' : 'l.check') | t }}</button>
            @if (cepError()) { <p class="field-error" role="alert">{{ cepError() }}</p> }
          </div>
        </form>

        @if (result(); as r) {
          <div class="step" [class.settle]="true">
            <h2 class="step-title"><span class="step-dot" [class.done]="r.covered" [class.off]="!r.covered"><b-icon [name]="r.covered ? 'check' : 'x'" [size]="14" [stroke]="2.25"></b-icon></span>{{ 'l.step.coverage' | t }}</h2>
            <div class="step-body">
              <div class="cov-answer" role="status">
                <b-signal [level]="r.covered ? 4 : 0"></b-signal>
                @if (r.covered && r.area) {
                  <p><strong>{{ 'l.covered' | t: { district: r.area.district, city: r.area.city } }}</strong>
                    <small class="mono">{{ 'l.range' | t: { from: (r.area.cepStart | cep), to: (r.area.cepEnd | cep) } }}</small></p>
                } @else {
                  <p><strong>{{ 'l.notCovered' | t }}</strong><small>{{ 'l.notCoveredHint' | t }}</small></p>
                }
              </div>
            </div>
          </div>

          @if (r.covered) {
            <div class="step settle">
              <h2 class="step-title"><span class="step-dot" [class.done]="!!plan()"><b-icon [name]="plan() ? 'check' : 'gauge'" [size]="14" [stroke]="2.25"></b-icon></span>{{ 'l.step.plan' | t }}</h2>
              <div class="step-body">
                <div class="plan-pick" role="radiogroup" [attr.aria-label]="'l.planPick' | t">
                  @for (p of api.pub().plans; track p.id) {
                    <button type="button" role="radio" class="plan-opt" [class.on]="planId() === String(p.id)" [attr.aria-checked]="planId() === String(p.id)" (click)="pickPlan(p)">
                      <span class="po-speed mono">{{ planId() === String(p.id) ? shown() : p.downMbps }}<small>Mbps</small></span>
                      <b-ruler [value]="p.downMbps" [max]="maxSpeed()"></b-ruler>
                      <span class="po-name">{{ p.name }}@if (p.featured) { <em>{{ 'l.featured' | t }}</em> }</span>
                      <span class="po-price mono">{{ p.priceCents | money }}<small>{{ 'l.perMonth' | t }}</small></span>
                    </button>
                  } @empty { <p class="muted">{{ 'c.empty' | t }}</p> }
                </div>
              </div>
            </div>
          }

          @if (r.covered && plan(); as p) {
            <div class="step settle">
              <h2 class="step-title"><span class="step-dot" [class.done]="!!installDate()"><b-icon [name]="installDate() ? 'check' : 'calendar-clock'" [size]="14" [stroke]="2.25"></b-icon></span>{{ 'l.step.install' | t }}</h2>
              <div class="step-body two">
                <b-calendar [value]="installDate()" (valueChange)="installDate.set($event)"></b-calendar>
                <div>
                  <p class="fl">{{ 'f.window' | t }}</p>
                  <b-seg [options]="windows()" [value]="period()" (valueChange)="period.set($event)" [label]="'f.window' | t"></b-seg>
                  <p class="muted small-gap">{{ 'l.dateHint' | t }}</p>
                </div>
              </div>
            </div>

            @if (installDate()) {
              <div class="step settle">
                <h2 class="step-title"><span class="step-dot"><b-icon name="file-text" [size]="14" [stroke]="2.25"></b-icon></span>{{ 'l.step.contract' | t }}</h2>
                <div class="step-body">
                  <dl class="ledger">
                    <div><dt>{{ 'f.plan' | t }}</dt><dd>{{ p.name }} · <span class="mono">{{ p.downMbps }}/{{ p.upMbps }} Mbps</span></dd></div>
                    <div><dt>{{ 'l.monthly' | t }}</dt><dd class="mono">{{ p.priceCents | money }}</dd></div>
                    <div><dt>{{ 'l.installFee' | t }}</dt><dd class="mono">{{ p.installCents ? (p.installCents | money) : ('l.free' | t) }}</dd></div>
                    <div><dt>{{ 'l.loyalty' | t }}</dt><dd class="mono">{{ p.loyaltyMonths }} {{ 'l.months' | t }}</dd></div>
                    <div><dt>{{ 'l.firstInvoice' | t }}</dt><dd class="mono">{{ (p.priceCents + p.installCents) | money }}</dd></div>
                    <div><dt>{{ 'f.installDate' | t }}</dt><dd class="mono">{{ i18n.date(installDate()) }} · {{ period() | sv }}</dd></div>
                  </dl>
                  <p class="muted">{{ 'l.previewNote' | t }}</p>
                </div>
              </div>
            }
          }

          @if (leadReady()) {
            <form class="step settle" (submit)="$event.preventDefault(); send()">
              <h2 class="step-title"><span class="step-dot"><b-icon name="send" [size]="14" [stroke]="2.25"></b-icon></span>{{ (r.covered ? 'l.dataTitle' : 'l.notifyTitle') | t }}</h2>
              <div class="step-body grid2">
                <label class="field"><span class="fl">{{ 'f.name' | t }}</span><input class="inp" name="name" autocomplete="name" required [value]="form.name" (input)="form.name = val($event)"></label>
                <label class="field"><span class="fl">{{ 'f.email' | t }}</span><input class="inp" name="email" type="email" autocomplete="email" required [value]="form.email" (input)="form.email = val($event)"></label>
                <label class="field"><span class="fl">{{ 'f.phone' | t }}</span><input class="inp" name="phone" autocomplete="tel" required [value]="form.phone" (input)="form.phone = val($event)"></label>
                <label class="field"><span class="fl">{{ 'f.address' | t }}</span><input class="inp" name="address" autocomplete="street-address" required [value]="form.address" (input)="form.address = val($event)"></label>
                <div class="wide"><b-check [value]="consent()" (valueChange)="consent.set($event)" [label]="'l.consent' | t"></b-check></div>
                @if (leadError()) { <p class="field-error wide" role="alert">{{ leadError() }}</p> }
                <div class="wide"><button type="submit" class="btn primary big" [disabled]="api.busy() || !consent()">{{ (r.covered ? 'l.subscribe' : 'l.notify') | t }}</button></div>
              </div>
            </form>
          }
          @if (sent(); as msg) {
            <div class="step settle sent" role="status">
              <h2 class="step-title"><span class="step-dot done"><b-icon name="check" [size]="14" [stroke]="2.25"></b-icon></span>{{ 'l.sentTitle' | t }}</h2>
              <div class="step-body"><p>{{ msg }}</p><button type="button" class="btn ghost" (click)="reset()">{{ 'l.again' | t }}</button></div>
            </div>
          }
        }
      </div>
    </section>

    <section class="band" id="planos">
      <div class="band-head"><h2>{{ 'l.plansTitle' | t }}</h2><p>{{ 'l.plansText' | t }}</p></div>
      <div class="plan-rows">
        @for (p of api.pub().plans; track p.id) {
          <article class="plan-row" [class.featured]="!!p.featured">
            <div class="pr-speed"><strong class="mono">{{ p.downMbps }}</strong><span>Mbps ↓ · <span class="mono">{{ p.upMbps }}</span> ↑</span><b-ruler [value]="p.downMbps" [max]="maxSpeed()"></b-ruler></div>
            <div class="pr-main">
              <h3>{{ p.name }}@if (p.featured) { <em>{{ 'l.featured' | t }}</em> }</h3>
              <p>{{ p.benefits }}</p>
              <p class="meta">{{ p.equipment }} · {{ 'l.installFee' | t }} {{ p.installCents ? (p.installCents | money) : ('l.free' | t) }} · {{ 'l.loyalty' | t }} {{ p.loyaltyMonths }} {{ 'l.months' | t }}</p>
            </div>
            @if (p.photo) { <img class="pr-photo" [src]="p.photo" [alt]="p.equipment || p.name" width="96" height="72" loading="lazy"> }
            <div class="pr-price"><strong class="mono">{{ p.priceCents | money }}</strong><span>{{ 'l.perMonth' | t }}</span>
              <button type="button" class="btn ghost" (click)="choose(p)">{{ 'l.choose' | t }}</button></div>
          </article>
        } @empty { <p class="muted">{{ 'c.empty' | t }}</p> }
      </div>
    </section>

    <section class="band" id="cobertura">
      <div class="band-head"><h2>{{ 'l.covTitle' | t }}</h2><p>{{ 'l.covText' | t }}</p></div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>{{ 'f.district' | t }}</th><th>{{ 'f.city' | t }}</th><th>{{ 'l.cepRange' | t }}</th></tr></thead>
          <tbody>
            @for (a of api.pub().coverage; track a.id) {
              <tr><td><strong>{{ a.district }}</strong></td><td>{{ a.city }}</td><td class="mono">{{ a.cepStart | cep }} – {{ a.cepEnd | cep }}</td></tr>
            } @empty { <tr><td colspan="3" class="empty">{{ 'c.empty' | t }}</td></tr> }
          </tbody>
        </table>
      </div>
    </section>

    @if (api.pub().provider?.campaignTitle) {
      <section class="campaign" id="campanha">
        <div><p class="eyebrow light">{{ 'l.campaign' | t }}</p><h2>{{ api.pub().provider?.campaignTitle }}</h2><p>{{ api.pub().provider?.campaignText }}</p></div>
        @if (whatsappLink()) { <a class="btn ghost-light" [href]="whatsappLink()" target="_blank" rel="noopener" (click)="track('whatsapp-campanha')"><b-icon name="phone" [size]="17"></b-icon>{{ 'l.whats' | t }}</a> }
      </section>
    }

    <section class="band" id="perguntas">
      <div class="band-head"><h2>{{ 'l.faqTitle' | t }}</h2></div>
      <div class="faq">
        @for (n of [1, 2, 3, 4]; track n) {
          <div class="faq-item" [class.open]="faq() === n">
            <button type="button" class="faq-q" [attr.aria-expanded]="faq() === n" [attr.aria-controls]="'faq-' + n" (click)="faq.set(faq() === n ? 0 : n)">
              <span>{{ 'l.faq' + n + 'q' | t }}</span><b-icon [name]="faq() === n ? 'minus' : 'plus'" [size]="18"></b-icon>
            </button>
            @if (faq() === n) { <p class="faq-a" [id]="'faq-' + n">{{ 'l.faq' + n + 'a' | t }}</p> }
          </div>
        }
      </div>
    </section>

    <footer class="land-foot">
      <div><strong>{{ providerName() }}</strong><p>{{ api.pub().provider?.legalName }} {{ api.pub().provider?.cnpj }}</p><p>{{ api.pub().provider?.address }}</p></div>
      <div><p>{{ api.pub().provider?.email }} · {{ api.pub().provider?.phone }}</p>
        @if (whatsappLink()) { <a [href]="whatsappLink()" target="_blank" rel="noopener" (click)="track('whatsapp-rodape')">{{ 'l.whats' | t }}</a> }</div>
      <div><p>{{ 'l.platform' | t }}</p><p class="muted">{{ 'l.photoCredit' | t }}</p></div>
    </footer>
  </div>`,
})
export class Landing {
  api = inject(Api);
  i18n = inject(I18n);
  enter = output<void>();
  String = String;
  cep = signal('');
  cepError = signal('');
  result = signal<CoverageResult | null>(null);
  planId = signal('');
  installDate = signal('');
  period = signal('manhã');
  shown = signal(0);
  consent = signal(false);
  leadError = signal('');
  sent = signal('');
  faq = signal(0);
  form = { name: '', email: '', phone: '', address: '' };
  private cepInput = viewChild<ElementRef<HTMLInputElement>>('cepInput');
  private frame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }
  val(event: Event): string { return (event.target as HTMLInputElement).value; }
  providerName(): string { return this.api.pub().provider?.name || 'Bremilo'; }
  maxSpeed(): number { return Math.max(1, ...this.api.pub().plans.map((p) => p.downMbps)); }
  windows(): Option[] { return [{ value: 'manhã', label: this.i18n.s('manhã') }, { value: 'tarde', label: this.i18n.s('tarde') }]; }
  plan(): Plan | undefined { return this.api.pub().plans.find((p) => String(p.id) === this.planId()); }
  leadReady(): boolean {
    const r = this.result();
    if (!r || this.sent()) return false;
    return r.covered ? !!this.plan() && !!this.installDate() : true;
  }
  examples(): { cep: string; label: string }[] {
    const cov = this.api.pub().coverage;
    const out: { cep: string; label: string }[] = [];
    const first = cov[0];
    if (first) out.push({ cep: first.cepStart, label: 'l.exCovered' });
    const outside = '01001000';
    if (!cov.some((a) => a.cepStart <= outside && a.cepEnd >= outside)) out.push({ cep: outside, label: 'l.exOutside' });
    return out;
  }
  onCep(event: Event): void {
    const el = event.target as HTMLInputElement;
    el.value = cepMask(el.value);
    this.cep.set(el.value);
  }
  useExample(cep: string): void { this.cep.set(cepMask(cep)); void this.check(); }
  async check(): Promise<void> {
    this.cepError.set('');
    this.sent.set('');
    const out = await this.api.attempt(() => this.api.post('/api/coverage/check', { cep: this.cep(), slug: this.api.pub().provider?.slug }));
    if (!out.ok) { this.cepError.set(out.error); this.result.set(null); return; }
    const area = (out.data['area'] as CoverageArea | null) ?? null;
    this.result.set({ covered: out.data['covered'] === true, area, cep: this.cep() });
    this.planId.set(''); this.installDate.set('');
    void this.track('consulta-cep');
  }
  pickPlan(p: Plan): void {
    this.planId.set(String(p.id));
    this.countTo(p.downMbps);
  }
  /** Contagem da velocidade (rAF, 600 ms); em reduced-motion mostra o valor final direto. */
  private countTo(target: number): void {
    cancelAnimationFrame(this.frame);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { this.shown.set(target); return; }
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / 600);
      this.shown.set(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
  choose(p: Plan): void {
    void this.track('cta-plano');
    this.scrollTo('consulta');
    if (this.result()?.covered) { this.pickPlan(p); return; }
    queueMicrotask(() => this.cepInput()?.nativeElement.focus());
  }
  async send(): Promise<void> {
    this.leadError.set('');
    const r = this.result(); if (!r) return;
    const out = await this.api.attempt(() => this.api.post('/api/leads', {
      ...this.form, cep: r.cep, planId: r.covered ? Number(this.planId()) || null : null,
      installDate: r.covered ? this.installDate() : '', window: this.period(), slug: this.api.pub().provider?.slug,
    }));
    if (!out.ok) { this.leadError.set(out.error); return; }
    const msg = r.covered ? this.i18n.t('l.sentCovered', { date: this.i18n.date(this.installDate()) }) : this.i18n.t('l.sentUncovered');
    this.sent.set(msg);
    this.api.notify(msg);
  }
  reset(): void {
    this.sent.set(''); this.result.set(null); this.cep.set(''); this.planId.set(''); this.installDate.set('');
    this.consent.set(false); this.form = { name: '', email: '', phone: '', address: '' };
    queueMicrotask(() => this.cepInput()?.nativeElement.focus());
  }
  go(event: Event, id: string): void { event.preventDefault(); this.scrollTo(id); }
  scrollTo(id: string): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  whatsappLink(): string {
    const whats = this.api.pub().provider?.whatsapp;
    return whats ? `https://wa.me/${whats}?text=${encodeURIComponent(this.i18n.t('l.whatsText'))}` : '';
  }
  async track(kind: string): Promise<void> {
    await this.api.post('/api/conversions', { kind, slug: this.api.pub().provider?.slug }).catch(() => undefined);
  }
}

import { Component, Input, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, StatusPipe, MoneyPipe, DayPipe, CepPipe } from './i18n';
import { Icon } from './icons';
import { toneOf, invoiceState } from './ui';
import { Badge, Calendar, Field, NumberField, Segmented, Select, Upload, type Option } from './widgets';
import type { Invoice } from '../../shared/types';

@Component({
  selector: 'b-subscriber', standalone: true,
  imports: [Icon, TPipe, StatusPipe, MoneyPipe, DayPipe, CepPipe, Badge, Calendar, Field, NumberField, Segmented, Select, Upload],
  template: `
  @if (api.sub(); as data) {
    <header class="page-head">
      <div>
        <p class="eyebrow">{{ data.provider.name }}</p>
        <h1>{{ 's.hello' | t }}</h1>
        <p>{{ data.subscriber.name }} · <span class="mono">{{ data.subscriber.cep | cep }}</span></p>
      </div>
    </header>

    @if (view === 'home') {
      <div class="cards">
        @for (c of data.contracts; track c.id) {
          <section class="panel">
            <div class="panel-head"><div><p class="eyebrow">{{ 's.contract' | t }} {{ c.code }}</p><h2>{{ c.planName }}</h2></div><b-badge [tone]="tone(c.status)" [text]="c.status | sv"></b-badge></div>
            <dl class="ledger tight">
              <div><dt>{{ 's.plan' | t }}</dt><dd>{{ c.planName }} · <span class="mono">{{ plan(c.planId)?.downMbps }}/{{ plan(c.planId)?.upMbps }} Mbps</span></dd></div>
              <div><dt>{{ 'sub.monthly' | t }}</dt><dd class="mono">{{ c.priceCents | money }}</dd></div>
              <div><dt>{{ 's.since' | t }}</dt><dd class="mono">{{ c.startedAt | day }}</dd></div>
              <div><dt>{{ 'f.dueDay' | t }}</dt><dd>{{ 's.dueDay' | t: { day: c.dueDay } }}</dd></div>
            </dl>
          </section>
        }
        <section class="panel">
          <div class="panel-head"><h2>{{ 's.openInvoice' | t }}</h2></div>
          @if (openInvoice(); as inv) {
            <dl class="ledger tight">
              <div><dt>{{ 'bill.invoice' | t }}</dt><dd class="mono">{{ inv.code }}</dd></div>
              <div><dt>{{ 'bill.due' | t }}</dt><dd class="mono">{{ inv.dueDate | day }}</dd></div>
              <div><dt>{{ 's.balance' | t }}</dt><dd class="mono">{{ (inv.amountCents - inv.paidCents) | money }}</dd></div>
            </dl>
            <div class="row" style="margin-top:10px"><button type="button" class="btn primary" (click)="startPay(inv)">{{ 's.payNow' | t }}</button></div>
          } @else { <p class="muted">{{ 's.noOpen' | t }}</p> }
        </section>
        <section class="panel">
          <div class="panel-head"><h2>{{ 's.recentVisits' | t }}</h2></div>
          @for (v of data.visits.slice(0, 3); track v.id) {
            <div class="mini-row"><span class="mono">{{ v.date | day }}</span><span>{{ v.kind | sv }} · {{ v.window | sv }}</span><b-badge [tone]="tone(v.status)" [text]="v.status | sv"></b-badge></div>
          } @empty { <p class="muted">{{ 's.noVisits' | t }}</p> }
        </section>
        <section class="panel">
          <div class="panel-head"><h2>{{ 's.recentTickets' | t }}</h2></div>
          @for (t of data.tickets.slice(0, 3); track t.id) {
            <div class="mini-row"><span>{{ t.subject }}</span><b-badge [tone]="tone(t.status)" [text]="t.status | sv"></b-badge></div>
          } @empty { <p class="muted">{{ 's.noTickets' | t }}</p> }
        </section>
      </div>
    }

    @if (view === 'invoices') {
      <section class="panel">
        <div class="panel-head"><h2>{{ 's.invoices' | t }}</h2></div>
        <div class="table-wrap">
          <table class="grid">
            <thead><tr><th>{{ 'bill.invoice' | t }}</th><th>{{ 's.reference' | t }}</th><th>{{ 'bill.due' | t }}</th><th class="num">{{ 'bill.amount' | t }}</th><th class="num">{{ 's.balance' | t }}</th><th>{{ 'c.status' | t }}</th><th></th></tr></thead>
            <tbody>
              @for (inv of data.invoices; track inv.id) {
                <tr>
                  <td class="mono"><strong>{{ inv.code }}</strong></td><td class="mono">{{ inv.reference }}</td><td class="mono">{{ inv.dueDate | day }}</td>
                  <td class="num mono">{{ inv.amountCents | money }}</td><td class="num mono">{{ (inv.amountCents - inv.paidCents) | money }}</td>
                  <td><b-badge [tone]="tone(state(inv))" [text]="state(inv) | sv"></b-badge></td>
                  <td class="actions">
                    <button type="button" class="btn small ghost" (click)="copy(inv)">{{ 's.secondCopy' | t }}</button>
                    @if (inv.amountCents > inv.paidCents) { <button type="button" class="btn small primary-quiet" (click)="startPay(inv)">{{ 's.payNow' | t }}</button> }
                  </td>
                </tr>
              } @empty { <tr><td colspan="7" class="empty">{{ 's.noInvoices' | t }}</td></tr> }
            </tbody>
          </table>
        </div>
        @if (selected(); as inv) {
          <div class="block" style="margin-top:12px">
            <div class="block-head"><h3>{{ 's.secondCopy' | t }} · <span class="mono">{{ inv.code }}</span></h3></div>
            <dl class="ledger tight">
              <div><dt>{{ 's.barcode' | t }}</dt><dd class="mono barcode">{{ inv.barcode || '—' }}</dd></div>
              <div><dt>{{ 'bill.amount' | t }}</dt><dd class="mono">{{ inv.amountCents | money }}</dd></div>
              <div><dt>{{ 's.paidAmount' | t }}</dt><dd class="mono">{{ inv.paidCents | money }}</dd></div>
              <div><dt>{{ 's.remaining' | t }}</dt><dd class="mono">{{ (inv.amountCents - inv.paidCents) | money }}</dd></div>
            </dl>
          </div>
        }
      </section>

      @if (paying(); as inv) {
        <form class="panel" (submit)="$event.preventDefault(); pay(inv)">
          <div class="panel-head"><h2>{{ 's.payTitle' | t }} <span class="mono">{{ inv.code }}</span></h2></div>
          <p class="muted">{{ 's.payHint' | t }}</p>
          <div class="stack">
            <div class="field"><span class="fl">{{ 's.payAmount' | t }}</span><b-number [value]="payAmount()" (valueChange)="payAmount.set($event)" [min]="0.01" [max]="(inv.amountCents - inv.paidCents) / 100" [step]="10" [decimals]="2" prefix="R$" [label]="'s.payAmount' | t"></b-number></div>
            <div class="field"><span class="fl">{{ 's.payMethod' | t }}</span><b-seg [options]="methodOptions()" [value]="payMethod()" (valueChange)="payMethod.set($event)" [label]="'s.payMethod' | t"></b-seg></div>
            <div class="field"><span class="fl">{{ 's.payInstallments' | t }}</span><b-number [value]="payInstallments()" (valueChange)="payInstallments.set($event)" [min]="1" [max]="12" [label]="'s.payInstallments' | t"></b-number></div>
            @if (payError()) { <p class="field-error" role="alert">{{ payError() }}</p> }
            <div class="row end"><button type="button" class="btn ghost" (click)="paying.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 's.paySubmit' | t }}</button></div>
          </div>
        </form>
      }

      <section class="panel" style="margin-top:14px">
        <div class="panel-head"><h2>{{ 's.changePlan' | t }}</h2></div>
        <p class="muted">{{ 's.changePlanHint' | t }}</p>
        <div class="row">
          <div class="field" style="min-width:260px"><span class="fl">{{ 'f.plan' | t }}</span><b-select [options]="planOptions()" [value]="changePlanId()" (valueChange)="changePlanId.set($event)" [label]="'f.plan' | t" [placeholder]="'c.choose' | t"></b-select></div>
          <button type="button" class="btn primary" (click)="requestChange()" [disabled]="!changePlanId() || api.busy()">{{ 's.changePlanSend' | t }}</button>
        </div>
      </section>
    }

    @if (view === 'help') {
      <div class="cards">
        <form class="panel" (submit)="$event.preventDefault(); sendTicket()">
          <div class="panel-head"><h2>{{ 's.ticketNew' | t }}</h2></div>
          <div class="stack">
            <b-field [label]="'s.ticketSubject' | t" [value]="ticket.subject" (valueChange)="ticket.subject = $event"></b-field>
            <div class="field"><span class="fl">{{ 's.ticketCategory' | t }}</span><b-seg [options]="categoryOptions()" [value]="ticket.category" (valueChange)="ticket.category = $event" [label]="'s.ticketCategory' | t"></b-seg></div>
            <b-field [label]="'s.ticketDesc' | t" [multiline]="true" [rows]="4" [value]="ticket.description" (valueChange)="ticket.description = $event"></b-field>
            <div class="field"><span class="fl">{{ 's.ticketPhoto' | t }}</span><b-upload [value]="ticket.photo" (valueChange)="ticket.photo = $event" [label]="'s.ticketPhoto' | t" [empty]="'c.noPhoto' | t"></b-upload></div>
            @if (ticketError()) { <p class="field-error" role="alert">{{ ticketError() }}</p> }
            <div class="row end"><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 's.ticketSend' | t }}</button></div>
          </div>
        </form>

        <form class="panel" (submit)="$event.preventDefault(); scheduleVisit()">
          <div class="panel-head"><h2>{{ 's.visitNew' | t }}</h2></div>
          <div class="stack">
            <div class="field"><span class="fl">{{ 's.visitDate' | t }}</span><b-calendar [value]="visit.date" (valueChange)="visit.date = $event"></b-calendar></div>
            <div class="field"><span class="fl">{{ 's.visitWindow' | t }}</span><b-seg [options]="windowOptions()" [value]="visit.window" (valueChange)="visit.window = $event" [label]="'s.visitWindow' | t"></b-seg></div>
            <b-field [label]="'s.visitNotes' | t" [optional]="true" [value]="visit.notes" (valueChange)="visit.notes = $event"></b-field>
            @if (visitError()) { <p class="field-error" role="alert">{{ visitError() }}</p> }
            <div class="row end"><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 's.visitSend' | t }}</button></div>
          </div>
        </form>
      </div>

      <section class="panel" style="margin-top:14px">
        <div class="panel-head"><h2>{{ 's.recentTickets' | t }}</h2></div>
        @for (t of data.tickets; track t.id) {
          <article class="row-card ticket" style="margin-bottom:8px">
            <div class="rc-main"><strong>{{ t.subject }}</strong><span>{{ t.category | sv }} · {{ t.createdAt | day }}</span><p class="muted">{{ t.description }}</p>@if (t.reply) { <p class="reply"><b-icon name="file-text" [size]="14"></b-icon> {{ t.reply }}</p> }</div>
            @if (t.photo) { <img class="ticket-photo" [src]="t.photo" [alt]="'f.photo' | t" width="96" height="72"> }
            <b-badge [tone]="tone(t.status)" [text]="t.status | sv"></b-badge>
          </article>
        } @empty { <p class="muted">{{ 's.noTickets' | t }}</p> }
      </section>
    }

    @if (view === 'speed') {
      <section class="panel">
        <div class="panel-head"><div><h2>{{ 's.speedTitle' | t }}</h2><p class="muted">{{ 's.speedHint' | t }}</p></div></div>
        <div class="speed-cards">
          <div class="speed-card"><span>{{ 's.down' | t }}</span><strong class="mono">{{ lastDown() }}</strong><small>Mbps</small></div>
          <div class="speed-card"><span>{{ 's.up' | t }}</span><strong class="mono">{{ lastUp() }}</strong><small>Mbps</small></div>
          <div class="speed-card"><span>{{ 's.ping' | t }}</span><strong class="mono">{{ lastPing() }}</strong><small>ms</small></div>
        </div>
        <div class="row" style="margin-top:14px">
          <button type="button" class="btn primary" (click)="runSpeed()" [disabled]="testing()"><b-icon name="gauge" [size]="18"></b-icon>{{ (testing() ? 's.running' : 's.runSpeed') | t }}</button>
        </div>
        @if (speedError()) { <p class="field-error" role="alert" style="margin-top:8px">{{ speedError() }}</p> }
      </section>
      <section class="panel" style="margin-top:14px">
        <div class="panel-head"><h2>{{ 's.last' | t }}</h2></div>
        <div class="table-wrap">
          <table class="grid">
            <thead><tr><th>{{ 'bill.when' | t }}</th><th class="num">{{ 's.down' | t }}</th><th class="num">{{ 's.up' | t }}</th><th class="num">{{ 's.ping' | t }}</th></tr></thead>
            <tbody>
              @for (r of data.speedtests; track r.id) {
                <tr><td class="mono">{{ r.createdAt }}</td><td class="num mono">{{ r.downMbps }} Mbps</td><td class="num mono">{{ r.upMbps }} Mbps</td><td class="num mono">{{ r.pingMs }} ms</td></tr>
              } @empty { <tr><td colspan="4" class="empty">{{ 's.noSpeed' | t }}</td></tr> }
            </tbody>
          </table>
        </div>
      </section>
    }
  }`,
})
export class SubscriberView {
  @Input() view = 'home';
  api = inject(Api);
  i18n = inject(I18n);
  tone = toneOf;
  state = invoiceState;
  paying = signal<Invoice | null>(null);
  selected = signal<Invoice | null>(null);
  payAmount = signal(0);
  payMethod = signal('pix');
  payInstallments = signal(1);
  payError = signal('');
  ticket = { subject: '', category: 'sinal', description: '', photo: '' };
  ticketError = signal('');
  visit = { date: '', window: 'manhã', notes: '' };
  visitError = signal('');
  changePlanId = signal('');
  testing = signal(false);
  speedError = signal('');

  openInvoice(): Invoice | undefined { return (this.api.sub()?.invoices ?? []).find((i) => i.amountCents > i.paidCents && i.status !== 'cancelada'); }
  plan(id: number) { return (this.api.sub()?.plans ?? []).find((p) => p.id === id); }
  lastDown(): string { const r = this.api.sub()?.speedtests?.[0]; return r ? String(r.downMbps) : '—'; }
  lastUp(): string { const r = this.api.sub()?.speedtests?.[0]; return r ? String(r.upMbps) : '—'; }
  lastPing(): string { const r = this.api.sub()?.speedtests?.[0]; return r ? String(r.pingMs) : '—'; }
  methodOptions(): Option[] { return ['pix', 'cartao', 'boleto'].map((v) => ({ value: v, label: this.i18n.s(v) })); }
  windowOptions(): Option[] { return ['manhã', 'tarde'].map((v) => ({ value: v, label: this.i18n.s(v) })); }
  categoryOptions(): Option[] { return ['sinal', 'lentidao', 'oscilacao', 'cobranca', 'outro'].map((v) => ({ value: v, label: this.i18n.s(v) })); }
  planOptions(): Option[] { return (this.api.sub()?.plans ?? []).filter((p) => p.active).map((p) => ({ value: String(p.id), label: `${p.name} · ${p.downMbps} Mbps`, hint: this.i18n.money(p.priceCents) })); }

  startPay(inv: Invoice): void { this.payError.set(''); this.payAmount.set((inv.amountCents - inv.paidCents) / 100); this.payMethod.set('pix'); this.payInstallments.set(1); this.paying.set(inv); this.selected.set(inv); }
  async copy(inv: Invoice): Promise<void> {
    this.selected.set(inv);
    try { await navigator.clipboard.writeText(inv.barcode || inv.code); this.api.notify(this.i18n.t('s.copied')); } catch { this.api.notify(inv.barcode || inv.code); }
  }
  async pay(inv: Invoice): Promise<void> {
    this.payError.set('');
    const out = await this.api.attempt(() => this.api.post('/api/subscriber/pay', {
      invoiceId: inv.id, amountCents: Math.round(this.payAmount() * 100), method: this.payMethod(), installments: this.payInstallments(),
    }));
    if (!out.ok) { this.payError.set(out.error); return; }
    this.paying.set(null); await this.api.loadSubscriber();
    this.api.notify(this.i18n.t('s.payOk'));
  }
  async sendTicket(): Promise<void> {
    this.ticketError.set('');
    const out = await this.api.attempt(() => this.api.post('/api/subscriber/tickets', { ...this.ticket }));
    if (!out.ok) { this.ticketError.set(out.error); return; }
    this.ticket = { subject: '', category: 'sinal', description: '', photo: '' };
    await this.api.loadSubscriber();
    this.api.notify(this.i18n.t('s.ticketOk'));
  }
  async scheduleVisit(): Promise<void> {
    this.visitError.set('');
    const out = await this.api.attempt(() => this.api.post('/api/subscriber/visits', { ...this.visit, kind: 'visita técnica' }));
    if (!out.ok) { this.visitError.set(out.error); return; }
    this.visit = { date: '', window: 'manhã', notes: '' };
    await this.api.loadSubscriber();
    this.api.notify(this.i18n.t('s.visitOk'));
  }
  async requestChange(): Promise<void> {
    const planId = Number(this.changePlanId());
    if (!planId) return;
    const out = await this.api.attempt(() => this.api.post('/api/subscriber/plan-change', { planId }));
    if (!out.ok) { this.api.notify(out.error); return; }
    this.changePlanId.set('');
    await this.api.loadSubscriber();
    this.api.notify(this.i18n.t('s.changePlanOk'));
  }
  async runSpeed(): Promise<void> {
    this.speedError.set('');
    this.testing.set(true);
    try {
      const pingStart = performance.now();
      await fetch('/api/speedtest/ping', { cache: 'no-store' });
      const pingMs = Math.round(performance.now() - pingStart);
      const dlStart = performance.now();
      const dl = await fetch('/api/speedtest/download?bytes=2000000', { cache: 'no-store' });
      const blob = await dl.blob();
      const dlSeconds = (performance.now() - dlStart) / 1000;
      const downMbps = Math.round((blob.size * 8 / dlSeconds / 1_000_000) * 10) / 10;
      const payload = new Uint8Array(512 * 1024);
      const ulStart = performance.now();
      await fetch('/api/speedtest/upload', { method: 'POST', body: payload, cache: 'no-store' });
      const ulSeconds = (performance.now() - ulStart) / 1000;
      const upMbps = Math.round((payload.byteLength * 8 / ulSeconds / 1_000_000) * 10) / 10;
      await this.api.post('/api/subscriber/speedtests', { downMbps, upMbps, pingMs });
      await this.api.loadSubscriber();
    } catch (err) {
      this.speedError.set(err instanceof Error ? err.message : String(err));
    } finally {
      this.testing.set(false);
    }
  }
}

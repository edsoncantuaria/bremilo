import { Component, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, StatusPipe, MoneyPipe, DayPipe } from './i18n';
import { Icon } from './icons';
import { Nav } from './nav';
import { toneOf, invoiceState, norm } from './ui';
import { Badge, Confirm, Drawer, Field, Menu, Modal, NumberField, Segmented, Select, type Option } from './widgets';
import type { Invoice } from '../../shared/types';

@Component({
  selector: 'b-billing', standalone: true,
  imports: [Icon, TPipe, StatusPipe, MoneyPipe, DayPipe, Badge, Confirm, Drawer, Field, Menu, Modal, NumberField, Segmented, Select],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'bill.title' | t }}</h1><p>{{ 'bill.sub' | t }}</p></div>
      <div class="row">
        <b-menu [label]="'c.export' | t" [items]="[{id:'csv',label:('c.exportCsv'|t),icon:'file-down',href:'/api/admin/export.csv?kind=faturas'}]"></b-menu>
        <button type="button" class="btn primary" (click)="openGenerate()"><b-icon name="plus" [size]="18"></b-icon>{{ 'bill.new' | t }}</button>
      </div>
    </header>

    <div class="toolbar">
      <div class="search"><b-icon name="search" [size]="17"></b-icon><input class="inp" type="text" role="searchbox" [attr.aria-label]="'bill.search' | t" [placeholder]="'bill.search' | t" [value]="query()" (input)="query.set(val($event))"></div>
      <div class="chips" role="group" [attr.aria-label]="'c.status' | t">
        <button type="button" class="chip" [class.on]="!filter()" [attr.aria-pressed]="!filter()" (click)="filter.set('')">{{ 'c.all' | t }}</button>
        @for (s of states; track s) { <button type="button" class="chip" [class.on]="filter() === s" [attr.aria-pressed]="filter() === s" (click)="filter.set(filter() === s ? '' : s)">{{ s | sv }}</button> }
      </div>
    </div>

    <div class="table-wrap">
      <table class="grid">
        <thead><tr><th>{{ 'bill.invoice' | t }}</th><th>{{ 'bill.subscriber' | t }}</th><th>{{ 'bill.due' | t }}</th><th class="num">{{ 'bill.amount' | t }}</th><th class="num">{{ 'bill.paid' | t }}</th><th class="num">{{ 'bill.balance' | t }}</th><th>{{ 'c.status' | t }}</th><th></th></tr></thead>
        <tbody>
          @for (inv of rows(); track inv.id) {
            <tr>
              <td><strong class="mono">{{ inv.code }}</strong><small>{{ inv.reference }}</small></td>
              <td>{{ subName(inv.subscriberId) }}</td>
              <td class="mono">{{ inv.dueDate | day }}</td>
              <td class="num mono">{{ inv.amountCents | money }}</td>
              <td class="num mono">{{ inv.paidCents | money }}</td>
              <td class="num mono">{{ (inv.amountCents - inv.paidCents) | money }}</td>
              <td><b-badge [tone]="tone(state(inv))" [text]="state(inv) | sv"></b-badge></td>
              <td class="actions">
                <button type="button" class="btn small ghost" (click)="detail.set(inv)">{{ 'c.details' | t }}</button>
                @if (inv.amountCents > inv.paidCents && inv.status !== 'cancelada') { <button type="button" class="btn small primary-quiet" (click)="openPay(inv)">{{ 'bill.pay' | t }}</button> }
              </td>
            </tr>
          } @empty { <tr><td colspan="8" class="empty">{{ 'bill.empty' | t }}</td></tr> }
        </tbody>
      </table>
    </div>

    @if (detail(); as inv) {
      <b-drawer [heading]="'bill.detail' | t" [sub]="inv.code + ' · ' + subName(inv.subscriberId)" (closed)="detail.set(null)">
        <div class="stack">
          <dl class="ledger">
            <div><dt>{{ 'bill.subscriber' | t }}</dt><dd>{{ subName(inv.subscriberId) }}</dd></div>
            <div><dt>{{ 'bill.due' | t }}</dt><dd class="mono">{{ inv.dueDate | day }}</dd></div>
            <div><dt>{{ 'bill.amount' | t }}</dt><dd class="mono">{{ inv.amountCents | money }}</dd></div>
            <div><dt>{{ 'bill.paid' | t }}</dt><dd class="mono">{{ inv.paidCents | money }}</dd></div>
            <div><dt>{{ 'bill.balance' | t }}</dt><dd class="mono">{{ (inv.amountCents - inv.paidCents) | money }}</dd></div>
            <div><dt>{{ 'c.status' | t }}</dt><dd><b-badge [tone]="tone(state(inv))" [text]="state(inv) | sv"></b-badge></dd></div>
            <div><dt>{{ 'bill.copyCode' | t }}</dt><dd class="mono barcode">{{ inv.barcode || '—' }}</dd></div>
          </dl>
          <section class="block">
            <div class="block-head"><h3>{{ 'bill.history' | t }}</h3></div>
            @for (p of paymentsOf(inv.id); track p.id) {
              <div class="mini-row"><span class="mono">{{ p.createdAt | day }}</span><span>{{ p.method | sv }} · {{ p.provider }}</span><span class="mono">{{ p.amountCents | money }}</span><b-badge [tone]="tone(p.status)" [text]="p.status | sv"></b-badge></div>
            } @empty { <p class="muted">{{ 'bill.noPayments' | t }}</p> }
          </section>
          @if (inv.paidCents > 0) {
            <section class="block receipt">
              <div class="block-head"><h3>{{ 's.receipt' | t }}</h3></div>
              <dl class="ledger tight">
                <div><dt>{{ 's.paidAmount' | t }}</dt><dd class="mono">{{ inv.paidCents | money }}</dd></div>
                <div><dt>{{ 's.remaining' | t }}</dt><dd class="mono">{{ (inv.amountCents - inv.paidCents) | money }}</dd></div>
              </dl>
            </section>
          }
        </div>
        <div foot class="row end">
          @if (inv.status !== 'cancelada') { <button type="button" class="btn danger-quiet" (click)="cancelling.set(inv)">{{ 'bill.cancel' | t }}</button> }
          @if (inv.amountCents > inv.paidCents && inv.status !== 'cancelada') { <button type="button" class="btn primary" (click)="openPay(inv)">{{ 'bill.pay' | t }}</button> }
          <button type="button" class="btn ghost" (click)="detail.set(null)">{{ 'c.close' | t }}</button>
        </div>
      </b-drawer>
    }

    @if (paying(); as inv) {
      <form (submit)="$event.preventDefault(); savePay(inv)">
        <b-modal [heading]="'bill.payTitle' | t" (closed)="paying.set(null)">
          <p class="muted">{{ 'bill.payHint' | t }}</p>
          <dl class="ledger tight"><div><dt>{{ 'bill.invoice' | t }}</dt><dd class="mono">{{ inv.code }}</dd></div><div><dt>{{ 'bill.balance' | t }}</dt><dd class="mono">{{ (inv.amountCents - inv.paidCents) | money }}</dd></div></dl>
          <div class="stack" style="margin-top:12px">
            <div class="field"><span class="fl">{{ 'bill.amountPay' | t }}</span><b-number [value]="payAmount()" (valueChange)="payAmount.set($event)" [min]="0.01" [max]="(inv.amountCents - inv.paidCents) / 100" [step]="10" [decimals]="2" prefix="R$" [label]="'bill.amountPay' | t"></b-number></div>
            <div class="field"><span class="fl">{{ 'bill.method' | t }}</span><b-seg [options]="methodOptions()" [value]="payMethod()" (valueChange)="payMethod.set($event)" [label]="'bill.method' | t"></b-seg></div>
            <div class="field"><span class="fl">{{ 'bill.installments' | t }}</span><b-number [value]="payInstallments()" (valueChange)="payInstallments.set($event)" [min]="1" [max]="12" [label]="'bill.installments' | t"></b-number></div>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="paying.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'bill.paySave' | t }}</button></div>
        </b-modal>
      </form>
    }

    @if (generating()) {
      <form (submit)="$event.preventDefault(); saveGenerate()">
        <b-modal [heading]="'bill.new' | t" (closed)="generating.set(false)">
          <div class="stack">
            <div class="field"><span class="fl">{{ 'f.subscriber' | t }}</span><b-select [options]="subscriberOptions()" [value]="genSub()" (valueChange)="genSub.set($event)" [label]="'f.subscriber' | t" [searchable]="true" [placeholder]="'c.choose' | t"></b-select></div>
            <b-field [label]="'s.reference' | t" [value]="genRef()" (valueChange)="genRef.set($event)" placeholder="2026-12"></b-field>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="generating.set(false)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'bill.save' | t }}</button></div>
        </b-modal>
      </form>
    }

    @if (cancelling(); as inv) {
      <b-confirm [heading]="'bill.cancelTitle' | t" [text]="'bill.cancelText' | t: { code: inv.code }" [action]="'bill.cancel' | t" (cancel)="cancelling.set(null)" (confirm)="confirmCancel(inv)"></b-confirm>
    }
  }`,
})
export class BillingView {
  api = inject(Api);
  i18n = inject(I18n);
  nav = inject(Nav);
  tone = toneOf;
  state = invoiceState;
  states = ['aberta', 'parcial', 'vencida', 'paga', 'cancelada'];
  query = signal('');
  filter = signal('');
  detail = signal<Invoice | null>(null);
  paying = signal<Invoice | null>(null);
  cancelling = signal<Invoice | null>(null);
  generating = signal(false);
  formError = signal('');
  payAmount = signal(0);
  payMethod = signal('manual');
  payInstallments = signal(1);
  genSub = signal('');
  genRef = signal(this.defaultRef());
  val = (e: Event): string => (e.target as HTMLInputElement).value;

  constructor() {
    const hint = this.nav.take();
    if (hint === 'vencida') this.filter.set('vencida');
    if (hint.startsWith('sub:')) this.query.set(this.subName(Number(hint.slice(4))) || '');
  }
  defaultRef(): string { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
  rows = computed(() => {
    const data = this.api.admin(); if (!data) return [];
    const q = norm(this.query().trim());
    return data.invoices.filter((inv) => {
      const st = this.state(inv);
      return (!this.filter() || st === this.filter()) && (!q || norm(`${inv.code} ${this.subName(inv.subscriberId)}`).includes(q));
    });
  });
  subName(id: number): string { return this.api.admin()?.subscribers.find((s) => s.id === id)?.name ?? `#${id}`; }
  paymentsOf(invoiceId: number) { return (this.api.admin()?.payments ?? []).filter((p) => p.invoiceId === invoiceId); }
  subscriberOptions(): Option[] { return (this.api.admin()?.subscribers ?? []).map((s) => ({ value: String(s.id), label: s.name, hint: s.district })); }
  methodOptions(): Option[] { return ['manual', 'pix_manual', 'dinheiro', 'transferencia'].map((v) => ({ value: v, label: this.i18n.s(v) })); }
  openPay(inv: Invoice): void { this.formError.set(''); this.payAmount.set((inv.amountCents - inv.paidCents) / 100); this.payMethod.set('manual'); this.payInstallments.set(1); this.paying.set(inv); this.detail.set(inv); }
  openGenerate(): void { this.formError.set(''); this.genSub.set(''); this.genRef.set(this.defaultRef()); this.generating.set(true); }
  async savePay(inv: Invoice): Promise<void> {
    this.formError.set('');
    const out = await this.api.attempt(() => this.api.post(`/api/admin/invoices/${inv.id}/payments`, {
      amountCents: Math.round(this.payAmount() * 100), method: this.payMethod(), installments: this.payInstallments(),
    }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.paying.set(null); this.detail.set(null); await this.api.refresh();
    this.api.notify(this.i18n.t('bill.paidOk'));
  }
  async saveGenerate(): Promise<void> {
    this.formError.set('');
    const sub = Number(this.genSub());
    if (!sub) { this.formError.set(this.i18n.t('c.choose')); return; }
    const out = await this.api.attempt(() => this.api.post('/api/admin/invoices/generate', { subscriberId: sub, reference: this.genRef() }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.generating.set(false); await this.api.refresh();
    const inv = (out.data['invoice'] as Invoice | undefined);
    this.api.notify(this.i18n.t('bill.saved', { code: inv?.code ?? '' }));
  }
  async confirmCancel(inv: Invoice): Promise<void> {
    this.cancelling.set(null);
    if (await this.api.run(() => this.api.patch(`/api/admin/invoices/${inv.id}/cancel`, {}))) {
      await this.api.refresh();
      this.detail.set(null);
      this.api.notify(this.i18n.t('bill.canceledOk', { code: inv.code }));
    }
  }
}

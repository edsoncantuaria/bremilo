import { Component, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, StatusPipe, MoneyPipe, CepPipe, DayPipe, cepMask } from './i18n';
import { Icon } from './icons';
import { Nav } from './nav';
import { toneOf, invoiceState, norm } from './ui';
import { Badge, Confirm, DateField, Drawer, Field, Menu, NumberField, Segmented, Select, Upload, type MenuItem, type Option } from './widgets';
import type { Contract, PlanChange, Subscriber } from '../../shared/types';

interface SubForm {
  id: number; name: string; email: string; document: string; phone: string; address: string; cep: string; city: string; district: string;
  photo: string; planId: string; dueDay: number; installDate: string; window: string; password: string;
}
const EMPTY: SubForm = { id: 0, name: '', email: '', document: '', phone: '', address: '', cep: '', city: '', district: '', photo: '', planId: '', dueDay: 10, installDate: '', window: 'manhã', password: '' };

@Component({
  selector: 'b-subscribers', standalone: true,
  imports: [Icon, TPipe, StatusPipe, MoneyPipe, CepPipe, DayPipe, Badge, Confirm, DateField, Drawer, Field, Menu, NumberField, Segmented, Select, Upload],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'sub.title' | t }}</h1><p>{{ 'sub.sub' | t }}</p></div>
      <div class="row"><b-menu [label]="'c.export' | t" [items]="exportMenu()"></b-menu>
        <button type="button" class="btn primary" (click)="openNew()"><b-icon name="plus" [size]="18"></b-icon>{{ 'sub.new' | t }}</button></div>
    </header>
    <div class="toolbar">
      <div class="search"><b-icon name="search" [size]="17"></b-icon><input class="inp" type="text" role="searchbox" [attr.aria-label]="'sub.search' | t" [placeholder]="'sub.search' | t" [value]="query()" (input)="query.set(val($event))"></div>
      <div class="chips" role="group" [attr.aria-label]="'c.status' | t">
        <button type="button" class="chip" [class.on]="!filter()" [attr.aria-pressed]="!filter()" (click)="filter.set('')">{{ 'c.all' | t }}</button>
        @for (s of ['ativo', 'suspenso', 'cancelado']; track s) { <button type="button" class="chip" [class.on]="filter() === s" [attr.aria-pressed]="filter() === s" (click)="filter.set(filter() === s ? '' : s)">{{ s | sv }}</button> }
        @if (pendingChanges().length) { <button type="button" class="chip" [class.on]="filter() === 'troca'" [attr.aria-pressed]="filter() === 'troca'" (click)="filter.set(filter() === 'troca' ? '' : 'troca')">{{ 'sub.changeChip' | t }}</button> }
      </div>
      <div class="field inline"><b-select [options]="districtOptions()" [value]="district()" (valueChange)="district.set($event)" [label]="'f.district' | t"></b-select></div>
    </div>
    <div class="table-wrap">
      <table class="grid">
        <thead><tr><th>{{ 'sub.one' | t }}</th><th>{{ 'f.district' | t }}</th><th>{{ 'f.plan' | t }}</th><th class="num">{{ 'sub.monthly' | t }}</th><th>{{ 'sub.contract' | t }}</th><th></th></tr></thead>
        <tbody>
          @for (s of rows(); track s.id) {
            <tr>
              <td><span class="who">@if (s.photo) { <img class="avatar" [src]="s.photo" alt="" width="32" height="32"> }<span><strong>{{ s.name }}</strong><small>{{ s.email }} · {{ s.phone }}</small></span></span></td>
              <td>{{ s.district || '—' }}<small class="mono">{{ s.cep | cep }}</small></td>
              <td>{{ contractOf(s.id)?.planName || '—' }}</td>
              <td class="num mono">{{ contractOf(s.id) ? (contractOf(s.id)!.priceCents | money) : '—' }}</td>
              <td>@if (contractOf(s.id); as c) { <b-badge [tone]="tone(c.status)" [text]="c.status | sv"></b-badge> } @else { <span class="muted">—</span> }
                @if (hasChange(s.id)) { <b-badge tone="warn" [text]="'sub.changeChip' | t"></b-badge> }</td>
              <td class="actions"><button type="button" class="btn small ghost" (click)="detail.set(s)">{{ 'c.details' | t }}</button></td>
            </tr>
          } @empty { <tr><td colspan="6" class="empty"><p>{{ 'sub.empty' | t }}</p><button type="button" class="btn primary small" (click)="openNew()">{{ 'sub.new' | t }}</button></td></tr> }
        </tbody>
      </table>
    </div>

    @if (detail(); as s) {
      <b-drawer [heading]="s.name" [sub]="s.email" (closed)="detail.set(null)">
        <div class="stack">
          <dl class="ledger">
            <div><dt>{{ 'f.phone' | t }}</dt><dd class="mono">{{ s.phone || '—' }}</dd></div>
            <div><dt>{{ 'f.document' | t }}</dt><dd class="mono">{{ s.document || '—' }}</dd></div>
            <div><dt>{{ 'f.address' | t }}</dt><dd>{{ s.address || '—' }}<small>{{ s.district }}, {{ s.city }} · <span class="mono">{{ s.cep | cep }}</span></small></dd></div>
            <div><dt>{{ 'c.status' | t }}</dt><dd><b-badge [tone]="tone(s.status)" [text]="s.status | sv"></b-badge></dd></div>
          </dl>
          @for (c of contractsOf(s.id); track c.id) {
            <section class="block">
              <div class="block-head"><h3>{{ 'sub.contract' | t }} <span class="mono">{{ c.code }}</span></h3><b-badge [tone]="tone(c.status)" [text]="c.status | sv"></b-badge></div>
              <dl class="ledger tight">
                <div><dt>{{ 'f.plan' | t }}</dt><dd>{{ c.planName }}</dd></div>
                <div><dt>{{ 'sub.monthly' | t }}</dt><dd class="mono">{{ c.priceCents | money }}</dd></div>
                <div><dt>{{ 'f.dueDay' | t }}</dt><dd class="mono">{{ c.dueDay }}</dd></div>
                <div><dt>{{ 'sub.since' | t }}</dt><dd class="mono">{{ c.startedAt | day }}</dd></div>
              </dl>
              @for (ch of changesOf(c.id); track ch.id) {
                <div class="notice warn"><b-icon name="rotate-ccw" [size]="17"></b-icon><span>{{ 'sub.changeAsk' | t: { plan: ch.planName } }}</span>
                  <button type="button" class="btn small primary-quiet" (click)="answerChange(ch, 'aplicada')">{{ 'c.apply' | t }}</button>
                  <button type="button" class="btn small ghost" (click)="answerChange(ch, 'recusada')">{{ 'c.refuse' | t }}</button></div>
              }
              <div class="row">
                @if (c.status !== 'ativo') { <button type="button" class="btn small ghost" (click)="setContract(c, 'ativo')">{{ 'sub.reactivate' | t }}</button> }
                @if (c.status === 'ativo') { <button type="button" class="btn small ghost" (click)="setContract(c, 'suspenso')">{{ 'sub.suspend' | t }}</button> }
                @if (c.status !== 'cancelado') { <button type="button" class="btn small danger-quiet" (click)="cancelling.set(c)">{{ 'sub.cancelContract' | t }}</button> }
              </div>
            </section>
          }
          <section class="block">
            <div class="block-head"><h3>{{ 'sub.invoices' | t }}</h3><button type="button" class="btn small ghost" (click)="nav.go('billing', 'sub:' + s.id)">{{ 'sub.openBilling' | t }}<b-icon name="arrow-right" [size]="15"></b-icon></button></div>
            @for (i of invoicesOf(s.id); track i.id) {
              <div class="mini-row"><span class="mono">{{ i.code }}</span><span class="mono">{{ i.dueDate | day }}</span><span class="mono">{{ i.amountCents | money }}</span><b-badge [tone]="tone(state(i))" [text]="state(i) | sv"></b-badge></div>
            } @empty { <p class="muted">{{ 'sub.noInvoices' | t }}</p> }
          </section>
        </div>
        <div foot class="row end"><button type="button" class="btn ghost" (click)="detail.set(null)">{{ 'c.close' | t }}</button><button type="button" class="btn primary" (click)="openEdit(s)"><b-icon name="pencil" [size]="17"></b-icon>{{ 'c.edit' | t }}</button></div>
      </b-drawer>
    }

    @if (form(); as f) {
      <form (submit)="$event.preventDefault(); save()">
        <b-drawer [heading]="(f.id ? 'sub.edit' : 'sub.new') | t" (closed)="form.set(null)">
          <div class="stack">
            <b-field [label]="'f.name' | t" autocomplete="name" [value]="f.name" (valueChange)="patch({ name: $event })"></b-field>
            <b-field [label]="'f.email' | t" type="email" [value]="f.email" (valueChange)="patch({ email: $event })"></b-field>
            <div class="grid2">
              <b-field [label]="'f.document' | t" [optional]="true" [mono]="true" [value]="f.document" (valueChange)="patch({ document: $event })"></b-field>
              <b-field [label]="'f.phone' | t" [optional]="true" [mono]="true" autocomplete="tel" [value]="f.phone" (valueChange)="patch({ phone: $event })"></b-field>
            </div>
            <b-field [label]="'f.address' | t" [value]="f.address" (valueChange)="patch({ address: $event })"></b-field>
            <div class="grid2">
              <b-field [label]="'f.cep' | t" [mono]="true" mask="cep" inputmode="numeric" [maxlength]="9" [value]="f.cep" (valueChange)="onCep($event)"></b-field>
              <b-field [label]="'f.district' | t" [value]="f.district" (valueChange)="patch({ district: $event })"></b-field>
            </div>
            <b-field [label]="'f.city' | t" [value]="f.city" (valueChange)="patch({ city: $event })"></b-field>
            @if (!f.id) {
              <div class="field"><span class="fl">{{ 'f.plan' | t }}</span><b-select [options]="planOptions()" [value]="f.planId" (valueChange)="patch({ planId: $event })" [label]="'f.plan' | t" [placeholder]="'c.choose' | t"></b-select></div>
              <div class="grid2">
                <div class="field"><span class="fl">{{ 'f.dueDay' | t }}</span><b-number [value]="f.dueDay" (valueChange)="patch({ dueDay: $event })" [min]="1" [max]="28" [label]="'f.dueDay' | t"></b-number></div>
                <div class="field"><span class="fl">{{ 'f.installDate' | t }} <span class="opt">{{ 'c.optional' | t }}</span></span><b-date [value]="f.installDate" (valueChange)="patch({ installDate: $event })" [label]="'f.installDate' | t" [placeholder]="'sub.noDate' | t"></b-date></div>
              </div>
              <div class="field"><span class="fl">{{ 'f.window' | t }}</span><b-seg [options]="windowOptions()" [value]="f.window" (valueChange)="patch({ window: $event })" [label]="'f.window' | t"></b-seg></div>
              <b-field [label]="'f.initialPassword' | t" type="password" autocomplete="new-password" [hint]="'f.passwordHint' | t" [value]="f.password" (valueChange)="patch({ password: $event })"></b-field>
            }
            <div class="field"><span class="fl">{{ 'f.subPhoto' | t }} <span class="opt">{{ 'c.optional' | t }}</span></span><b-upload [value]="f.photo" (valueChange)="patch({ photo: $event })" [label]="'f.subPhoto' | t" [empty]="'c.noPhoto' | t"></b-upload></div>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="form.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'sub.save' | t }}</button></div>
        </b-drawer>
      </form>
    }
    @if (cancelling(); as c) {
      <b-confirm [heading]="'sub.cancelTitle' | t" [text]="'sub.cancelText' | t" [action]="'sub.cancelContract' | t" (cancel)="cancelling.set(null)" (confirm)="confirmCancel(c)"></b-confirm>
    }
  }`,
})
export class SubscribersView {
  api = inject(Api);
  i18n = inject(I18n);
  nav = inject(Nav);
  tone = toneOf;
  state = invoiceState;
  query = signal('');
  filter = signal('');
  district = signal('');
  detail = signal<Subscriber | null>(null);
  form = signal<SubForm | null>(null);
  formError = signal('');
  cancelling = signal<Contract | null>(null);
  val = (e: Event): string => (e.target as HTMLInputElement).value;

  constructor() {
    const hint = this.nav.take();
    if (hint === 'troca') this.filter.set('troca');
    if (hint === 'new') this.openNew();
  }
  pendingChanges = computed(() => (this.api.admin()?.planChanges ?? []).filter((c) => c.status === 'solicitada'));
  districtOptions = computed<Option[]>(() => [{ value: '', label: this.i18n.t('sub.allDistricts') }, ...[...new Set((this.api.admin()?.subscribers ?? []).map((s) => s.district).filter(Boolean))].sort().map((d) => ({ value: d, label: d }))]);
  rows = computed(() => {
    const data = this.api.admin(); if (!data) return [];
    const q = norm(this.query().trim());
    return data.subscribers.filter((s) => {
      const c = data.contracts.find((x) => x.subscriberId === s.id);
      return (!this.filter() || (this.filter() === 'troca' ? this.pendingChanges().some((p) => p.subscriberId === s.id) : c?.status === this.filter()))
        && (!this.district() || s.district === this.district())
        && (!q || norm(`${s.name} ${s.email} ${s.cep} ${s.district}`).includes(q));
    });
  });
  contractOf(id: number): Contract | undefined { return this.api.admin()?.contracts.find((c) => c.subscriberId === id); }
  contractsOf(id: number): Contract[] { return (this.api.admin()?.contracts ?? []).filter((c) => c.subscriberId === id); }
  invoicesOf(id: number) { return (this.api.admin()?.invoices ?? []).filter((i) => i.subscriberId === id).slice(0, 5); }
  changesOf(contractId: number): PlanChange[] { return this.pendingChanges().filter((c) => c.contractId === contractId); }
  hasChange(subscriberId: number): boolean { return this.pendingChanges().some((c) => c.subscriberId === subscriberId); }
  exportMenu(): MenuItem[] { return [{ id: 'csv', label: this.i18n.t('c.exportCsv'), icon: 'file-down', href: '/api/admin/export.csv?kind=assinantes' }]; }
  windowOptions(): Option[] { return ['manhã', 'tarde'].map((s) => ({ value: s, label: this.i18n.s(s) })); }
  planOptions(): Option[] { return (this.api.admin()?.plans ?? []).filter((p) => p.active).map((p) => ({ value: String(p.id), label: p.name, hint: `${p.downMbps} Mbps · ${this.i18n.money(p.priceCents)}` })); }
  openNew(): void { this.formError.set(''); this.form.set({ ...EMPTY }); }
  openEdit(s: Subscriber): void {
    this.formError.set(''); this.detail.set(null);
    this.form.set({ ...EMPTY, id: s.id, name: s.name, email: s.email, document: s.document, phone: s.phone, address: s.address, cep: cepMask(s.cep), city: s.city, district: s.district, photo: s.photo ?? '' });
  }
  patch(change: Partial<SubForm>): void { const f = this.form(); if (f) this.form.set({ ...f, ...change }); }
  onCep(cep: string): void {
    const f = this.form(); if (!f) return;
    const digits = cep.replace(/\D/g, '');
    const area = digits.length === 8 ? this.api.admin()?.coverage.find((a) => a.cepStart <= digits && a.cepEnd >= digits) : undefined;
    this.form.set({ ...f, cep, city: f.city || area?.city || '', district: f.district || area?.district || '' });
  }
  async save(): Promise<void> {
    const f = this.form(); if (!f) return;
    const out = await this.api.attempt(() => this.api.post('/api/admin/subscribers', { ...f, cep: f.cep.replace(/\D/g, ''), planId: Number(f.planId) || null }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.form.set(null); await this.api.refresh();
    this.api.notify(this.i18n.t('sub.saved', { name: f.name }), { label: this.i18n.t('sub.new'), run: () => this.openNew() });
  }
  async setContract(c: Contract, status: string): Promise<void> {
    const previous = c.status;
    if (await this.api.run(() => this.api.patch(`/api/admin/contracts/${c.id}`, { status }))) {
      await this.api.loadAdmin();
      this.api.notify(this.i18n.t('sub.contractMoved', { code: c.code, status: this.i18n.s(status) }), { label: this.i18n.t('c.undo'), run: () => { void this.api.patch(`/api/admin/contracts/${c.id}`, { status: previous }).then(() => this.api.loadAdmin()); } });
    }
  }
  async confirmCancel(c: Contract): Promise<void> { this.cancelling.set(null); await this.setContract(c, 'cancelado'); }
  async answerChange(ch: PlanChange, status: string): Promise<void> {
    if (await this.api.run(() => this.api.patch(`/api/admin/plan-changes/${ch.id}`, { status }))) {
      await this.api.loadAdmin();
      this.api.notify(this.i18n.t(status === 'aplicada' ? 'sub.changeApplied' : 'sub.changeRefused', { plan: ch.planName }));
    }
  }
}

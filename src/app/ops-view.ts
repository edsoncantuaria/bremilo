import { Component, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, StatusPipe, CepPipe, addDays, isoToday } from './i18n';
import { Icon } from './icons';
import { Nav } from './nav';
import { toneOf, invoiceState, isOpenInvoice, norm } from './ui';
import { Badge, Calendar, Confirm, DateField, Drawer, Field, Menu, Modal, NumberField, Segmented, Select, type MenuItem, type Option } from './widgets';
import type { CoverageArea, Lead, Visit } from '../../shared/types';

const SLOTS = ['manhã', 'tarde'];

@Component({
  selector: 'b-ops', standalone: true,
  imports: [Icon, TPipe, StatusPipe, CepPipe, Badge, Calendar, Confirm, DateField, Drawer, Field, Menu, Modal, NumberField, Segmented, Select],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'ops.title' | t }}</h1><p>{{ 'ops.sub' | t }}</p></div>
      <button type="button" class="btn primary" (click)="openSchedule()"><b-icon name="calendar-clock" [size]="18"></b-icon>{{ 'ops.schedule' | t }}</button>
    </header>

    <div class="exceptions" role="group" [attr.aria-label]="'ops.exceptions' | t">
      @for (e of exceptions(); track e.id) {
        <button type="button" class="exc" [class]="'exc ' + e.tone" (click)="e.run()"><b-icon [name]="e.icon" [size]="17"></b-icon><span>{{ e.label }}</span></button>
      } @empty { <span class="exc ok static"><b-icon name="circle-check" [size]="17"></b-icon>{{ 'ops.noExceptions' | t }}</span> }
    </div>

    <section class="band-strip" aria-labelledby="h-day">
      <div class="strip-head">
        <h2 id="h-day">{{ 'ops.dayTitle' | t }}</h2>
        <div class="day-rail" role="group" [attr.aria-label]="'ops.dayPick' | t">
          @for (d of rail(); track d.iso) {
            <button type="button" class="day" [class.on]="d.iso === day()" [attr.aria-pressed]="d.iso === day()" [attr.aria-label]="d.aria" (click)="day.set(d.iso)">
              <b>{{ d.label }}</b><span class="dots" aria-hidden="true">@for (n of d.dots; track $index) { <i></i> }</span>
            </button>
          }
          <b-date [value]="day()" (valueChange)="day.set($event)" [label]="'ops.otherDay' | t" [min]="''" [placeholder]="'ops.otherDay' | t"></b-date>
        </div>
      </div>
      <div class="slots">
        @for (slot of slots; track slot) {
          <div class="slot">
            <p class="slot-name"><b-icon name="clock" [size]="15"></b-icon>{{ slot | sv }}</p>
            @for (v of visitsIn(slot); track v.id) {
              <article class="visit" [class.dim]="v.status === 'cancelada' || v.status === 'concluída'">
                <b-icon [name]="v.kind === 'instalação' ? 'hard-hat' : 'wrench'" [size]="19"></b-icon>
                <div class="visit-main">
                  <strong>{{ who(v) }}</strong>
                  <span>{{ v.kind | sv }} · {{ where(v) }}</span>
                  @if (v.notes) { <small>{{ v.notes }}</small> }
                </div>
                <b-badge [tone]="tone(v.status)" [text]="v.status | sv"></b-badge>
                <b-menu [label]="('ops.visitActions' | t) + ' ' + who(v)" [items]="visitMenu(v)" (pick)="visitAction(v, $event)"></b-menu>
              </article>
            } @empty { <p class="slot-empty">{{ 'ops.slotEmpty' | t }}</p> }
          </div>
        }
      </div>
    </section>

    <section class="band-strip" aria-labelledby="h-leads">
      <div class="strip-head"><h2 id="h-leads">{{ 'ops.leadsTitle' | t }}</h2><b-menu [label]="'c.export' | t" [items]="leadExport()"></b-menu></div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>{{ 'f.name' | t }}</th><th>{{ 'f.district' | t }} / {{ 'f.cep' | t }}</th><th>{{ 'f.plan' | t }}</th><th>{{ 'f.installDate' | t }}</th><th>{{ 'c.status' | t }}</th><th></th></tr></thead>
          <tbody>
            @for (l of openLeads(); track l.id) {
              <tr>
                <td><strong>{{ l.name }}</strong><small>{{ l.phone }} · {{ l.email }}</small></td>
                <td>{{ l.district || '—' }}@if (l.city) { , {{ l.city }} }<small class="mono">{{ l.cep | cep }}</small></td>
                <td>{{ l.planName || '—' }}</td>
                <td class="mono">{{ l.installDate ? i18n.date(l.installDate) : '—' }}</td>
                <td><b-badge [tone]="tone(l.status)" [text]="l.status | sv"></b-badge></td>
                <td class="actions">
                  @if (l.covered) { <button type="button" class="btn small primary-quiet" (click)="openConvert(l)">{{ 'ops.convert' | t }}</button> }
                  @else { <button type="button" class="btn small primary-quiet" (click)="registerRange(l)">{{ 'ops.registerRange' | t }}</button> }
                  <b-menu [label]="('ops.leadActions' | t) + ' ' + l.name" [items]="leadMenu(l)" (pick)="leadAction(l, $event)"></b-menu>
                </td>
              </tr>
            } @empty { <tr><td colspan="6" class="empty">{{ 'ops.leadsEmpty' | t }}</td></tr> }
          </tbody>
        </table>
      </div>
    </section>

    <section class="band-strip" aria-labelledby="h-net">
      <div class="strip-head"><h2 id="h-net">{{ 'ops.netTitle' | t }}</h2><button type="button" class="btn ghost small" (click)="nav.go('network')">{{ 'ops.openNetwork' | t }}<b-icon name="arrow-right" [size]="16"></b-icon></button></div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>{{ 'f.district' | t }}</th><th>{{ 'f.city' | t }}</th><th>{{ 'net.range' | t }}</th><th class="num">{{ 'net.subs' | t }}</th><th class="num">{{ 'net.pending' | t }}</th><th>{{ 'c.status' | t }}</th></tr></thead>
          <tbody>
            @for (a of netRows(); track a.area.id) {
              <tr><td><strong>{{ a.area.district }}</strong></td><td>{{ a.area.city }}</td><td class="mono">{{ a.area.cepStart | cep }} – {{ a.area.cepEnd | cep }}</td>
                <td class="num mono">{{ a.subs }}</td><td class="num mono">{{ a.pending }}</td>
                <td><b-badge [tone]="a.area.active ? 'ok' : 'idle'" [text]="(a.area.active ? 'atendido' : 'pausado') | sv"></b-badge></td></tr>
            } @empty { <tr><td colspan="6" class="empty">{{ 'net.empty' | t }}</td></tr> }
          </tbody>
        </table>
      </div>
    </section>

    @if (scheduling()) {
      <form (submit)="$event.preventDefault(); saveSchedule()">
        <b-drawer [heading]="'ops.schedule' | t" (closed)="scheduling.set(false)">
          <div class="stack">
            <div class="field"><span class="fl" id="sc-sub">{{ 'f.subscriber' | t }}</span>
              <b-select [options]="subscriberOptions()" [value]="sch.subscriberId" (valueChange)="sch.subscriberId = $event" [label]="'f.subscriber' | t" [searchable]="true" [placeholder]="'c.choose' | t"></b-select></div>
            <div class="field"><span class="fl">{{ 'f.kind' | t }}</span>
              <b-seg [options]="kindOptions()" [value]="sch.kind" (valueChange)="sch.kind = $event" [label]="'f.kind' | t"></b-seg></div>
            <div class="field"><span class="fl">{{ 'f.date' | t }}</span><b-calendar [value]="sch.date" (valueChange)="sch.date = $event"></b-calendar></div>
            <div class="field"><span class="fl">{{ 'f.window' | t }}</span><b-seg [options]="windowOptions()" [value]="sch.window" (valueChange)="sch.window = $event" [label]="'f.window' | t"></b-seg></div>
            <b-field [label]="'f.notes' | t" [optional]="true" [value]="sch.notes" (valueChange)="sch.notes = $event"></b-field>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="scheduling.set(false)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'ops.scheduleSave' | t }}</button></div>
        </b-drawer>
      </form>
    }

    @if (converting(); as lead) {
      <form (submit)="$event.preventDefault(); saveConvert(lead)">
        <b-drawer [heading]="'ops.convertTitle' | t" [sub]="lead.name + ' · ' + lead.phone" (closed)="converting.set(null)">
          <div class="stack">
            <dl class="ledger tight">
              <div><dt>{{ 'f.address' | t }}</dt><dd>{{ lead.address }} · <span class="mono">{{ lead.cep | cep }}</span></dd></div>
              <div><dt>{{ 'f.email' | t }}</dt><dd>{{ lead.email }}</dd></div>
            </dl>
            <div class="field"><span class="fl">{{ 'f.plan' | t }}</span><b-select [options]="planOptions()" [value]="cv.planId" (valueChange)="cv.planId = $event" [label]="'f.plan' | t" [placeholder]="'c.choose' | t"></b-select></div>
            <div class="field"><span class="fl">{{ 'f.dueDay' | t }}</span><b-number [value]="cv.dueDay" (valueChange)="cv.dueDay = $event" [min]="1" [max]="28" [label]="'f.dueDay' | t"></b-number></div>
            <div class="field"><span class="fl">{{ 'f.installDate' | t }}</span><b-calendar [value]="cv.installDate" (valueChange)="cv.installDate = $event"></b-calendar></div>
            <div class="field"><span class="fl">{{ 'f.window' | t }}</span><b-seg [options]="windowOptions()" [value]="cv.window" (valueChange)="cv.window = $event" [label]="'f.window' | t"></b-seg></div>
            <b-field [label]="'f.initialPassword' | t" type="password" autocomplete="new-password" [hint]="'f.passwordHint' | t" [value]="cv.password" (valueChange)="cv.password = $event"></b-field>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="converting.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'ops.convertSave' | t }}</button></div>
        </b-drawer>
      </form>
    }

    @if (rescheduling(); as v) {
      <form (submit)="$event.preventDefault(); saveReschedule(v)">
        <b-modal [heading]="'ops.rescheduleTitle' | t" [wide]="true" (closed)="rescheduling.set(null)">
          <p class="muted">{{ who(v) }} · {{ v.kind | sv }}</p>
          <div class="two-col"><b-calendar [value]="rs.date" (valueChange)="rs.date = $event"></b-calendar>
            <div class="field"><span class="fl">{{ 'f.window' | t }}</span><b-seg [options]="windowOptions()" [value]="rs.window" (valueChange)="rs.window = $event" [label]="'f.window' | t"></b-seg></div></div>
          @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          <div foot class="row end"><button type="button" class="btn ghost" (click)="rescheduling.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'ops.rescheduleSave' | t }}</button></div>
        </b-modal>
      </form>
    }

    @if (pending(); as v) {
      <form (submit)="$event.preventDefault(); savePending(v)">
        <b-modal [heading]="'ops.pendingTitle' | t" (closed)="pending.set(null)">
          <p class="muted">{{ 'ops.pendingHint' | t }}</p>
          <b-field [label]="'f.notes' | t" [multiline]="true" [value]="pendingNote" (valueChange)="pendingNote = $event"></b-field>
          @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          <div foot class="row end"><button type="button" class="btn ghost" (click)="pending.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'ops.pendingSave' | t }}</button></div>
        </b-modal>
      </form>
    }

    @if (cancelling(); as v) {
      <b-confirm [heading]="'ops.cancelVisitTitle' | t" [text]="'ops.cancelVisitText' | t: { who: who(v) }" [action]="'ops.cancelVisit' | t" (cancel)="cancelling.set(null)" (confirm)="confirmCancel(v)"></b-confirm>
    }
  }`,
})
export class OpsView {
  api = inject(Api);
  i18n = inject(I18n);
  nav = inject(Nav);
  slots = SLOTS;
  day = signal(isoToday());
  scheduling = signal(false);
  converting = signal<Lead | null>(null);
  rescheduling = signal<Visit | null>(null);
  pending = signal<Visit | null>(null);
  cancelling = signal<Visit | null>(null);
  formError = signal('');
  sch = { subscriberId: '', kind: 'instalação', date: isoToday(), window: 'manhã', notes: '' };
  cv = { planId: '', dueDay: 10, installDate: isoToday(), window: 'manhã', password: '' };
  rs = { date: isoToday(), window: 'manhã' };
  pendingNote = '';

  constructor() {
    const hint = this.nav.take();
    if (hint === 'schedule') this.openSchedule();
  }

  tone = toneOf;
  today = isoToday();
  openLeads = computed(() => (this.api.admin()?.leads ?? []).filter((l) => ['novo', 'contatado', 'sem cobertura'].includes(l.status)));
  rail = computed(() => {
    this.i18n.lang();
    const visits = this.api.admin()?.visits ?? [];
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDays(this.today, i);
      const n = visits.filter((v) => v.date === iso && v.status !== 'cancelada').length;
      return { iso, label: i === 0 ? this.i18n.t('ops.today') : this.i18n.dateLong(iso), aria: this.i18n.date(iso), dots: Array.from({ length: Math.min(4, n) }) };
    });
  });
  netRows = computed(() => {
    const data = this.api.admin();
    if (!data) return [];
    return data.coverage.slice(0, 6).map((area) => ({
      area,
      subs: data.subscribers.filter((s) => s.cep >= area.cepStart && s.cep <= area.cepEnd).length,
      pending: data.leads.filter((l) => l.cep >= area.cepStart && l.cep <= area.cepEnd && ['novo', 'contatado'].includes(l.status)).length,
    }));
  });
  exceptions = computed(() => {
    const data = this.api.admin();
    if (!data) return [];
    const t = (k: string, p?: Record<string, string | number>): string => this.i18n.t(k, p);
    const list: { id: string; tone: string; icon: 'hard-hat' | 'receipt' | 'headset' | 'map-pin' | 'rotate-ccw'; label: string; run: () => void }[] = [];
    if (data.metrics.installsToday > 0) list.push({ id: 'inst', tone: 'warn', icon: 'hard-hat', label: t('ops.excInstalls', { n: data.metrics.installsToday }), run: () => this.day.set(this.today) });
    const overdue = data.invoices.filter((i) => invoiceState(i) === 'vencida' && isOpenInvoice(i));
    if (overdue.length) list.push({ id: 'due', tone: 'bad', icon: 'receipt', label: t('ops.excOverdue', { n: overdue.length, amount: this.i18n.money(overdue.reduce((a, i) => a + i.amountCents - i.paidCents, 0)) }), run: () => this.nav.go('billing', 'vencida') });
    const unanswered = data.tickets.filter((x) => x.status === 'aberto' && !x.reply).length;
    if (unanswered) list.push({ id: 'tk', tone: 'warn', icon: 'headset', label: t('ops.excTickets', { n: unanswered }), run: () => this.nav.go('support', 'aberto') });
    if (data.metrics.uncoveredLeads) list.push({ id: 'unc', tone: 'bad', icon: 'map-pin', label: t('ops.excUncovered', { n: data.metrics.uncoveredLeads }), run: () => this.nav.go('network') });
    const changes = data.planChanges.filter((c) => c.status === 'solicitada').length;
    if (changes) list.push({ id: 'chg', tone: 'info', icon: 'rotate-ccw', label: t('ops.excChanges', { n: changes }), run: () => this.nav.go('subscribers', 'troca') });
    return list;
  });

  visitsIn(slot: string): Visit[] {
    return (this.api.admin()?.visits ?? []).filter((v) => v.date === this.day() && (v.window === slot || (!SLOTS.includes(v.window) && slot === 'manhã')));
  }
  who(v: Visit): string {
    const data = this.api.admin(); if (!data) return '';
    return (v.subscriberId ? data.subscribers.find((s) => s.id === v.subscriberId)?.name : data.leads.find((l) => l.id === v.leadId)?.name) ?? '—';
  }
  where(v: Visit): string {
    const data = this.api.admin(); if (!data) return '';
    const s = v.subscriberId ? data.subscribers.find((x) => x.id === v.subscriberId) : undefined;
    const l = v.leadId ? data.leads.find((x) => x.id === v.leadId) : undefined;
    return s?.address || l?.address || '';
  }
  visitMenu(v: Visit): MenuItem[] {
    const t = (k: string): string => this.i18n.t(k);
    if (v.status === 'cancelada' || v.status === 'concluída') return [{ id: 'reschedule', label: t('ops.reschedule'), icon: 'calendar-clock' }];
    return [
      { id: 'complete', label: t('ops.complete'), icon: 'circle-check' }, { id: 'reschedule', label: t('ops.reschedule'), icon: 'calendar-clock' },
      { id: 'pending', label: t('ops.pending'), icon: 'triangle-alert' }, { id: 'cancel', label: t('ops.cancelVisit'), icon: 'x', danger: true },
    ];
  }
  leadMenu(l: Lead): MenuItem[] {
    const t = (k: string): string => this.i18n.t(k);
    const items: MenuItem[] = [];
    if (l.status === 'novo') items.push({ id: 'contatado', label: t('ops.markContacted'), icon: 'phone' });
    if (l.covered && l.status !== 'novo') items.push({ id: 'novo', label: t('ops.reopen'), icon: 'rotate-ccw' });
    items.push({ id: 'perdido', label: t('ops.markLost'), icon: 'x', danger: true });
    return items;
  }
  leadExport(): MenuItem[] { return [{ id: 'csv', label: this.i18n.t('c.exportCsv'), icon: 'file-down', href: '/api/admin/export.csv?kind=leads' }]; }
  windowOptions(): Option[] { return SLOTS.map((s) => ({ value: s, label: this.i18n.s(s) })); }
  kindOptions(): Option[] { return ['instalação', 'visita técnica'].map((s) => ({ value: s, label: this.i18n.s(s) })); }
  subscriberOptions(): Option[] { return (this.api.admin()?.subscribers ?? []).map((s) => ({ value: String(s.id), label: s.name, hint: s.district })); }
  planOptions(): Option[] { return (this.api.admin()?.plans ?? []).filter((p) => p.active).map((p) => ({ value: String(p.id), label: p.name, hint: `${p.downMbps} Mbps · ${this.i18n.money(p.priceCents)}` })); }

  openSchedule(): void { this.formError.set(''); this.sch = { subscriberId: '', kind: 'instalação', date: this.day() < this.today ? this.today : this.day(), window: 'manhã', notes: '' }; this.scheduling.set(true); }
  async saveSchedule(): Promise<void> {
    if (!this.sch.subscriberId) { this.formError.set(this.i18n.t('ops.pickSubscriber')); return; }
    const out = await this.api.attempt(() => this.api.post('/api/admin/visits', { ...this.sch, subscriberId: Number(this.sch.subscriberId) }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.scheduling.set(false); this.day.set(this.sch.date);
    this.api.notify(this.i18n.t('ops.scheduled', { date: this.i18n.date(this.sch.date) }));
    await this.api.loadAdmin();
  }
  openConvert(l: Lead): void {
    this.formError.set('');
    this.cv = { planId: l.planId ? String(l.planId) : '', dueDay: 10, installDate: l.installDate && l.installDate >= this.today ? l.installDate : this.today, window: 'manhã', password: '' };
    this.converting.set(l);
  }
  async saveConvert(l: Lead): Promise<void> {
    const out = await this.api.attempt(() => this.api.post(`/api/admin/leads/${l.id}/convert`, { planId: Number(this.cv.planId) || null, dueDay: this.cv.dueDay, installDate: this.cv.installDate, window: this.cv.window, password: this.cv.password }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.converting.set(null);
    this.api.notify(this.i18n.t('ops.converted', { name: l.name }), { label: this.i18n.t('ops.seeSubscribers'), run: () => this.nav.go('subscribers') });
    await this.api.loadAdmin();
    this.day.set(this.cv.installDate);
  }
  registerRange(l: Lead): void { this.nav.go('network', `new:${l.cep}|${l.city}|${l.district}`); }
  async leadAction(l: Lead, id: string): Promise<void> {
    const previous = l.status;
    if (await this.api.run(() => this.api.patch(`/api/admin/leads/${l.id}`, { status: id }))) {
      await this.api.loadAdmin();
      this.api.notify(this.i18n.t('ops.leadMoved', { name: l.name, status: this.i18n.s(id) }), { label: this.i18n.t('c.undo'), run: () => { void this.api.patch(`/api/admin/leads/${l.id}`, { status: previous }).then(() => this.api.loadAdmin()); } });
    }
  }
  async visitAction(v: Visit, id: string): Promise<void> {
    this.formError.set('');
    if (id === 'complete') {
      if (await this.api.run(() => this.api.patch(`/api/admin/visits/${v.id}`, { status: 'concluída' }))) {
        await this.api.loadAdmin();
        this.api.notify(this.i18n.t(v.kind === 'instalação' ? 'ops.installDone' : 'ops.visitDone', { who: this.who(v) }));
      }
    } else if (id === 'reschedule') { this.rs = { date: v.date < this.today ? this.today : v.date, window: SLOTS.includes(v.window) ? v.window : 'manhã' }; this.rescheduling.set(v); }
    else if (id === 'pending') { this.pendingNote = v.notes; this.pending.set(v); }
    else if (id === 'cancel') this.cancelling.set(v);
  }
  async saveReschedule(v: Visit): Promise<void> {
    const out = await this.api.attempt(() => this.api.patch(`/api/admin/visits/${v.id}`, { status: 'agendada', date: this.rs.date, window: this.rs.window }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.rescheduling.set(null); this.day.set(this.rs.date);
    await this.api.loadAdmin();
    this.api.notify(this.i18n.t('ops.rescheduled', { date: this.i18n.date(this.rs.date) }));
  }
  async savePending(v: Visit): Promise<void> {
    if (!this.pendingNote.trim()) { this.formError.set(this.i18n.t('ops.pendingRequired')); return; }
    const out = await this.api.attempt(() => this.api.patch(`/api/admin/visits/${v.id}`, { status: 'pendência', notes: this.pendingNote.trim() }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.pending.set(null); await this.api.loadAdmin();
    this.api.notify(this.i18n.t('ops.pendingSaved'));
  }
  async confirmCancel(v: Visit): Promise<void> {
    this.cancelling.set(null);
    if (await this.api.run(() => this.api.patch(`/api/admin/visits/${v.id}`, { status: 'cancelada' }))) {
      await this.api.loadAdmin();
      this.api.notify(this.i18n.t('ops.visitCancelled'), { label: this.i18n.t('c.undo'), run: () => { void this.api.patch(`/api/admin/visits/${v.id}`, { status: 'agendada' }).then(() => this.api.loadAdmin()); } });
    }
  }
}
export type { CoverageArea };
void norm;

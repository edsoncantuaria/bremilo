import { Component, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, StatusPipe, DayPipe } from './i18n';
import { Icon } from './icons';
import { Nav } from './nav';
import { toneOf, norm } from './ui';
import { Badge, Calendar, Confirm, Drawer, Field, Menu, Modal, Segmented, Select, type MenuItem, type Option } from './widgets';
import type { Ticket, Visit } from '../../shared/types';

@Component({
  selector: 'b-support', standalone: true,
  imports: [Icon, TPipe, StatusPipe, DayPipe, Badge, Calendar, Confirm, Drawer, Field, Menu, Modal, Segmented, Select],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'sup.title' | t }}</h1><p>{{ 'sup.sub' | t }}</p></div>
      <button type="button" class="btn primary" (click)="openSchedule()"><b-icon name="calendar-clock" [size]="18"></b-icon>{{ 'sup.scheduleVisit' | t }}</button>
    </header>

    <div class="toolbar">
      <div class="search"><b-icon name="search" [size]="17"></b-icon><input class="inp" type="text" role="searchbox" [attr.aria-label]="'sup.search' | t" [placeholder]="'sup.search' | t" [value]="query()" (input)="query.set(val($event))"></div>
      <div class="chips" role="group" [attr.aria-label]="'c.status' | t">
        <button type="button" class="chip" [class.on]="!filter()" [attr.aria-pressed]="!filter()" (click)="filter.set('')">{{ 'c.all' | t }}</button>
        @for (s of ['aberto', 'em atendimento', 'visita agendada', 'resolvido']; track s) { <button type="button" class="chip" [class.on]="filter() === s" [attr.aria-pressed]="filter() === s" (click)="filter.set(filter() === s ? '' : s)">{{ s | sv }}</button> }
      </div>
    </div>

    <div class="rows">
      @for (t of tickets(); track t.id) {
        <article class="row-card ticket">
          <div class="rc-main">
            <strong>{{ t.subject }}</strong>
            <span>{{ subName(t.subscriberId) }} · {{ t.category | sv }} · {{ t.createdAt | day }}</span>
            <p class="muted">{{ t.description }}</p>
            @if (t.reply) { <p class="reply"><b-icon name="file-text" [size]="14"></b-icon> {{ t.reply }}</p> }
          </div>
          @if (t.photo) { <img class="ticket-photo" [src]="t.photo" [alt]="'f.photo' | t" width="96" height="72"> }
          <div class="rc-tags"><b-badge [tone]="tone(t.status)" [text]="t.status | sv"></b-badge></div>
          <div class="row">
            <button type="button" class="btn small ghost" (click)="openReply(t)">{{ 'sup.reply' | t }}</button>
            <b-menu [label]="('c.actions' | t) + ' ' + t.subject" [items]="ticketMenu(t)" (pick)="ticketAction(t, $event)"></b-menu>
          </div>
        </article>
      } @empty { <div class="empty-block"><p>{{ 'sup.empty' | t }}</p></div> }
    </div>

    <section class="band-strip" aria-labelledby="h-visits" style="margin-top:18px">
      <div class="strip-head"><h2 id="h-visits">{{ 'sup.visits' | t }}</h2></div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>{{ 'f.date' | t }}</th><th>{{ 'f.kind' | t }}</th><th>{{ 'f.subscriber' | t }}</th><th>{{ 'f.window' | t }}</th><th>{{ 'c.status' | t }}</th><th></th></tr></thead>
          <tbody>
            @for (v of visits(); track v.id) {
              <tr>
                <td class="mono">{{ v.date | day }}</td>
                <td>{{ v.kind | sv }}</td>
                <td>{{ visitWho(v) }}</td>
                <td>{{ v.window | sv }}</td>
                <td><b-badge [tone]="tone(v.status)" [text]="v.status | sv"></b-badge></td>
                <td class="actions"><b-menu [label]="('c.actions' | t)" [items]="visitMenu(v)" (pick)="visitAction(v, $event)"></b-menu></td>
              </tr>
            } @empty { <tr><td colspan="6" class="empty">{{ 'sup.visitsEmpty' | t }}</td></tr> }
          </tbody>
        </table>
      </div>
    </section>

    @if (replying(); as t) {
      <form (submit)="$event.preventDefault(); saveReply(t)">
        <b-modal [heading]="'sup.reply' | t" (closed)="replying.set(null)">
          <p class="muted"><strong>{{ t.subject }}</strong> — {{ subName(t.subscriberId) }}</p>
          <b-field [label]="'sup.reply' | t" [multiline]="true" [rows]="4" [value]="replyText()" (valueChange)="replyText.set($event)" [placeholder]="'sup.replyPh' | t"></b-field>
          @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          <div foot class="row end"><button type="button" class="btn ghost" (click)="replying.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'sup.sendReply' | t }}</button></div>
        </b-modal>
      </form>
    }

    @if (scheduling()) {
      <form (submit)="$event.preventDefault(); saveSchedule()">
        <b-drawer [heading]="'sup.scheduleVisit' | t" (closed)="scheduling.set(false)">
          <div class="stack">
            <div class="field"><span class="fl">{{ 'f.subscriber' | t }}</span><b-select [options]="subscriberOptions()" [value]="sch.subscriberId" (valueChange)="sch.subscriberId = $event" [label]="'f.subscriber' | t" [searchable]="true" [placeholder]="'c.choose' | t"></b-select></div>
            <div class="field"><span class="fl">{{ 'f.kind' | t }}</span><b-seg [options]="kindOptions()" [value]="sch.kind" (valueChange)="sch.kind = $event" [label]="'f.kind' | t"></b-seg></div>
            <div class="field"><span class="fl">{{ 'f.date' | t }}</span><b-calendar [value]="sch.date" (valueChange)="sch.date = $event"></b-calendar></div>
            <div class="field"><span class="fl">{{ 'f.window' | t }}</span><b-seg [options]="windowOptions()" [value]="sch.window" (valueChange)="sch.window = $event" [label]="'f.window' | t"></b-seg></div>
            <b-field [label]="'f.notes' | t" [optional]="true" [value]="sch.notes" (valueChange)="sch.notes = $event"></b-field>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="scheduling.set(false)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'sup.scheduleVisit' | t }}</button></div>
        </b-drawer>
      </form>
    }

    @if (rescheduling(); as v) {
      <form (submit)="$event.preventDefault(); saveReschedule(v)">
        <b-modal [heading]="'sup.reschedule' | t" [wide]="true" (closed)="rescheduling.set(null)">
          <div class="two-col"><b-calendar [value]="rs.date" (valueChange)="rs.date = $event"></b-calendar>
            <div class="field"><span class="fl">{{ 'f.window' | t }}</span><b-seg [options]="windowOptions()" [value]="rs.window" (valueChange)="rs.window = $event" [label]="'f.window' | t"></b-seg></div></div>
          @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          <div foot class="row end"><button type="button" class="btn ghost" (click)="rescheduling.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'sup.reschedule' | t }}</button></div>
        </b-modal>
      </form>
    }
    @if (cancelling(); as v) {
      <b-confirm [heading]="'sup.cancelVisit' | t" [text]="'ops.cancelVisitText' | t: { who: visitWho(v) }" [action]="'sup.cancelVisit' | t" (cancel)="cancelling.set(null)" (confirm)="confirmCancelVisit(v)"></b-confirm>
    }
  }`,
})
export class SupportView {
  api = inject(Api);
  i18n = inject(I18n);
  nav = inject(Nav);
  tone = toneOf;
  query = signal('');
  filter = signal('');
  replying = signal<Ticket | null>(null);
  replyText = signal('');
  scheduling = signal(false);
  rescheduling = signal<Visit | null>(null);
  cancelling = signal<Visit | null>(null);
  formError = signal('');
  sch = { subscriberId: '', kind: 'visita técnica', date: '', window: 'manhã', notes: '' };
  rs = { date: '', window: 'manhã' };
  val = (e: Event): string => (e.target as HTMLInputElement).value;

  constructor() { const hint = this.nav.take(); if (hint) this.filter.set(hint); }
  tickets = computed(() => {
    const q = norm(this.query().trim());
    return (this.api.admin()?.tickets ?? []).filter((t) => (!this.filter() || t.status === this.filter()) && (!q || norm(`${t.subject} ${this.subName(t.subscriberId)} ${t.description}`).includes(q)));
  });
  visits = computed(() => (this.api.admin()?.visits ?? []).slice().sort((a, b) => (b.date + b.window).localeCompare(a.date + a.window)));
  subName(id: number): string { return this.api.admin()?.subscribers.find((s) => s.id === id)?.name ?? `#${id}`; }
  visitWho(v: Visit): string {
    const d = this.api.admin(); if (!d) return '';
    return (v.subscriberId ? d.subscribers.find((s) => s.id === v.subscriberId)?.name : d.leads.find((l) => l.id === v.leadId)?.name) ?? '—';
  }
  ticketMenu(t: Ticket): MenuItem[] {
    const i18n = this.i18n;
    if (t.status === 'resolvido') return [{ id: 'reopen', label: i18n.t('sup.reopen'), icon: 'rotate-ccw' }];
    return [{ id: 'resolve', label: i18n.t('sup.resolve'), icon: 'circle-check' }];
  }
  visitMenu(v: Visit): MenuItem[] {
    const t = (k: string): string => this.i18n.t(k);
    if (v.status === 'cancelada' || v.status === 'concluída') return [{ id: 'reschedule', label: t('sup.reschedule'), icon: 'calendar-clock' }];
    return [
      { id: 'done', label: t('sup.markDone'), icon: 'circle-check' },
      { id: 'reschedule', label: t('sup.reschedule'), icon: 'calendar-clock' },
      { id: 'pending', label: t('sup.markPending'), icon: 'triangle-alert' },
      { id: 'cancel', label: t('sup.cancelVisit'), icon: 'x', danger: true },
    ];
  }
  kindOptions(): Option[] { return ['instalação', 'visita técnica'].map((s) => ({ value: s, label: this.i18n.s(s) })); }
  windowOptions(): Option[] { return ['manhã', 'tarde'].map((s) => ({ value: s, label: this.i18n.s(s) })); }
  subscriberOptions(): Option[] { return (this.api.admin()?.subscribers ?? []).map((s) => ({ value: String(s.id), label: s.name, hint: s.district })); }
  openReply(t: Ticket): void { this.formError.set(''); this.replyText.set(t.reply || ''); this.replying.set(t); }
  openSchedule(): void { this.formError.set(''); this.sch = { subscriberId: '', kind: 'visita técnica', date: '', window: 'manhã', notes: '' }; this.scheduling.set(true); }
  async saveReply(t: Ticket): Promise<void> {
    this.formError.set('');
    const out = await this.api.attempt(() => this.api.patch(`/api/admin/tickets/${t.id}`, { reply: this.replyText(), status: 'em atendimento' }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.replying.set(null); await this.api.refresh(); this.api.notify(this.i18n.t('sup.replied'));
  }
  async ticketAction(t: Ticket, id: string): Promise<void> {
    const status = id === 'resolve' ? 'resolvido' : 'aberto';
    if (await this.api.run(() => this.api.patch(`/api/admin/tickets/${t.id}`, { status }))) { await this.api.refresh(); this.api.notify(this.i18n.t('sup.statusSet')); }
  }
  async saveSchedule(): Promise<void> {
    this.formError.set('');
    const out = await this.api.attempt(() => this.api.post('/api/admin/visits', { ...this.sch, subscriberId: Number(this.sch.subscriberId) || null }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.scheduling.set(false); await this.api.refresh(); this.api.notify(this.i18n.t('sup.visitSaved'));
  }
  visitAction(v: Visit, id: string): void {
    this.formError.set('');
    if (id === 'reschedule') { this.rs = { date: v.date, window: v.window }; this.rescheduling.set(v); return; }
    if (id === 'cancel') { this.cancelling.set(v); return; }
    const status = id === 'done' ? 'concluída' : 'pendência';
    void this.api.run(() => this.api.patch(`/api/admin/visits/${v.id}`, { status })).then((ok) => { if (ok) void this.api.refresh().then(() => this.api.notify(this.i18n.t('sup.visitUpdated'))); });
  }
  async saveReschedule(v: Visit): Promise<void> {
    this.formError.set('');
    const out = await this.api.attempt(() => this.api.patch(`/api/admin/visits/${v.id}`, { date: this.rs.date, window: this.rs.window, status: 'agendada' }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.rescheduling.set(null); await this.api.refresh(); this.api.notify(this.i18n.t('sup.visitUpdated'));
  }
  async confirmCancelVisit(v: Visit): Promise<void> {
    this.cancelling.set(null);
    if (await this.api.run(() => this.api.patch(`/api/admin/visits/${v.id}`, { status: 'cancelada' }))) { await this.api.refresh(); this.api.notify(this.i18n.t('sup.visitUpdated')); }
  }
}

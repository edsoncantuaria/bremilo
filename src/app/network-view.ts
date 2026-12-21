import { Component, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, StatusPipe, CepPipe, cepMask } from './i18n';
import { Icon } from './icons';
import { Nav } from './nav';
import { norm } from './ui';
import { Badge, Confirm, Drawer, Field, Menu, Switch, type MenuItem } from './widgets';
import type { CoverageArea, Lead } from '../../shared/types';

interface AreaForm { id: number; city: string; district: string; cepStart: string; cepEnd: string; active: boolean; }
const EMPTY: AreaForm = { id: 0, city: '', district: '', cepStart: '', cepEnd: '', active: true };

@Component({
  selector: 'b-network', standalone: true,
  imports: [Icon, TPipe, StatusPipe, CepPipe, Badge, Confirm, Drawer, Field, Menu, Switch],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'net.title' | t }}</h1><p>{{ 'net.sub' | t }}</p></div>
      <button type="button" class="btn primary" (click)="openNew()"><b-icon name="plus" [size]="18"></b-icon>{{ 'net.new' | t }}</button>
    </header>

    @if (demand().length) {
      <section class="band-strip alert" aria-labelledby="h-demand">
        <div class="strip-head"><h2 id="h-demand">{{ 'net.demandTitle' | t }}</h2><p class="muted">{{ 'net.demandHint' | t }}</p></div>
        <div class="demand">
          @for (d of demand(); track d.prefix) {
            <div class="demand-row">
              <b-icon name="map-pin" [size]="18"></b-icon>
              <div><strong class="mono">{{ d.prefix }}-000 – {{ d.prefix }}-999</strong><span>{{ d.place }} · {{ 'net.demandCount' | t: { n: d.count } }}</span></div>
              <button type="button" class="btn small primary-quiet" (click)="registerFromDemand(d)">{{ 'ops.registerRange' | t }}</button>
            </div>
          }
        </div>
      </section>
    }

    <div class="toolbar">
      <div class="search"><b-icon name="search" [size]="17"></b-icon><input class="inp" type="text" role="searchbox" [attr.aria-label]="'net.search' | t" [placeholder]="'net.search' | t" [value]="query()" (input)="query.set(val($event))"></div>
      <div class="chips" role="group" [attr.aria-label]="'net.filterCity' | t">
        <button type="button" class="chip" [class.on]="!city()" [attr.aria-pressed]="!city()" (click)="city.set('')">{{ 'c.all' | t }}</button>
        @for (c of cities(); track c) { <button type="button" class="chip" [class.on]="city() === c" [attr.aria-pressed]="city() === c" (click)="city.set(c)">{{ c }}</button> }
      </div>
      <div class="chips" role="group" [attr.aria-label]="'net.filterState' | t">
        @for (s of states; track s) { <button type="button" class="chip" [class.on]="state() === s" [attr.aria-pressed]="state() === s" (click)="state.set(state() === s ? '' : s)">{{ s | sv }}</button> }
      </div>
    </div>

    <div class="table-wrap">
      <table class="grid">
        <thead><tr><th>{{ 'f.district' | t }}</th><th>{{ 'f.city' | t }}</th><th>{{ 'net.range' | t }}</th><th class="num">{{ 'net.subs' | t }}</th><th class="num">{{ 'net.pending' | t }}</th><th>{{ 'c.status' | t }}</th><th></th></tr></thead>
        <tbody>
          @for (r of rows(); track r.area.id) {
            <tr [class.dim]="!r.area.active">
              <td><strong>{{ r.area.district }}</strong></td><td>{{ r.area.city }}</td>
              <td class="mono">{{ r.area.cepStart | cep }} – {{ r.area.cepEnd | cep }}</td>
              <td class="num mono">{{ r.subs }}</td><td class="num mono">{{ r.pending }}</td>
              <td><b-badge [tone]="r.area.active ? 'ok' : 'idle'" [text]="(r.area.active ? 'atendido' : 'pausado') | sv"></b-badge></td>
              <td class="actions"><b-menu [label]="('c.actions' | t) + ' ' + r.area.district" [items]="menu(r.area)" (pick)="action(r.area, $event)"></b-menu></td>
            </tr>
          } @empty { <tr><td colspan="7" class="empty"><p>{{ 'net.empty' | t }}</p><button type="button" class="btn primary small" (click)="openNew()">{{ 'net.new' | t }}</button></td></tr> }
        </tbody>
      </table>
    </div>

    @if (form(); as f) {
      <form (submit)="$event.preventDefault(); save()">
        <b-drawer [heading]="(f.id ? 'net.edit' : 'net.new') | t" [sub]="'net.drawerHint' | t" (closed)="form.set(null)">
          <div class="stack">
            <b-field [label]="'f.city' | t" autocomplete="address-level2" [value]="f.city" (valueChange)="patch({ city: $event })"></b-field>
            <b-field [label]="'f.district' | t" [value]="f.district" (valueChange)="patch({ district: $event })"></b-field>
            <div class="grid2">
              <b-field [label]="'f.cepStart' | t" [mono]="true" mask="cep" inputmode="numeric" [maxlength]="9" placeholder="00000-000" [value]="f.cepStart" (valueChange)="patch({ cepStart: $event })"></b-field>
              <b-field [label]="'f.cepEnd' | t" [mono]="true" mask="cep" inputmode="numeric" [maxlength]="9" placeholder="00000-999" [value]="f.cepEnd" (valueChange)="patch({ cepEnd: $event })"></b-field>
            </div>
            <b-switch [label]="'net.active' | t" [value]="f.active" (valueChange)="patch({ active: $event })"></b-switch>
            <p class="muted">{{ 'net.publicNote' | t }}</p>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="form.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'net.save' | t }}</button></div>
        </b-drawer>
      </form>
    }
    @if (removing(); as a) {
      <b-confirm [heading]="'net.removeTitle' | t" [text]="'net.removeText' | t: { name: a.district }" [action]="'c.remove' | t" (cancel)="removing.set(null)" (confirm)="confirmRemove(a)"></b-confirm>
    }
  }`,
})
export class NetworkView {
  api = inject(Api);
  i18n = inject(I18n);
  nav = inject(Nav);
  states = ['atendido', 'pausado'];
  query = signal('');
  city = signal('');
  state = signal('');
  form = signal<AreaForm | null>(null);
  formError = signal('');
  removing = signal<CoverageArea | null>(null);
  val = (e: Event): string => (e.target as HTMLInputElement).value;

  constructor() {
    const hint = this.nav.take();
    if (hint.startsWith('new:')) {
      const [cep = '', city = '', district = ''] = hint.slice(4).split('|');
      const prefix = cep.replace(/\D/g, '').slice(0, 5);
      this.form.set({ ...EMPTY, city, district, cepStart: prefix ? cepMask(`${prefix}000`) : '', cepEnd: prefix ? cepMask(`${prefix}999`) : '' });
    }
  }
  cities = computed(() => [...new Set((this.api.admin()?.coverage ?? []).map((a) => a.city))].sort());
  rows = computed(() => {
    const data = this.api.admin(); if (!data) return [];
    const q = norm(this.query().trim());
    return data.coverage
      .filter((a) => (!this.city() || a.city === this.city()) && (!this.state() || (this.state() === 'atendido') === !!a.active) && (!q || norm(`${a.district} ${a.city}`).includes(q)))
      .map((area) => ({
        area,
        subs: data.subscribers.filter((s) => s.cep >= area.cepStart && s.cep <= area.cepEnd).length,
        pending: data.leads.filter((l) => l.cep >= area.cepStart && l.cep <= area.cepEnd && ['novo', 'contatado'].includes(l.status)).length,
      }));
  });
  demand = computed(() => {
    const groups = new Map<string, { prefix: string; count: number; city: string; district: string; place: string }>();
    const covered = (this.api.admin()?.coverage ?? []).filter((a) => a.active);
    for (const l of (this.api.admin()?.leads ?? []) as Lead[]) {
      if (l.status !== 'sem cobertura' || covered.some((a) => a.cepStart <= l.cep && a.cepEnd >= l.cep)) continue;
      const prefix = cepMask(l.cep.slice(0, 5)).slice(0, 5);
      const g = groups.get(prefix) ?? { prefix, count: 0, city: l.city, district: l.district, place: [l.district, l.city].filter(Boolean).join(', ') || '—' };
      g.count += 1; groups.set(prefix, g);
    }
    return [...groups.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  });
  menu(a: CoverageArea): MenuItem[] {
    const t = (k: string): string => this.i18n.t(k);
    return [
      { id: 'edit', label: t('c.edit'), icon: 'pencil' },
      { id: 'toggle', label: a.active ? t('net.pause') : t('net.resume'), icon: a.active ? 'wifi-off' : 'wifi' },
      { id: 'remove', label: t('c.remove'), icon: 'trash-2', danger: true },
    ];
  }
  openNew(): void { this.formError.set(''); this.form.set({ ...EMPTY }); }
  patch(change: Partial<AreaForm>): void { const f = this.form(); if (f) this.form.set({ ...f, ...change }); }
  registerFromDemand(d: { prefix: string; city: string; district: string }): void {
    this.formError.set('');
    this.form.set({ ...EMPTY, city: d.city, district: d.district, cepStart: cepMask(`${d.prefix.replace(/\D/g, '')}000`), cepEnd: cepMask(`${d.prefix.replace(/\D/g, '')}999`) });
  }
  async action(a: CoverageArea, id: string): Promise<void> {
    if (id === 'edit') { this.formError.set(''); this.form.set({ id: a.id, city: a.city, district: a.district, cepStart: cepMask(a.cepStart), cepEnd: cepMask(a.cepEnd), active: !!a.active }); }
    else if (id === 'remove') this.removing.set(a);
    else if (id === 'toggle') {
      const out = await this.api.attempt(() => this.api.post('/api/admin/coverage', { ...a, active: !a.active }));
      if (!out.ok) { this.api.notify(out.error); return; }
      await this.api.refresh();
      this.api.notify(this.i18n.t(a.active ? 'net.paused' : 'net.resumed', { name: a.district }));
    }
  }
  async save(): Promise<void> {
    const f = this.form(); if (!f) return;
    const out = await this.api.attempt(() => this.api.post('/api/admin/coverage', { ...f, polygon: [] }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.form.set(null);
    await this.api.refresh();
    this.api.notify(this.i18n.t('net.saved', { name: f.district }), { label: this.i18n.t('net.new'), run: () => this.openNew() });
  }
  async confirmRemove(a: CoverageArea): Promise<void> {
    this.removing.set(null);
    if (await this.api.run(() => this.api.remove(`/api/admin/coverage/${a.id}`))) {
      await this.api.refresh();
      this.api.notify(this.i18n.t('net.removed', { name: a.district }), {
        label: this.i18n.t('c.undo'),
        run: () => { void this.api.post('/api/admin/coverage', { city: a.city, district: a.district, cepStart: a.cepStart, cepEnd: a.cepEnd, active: a.active !== 0, polygon: [] }).then(() => this.api.refresh()); },
      });
    }
  }
}

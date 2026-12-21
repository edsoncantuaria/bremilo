import { Component, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, MoneyPipe } from './i18n';
import { Icon } from './icons';
import { norm } from './ui';
import { Badge, Confirm, Drawer, Field, Menu, NumberField, Ruler, Switch, Upload, type MenuItem } from './widgets';
import type { Plan } from '../../shared/types';

interface PlanForm {
  id: number; name: string; downMbps: number; upMbps: number; price: number; install: number; loyaltyMonths: number;
  benefits: string; equipment: string; photo: string; featured: boolean; active: boolean;
}
const EMPTY: PlanForm = { id: 0, name: '', downMbps: 300, upMbps: 150, price: 79.9, install: 0, loyaltyMonths: 12, benefits: '', equipment: '', photo: '', featured: false, active: true };

@Component({
  selector: 'b-plans', standalone: true,
  imports: [Icon, TPipe, MoneyPipe, Badge, Confirm, Drawer, Field, Menu, NumberField, Ruler, Switch, Upload],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'plan.title' | t }}</h1><p>{{ 'plan.sub' | t }}</p></div>
      <button type="button" class="btn primary" (click)="openNew()"><b-icon name="plus" [size]="18"></b-icon>{{ 'plan.new' | t }}</button>
    </header>
    <div class="toolbar">
      <div class="search"><b-icon name="search" [size]="17"></b-icon><input class="inp" type="text" role="searchbox" [attr.aria-label]="'plan.search' | t" [placeholder]="'plan.search' | t" [value]="query()" (input)="query.set(val($event))"></div>
      <div class="chips" role="group" [attr.aria-label]="'c.status' | t">
        <button type="button" class="chip" [class.on]="!onlyActive()" [attr.aria-pressed]="!onlyActive()" (click)="onlyActive.set(false)">{{ 'c.all' | t }}</button>
        <button type="button" class="chip" [class.on]="onlyActive()" [attr.aria-pressed]="onlyActive()" (click)="onlyActive.set(true)">{{ 'plan.activeOnly' | t }}</button>
      </div>
    </div>
    <div class="rows">
      @for (p of rows(); track p.id) {
        <article class="row-card plan-line" [class.dim]="!p.active">
          <div class="rc-photo">@if (p.photo) { <img [src]="p.photo" [alt]="p.equipment || p.name" width="72" height="54"> } @else { <b-icon name="router" [size]="24"></b-icon> }</div>
          <div class="rc-main"><strong>{{ p.name }}</strong><span>{{ p.benefits || '—' }}</span><small>{{ p.equipment || '—' }}</small></div>
          <div class="rc-speed"><span class="mono">{{ p.downMbps }}<small>/{{ p.upMbps }} Mbps</small></span><b-ruler [value]="p.downMbps" [max]="max()"></b-ruler></div>
          <div class="rc-price"><strong class="mono">{{ p.priceCents | money }}</strong><small>{{ 'l.installFee' | t }} {{ p.installCents ? (p.installCents | money) : ('l.free' | t) }}</small></div>
          <div class="rc-tags">@if (p.featured) { <b-badge tone="info" [text]="'plan.featured' | t"></b-badge> }@if (!p.active) { <b-badge tone="idle" [text]="'plan.inactive' | t"></b-badge> }</div>
          <b-menu [label]="('c.actions' | t) + ' ' + p.name" [items]="menu(p)" (pick)="action(p, $event)"></b-menu>
        </article>
      } @empty { <div class="empty-block"><p>{{ 'plan.empty' | t }}</p><button type="button" class="btn primary" (click)="openNew()">{{ 'plan.new' | t }}</button></div> }
    </div>

    @if (form(); as f) {
      <form (submit)="$event.preventDefault(); save()">
        <b-drawer [heading]="(f.id ? 'plan.edit' : 'plan.new') | t" (closed)="form.set(null)">
          <div class="stack">
            <b-field [label]="'f.name' | t" [value]="f.name" (valueChange)="patch({ name: $event })"></b-field>
            <div class="grid2">
              <div class="field"><span class="fl">{{ 'f.down' | t }}</span><b-number [value]="f.downMbps" (valueChange)="patch({ downMbps: $event })" [min]="1" [max]="100000" [step]="50" suffix="Mbps" [label]="'f.down' | t"></b-number></div>
              <div class="field"><span class="fl">{{ 'f.up' | t }}</span><b-number [value]="f.upMbps" (valueChange)="patch({ upMbps: $event })" [min]="0" [max]="100000" [step]="50" suffix="Mbps" [label]="'f.up' | t"></b-number></div>
              <div class="field"><span class="fl">{{ 'f.price' | t }}</span><b-number [value]="f.price" (valueChange)="patch({ price: $event })" [min]="0" [max]="100000" [step]="5" [decimals]="2" prefix="R$" [label]="'f.price' | t"></b-number></div>
              <div class="field"><span class="fl">{{ 'f.installFee' | t }}</span><b-number [value]="f.install" (valueChange)="patch({ install: $event })" [min]="0" [max]="100000" [step]="10" [decimals]="2" prefix="R$" [label]="'f.installFee' | t"></b-number></div>
              <div class="field"><span class="fl">{{ 'f.loyalty' | t }}</span><b-number [value]="f.loyaltyMonths" (valueChange)="patch({ loyaltyMonths: $event })" [min]="0" [max]="60" suffix="m" [label]="'f.loyalty' | t"></b-number></div>
            </div>
            <b-field [label]="'f.benefits' | t" [multiline]="true" [value]="f.benefits" (valueChange)="patch({ benefits: $event })"></b-field>
            <b-field [label]="'f.equipment' | t" [value]="f.equipment" (valueChange)="patch({ equipment: $event })"></b-field>
            <div class="field"><span class="fl">{{ 'f.equipPhoto' | t }}</span><b-upload [value]="f.photo" (valueChange)="patch({ photo: $event })" [label]="'f.equipPhoto' | t" [empty]="'plan.noPhoto' | t"></b-upload>
              <small class="hint">{{ 'plan.photoHint' | t }}</small></div>
            <div class="row"><b-switch [label]="'plan.featuredLabel' | t" [value]="f.featured" (valueChange)="patch({ featured: $event })"></b-switch>
              <b-switch [label]="'plan.activeLabel' | t" [value]="f.active" (valueChange)="patch({ active: $event })"></b-switch></div>
            @if (formError()) { <p class="field-error" role="alert">{{ formError() }}</p> }
          </div>
          <div foot class="row end"><button type="button" class="btn ghost" (click)="form.set(null)">{{ 'c.cancel' | t }}</button><button type="submit" class="btn primary" [disabled]="api.busy()">{{ 'plan.save' | t }}</button></div>
        </b-drawer>
      </form>
    }
    @if (disabling(); as p) {
      <b-confirm [heading]="'plan.disableTitle' | t" [text]="'plan.disableText' | t: { name: p.name }" [action]="'plan.disable' | t" (cancel)="disabling.set(null)" (confirm)="confirmDisable(p)"></b-confirm>
    }
  }`,
})
export class PlansView {
  api = inject(Api);
  i18n = inject(I18n);
  query = signal('');
  onlyActive = signal(false);
  form = signal<PlanForm | null>(null);
  formError = signal('');
  disabling = signal<Plan | null>(null);
  val = (e: Event): string => (e.target as HTMLInputElement).value;
  max = computed(() => Math.max(1, ...(this.api.admin()?.plans ?? []).map((p) => p.downMbps)));
  rows = computed(() => {
    const q = norm(this.query().trim());
    return (this.api.admin()?.plans ?? []).filter((p) => (!this.onlyActive() || p.active) && (!q || norm(`${p.name} ${p.equipment}`).includes(q)));
  });
  menu(p: Plan): MenuItem[] {
    const t = (k: string): string => this.i18n.t(k);
    return [{ id: 'edit', label: t('c.edit'), icon: 'pencil' }, p.active ? { id: 'disable', label: t('plan.disable'), icon: 'x', danger: true } : { id: 'enable', label: t('plan.enable'), icon: 'circle-check' }];
  }
  openNew(): void { this.formError.set(''); this.form.set({ ...EMPTY }); }
  patch(change: Partial<PlanForm>): void { const f = this.form(); if (f) this.form.set({ ...f, ...change }); }
  async action(p: Plan, id: string): Promise<void> {
    if (id === 'edit') {
      this.formError.set('');
      this.form.set({ id: p.id, name: p.name, downMbps: p.downMbps, upMbps: p.upMbps, price: p.priceCents / 100, install: p.installCents / 100, loyaltyMonths: p.loyaltyMonths, benefits: p.benefits, equipment: p.equipment, photo: p.photo ?? '', featured: !!p.featured, active: !!p.active });
    } else if (id === 'disable') this.disabling.set(p);
    else if (id === 'enable') {
      const out = await this.api.attempt(() => this.api.post('/api/admin/plans', { ...p, active: true, photo: '' }));
      if (!out.ok) { this.api.notify(out.error); return; }
      await this.api.refresh(); this.api.notify(this.i18n.t('plan.enabled', { name: p.name }));
    }
  }
  async save(): Promise<void> {
    const f = this.form(); if (!f) return;
    if (f.name.trim().length < 2) { this.formError.set(this.i18n.t('plan.errName')); return; }
    if (f.price <= 0) { this.formError.set(this.i18n.t('plan.errPrice')); return; }
    const out = await this.api.attempt(() => this.api.post('/api/admin/plans', {
      id: f.id, name: f.name.trim(), downMbps: f.downMbps, upMbps: f.upMbps, priceCents: Math.round(f.price * 100), installCents: Math.round(f.install * 100),
      loyaltyMonths: f.loyaltyMonths, benefits: f.benefits, equipment: f.equipment, photo: f.photo, featured: f.featured, active: f.active,
    }));
    if (!out.ok) { this.formError.set(out.error); return; }
    this.form.set(null); await this.api.refresh();
    this.api.notify(this.i18n.t('plan.saved', { name: f.name }), { label: this.i18n.t('plan.new'), run: () => this.openNew() });
  }
  async confirmDisable(p: Plan): Promise<void> {
    this.disabling.set(null);
    if (await this.api.run(() => this.api.remove(`/api/admin/plans/${p.id}`))) {
      await this.api.refresh();
      this.api.notify(this.i18n.t('plan.disabled', { name: p.name }), { label: this.i18n.t('c.undo'), run: () => { void this.api.post('/api/admin/plans', { ...p, active: true, photo: '' }).then(() => this.api.refresh()); } });
    }
  }
}

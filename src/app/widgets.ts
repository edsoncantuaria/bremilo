import {
  Component, Directive, ElementRef, HostListener, computed, effect, inject, input, model, output, signal, viewChild,
} from '@angular/core';
import { I18n, TPipe, cepMask, isoToday } from './i18n';
import { Icon, type IconName } from './icons';
import type { Lang } from './i18n';

/* ───────────────────────── Seleção / combobox próprio ───────────────────────── */
export interface Option { value: string; label: string; hint?: string; }

@Component({
  selector: 'b-select', standalone: true, imports: [Icon, TPipe],
  template: `
    <div class="sel" [class.open]="open()">
      <button type="button" class="sel-btn" role="combobox" aria-haspopup="listbox" [attr.aria-expanded]="open()"
        [attr.aria-label]="label()" [attr.aria-controls]="open() ? uid : null" [disabled]="disabled()"
        (click)="toggle()" (keydown)="onKey($event)">
        <span class="sel-value" [class.ph]="!current()">{{ current()?.label ?? placeholder() }}</span>
        <b-icon [name]="open() ? 'chevron-up' : 'chevron-down'" [size]="16"></b-icon>
      </button>
      @if (open()) {
        <div class="sel-menu" [id]="uid" role="listbox" [attr.aria-label]="label()">
          @if (searchable()) {
            <input #filter class="sel-filter" type="text" role="searchbox" [attr.aria-label]="'c.filter' | t"
              [placeholder]="'c.filter' | t" [value]="query()" (input)="onFilter($event)" (keydown)="onKey($event)">
          }
          @for (o of visible(); track o.value; let idx = $index) {
            <button type="button" role="option" class="sel-opt" [class.on]="o.value === value()" [class.hot]="idx === hot()"
              [attr.aria-selected]="o.value === value()" (click)="pick(o)" (mousemove)="hot.set(idx)">
              <span>{{ o.label }}</span>
              @if (o.hint) { <small>{{ o.hint }}</small> }
              @if (o.value === value()) { <b-icon name="check" [size]="15"></b-icon> }
            </button>
          } @empty { <p class="sel-empty">{{ 'c.noMatch' | t }}</p> }
        </div>
      }
    </div>`,
})
export class Select {
  options = input<Option[]>([]);
  value = model('');
  label = input('');
  placeholder = input('—');
  searchable = input(false);
  disabled = input(false);
  open = signal(false);
  hot = signal(0);
  query = signal('');
  readonly uid = `sel-${Math.random().toString(36).slice(2, 8)}`;
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private filter = viewChild<ElementRef<HTMLInputElement>>('filter');
  current = computed(() => this.options().find((o) => o.value === this.value()) ?? null);
  visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    return q ? this.options().filter((o) => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q)) : this.options();
  });
  constructor() {
    effect(() => { if (this.open() && this.searchable()) queueMicrotask(() => this.filter()?.nativeElement.focus()); });
  }
  toggle(): void {
    const next = !this.open();
    this.open.set(next);
    if (next) {
      this.query.set('');
      this.hot.set(Math.max(0, this.options().findIndex((o) => o.value === this.value())));
    }
  }
  pick(o: Option): void { this.value.set(o.value); this.open.set(false); this.host.nativeElement.querySelector<HTMLElement>('.sel-btn')?.focus(); }
  onFilter(event: Event): void { this.query.set((event.target as HTMLInputElement).value); this.hot.set(0); }
  onKey(event: KeyboardEvent): void {
    const list = this.visible();
    if (event.key === 'Escape') { if (this.open()) { event.stopPropagation(); this.open.set(false); } return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) { this.toggle(); return; }
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      this.hot.set((this.hot() + delta + list.length) % Math.max(1, list.length));
      queueMicrotask(() => this.host.nativeElement.querySelector('.sel-opt.hot')?.scrollIntoView({ block: 'nearest' }));
    }
    if ((event.key === 'Enter') && this.open()) {
      event.preventDefault();
      const o = list[this.hot()];
      if (o) this.pick(o);
    }
  }
  @HostListener('document:mousedown', ['$event'])
  outside(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}

/* ───────────────────────── Idioma com bandeiras ───────────────────────── */
interface LangOption { value: Lang; code: string; name: string; flag: string; }
export const LANGUAGE_OPTIONS: LangOption[] = [
  { value: 'pt-BR', code: 'PT', name: 'Português (Brasil)', flag: 'flags/br.svg' },
  { value: 'en', code: 'EN', name: 'English', flag: 'flags/us.svg' },
  { value: 'es', code: 'ES', name: 'Español', flag: 'flags/es.svg' },
];

@Component({
  selector: 'b-lang', standalone: true, imports: [Icon, TPipe],
  template: `
    <div class="lang" [class.dark]="dark()" [class.up]="up()">
      <button type="button" class="lang-btn" aria-haspopup="listbox" [attr.aria-expanded]="open()"
        [attr.aria-label]="('c.language' | t) + ': ' + current().name" (click)="open.set(!open())">
        <img class="flag" [src]="current().flag" alt="" width="20" height="15">
        <span class="lang-code">{{ current().code }}</span>
        <b-icon [name]="open() ? 'chevron-up' : 'chevron-down'" [size]="14"></b-icon>
      </button>
      @if (open()) {
        <div class="lang-list" role="listbox" [attr.aria-label]="'c.language' | t">
          @for (o of options; track o.value) {
            <button type="button" role="option" class="lang-opt" [class.on]="o.value === i18n.lang()"
              [attr.aria-selected]="o.value === i18n.lang()" [attr.aria-label]="o.name" (click)="pick(o)">
              <img class="flag" [src]="o.flag" alt="" width="20" height="15">
              <span>{{ o.code }}</span>
              @if (o.value === i18n.lang()) { <b-icon name="check" [size]="14"></b-icon> }
            </button>
          }
        </div>
      }
    </div>`,
})
export class LangPicker {
  dark = input(false);
  up = input(false);
  i18n = inject(I18n);
  options = LANGUAGE_OPTIONS;
  open = signal(false);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  current(): LangOption { return this.options.find((o) => o.value === this.i18n.lang()) ?? this.options[0] as LangOption; }
  pick(o: LangOption): void { this.i18n.set(o.value); this.open.set(false); }
  @HostListener('document:mousedown', ['$event'])
  outside(event: MouseEvent): void { if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false); }
  @HostListener('document:keydown.escape')
  esc(): void { this.open.set(false); }
}

/* ───────────────────────── Controles de escolha ───────────────────────── */
@Component({
  selector: 'b-switch', standalone: true,
  template: `<button type="button" class="sw" role="switch" [attr.aria-checked]="value()" [disabled]="disabled()" (click)="value.set(!value())">
      <span class="sw-track" aria-hidden="true"><span class="sw-knob"></span></span>
      <span class="sw-label">{{ label() }}</span>
    </button>`,
})
export class Switch {
  value = model(false);
  label = input('');
  disabled = input(false);
}

@Component({
  selector: 'b-check', standalone: true, imports: [Icon],
  template: `<button type="button" class="cb" role="checkbox" [attr.aria-checked]="value()" [disabled]="disabled()" (click)="value.set(!value())">
      <span class="cb-box" aria-hidden="true">@if (value()) { <b-icon name="check" [size]="14" [stroke]="2.5"></b-icon> }</span>
      <span class="cb-label"><ng-content></ng-content>{{ label() }}</span>
    </button>`,
})
export class Check {
  value = model(false);
  label = input('');
  disabled = input(false);
}

@Component({
  selector: 'b-seg', standalone: true,
  template: `<div class="seg" role="radiogroup" [attr.aria-label]="label()">
      @for (o of options(); track o.value) {
        <button type="button" role="radio" class="seg-opt" [class.on]="o.value === value()" [attr.aria-checked]="o.value === value()"
          [disabled]="disabled()" (click)="value.set(o.value)" (keydown)="key($event, $index)">{{ o.label }}</button>
      }
    </div>`,
})
export class Segmented {
  options = input<Option[]>([]);
  value = model('');
  label = input('');
  disabled = input(false);
  key(event: KeyboardEvent, index: number): void {
    const list = this.options();
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = list[(index + (event.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length];
    if (next) this.value.set(next.value);
  }
}

@Component({
  selector: 'b-tabs', standalone: true,
  template: `<div class="tabs" role="tablist" [attr.aria-label]="label()">
      @for (o of options(); track o.value) {
        <button type="button" role="tab" class="tab" [class.on]="o.value === value()" [attr.aria-selected]="o.value === value()" (click)="value.set(o.value)">{{ o.label }}</button>
      }
    </div>`,
})
export class Tabs {
  options = input<Option[]>([]);
  value = model('');
  label = input('');
}

/* ───────────────────────── Número com passos ───────────────────────── */
@Component({
  selector: 'b-number', standalone: true, imports: [Icon, TPipe],
  template: `<div class="num-field" [class.bad]="invalid()">
      <button type="button" class="num-step" [attr.aria-label]="'c.decrease' | t" [disabled]="disabled() || value() <= min()" (click)="bump(-1)"><b-icon name="minus" [size]="15"></b-icon></button>
      @if (prefix()) { <span class="num-fix">{{ prefix() }}</span> }
      <input class="num-input" type="text" [attr.inputmode]="decimals() ? 'decimal' : 'numeric'" [attr.aria-label]="label()"
        [value]="text()" [disabled]="disabled()" (input)="onType($event)" (blur)="commit()" (keydown.arrowup)="bump(1)" (keydown.arrowdown)="bump(-1)">
      @if (suffix()) { <span class="num-fix">{{ suffix() }}</span> }
      <button type="button" class="num-step" [attr.aria-label]="'c.increase' | t" [disabled]="disabled() || value() >= max()" (click)="bump(1)"><b-icon name="plus" [size]="15"></b-icon></button>
    </div>`,
})
export class NumberField {
  value = model(0);
  label = input('');
  min = input(0);
  max = input(1_000_000);
  step = input(1);
  decimals = input(0);
  prefix = input('');
  suffix = input('');
  disabled = input(false);
  typed = signal<string | null>(null);
  text = computed(() => this.typed() ?? this.format(this.value()));
  invalid = computed(() => this.value() < this.min() || this.value() > this.max());
  private i18n = inject(I18n);
  private format(v: number): string { return this.i18n.number(v, this.decimals()); }
  onType(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.typed.set(raw);
    const clean = raw.replace(/[^\d,.-]/g, '');
    const normalized = this.decimals() ? clean.replace(/\./g, '').replace(',', '.') : clean.replace(/[.,]/g, '');
    const n = Number(normalized);
    if (normalized !== '' && Number.isFinite(n)) this.value.set(n);
  }
  commit(): void {
    this.typed.set(null);
    this.value.set(Math.min(this.max(), Math.max(this.min(), this.value())));
  }
  bump(dir: number): void {
    const factor = 10 ** this.decimals();
    const next = Math.round((this.value() + dir * this.step()) * factor) / factor;
    this.typed.set(null);
    this.value.set(Math.min(this.max(), Math.max(this.min(), next)));
  }
}

/* ───────────────────────── Calendário e data ───────────────────────── */
@Component({
  selector: 'b-calendar', standalone: true, imports: [Icon, TPipe],
  template: `
    <div class="cal">
      <div class="cal-head">
        <button type="button" class="cal-nav" [attr.aria-label]="'c.prevMonth' | t" (click)="move(-1)"><b-icon name="chevron-left" [size]="16"></b-icon></button>
        <strong class="cal-title">{{ title() }}</strong>
        <button type="button" class="cal-nav" [attr.aria-label]="'c.nextMonth' | t" (click)="move(1)"><b-icon name="chevron-right" [size]="16"></b-icon></button>
      </div>
      <div class="cal-grid">
        @for (d of weekdays(); track $index) { <span class="cal-dow" aria-hidden="true">{{ d }}</span> }
        @for (day of days(); track day.key) {
          @if (day.date) {
            <button type="button" class="cal-day" [class.on]="day.date === value()" [class.today]="day.date === today"
              [attr.aria-pressed]="day.date === value()" [attr.aria-label]="day.aria" [disabled]="day.blocked" (click)="pick(day.date)">{{ day.label }}</button>
          } @else { <span></span> }
        }
      </div>
    </div>`,
})
export class Calendar {
  value = model('');
  min = input(isoToday());
  i18n = inject(I18n);
  today = isoToday();
  cursor = signal(this.start(this.value() || isoToday()));
  title = computed(() => this.i18n.monthYear(this.cursor()));
  weekdays = computed(() => { this.i18n.lang(); return this.i18n.weekdays(); });
  constructor() {
    effect(() => { const v = this.value(); if (v) this.cursor.set(this.start(v)); });
  }
  private start(iso: string): Date { const [y, m] = iso.split('-').map(Number) as [number, number]; return new Date(y, m - 1, 1); }
  move(delta: number): void { const c = this.cursor(); this.cursor.set(new Date(c.getFullYear(), c.getMonth() + delta, 1)); }
  days = computed(() => {
    this.i18n.lang();
    const first = this.cursor();
    const lead = first.getDay();
    const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const out: { key: string; date: string; label: number; blocked: boolean; aria: string }[] = [];
    for (let i = 0; i < lead; i++) out.push({ key: `e${i}`, date: '', label: 0, blocked: true, aria: '' });
    for (let d = 1; d <= total; d++) {
      const iso = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      out.push({ key: iso, date: iso, label: d, blocked: !!this.min() && iso < this.min(), aria: this.i18n.date(iso) });
    }
    return out;
  });
  pick(date: string): void { this.value.set(date); }
}

@Component({
  selector: 'b-date', standalone: true, imports: [Calendar, Icon],
  template: `
    <div class="date-field">
      <button type="button" class="date-btn" [attr.aria-expanded]="open()" [attr.aria-label]="label()" [disabled]="disabled()" (click)="open.set(!open())">
        <b-icon name="calendar" [size]="16"></b-icon>
        <span [class.ph]="!value()">{{ value() ? i18n.date(value()) : placeholder() }}</span>
      </button>
      @if (open()) {
        <div class="date-pop"><b-calendar [value]="value()" [min]="min()" (valueChange)="choose($event)"></b-calendar></div>
      }
    </div>`,
})
export class DateField {
  value = model('');
  label = input('');
  placeholder = input('—');
  min = input(isoToday());
  disabled = input(false);
  open = signal(false);
  i18n = inject(I18n);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  choose(date: string): void { this.value.set(date); this.open.set(false); }
  @HostListener('document:mousedown', ['$event'])
  outside(event: MouseEvent): void { if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false); }
  @HostListener('document:keydown.escape')
  esc(): void { this.open.set(false); }
}

/* ───────────────────────── Envio de foto ───────────────────────── */
const MAX_PHOTO_BYTES = 2_000_000;
@Component({
  selector: 'b-upload', standalone: true, imports: [Icon, TPipe],
  template: `
    <div class="up">
      <div class="up-preview" [class.empty]="!value()">
        @if (value()) { <img [src]="value()" [alt]="'c.previewAlt' | t"> } @else { <b-icon name="camera" [size]="22"></b-icon><span>{{ empty() }}</span> }
      </div>
      <div class="up-actions">
        <button type="button" class="btn ghost small" (click)="picker.click()"><b-icon name="upload" [size]="16"></b-icon>{{ (value() ? 'c.replacePhoto' : 'c.sendPhoto') | t }}</button>
        @if (value()) { <button type="button" class="btn ghost small" (click)="clear()"><b-icon name="trash-2" [size]="16"></b-icon>{{ 'c.remove' | t }}</button> }
        <input #picker type="file" hidden accept="image/png,image/jpeg,image/webp" [attr.aria-label]="label()" (change)="onFile($event)">
      </div>
      @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
    </div>`,
})
export class Upload {
  value = model('');
  label = input('');
  empty = input('');
  error = signal('');
  private i18n = inject(I18n);
  onFile(event: Event): void {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { this.error.set(this.i18n.t('c.photoType')); return; }
    if (file.size > MAX_PHOTO_BYTES) { this.error.set(this.i18n.t('c.photoSize')); return; }
    this.error.set('');
    const reader = new FileReader();
    reader.onload = () => this.value.set(String(reader.result));
    reader.readAsDataURL(file);
  }
  clear(): void { this.value.set(''); this.error.set(''); }
}

/* ───────────────────────── Menu …, drawer e modal ───────────────────────── */
export interface MenuItem { id: string; label: string; icon?: IconName; danger?: boolean; href?: string; }

@Component({
  selector: 'b-menu', standalone: true, imports: [Icon],
  template: `
    <span class="menu">
      <button type="button" class="icon-btn" aria-haspopup="menu" [attr.aria-expanded]="open()" [attr.aria-label]="label()" [attr.data-tip]="label()" (click)="open.set(!open())">
        <b-icon name="ellipsis" [size]="18"></b-icon>
      </button>
      @if (open()) {
        <span class="menu-pop" role="menu">
          @for (item of items(); track item.id) {
            @if (item.href) {
              <a role="menuitem" class="menu-item" [href]="item.href" (click)="open.set(false)">@if (item.icon) { <b-icon [name]="item.icon" [size]="16"></b-icon> }{{ item.label }}</a>
            } @else {
              <button type="button" role="menuitem" class="menu-item" [class.danger]="item.danger" (click)="open.set(false); pick.emit(item.id)">@if (item.icon) { <b-icon [name]="item.icon" [size]="16"></b-icon> }{{ item.label }}</button>
            }
          }
        </span>
      }
    </span>`,
})
export class Menu {
  items = input<MenuItem[]>([]);
  label = input('');
  pick = output<string>();
  open = signal(false);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  @HostListener('document:mousedown', ['$event'])
  outside(event: MouseEvent): void { if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false); }
  @HostListener('document:keydown.escape')
  esc(): void { this.open.set(false); }
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([hidden]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

@Directive()
abstract class Layer {
  closed = output<void>();
  protected host = inject<ElementRef<HTMLElement>>(ElementRef);
  private previous: HTMLElement | null = document.activeElement as HTMLElement | null;
  protected focusFirst(): void {
    queueMicrotask(() => {
      const first = this.host.nativeElement.querySelector<HTMLElement>('.layer-body input:not([hidden]), .layer-body textarea, .layer-body button, .layer-close');
      first?.focus();
    });
  }
  ngOnDestroy(): void { this.previous?.focus?.(); }
  @HostListener('keydown', ['$event'])
  trap(event: KeyboardEvent): void {
    if (event.key === 'Escape') { event.stopPropagation(); this.closed.emit(); return; }
    if (event.key !== 'Tab') return;
    const nodes = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0] as HTMLElement; const last = nodes[nodes.length - 1] as HTMLElement;
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
}

@Component({
  selector: 'b-drawer', standalone: true, imports: [Icon, TPipe],
  template: `
    <div class="layer-back" (click)="closed.emit()"></div>
    <aside class="drawer" role="dialog" aria-modal="true" [attr.aria-label]="heading()">
      <header class="layer-head">
        <div><h2>{{ heading() }}</h2>@if (sub()) { <p>{{ sub() }}</p> }</div>
        <button type="button" class="icon-btn layer-close" [attr.aria-label]="'c.close' | t" (click)="closed.emit()"><b-icon name="x" [size]="18"></b-icon></button>
      </header>
      <div class="layer-body"><ng-content></ng-content></div>
      <footer class="layer-foot"><ng-content select="[foot]"></ng-content></footer>
    </aside>`,
})
export class Drawer extends Layer {
  heading = input('');
  sub = input('');
  constructor() { super(); this.focusFirst(); }
}

@Component({
  selector: 'b-modal', standalone: true, imports: [Icon, TPipe],
  template: `
    <div class="layer-back" (click)="closed.emit()"></div>
    <section class="modal" [class.wide]="wide()" [attr.role]="danger() ? 'alertdialog' : 'dialog'" aria-modal="true" [attr.aria-label]="heading()">
      <header class="layer-head">
        <h2>{{ heading() }}</h2>
        <button type="button" class="icon-btn layer-close" [attr.aria-label]="'c.close' | t" (click)="closed.emit()"><b-icon name="x" [size]="18"></b-icon></button>
      </header>
      <div class="layer-body"><ng-content></ng-content></div>
      <footer class="layer-foot"><ng-content select="[foot]"></ng-content></footer>
    </section>`,
})
export class Modal extends Layer {
  heading = input('');
  danger = input(false);
  wide = input(false);
  constructor() { super(); this.focusFirst(); }
}

@Component({
  selector: 'b-confirm', standalone: true, imports: [Modal, TPipe],
  template: `
    <b-modal [heading]="heading()" [danger]="true" (closed)="cancel.emit()">
      <p class="confirm-text">{{ text() }}</p>
      <div foot class="row end">
        <button type="button" class="btn ghost" (click)="cancel.emit()">{{ 'c.back' | t }}</button>
        <button type="button" class="btn danger" (click)="confirm.emit()">{{ action() }}</button>
      </div>
    </b-modal>`,
})
export class Confirm {
  heading = input('');
  text = input('');
  action = input('');
  confirm = output<void>();
  cancel = output<void>();
}

/* ───────────────────────── Indicadores de domínio ───────────────────────── */
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'idle';
const TONE_ICON: Record<Tone, IconName> = { ok: 'circle-check', warn: 'clock', bad: 'triangle-alert', info: 'info', idle: 'minus' };

@Component({
  selector: 'b-badge', standalone: true, imports: [Icon],
  template: `<span class="badge" [class]="'badge ' + tone()"><b-icon [name]="icon()" [size]="14"></b-icon>{{ text() }}</span>`,
})
export class Badge {
  tone = input<Tone>('idle');
  text = input('');
  icon = computed<IconName>(() => TONE_ICON[this.tone()]);
}

/** Régua proporcional de velocidade: a barra assenta por transform (scaleX). */
@Component({
  selector: 'b-ruler', standalone: true,
  template: `<span class="ruler" [class.thin]="thin()" aria-hidden="true"><i [style.transform]="'scaleX(' + ratio() + ')'"></i></span>`,
})
export class Ruler {
  value = input(0);
  max = input(1000);
  thin = input(false);
  ratio = computed(() => Math.min(1, Math.max(0.02, this.value() / Math.max(1, this.max()))));
}

/** Indicador de sinal em quatro níveis (preenchimento por opacity). */
@Component({
  selector: 'b-signal', standalone: true,
  template: `<span class="sig" [class.live]="level() > 0" aria-hidden="true">
      @for (n of [1, 2, 3, 4]; track n) { <i [class.on]="n <= level()" [style.transition-delay.ms]="n * 90"></i> }
    </span>`,
})
export class SignalBars { level = input(0); }

/* ───────────────────────── Campo de texto com rótulo ───────────────────────── */
let fieldSeq = 0;
@Component({
  selector: 'b-field', standalone: true, imports: [TPipe],
  template: `
    <div class="field" [class.bad]="!!error()">
      <label class="fl" [attr.for]="id">{{ label() }}@if (optional()) { <span class="opt">{{ 'c.optional' | t }}</span> }</label>
      @if (multiline()) {
        <textarea class="inp" [id]="id" [attr.rows]="rows()" [attr.aria-invalid]="!!error()" [attr.maxlength]="maxlength()" [value]="value()" [disabled]="disabled()" (input)="on($event)"></textarea>
      } @else {
        <input class="inp" [class.mono]="mono()" [id]="id" [type]="type()" [attr.inputmode]="inputmode()" [attr.autocomplete]="autocomplete()"
          [attr.maxlength]="maxlength()" [attr.aria-invalid]="!!error()" [placeholder]="placeholder()" [value]="value()" [disabled]="disabled()" (input)="on($event)">
      }
      @if (hint() && !error()) { <small class="hint">{{ hint() }}</small> }
      @if (error()) { <small class="field-error" role="alert">{{ error() }}</small> }
    </div>`,
})
export class Field {
  value = model('');
  label = input('');
  type = input('text');
  inputmode = input<string | null>(null);
  autocomplete = input<string | null>(null);
  placeholder = input('');
  hint = input('');
  error = input('');
  mono = input(false);
  optional = input(false);
  multiline = input(false);
  rows = input(3);
  maxlength = input<number | null>(null);
  mask = input<'' | 'cep'>('');
  disabled = input(false);
  readonly id = `fld-${++fieldSeq}`;
  on(event: Event): void {
    const el = event.target as HTMLInputElement | HTMLTextAreaElement;
    if (this.mask() === 'cep') el.value = cepMask(el.value);
    this.value.set(el.value);
  }
}

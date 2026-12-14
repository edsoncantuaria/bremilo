import {
  AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input,
  OnChanges, OnDestroy, Output, ViewChild, signal,
} from '@angular/core';
import { createMorph, type Morph } from 'morphicons/dom';

/** Ícone de estado (chevron fechado/aberto, +/− do FAQ) com morph de mola; respeita o reduced-motion do sistema. */
@Component({
  selector: 'z-state-icon', standalone: true,
  template: `
    <svg [attr.width]="variant === 'plus' ? 16 : 14" [attr.height]="variant === 'plus' ? 16 : 14"
      viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path #path [attr.d]="closedPath()" />
    </svg>`,
  styles: [':host { display: inline-flex; flex: none; } svg { display: block; }'],
})
export class ZStateIcon implements AfterViewInit, OnChanges, OnDestroy {
  @Input() open = false;
  @Input() variant: 'chevron' | 'plus' = 'chevron';
  @ViewChild('path') pathRef?: ElementRef<SVGPathElement>;
  private morph?: Morph;

  closedPath(): string {
    return this.variant === 'plus' ? 'M12 5v14M5 12h14' : 'M6 9l6 6 6-6';
  }
  private openPath(): string {
    return this.variant === 'plus' ? 'M5 12h14' : 'M6 15l6-6 6 6';
  }

  ngAfterViewInit(): void {
    if (this.pathRef) {
      this.morph = createMorph(
        this.pathRef.nativeElement,
        this.open ? this.openPath() : this.closedPath(),
        { reducedMotion: 'user', strokeWidth: 2 },
      );
    }
  }

  ngOnChanges(): void {
    this.morph?.morphTo(this.open ? this.openPath() : this.closedPath());
  }

  ngOnDestroy(): void {
    this.morph?.destroy();
  }
}

export interface Option { value: string; label: string; }

@Component({
  selector: 'z-select', standalone: true, imports: [ZStateIcon],
  template: `
    <div class="zsel">
      <button type="button" class="zsel-btn" [attr.aria-expanded]="open()" (click)="open.set(!open())">
        <span>{{ label() }}</span><span aria-hidden="true"><z-state-icon [open]="open()"></z-state-icon></span>
      </button>
      @if (open()) {
        <div class="zsel-menu" role="listbox">
          @for (o of options; track o.value) {
            <button type="button" role="option" [attr.aria-selected]="o.value === value" [class.on]="o.value === value" (click)="pick(o)">{{ o.label }}</button>
          }
        </div>
      }
    </div>`,
})
export class ZSelect {
  @Input() options: Option[] = [];
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
  open = signal(false);
  label(): string { return this.options.find((o) => o.value === this.value)?.label ?? this.value; }
  pick(o: Option): void { this.value = o.value; this.open.set(false); this.valueChange.emit(o.value); }
}

export interface LanguageOption { value: string; code: string; name: string; flag: string; }

// Bandeiras flag-icons 4x3 (lipis, MIT) embutidas em public/flags: pt-BR=Brasil, EN=EUA, ES=Espanha.
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { value: 'pt-BR', code: 'PT', name: 'Português', flag: 'flags/br.svg' },
  { value: 'en', code: 'EN', name: 'English', flag: 'flags/us.svg' },
  { value: 'es', code: 'ES', name: 'Español', flag: 'flags/es.svg' },
];

@Component({
  selector: 'z-language-picker', standalone: true, imports: [ZStateIcon],
  template: `
    <div class="lang-picker">
      <button type="button" class="lang-btn" aria-haspopup="listbox" [attr.aria-expanded]="open()"
        [attr.aria-label]="label() + ': ' + current().name" (click)="open.set(!open())">
        <img class="lang-flag" [src]="current().flag" alt="" width="20" height="15">
        <span class="lang-code">{{ current().code }}</span>
        <z-state-icon [open]="open()"></z-state-icon>
      </button>
      @if (open()) {
        <ul class="lang-list" role="listbox" [attr.aria-label]="label()">
          @for (o of options; track o.value) {
            <li>
              <button type="button" role="option" [attr.aria-selected]="o.value === value"
                [attr.aria-label]="o.name" class="lang-option" [class.is-active]="o.value === value"
                (click)="pick(o)">
                <img class="lang-flag" [src]="o.flag" alt="" width="20" height="15">
                <span class="lang-code">{{ o.code }}</span>
                <span class="lang-check" aria-hidden="true">{{ o.value === value ? '✓' : '' }}</span>
              </button>
            </li>
          }
        </ul>
      }
    </div>`,
})
export class ZLanguagePicker {
  @Input() value = 'pt-BR';
  @Output() valueChange = new EventEmitter<string>();
  options = LANGUAGE_OPTIONS;
  open = signal(false);
  current(): LanguageOption {
    return this.options.find((o) => o.value === this.value) ?? this.options[0] as LanguageOption;
  }
  label(): string { return this.value === 'en' ? 'Language' : 'Idioma'; }
  pick(o: LanguageOption): void { this.value = o.value; this.open.set(false); this.valueChange.emit(o.value); }
  @HostListener('document:mousedown', ['$event'])
  onDocument(event: MouseEvent): void {
    if (this.open() && !(event.target as HTMLElement).closest('.lang-picker')) this.open.set(false);
  }
  @HostListener('document:keydown.escape')
  onEscape(): void { this.open.set(false); }
}

@Component({
  selector: 'z-info', standalone: true,
  template: `
    <span class="zinfo">
      <button type="button" aria-label="Explicação" [attr.aria-expanded]="open()" (click)="open.set(!open())">i</button>
      @if (open()) { <span class="zinfo-pop" role="note">{{ text }}</span> }
    </span>`,
})
export class ZInfo {
  @Input() text = '';
  open = signal(false);
}

@Component({
  selector: 'z-upload', standalone: true,
  template: `
    <div class="zupload">
      @if (value) { <img [src]="value" alt="Prévia da imagem enviada"> } @else { <span class="zupload-empty">{{ emptyLabel }}</span> }
      <div class="zupload-actions">
        <label class="btn ghost small">
          {{ value ? 'Trocar foto' : 'Enviar foto' }}
          <input type="file" accept="image/png,image/jpeg,image/webp" (change)="onFile($event)" hidden>
        </label>
        @if (value) { <button type="button" class="btn ghost small" (click)="clear()">Remover</button> }
      </div>
    </div>`,
})
export class ZUpload {
  @Input() value = '';
  @Input() emptyLabel = 'Sem foto ainda';
  @Output() valueChange = new EventEmitter<string>();
  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { this.value = String(reader.result); this.valueChange.emit(this.value); };
    reader.readAsDataURL(file);
  }
  clear(): void { this.value = ''; this.valueChange.emit(''); }
}

@Component({
  selector: 'z-calendar', standalone: true,
  template: `
    <div class="zcal">
      <div class="zcal-head">
        <button type="button" aria-label="Mês anterior" (click)="move(-1)">‹</button>
        <strong>{{ monthLabel() }}</strong>
        <button type="button" aria-label="Próximo mês" (click)="move(1)">›</button>
      </div>
      <div class="zcal-grid" role="grid">
        @for (d of weekDays; track d) { <span class="zcal-dow">{{ d }}</span> }
        @for (day of days(); track day.key) {
          @if (day.date) {
            <button type="button" [class.on]="day.date === value" [disabled]="day.past" (click)="pick(day.date)">{{ day.label }}</button>
          } @else { <span></span> }
        }
      </div>
    </div>`,
})
export class ZCalendar {
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
  cursor = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  weekDays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  monthLabel(): string { return this.cursor().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); }
  move(delta: number): void { const c = this.cursor(); this.cursor.set(new Date(c.getFullYear(), c.getMonth() + delta, 1)); }
  days(): { key: string; date: string; label: number; past: boolean }[] {
    const first = this.cursor();
    const start = first.getDay();
    const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const out: { key: string; date: string; label: number; past: boolean }[] = [];
    for (let i = 0; i < start; i++) out.push({ key: `e${i}`, date: '', label: 0, past: true });
    for (let d = 1; d <= total; d++) {
      const date = new Date(first.getFullYear(), first.getMonth(), d);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      out.push({ key: iso, date: iso, label: d, past: date < today });
    }
    return out;
  }
  pick(date: string): void { this.value = date; this.valueChange.emit(date); }
}

@Component({
  selector: 'z-confirm', standalone: true,
  template: `
    @if (open) {
      <div class="zmodal-back" (click)="cancel.emit()">
        <div class="zmodal" role="alertdialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h3>{{ title }}</h3><p>{{ text }}</p>
          <div class="row end">
            <button type="button" class="btn ghost" (click)="cancel.emit()">Voltar</button>
            <button type="button" class="btn danger" (click)="confirm.emit()">{{ action }}</button>
          </div>
        </div>
      </div>
    }`,
})
export class ZConfirm {
  @Input() open = false;
  @Input() title = '';
  @Input() text = '';
  @Input() action = 'Confirmar';
  @Output() confirm = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();
}

export interface MenuItem { label: string; href?: string; danger?: boolean; }
@Component({
  selector: 'z-menu', standalone: true,
  template: `
    <span class="zmenu">
      <button type="button" class="btn ghost small" aria-haspopup="menu" [attr.aria-expanded]="open()"
        [attr.aria-label]="label" (click)="open.set(!open())">…</button>
      @if (open()) {
        <span class="zmenu-pop" role="menu">
          @for (item of items; track item.label) {
            @if (item.href) {
              <a role="menuitem" [href]="item.href" (click)="open.set(false)">{{ item.label }}</a>
            } @else {
              <button type="button" role="menuitem" [class.danger]="item.danger"
                (click)="open.set(false); pick.emit(item.label)">{{ item.label }}</button>
            }
          }
        </span>
      }
    </span>`,
})
export class ZMenu {
  @Input() label = 'Ações';
  @Input() items: MenuItem[] = [];
  @Output() pick = new EventEmitter<string>();
  open = signal(false);
}

import { Injectable, Pipe, type PipeTransform, inject, signal } from '@angular/core';
import { DICT } from './dict';

export type Lang = 'pt-BR' | 'en' | 'es';
export const LANGS: Lang[] = ['pt-BR', 'en', 'es'];
const LOCALE: Record<Lang, string> = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' };
const STORE = 'bremilo.lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORE);
    if (saved && (LANGS as string[]).includes(saved)) return saved as Lang;
  } catch { /* armazenamento indisponível */ }
  return 'pt-BR';
}

export const isoToday = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const addDays = (iso: string, days: number): string => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
export const cepMask = (cep: string): string => {
  const d = (cep || '').replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};
/** Valor digitado em reais (aceita vírgula) para centavos inteiros. */
export const parseMoneyToCents = (text: string): number => {
  const n = Number(String(text).replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

@Injectable({ providedIn: 'root' })
export class I18n {
  lang = signal<Lang>(initialLang());
  constructor() { this.apply(this.lang()); }
  set(lang: Lang): void {
    this.lang.set(lang);
    try { localStorage.setItem(STORE, lang); } catch { /* ignora */ }
    this.apply(lang);
  }
  private apply(lang: Lang): void { document.documentElement.lang = lang; }
  locale(): string { return LOCALE[this.lang()]; }
  t(key: string, params?: Record<string, string | number>): string {
    let text = DICT[this.lang()][key] ?? DICT['pt-BR'][key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) text = text.split(`{${k}}`).join(String(v));
    return text;
  }
  /** Rótulo de um valor de domínio vindo do servidor (status, método, categoria…). */
  s(value: string): string {
    const key = `v.${value}`;
    return DICT[this.lang()][key] ?? DICT['pt-BR'][key] ?? value;
  }
  money(cents: number): string {
    return new Intl.NumberFormat(this.locale(), { style: 'currency', currency: 'BRL' }).format((cents || 0) / 100);
  }
  date(iso: string): string {
    if (!iso) return '—';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
    if (!y || !m || !d) return iso;
    return new Intl.DateTimeFormat(this.locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(y, m - 1, d));
  }
  dateLong(iso: string): string {
    if (!iso) return '—';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
    return new Intl.DateTimeFormat(this.locale(), { weekday: 'short', day: '2-digit', month: 'short' }).format(new Date(y, m - 1, d));
  }
  monthYear(date: Date): string {
    return new Intl.DateTimeFormat(this.locale(), { month: 'long', year: 'numeric' }).format(date);
  }
  weekdays(): string[] {
    const base = new Date(2026, 0, 4); // domingo
    return Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(this.locale(), { weekday: 'narrow' }).format(new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)));
  }
  /** Carimbo do SQLite (UTC, "AAAA-MM-DD HH:MM:SS") como data local curta. */
  stamp(value: string): string {
    if (!value) return '—';
    const date = new Date(`${value.replace(' ', 'T')}Z`);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(this.locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date);
  }
  number(value: number, digits = 0): string {
    return new Intl.NumberFormat(this.locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }
}

/** Pipe impuro: relê o idioma (signal) a cada verificação da view. */
@Pipe({ name: 't', standalone: true, pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(key: string, params?: Record<string, string | number>): string { return this.i18n.t(key, params); }
}
@Pipe({ name: 'sv', standalone: true, pure: false })
export class StatusPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(value: string): string { return this.i18n.s(value); }
}
@Pipe({ name: 'money', standalone: true, pure: false })
export class MoneyPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(cents: number): string { return this.i18n.money(cents); }
}
@Pipe({ name: 'day', standalone: true, pure: false })
export class DayPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(iso: string): string { return this.i18n.date(iso); }
}
@Pipe({ name: 'cep', standalone: true })
export class CepPipe implements PipeTransform {
  transform(value: string): string { return cepMask(value); }
}

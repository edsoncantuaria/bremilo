import { Injectable, signal } from '@angular/core';
import type {
  Contract, CoverageArea, Invoice, Lead, Metrics, Payment, Plan, PlanChange, Provider,
  SpeedTest, Subscriber, Ticket, User, Visit,
} from '../../shared/types';

export interface PublicData { provider: Provider | null; plans: Plan[]; coverage: CoverageArea[]; }
export interface AdminData {
  provider: Provider; coverage: CoverageArea[]; plans: Plan[]; leads: Lead[]; subscribers: Subscriber[];
  contracts: Contract[]; invoices: Invoice[]; payments: Payment[]; tickets: Ticket[]; visits: Visit[];
  speedtests: SpeedTest[]; planChanges: PlanChange[]; metrics: Metrics;
}
export interface SubscriberData {
  provider: Provider; subscriber: Subscriber; contracts: Contract[]; invoices: Invoice[]; payments: Payment[];
  tickets: Ticket[]; visits: Visit[]; speedtests: SpeedTest[]; planChanges: PlanChange[]; plans: Plan[];
}
interface ApiError { error?: string; }
export type Outcome<T> = { ok: true; data: T } | { ok: false; error: string };
export interface ToastAction { label: string; run: () => void; }

@Injectable({ providedIn: 'root' })
export class Api {
  user = signal<User | null>(null);
  pub = signal<PublicData>({ provider: null, plans: [], coverage: [] });
  admin = signal<AdminData | null>(null);
  sub = signal<SubscriberData | null>(null);
  toast = signal('');
  toastAction = signal<ToastAction | null>(null);
  busy = signal(false);
  private toastTimer = 0;

  notify(message: string, action?: ToastAction): void {
    this.toast.set(message);
    this.toastAction.set(action ?? null);
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.dismiss(), 7000);
  }
  dismiss(): void { this.toast.set(''); this.toastAction.set(null); }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
    const data = await res.json().catch(() => ({})) as T & ApiError;
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }
  /** Executa a chamada e devolve o resultado sem lançar, para o formulário mostrar o erro sem perder o digitado. */
  async attempt<T>(fn: () => Promise<T>): Promise<Outcome<T>> {
    this.busy.set(true);
    try { return { ok: true, data: await fn() }; } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    } finally { this.busy.set(false); }
  }
  /** Igual a attempt, mas o erro vira toast (telas sem formulário). */
  async run<T>(fn: () => Promise<T>): Promise<T | null> {
    const out = await this.attempt(fn);
    if (out.ok) return out.data;
    this.notify(out.error);
    return null;
  }
  async loadPublic(): Promise<void> {
    const slug = new URLSearchParams(location.search).get('p');
    this.pub.set(await this.request<PublicData>(`/api/public${slug ? `?p=${encodeURIComponent(slug)}` : ''}`));
  }
  async loadMe(): Promise<void> {
    const data = await this.request<{ user: User | null }>('/api/me');
    this.user.set(data.user);
    if (data.user?.role === 'admin') await this.loadAdmin();
    if (data.user?.role === 'subscriber') await this.loadSubscriber();
  }
  async loadAdmin(): Promise<void> { this.admin.set(await this.request<AdminData>('/api/admin/overview')); }
  async loadSubscriber(): Promise<void> { this.sub.set(await this.request<SubscriberData>('/api/subscriber/overview')); }
  async refresh(): Promise<void> {
    await this.loadPublic();
    if (this.user()?.role === 'admin') await this.loadAdmin();
    if (this.user()?.role === 'subscriber') await this.loadSubscriber();
  }
  post(path: string, payload: unknown): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(path, { method: 'POST', body: JSON.stringify(payload) });
  }
  put(path: string, payload: unknown): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(path, { method: 'PUT', body: JSON.stringify(payload) });
  }
  patch(path: string, payload: unknown): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(path, { method: 'PATCH', body: JSON.stringify(payload) });
  }
  remove(path: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(path, { method: 'DELETE' });
  }
}

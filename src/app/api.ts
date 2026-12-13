import { Injectable, signal } from '@angular/core';
import type { Contract, CoverageArea, Invoice, Lead, Metrics, Payment, Plan, Provider, SpeedTest, Subscriber, Ticket, User, Visit } from '../../shared/types';

export interface PublicData { provider: Provider | null; plans: Plan[]; coverage: CoverageArea[]; }
export interface AdminData {
  provider: Provider; coverage: CoverageArea[]; plans: Plan[]; leads: Lead[]; subscribers: Subscriber[];
  contracts: Contract[]; invoices: Invoice[]; tickets: Ticket[]; visits: Visit[]; metrics: Metrics;
}
export interface SubscriberData {
  provider: Provider; subscriber: Subscriber; contracts: Contract[]; invoices: Invoice[]; payments: Payment[];
  tickets: Ticket[]; visits: Visit[]; speedtests: SpeedTest[]; plans: Plan[];
}
interface ApiError { error?: string; }

@Injectable({ providedIn: 'root' })
export class Api {
  user = signal<User | null>(null);
  pub = signal<PublicData>({ provider: null, plans: [], coverage: [] });
  admin = signal<AdminData | null>(null);
  sub = signal<SubscriberData | null>(null);
  toast = signal('');
  toastAction = signal<{ label: string; run: () => void } | null>(null);
  busy = signal(false);

  notify(message: string, action?: { label: string; run: () => void }): void {
    this.toast.set(message);
    this.toastAction.set(action ?? null);
    window.setTimeout(() => {
      if (this.toast() === message) { this.toast.set(''); this.toastAction.set(null); }
    }, 6000);
  }
  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
    const data = await res.json().catch(() => ({})) as T & ApiError;
    if (!res.ok) throw new Error(data.error || `Falha ${res.status}`);
    return data;
  }
  async run<T>(fn: () => Promise<T>): Promise<T | null> {
    this.busy.set(true);
    try { return await fn(); } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Algo falhou. Tente novamente.');
      return null;
    } finally { this.busy.set(false); }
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

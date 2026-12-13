import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './api';
import { money, cepMask } from './i18n';
import { ZMenu, ZSelect, ZUpload, type Option } from './widgets';
import type { Invoice, Visit } from '../../shared/types';

@Component({
  selector: 'z-admin-ops', standalone: true, imports: [FormsModule, ZMenu, ZSelect, ZUpload],
  template: `
  @if (api.admin(); as data) {
    @if (view === 'assinantes') {
      <section class="panel-head"><div><h1>Assinantes e contratos</h1><p>Assinantes com foto, plano e vencimento.</p></div>
        <div class="row"><z-menu label="Ações dos assinantes" [items]="[{ label: 'Exportar CSV', href: '/api/admin/export.csv?kind=assinantes' }]"></z-menu>
        <button type="button" class="btn primary" (click)="newSubscriber()">Cadastrar assinante</button></div></section>
      <div class="table-wrap"><table>
        <thead><tr><th>Assinante</th><th>Endereço</th><th>Contrato</th><th>Plano</th><th>Mensalidade</th><th></th></tr></thead>
        <tbody>@for (sub of data.subscribers; track sub.id) {
          <tr><td>@if (sub.photo) { <img class="thumb round" [src]="sub.photo" alt=""> } <strong>{{ sub.name }}</strong><small>{{ sub.email }} · {{ sub.phone }}</small></td>
          <td>{{ sub.address }}<small>{{ sub.district }}, {{ sub.city }} · CEP {{ cepMask(sub.cep) }}</small></td>
          <td>{{ contractOf(sub.id)?.code || '—' }}<small>{{ contractOf(sub.id)?.status || '' }}</small></td>
          <td>{{ contractOf(sub.id)?.planName || '—' }}</td>
          <td class="tabular">{{ contractOf(sub.id) ? money(contractOf(sub.id)!.priceCents) : '—' }}</td>
          <td><button type="button" class="btn ghost small" (click)="editSubscriber(sub)">Editar</button></td></tr>
        } @empty { <tr><td colspan="6" class="empty">Nenhum assinante ainda.</td></tr> }</tbody>
      </table></div>
      @if (subForm()) {
        <div class="drawer-back" (click)="subForm.set(false)"></div>
        <form class="form-panel drawer" (ngSubmit)="saveSubscriber()">
          <h2>{{ sub.id ? 'Editar assinante' : 'Cadastrar assinante' }}</h2>
          <label>Nome<input name="name" required [(ngModel)]="sub.name"></label>
          <label>E-mail<input name="email" type="email" required [(ngModel)]="sub.email"></label>
          <label>CPF/CNPJ<input name="document" [(ngModel)]="sub.document"></label>
          <label>Telefone<input name="phone" [(ngModel)]="sub.phone"></label>
          <label class="wide">Endereço<input name="address" [(ngModel)]="sub.address"></label>
          <label>CEP<input name="cep" inputmode="numeric" [(ngModel)]="sub.cep"></label>
          <label>Cidade<input name="city" [(ngModel)]="sub.city"></label>
          <label>Bairro<input name="district" [(ngModel)]="sub.district"></label>
          @if (!sub.id) {
            <label>Plano<z-select [options]="planOptions()" [value]="sub.planId" (valueChange)="sub.planId = $event"></z-select></label>
            <label>Dia do vencimento<input name="dueDay" type="number" min="1" max="28" [(ngModel)]="sub.dueDay"></label>
            <label>Senha inicial do assinante<input name="password" type="password" required [(ngModel)]="sub.password"></label>
          }
          <div><span class="field-label">Foto do assinante</span>
            <z-upload [value]="sub.photo" emptyLabel="Sem foto ainda" (valueChange)="sub.photo = $event"></z-upload></div>
          <div class="row"><button type="submit" class="btn primary">Salvar assinante</button>
          <button type="button" class="btn ghost" (click)="subForm.set(false)">Cancelar</button></div>
        </form>
      }
    }
    @if (view === 'faturas') {
      <section class="panel-head">
        <div>
          <h1>Faturas</h1>
          @if (data.metrics.overdueInvoices > 0) {
            <div class="exception-line" style="margin-top:6px">
              <button type="button" class="tag bad tag-btn" [class.active]="onlyOverdue()" [attr.aria-pressed]="onlyOverdue()"
                (click)="onlyOverdue.set(!onlyOverdue())">{{ data.metrics.overdueInvoices }} vencidas · {{ money(data.metrics.overdueCents) }}</button>
            </div>
          } @else {
            <p>Nenhuma fatura vencida.</p>
          }
        </div>
        <div class="row"><z-menu label="Ações das faturas" [items]="[{ label: 'Exportar CSV', href: '/api/admin/export.csv?kind=faturas' }]"></z-menu>
        <button type="button" class="btn primary" (click)="generate()">Gerar faturas do mês</button></div></section>
      <div class="table-wrap"><table>
        <thead><tr><th>Fatura</th><th>Assinante</th><th>Referência</th><th>Vencimento</th><th>Valor</th><th>Pago</th><th>Estado</th></tr></thead>
        <tbody>@for (invoice of visibleInvoices(); track invoice.id) {
          <tr><td><strong>{{ invoice.code }}</strong></td><td>{{ subscriberName(invoice.subscriberId) }}</td>
          <td>{{ invoice.reference }}</td><td class="tabular">{{ invoice.dueDate }}</td>
          <td class="tabular">{{ money(invoice.amountCents) }}</td><td class="tabular">{{ money(invoice.paidCents) }}</td>
          <td><em class="tag" [class.bad]="invoice.status === 'vencida'" [class.ok]="invoice.status === 'paga'">{{ invoice.status }}</em></td></tr>
        } @empty { <tr><td colspan="7" class="empty">{{ onlyOverdue() ? 'Nenhuma fatura vencida.' : 'Nenhuma fatura gerada.' }}</td></tr> }</tbody>
      </table></div>
    }
    @if (view === 'chamados') {
      <section class="panel-head">
        <div><h1>Chamados e visitas</h1><p>Suporte, instalações do dia e visitas técnicas na mesma fila.</p></div>
        @if (data.metrics.installsToday > 0 || onlyToday()) {
          <button type="button" class="tag tag-btn" [class.active]="onlyToday()" [attr.aria-pressed]="onlyToday()"
            (click)="onlyToday.set(!onlyToday())">Instalações hoje · {{ data.metrics.installsToday }}</button>
        }
      </section>
      <h2 class="subhead">Instalações e visitas</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Dia</th><th>Tipo</th><th>Quem</th><th>Período</th><th>Estado</th></tr></thead>
        <tbody>@for (visit of visibleVisits(); track visit.id) {
          <tr [class.today]="isToday(visit.date)"><td class="tabular">{{ visit.date }}</td><td>{{ visit.kind }}</td>
          <td>{{ visit.subscriberId ? subscriberName(visit.subscriberId) : leadName(visit.leadId) }}<small>{{ visit.notes }}</small></td>
          <td>{{ visit.window }}</td>
          <td><z-select [options]="visitOptions" [value]="visit.status" (valueChange)="moveVisit(visit.id, $event)"></z-select></td></tr>
        } @empty { <tr><td colspan="5" class="empty">{{ onlyToday() ? 'Nenhuma visita agendada para hoje.' : 'Nenhuma visita agendada.' }}</td></tr> }</tbody>
      </table></div>
      <h2 class="subhead">Chamados de suporte</h2>
      <div class="ticket-list">
        @for (ticket of data.tickets; track ticket.id) {
          <article class="ticket-item">
            @if (ticket.photo) { <img class="ticket-photo" [src]="ticket.photo" alt="Foto enviada no chamado"> }
            <div><strong>{{ ticket.subject }}</strong><small>{{ subscriberName(ticket.subscriberId) }} · {{ ticket.category }} · {{ ticket.createdAt }}</small>
            <p>{{ ticket.description }}</p></div>
            <z-select [options]="ticketOptions" [value]="ticket.status" (valueChange)="moveTicket(ticket.id, $event)"></z-select>
          </article>
        } @empty { <p class="empty">Nenhum chamado aberto. Bom sinal.</p> }
      </div>
    }
    @if (view === 'provedor') {
      <section class="panel-head"><div><h1>Provedor</h1><p>Dados que aparecem no site, na campanha e no rodapé.</p></div></section>
      <form class="form-panel" (ngSubmit)="saveProvider()">
        <label>Nome comercial<input name="name" required [(ngModel)]="provider.name"></label>
        <label>Razão social<input name="legalName" [(ngModel)]="provider.legalName"></label>
        <label>CNPJ<input name="cnpj" [(ngModel)]="provider.cnpj"></label>
        <label>E-mail<input name="email" type="email" [(ngModel)]="provider.email"></label>
        <label>Telefone<input name="phone" [(ngModel)]="provider.phone"></label>
        <label>WhatsApp (com DDI e DDD)<input name="whatsapp" [(ngModel)]="provider.whatsapp"></label>
        <label class="wide">Endereço<input name="address" [(ngModel)]="provider.address"></label>
        <label class="wide">Título da campanha<input name="campaignTitle" [(ngModel)]="provider.campaignTitle"></label>
        <label class="wide">Texto da campanha<input name="campaignText" [(ngModel)]="provider.campaignText"></label>
        <div><span class="field-label">Logo do provedor</span>
          <z-upload [value]="provider.logo" emptyLabel="Sem logo ainda" (valueChange)="provider.logo = $event"></z-upload></div>
        <div class="row"><button type="submit" class="btn primary">Salvar dados</button></div>
        <p class="muted">Site público: /?p={{ data.provider.slug }} · Campanha: /?p={{ data.provider.slug }}#campanha</p>
      </form>
      @if (data.metrics.overdueCents > 0 || data.metrics.openTickets > 0) {
        <div class="exception-line">
          @if (data.metrics.overdueCents > 0) {
            <button type="button" class="tag bad tag-btn" (click)="navigate.emit({ view: 'faturas', filter: 'overdue' })">{{ money(data.metrics.overdueCents) }} em faturas vencidas</button>
          }
          @if (data.metrics.openTickets > 0) {
            <button type="button" class="tag tag-btn" (click)="navigate.emit({ view: 'chamados' })">{{ data.metrics.openTickets }} chamados abertos</button>
          }
        </div>
      }
    }
  }`,
})
export class AdminOps {
  api = inject(Api);
  @Input() view = 'assinantes';
  @Input() set filter(value: string) {
    this.onlyOverdue.set(value === 'overdue');
    this.onlyToday.set(value === 'today');
  }
  @Output() navigate = new EventEmitter<{ view: string; filter?: string }>();
  money = money; cepMask = cepMask;
  subForm = signal(false);
  onlyOverdue = signal(false);
  onlyToday = signal(false);
  sub = { id: 0, name: '', email: '', document: '', phone: '', address: '', cep: '', city: '', district: '', photo: '', planId: '', dueDay: 10, password: '' };
  provider = { name: '', legalName: '', cnpj: '', email: '', phone: '', whatsapp: '', address: '', logo: '', campaignTitle: '', campaignText: '' };
  ticketOptions: Option[] = ['aberto', 'em atendimento', 'visita agendada', 'resolvido'].map((s) => ({ value: s, label: s }));
  visitOptions: Option[] = ['agendada', 'a caminho', 'concluída', 'cancelada'].map((s) => ({ value: s, label: s }));
  ngOnInit(): void { this.syncProvider(); }
  syncProvider(): void {
    const p = this.api.admin()?.provider;
    if (p) this.provider = { name: p.name, legalName: p.legalName, cnpj: p.cnpj, email: p.email, phone: p.phone, whatsapp: p.whatsapp, address: p.address, logo: p.logo ?? '', campaignTitle: p.campaignTitle, campaignText: p.campaignText };
  }
  visibleInvoices(): Invoice[] {
    const list = this.api.admin()?.invoices ?? [];
    return this.onlyOverdue() ? list.filter((i) => i.status === 'vencida') : list;
  }
  visibleVisits(): Visit[] {
    const list = this.api.admin()?.visits ?? [];
    return this.onlyToday() ? list.filter((v) => this.isToday(v.date)) : list;
  }
  contractOf(subscriberId: number) { return this.api.admin()?.contracts.find((c) => c.subscriberId === subscriberId); }
  subscriberName(id: number): string { return this.api.admin()?.subscribers.find((s) => s.id === id)?.name ?? '—'; }
  leadName(id: number | null): string { return this.api.admin()?.leads.find((l) => l.id === id)?.name ?? '—'; }
  isToday(date: string): boolean { return date === new Date().toISOString().slice(0, 10); }
  planOptions(): Option[] { return (this.api.admin()?.plans ?? []).filter((p) => p.active).map((p) => ({ value: String(p.id), label: `${p.name} · ${money(p.priceCents)}/mês` })); }
  newSubscriber(): void { this.sub = { id: 0, name: '', email: '', document: '', phone: '', address: '', cep: '', city: '', district: '', photo: '', planId: '', dueDay: 10, password: '' }; this.subForm.set(true); }
  editSubscriber(sub: { id: number; name: string; email: string; document: string; phone: string; address: string; cep: string; city: string; district: string; photo: string | null }): void {
    this.sub = { ...this.sub, ...sub, photo: sub.photo ?? '', planId: '', password: '' }; this.subForm.set(true);
  }
  async saveSubscriber(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/admin/subscribers', { ...this.sub, planId: Number(this.sub.planId) || null }));
    if (result) { this.subForm.set(false); this.api.notify('Assinante salvo.', { label: 'Cadastrar outro assinante', run: () => this.newSubscriber() }); await this.api.refresh(); }
  }
  async generate(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/admin/invoices/generate', {}));
    if (result) { this.api.notify(`${String(result['created'])} fatura(s) gerada(s) para este mês.`); await this.api.loadAdmin(); }
  }
  async moveTicket(id: number, status: string): Promise<void> {
    if (await this.api.run(() => this.api.patch(`/api/admin/tickets/${id}`, { status }))) await this.api.loadAdmin();
  }
  async moveVisit(id: number, status: string): Promise<void> {
    if (await this.api.run(() => this.api.patch(`/api/admin/visits/${id}`, { status }))) await this.api.loadAdmin();
  }
  async saveProvider(): Promise<void> {
    const result = await this.api.run(() => this.api.put('/api/admin/provider', this.provider));
    if (result) { this.api.notify('Dados do provedor salvos e já valem no site.'); await this.api.refresh(); this.syncProvider(); }
  }
}

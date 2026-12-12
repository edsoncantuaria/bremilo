import { Component, Input, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './api';
import { money } from './i18n';
import { ZCalendar, ZInfo, ZSelect, ZUpload, type Option } from './widgets';
import type { Invoice } from '../../shared/types';

@Component({
  selector: 'z-subscriber', standalone: true, imports: [FormsModule, ZCalendar, ZInfo, ZSelect, ZUpload],
  template: `
  @if (api.sub(); as data) {
    @if (view === 'inicio') {
      <section class="panel-head"><div><h1>Minha fibra</h1><p>{{ data.subscriber.address }} · {{ data.subscriber.district }}, {{ data.subscriber.city }}</p></div></section>
      @for (contract of data.contracts; track contract.id) {
        <section class="contract-band">
          <div><small>Contrato {{ contract.code }} · desde {{ contract.startedAt }}</small>
          <h2>{{ contract.planName }}</h2><p>{{ money(contract.priceCents) }}/mês · vencimento dia {{ contract.dueDay }} · {{ contract.status }}</p></div>
          <div class="speed-ruler light" aria-hidden="true">
            <div class="ruler-row"><span>{{ planSpeed(contract.planId) }} Mbps</span><i [style.width.%]="ruler(contract.planId)"></i></div>
          </div>
        </section>
      }
      @if (openInvoice(); as invoice) {
        <section class="due-band">
          <div><h2>Fatura de {{ invoice.reference }}</h2>
          <p>Vence em {{ invoice.dueDate }} · saldo <strong class="tabular">{{ money(invoice.amountCents - invoice.paidCents) }}</strong></p></div>
          <button type="button" class="btn primary" (click)="startPay(invoice)">Pago agora</button>
        </section>
      } @else { <p class="empty ok">✓ Estou em dia. Nenhuma fatura aberta.</p> }
      <section class="quick-grid">
        <div><h2>Próxima visita</h2><p>{{ nextVisit() || 'Nenhuma visita agendada.' }}</p></div>
        <div><h2>Última medição</h2><p>{{ lastSpeed() || 'Ainda não medi minha velocidade.' }}</p></div>
        <div><h2>Chamados abertos</h2><p>{{ openTickets() }}</p></div>
      </section>
    }
    @if (view === 'faturas') {
      <section class="panel-head"><div><h1>Minhas faturas</h1><p>Baixo a 2ª via, pago tudo ou uma parte e parcelo de 1 a 12 vezes.</p></div></section>
      <div class="table-wrap"><table>
        <thead><tr><th>Fatura</th><th>Referência</th><th>Vencimento</th><th>Valor</th><th>Saldo</th><th>Estado</th><th></th></tr></thead>
        <tbody>@for (invoice of data.invoices; track invoice.id) {
          <tr><td><strong>{{ invoice.code }}</strong></td><td>{{ invoice.reference }}</td><td class="tabular">{{ invoice.dueDate }}</td>
          <td class="tabular">{{ money(invoice.amountCents) }}</td><td class="tabular">{{ money(invoice.amountCents - invoice.paidCents) }}</td>
          <td><em class="tag" [class.bad]="invoice.status === 'vencida'" [class.ok]="invoice.status === 'paga'">{{ icon(invoice.status) }} {{ invoice.status }}</em></td>
          <td class="row end"><button type="button" class="btn ghost small" (click)="secondCopy.set(invoice)">2ª via</button>
          @if (invoice.amountCents > invoice.paidCents) { <button type="button" class="btn primary small" (click)="startPay(invoice)">Pago</button> }</td></tr>
        } @empty { <tr><td colspan="7" class="empty">Nenhuma fatura ainda.</td></tr> }</tbody>
      </table></div>
      @if (secondCopy(); as invoice) {
        <section class="invoice-sheet" aria-label="Segunda via da fatura">
          <div class="row between"><strong>{{ data.provider.name }}</strong><span>{{ invoice.code }}</span></div>
          <p>{{ data.subscriber.name }} · {{ data.subscriber.address }}</p>
          <p>Referência {{ invoice.reference }} · vencimento {{ invoice.dueDate }}</p>
          <p class="invoice-total tabular">{{ money(invoice.amountCents - invoice.paidCents) }}</p>
          <p class="barcode tabular">{{ invoice.barcode }}</p>
          <div class="row"><button type="button" class="btn ghost" (click)="print()">Imprimo a 2ª via</button>
          <button type="button" class="btn ghost" (click)="secondCopy.set(null)">Fecho</button></div>
        </section>
      }
      @if (paying(); as invoice) {
        <form class="form-panel" (ngSubmit)="pay()">
          <h2>Pago a fatura {{ invoice.code }}</h2>
          <p class="muted">Saldo de {{ money(invoice.amountCents - invoice.paidCents) }}. Posso pagar uma parte agora e o resto depois.
            <z-info text="O pagamento é criado no provedor configurado pelo seu provedor de internet. A confirmação chega por webhook assinado."></z-info></p>
          <label>Valor que pago agora R$<input name="amount" type="number" min="0.01" step="0.01" required [(ngModel)]="payForm.amount"></label>
          <label>Meio<z-select [options]="methodOptions" [value]="payForm.method" (valueChange)="payForm.method = $event"></z-select></label>
          <label>Parcelas<z-select [options]="installmentOptions" [value]="payForm.installments" (valueChange)="payForm.installments = $event"></z-select></label>
          <div class="row"><button type="submit" class="btn primary" [disabled]="api.busy()">Continuo para pagar</button>
          <button type="button" class="btn ghost" (click)="paying.set(null)">Cancelo</button></div>
        </form>
      }
      <h2 class="subhead">Meu histórico de pagamentos</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Quando</th><th>Valor</th><th>Meio</th><th>Parcelas</th><th>Estado</th></tr></thead>
        <tbody>@for (payment of data.payments; track payment.id) {
          <tr><td>{{ payment.createdAt }}</td><td class="tabular">{{ money(payment.amountCents) }}</td>
          <td>{{ payment.method }} · {{ payment.provider }}</td><td class="tabular">{{ payment.installments }}x</td>
          <td><em class="tag" [class.ok]="payment.status === 'confirmado'">{{ payment.status }}</em></td></tr>
        } @empty { <tr><td colspan="5" class="empty">Nenhum pagamento registrado ainda.</td></tr> }</tbody>
      </table></div>
    }
    @if (view === 'suporte') {
      <section class="panel-head"><div><h1>Suporte e visitas</h1><p>Abro chamado com foto e agendo a visita técnica no calendário.</p></div></section>
      <form class="form-panel" (ngSubmit)="sendTicket()">
        <h2>Abro um chamado</h2>
        <label>Assunto<input name="subject" required [(ngModel)]="ticket.subject"></label>
        <label>Categoria<z-select [options]="categoryOptions" [value]="ticket.category" (valueChange)="ticket.category = $event"></z-select></label>
        <label class="wide">O que está acontecendo<textarea name="description" rows="3" required [(ngModel)]="ticket.description"></textarea></label>
        <div><span class="field-label">Foto do problema</span>
          <z-upload [value]="ticket.photo" emptyLabel="Sem foto ainda" (valueChange)="ticket.photo = $event"></z-upload></div>
        <div class="row"><button type="submit" class="btn primary">Envio o chamado</button></div>
      </form>
      <div class="ticket-list">
        @for (item of data.tickets; track item.id) {
          <article class="ticket-item">@if (item.photo) { <img class="ticket-photo" [src]="item.photo" alt="Foto do chamado"> }
            <div><strong>{{ item.subject }}</strong><small>{{ item.category }} · {{ item.createdAt }}</small><p>{{ item.description }}</p></div>
            <em class="tag" [class.ok]="item.status === 'resolvido'">{{ item.status }}</em></article>
        } @empty { <p class="empty">Nenhum chamado ainda.</p> }
      </div>
      <form class="form-panel" (ngSubmit)="scheduleVisit()">
        <h2>Agendo uma visita técnica</h2>
        <div class="wide"><z-calendar [value]="visit.date" (valueChange)="visit.date = $event"></z-calendar></div>
        <label>Período<z-select [options]="windowOptions" [value]="visit.window" (valueChange)="visit.window = $event"></z-select></label>
        <label>Observação<input name="notes" [(ngModel)]="visit.notes"></label>
        <div class="row"><button type="submit" class="btn primary">Confirmo a visita</button></div>
      </form>
      <div class="table-wrap"><table>
        <thead><tr><th>Dia</th><th>Tipo</th><th>Período</th><th>Estado</th></tr></thead>
        <tbody>@for (item of data.visits; track item.id) {
          <tr><td class="tabular">{{ item.date }}</td><td>{{ item.kind }}</td><td>{{ item.window }}</td><td><em class="tag">{{ item.status }}</em></td></tr>
        } @empty { <tr><td colspan="4" class="empty">Nenhuma visita agendada.</td></tr> }</tbody>
      </table></div>
    }
    @if (view === 'velocidade') {
      <section class="panel-head"><div><h1>Minha velocidade</h1><p>Meço agora, neste navegador, contra o servidor do provedor. Sem número inventado.</p></div></section>
      <section class="speed-panel">
        <div class="speed-now"><strong class="tabular">{{ measuring() ? '…' : (lastResult()?.down ?? '—') }}</strong><span>Mbps download</span></div>
        <div class="speed-now"><strong class="tabular">{{ measuring() ? '…' : (lastResult()?.up ?? '—') }}</strong><span>Mbps upload</span></div>
        <div class="speed-now"><strong class="tabular">{{ measuring() ? '…' : (lastResult()?.ping ?? '—') }}</strong><span>ms de ping</span></div>
        <button type="button" class="btn primary big" [disabled]="measuring()" (click)="measure()">{{ measuring() ? 'Medindo…' : 'Meço minha velocidade' }}</button>
      </section>
      <h2 class="subhead">Minhas medições</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Quando</th><th>Download</th><th>Upload</th><th>Ping</th></tr></thead>
        <tbody>@for (item of data.speedtests; track item.id) {
          <tr><td>{{ item.createdAt }}</td><td class="tabular">{{ item.downMbps.toFixed(1) }} Mbps</td>
          <td class="tabular">{{ item.upMbps.toFixed(1) }} Mbps</td><td class="tabular">{{ item.pingMs.toFixed(0) }} ms</td></tr>
        } @empty { <tr><td colspan="4" class="empty">Nenhuma medição registrada.</td></tr> }</tbody>
      </table></div>
      <form class="form-panel" (ngSubmit)="changePlan()">
        <h2>Troco de plano</h2>
        <label>Plano que quero<z-select [options]="planOptions()" [value]="newPlanId" (valueChange)="newPlanId = $event"></z-select></label>
        <div class="row"><button type="submit" class="btn primary">Peço a troca</button></div>
      </form>
    }
  }`,
})
export class SubscriberView {
  api = inject(Api);
  @Input() view = 'inicio';
  money = money;
  paying = signal<Invoice | null>(null);
  secondCopy = signal<Invoice | null>(null);
  measuring = signal(false);
  lastResult = signal<{ down: string; up: string; ping: string } | null>(null);
  payForm = { amount: 0, method: 'pix', installments: '1' };
  ticket = { subject: '', category: 'sinal', description: '', photo: '' };
  visit = { date: '', window: 'manhã', notes: '' };
  newPlanId = '';
  methodOptions: Option[] = [{ value: 'pix', label: 'Pix' }, { value: 'cartao', label: 'Cartão' }, { value: 'boleto', label: 'Boleto' }];
  installmentOptions: Option[] = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }));
  categoryOptions: Option[] = ['sinal', 'lentidão', 'equipamento', 'cobrança', 'outro'].map((s) => ({ value: s, label: s }));
  windowOptions: Option[] = [{ value: 'manhã', label: 'manhã' }, { value: 'tarde', label: 'tarde' }];
  icon(status: string): string { return status === 'paga' ? '✓' : status === 'vencida' ? '!' : '○'; }
  openInvoice(): Invoice | undefined { return this.api.sub()?.invoices.find((i) => i.amountCents > i.paidCents); }
  planSpeed(planId: number): number { return this.api.sub()?.plans.find((p) => p.id === planId)?.downMbps ?? 0; }
  ruler(planId: number): number { const max = Math.max(1, ...(this.api.sub()?.plans ?? []).map((p) => p.downMbps)); return Math.max(6, (this.planSpeed(planId) / max) * 100); }
  nextVisit(): string { const v = this.api.sub()?.visits.find((x) => x.status === 'agendada'); return v ? `${v.kind} em ${v.date}, ${v.window}.` : ''; }
  lastSpeed(): string { const s = this.api.sub()?.speedtests[0]; return s ? `${s.downMbps.toFixed(0)} Mbps de download em ${s.createdAt}.` : ''; }
  openTickets(): string { const n = (this.api.sub()?.tickets ?? []).filter((t) => t.status !== 'resolvido').length; return n ? `${n} em andamento.` : 'Nenhum. Tudo certo.'; }
  planOptions(): Option[] { return (this.api.sub()?.plans ?? []).map((p) => ({ value: String(p.id), label: `${p.name} · ${p.downMbps} Mbps · ${money(p.priceCents)}/mês` })); }
  startPay(invoice: Invoice): void {
    this.paying.set(invoice);
    this.payForm.amount = (invoice.amountCents - invoice.paidCents) / 100;
  }
  async pay(): Promise<void> {
    const invoice = this.paying(); if (!invoice) return;
    const result = await this.api.run(() => this.api.post('/api/subscriber/pay', {
      invoiceId: invoice.id, amountCents: Math.round(this.payForm.amount * 100),
      installments: Number(this.payForm.installments), method: this.payForm.method,
    }));
    if (result) {
      const url = typeof result['checkoutUrl'] === 'string' ? result['checkoutUrl'] : '';
      this.api.notify(url ? 'Abro o pagamento no provedor configurado.' : 'Pagamento criado. Aguardo a confirmação do provedor.');
      if (url) window.open(url, '_blank', 'noopener');
      this.paying.set(null);
      await this.api.loadSubscriber();
    }
  }
  print(): void { window.print(); }
  async sendTicket(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/subscriber/tickets', this.ticket));
    if (result) { this.ticket = { subject: '', category: 'sinal', description: '', photo: '' }; this.api.notify('Chamado aberto. Acompanho por aqui.'); await this.api.loadSubscriber(); }
  }
  async scheduleVisit(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/subscriber/visits', this.visit));
    if (result) { this.api.notify('Visita agendada.'); await this.api.loadSubscriber(); }
  }
  async measure(): Promise<void> {
    this.measuring.set(true);
    try {
      const pingStart = performance.now();
      await fetch('/api/speedtest/ping', { cache: 'no-store' });
      const ping = performance.now() - pingStart;
      const downBytes = 3_000_000;
      const downStart = performance.now();
      const response = await fetch(`/api/speedtest/download?bytes=${downBytes}`, { cache: 'no-store' });
      const buffer = await response.arrayBuffer();
      const downSeconds = Math.max(0.05, (performance.now() - downStart) / 1000);
      const down = (buffer.byteLength * 8) / downSeconds / 1_000_000;
      const upBytes = 1_000_000;
      const upStart = performance.now();
      await fetch('/api/speedtest/upload', { method: 'POST', body: new Uint8Array(upBytes), cache: 'no-store' });
      const upSeconds = Math.max(0.05, (performance.now() - upStart) / 1000);
      const up = (upBytes * 8) / upSeconds / 1_000_000;
      this.lastResult.set({ down: down.toFixed(1), up: up.toFixed(1), ping: ping.toFixed(0) });
      await this.api.post('/api/subscriber/speedtests', { downMbps: down, upMbps: up, pingMs: ping });
      await this.api.loadSubscriber();
    } catch {
      this.api.notify('Não consegui medir agora. Tento de novo em instantes.');
    } finally { this.measuring.set(false); }
  }
  async changePlan(): Promise<void> {
    if (!this.newPlanId) { this.api.notify('Escolho o plano que quero primeiro.'); return; }
    const result = await this.api.run(() => this.api.post('/api/subscriber/plan-change', { planId: Number(this.newPlanId) }));
    if (result) { this.api.notify(String(result['message'] || '')); await this.api.loadSubscriber(); }
  }
}

import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './api';
import { money, cepMask } from './i18n';
import { ZConfirm, ZInfo, ZMenu, ZSelect, ZUpload, type Option } from './widgets';
import type { CoverageArea, Lead, Plan } from '../../shared/types';

@Component({
  selector: 'z-admin', standalone: true, imports: [FormsModule, ZConfirm, ZInfo, ZMenu, ZSelect, ZUpload],
  template: `
  @if (api.admin(); as data) {
    @if (view === 'mapa') {
      <section class="panel-head"><div><h1>Mapa e planos</h1><p>Onde a fibra passa e quanto cada velocidade custa.</p></div>
        <button type="button" class="btn primary" (click)="newPlan()">Cadastrar plano</button></section>
      <div class="fiber-strip">
        <span class="fiber-line-inline" aria-hidden="true"></span>
        <span>{{ data.coverage.length }} bairros na linha da fibra</span>
        @if (data.metrics.openLeads > 0) {
          <button type="button" class="tag tag-btn" (click)="navigate.emit({ view: 'leads' })">{{ data.metrics.openLeads }} pedidos abertos</button>
        }
        @if (data.metrics.installsToday > 0) {
          <button type="button" class="tag tag-btn" (click)="navigate.emit({ view: 'chamados', filter: 'today' })">{{ data.metrics.installsToday }} instalações hoje</button>
        }
        <span class="spacer"></span>
        <button type="button" class="btn ghost small" [attr.aria-expanded]="mapOpen()"
          (click)="mapOpen.set(!mapOpen())">{{ mapOpen() ? 'Ocultar mapa' : 'Mostrar mapa' }}</button>
      </div>
      @if (mapOpen()) {
      <div class="map-panel">
        <svg viewBox="0 0 900 280" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa de cobertura do provedor">
          <defs><pattern id="admin-grid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0V36" fill="none" stroke="rgba(234,247,239,0.08)"/></pattern></defs>
          <rect width="900" height="280" fill="#063f33"/>
          <rect width="900" height="280" fill="url(#admin-grid)"/>
          @for (line of fiberLines; track line) { <path [attr.d]="line" class="fiber-line"/> }
          @for (node of nodes(); track node.label) {
            <g class="fiber-node"><circle [attr.cx]="node.x" [attr.cy]="node.y" r="4.5"/><circle [attr.cx]="node.x" [attr.cy]="node.y" r="10" class="node-ring"/>
            <text [attr.x]="node.x > 700 ? node.x - 18 : node.x + 18" [attr.y]="node.y + 4" [attr.text-anchor]="node.x > 700 ? 'end' : 'start'">{{ node.label }}</text></g>
          }
        </svg>
      </div>
      }
      <div class="clean-toolbar">
        <input type="search" class="search" placeholder="Buscar plano" aria-label="Buscar plano"
          [value]="query()" (input)="query.set($any($event.target).value)">
        @if (hasInactivePlans()) {
          <button type="button" class="chip-filter" [class.active]="!onlyActive()" [attr.aria-pressed]="!onlyActive()"
            (click)="onlyActive.set(false)">Todos{{ !onlyActive() ? ' · ' + data.plans.length : '' }}</button>
          <button type="button" class="chip-filter" [class.active]="onlyActive()" [attr.aria-pressed]="onlyActive()"
            (click)="onlyActive.set(true)">Ativos{{ onlyActive() ? ' · ' + activePlans() : '' }}</button>
        }
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Plano</th><th>Velocidade</th><th>Preço</th><th>Instalação</th><th>Equipamento</th><th></th></tr></thead>
        <tbody>
          @for (plan of visiblePlans(); track plan.id) {
            <tr [class.dim]="!plan.active">
              <td><strong>{{ plan.name }}</strong>@if (plan.featured) { <em class="tag">destaque</em> }<small>{{ plan.benefits }}</small></td>
              <td class="tabular">{{ plan.downMbps }}/{{ plan.upMbps }} Mbps<i class="ruler-bar" [style.width.%]="ruler(plan)"></i></td>
              <td class="tabular">{{ money(plan.priceCents) }}/mês</td>
              <td class="tabular">{{ plan.installCents ? money(plan.installCents) : 'grátis' }}</td>
              <td>@if (plan.photo) { <img class="thumb" [src]="plan.photo" [alt]="plan.equipment"> } {{ plan.equipment }}</td>
              <td class="row end"><z-menu [label]="'Ações ' + plan.name"
                [items]="plan.active ? [{ label: 'Editar' }, { label: 'Desativar', danger: true }] : [{ label: 'Editar' }]"
                (pick)="$event === 'Editar' ? editPlan(plan) : confirmPlan.set(plan)"></z-menu></td>
            </tr>
          } @empty { <tr><td colspan="6" class="empty">Nenhum plano cadastrado. Cadastre o primeiro para o site mostrar preço.</td></tr> }
        </tbody></table></div>
      @if (planForm()) {
        <div class="drawer-back" (click)="planForm.set(false)"></div>
        <form class="form-panel drawer" (ngSubmit)="savePlan()">
          <h2>{{ plan.id ? 'Editar plano' : 'Cadastrar plano' }}</h2>
          <label>Nome<input name="name" required [(ngModel)]="plan.name"></label>
          <label>Download Mbps<input name="down" type="number" min="1" required [(ngModel)]="plan.downMbps"></label>
          <label>Upload Mbps<input name="up" type="number" min="1" required [(ngModel)]="plan.upMbps"></label>
          <label>Preço mensal R$<input name="price" type="number" min="0" step="0.01" required [(ngModel)]="plan.price"></label>
          <label>Instalação R$<input name="install" type="number" min="0" step="0.01" [(ngModel)]="plan.install"></label>
          <label>Fidelidade meses<input name="loyalty" type="number" min="0" [(ngModel)]="plan.loyaltyMonths"></label>
          <label class="wide">Benefícios<input name="benefits" [(ngModel)]="plan.benefits"></label>
          <label>Equipamento<input name="equipment" [(ngModel)]="plan.equipment"></label>
          <div><span class="field-label">Foto do roteador/equipamento <z-info text="A foto aparece no cadastro e ajuda o assinante a reconhecer o equipamento instalado."></z-info></span>
            <z-upload [value]="plan.photo" emptyLabel="Sem foto do equipamento" (valueChange)="plan.photo = $event"></z-upload></div>
          <label class="check"><input type="checkbox" name="featured" [(ngModel)]="plan.featured"> Destacar no site</label>
          <div class="row"><button type="submit" class="btn primary">Salvar plano</button>
          <button type="button" class="btn ghost" (click)="planForm.set(false)">Cancelar</button></div>
        </form>
      }
    }
    @if (view === 'cobertura') {
      <section class="panel-head"><div><h1>Cobertura</h1><p>Cidade, bairro e faixa de CEP. A consulta do site responde só com esta base.</p></div>
        <button type="button" class="btn primary" (click)="newArea()">Cadastrar bairro</button></section>
      <div class="clean-toolbar">
        <input type="search" class="search" placeholder="Buscar bairro ou cidade" aria-label="Buscar bairro ou cidade"
          [value]="query()" (input)="query.set($any($event.target).value)">
        @if (hasPausedAreas()) {
          <button type="button" class="chip-filter" [class.active]="!onlyActive()" [attr.aria-pressed]="!onlyActive()"
            (click)="onlyActive.set(false)">Todos{{ !onlyActive() ? ' · ' + data.coverage.length : '' }}</button>
          <button type="button" class="chip-filter" [class.active]="onlyActive()" [attr.aria-pressed]="onlyActive()"
            (click)="onlyActive.set(true)">Atendidos{{ onlyActive() ? ' · ' + activeAreas() : '' }}</button>
        }
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Bairro</th><th>Cidade</th><th>Faixa de CEP</th><th>Estado</th><th></th></tr></thead>
        <tbody>@for (area of visibleAreas(); track area.id) {
          <tr><td><span class="node-dot"></span><strong>{{ area.district }}</strong></td><td>{{ area.city }}</td>
          <td class="tabular">{{ cepMask(area.cepStart) }} – {{ cepMask(area.cepEnd) }}</td>
          <td><em class="tag" [class.off]="!area.active">{{ area.active ? 'atendido' : 'pausado' }}</em></td>
          <td class="row end"><z-menu [label]="'Ações ' + area.district"
            [items]="[{ label: 'Editar' }, { label: 'Remover', danger: true }]"
            (pick)="$event === 'Editar' ? editArea(area) : confirmArea.set(area)"></z-menu></td></tr>
        } @empty { <tr><td colspan="5" class="empty">Nenhum bairro cadastrado. Sem base, o site não promete cobertura.</td></tr> }</tbody>
      </table></div>
      @if (areaForm()) {
        <div class="drawer-back" (click)="areaForm.set(false)"></div>
        <form class="form-panel drawer" (ngSubmit)="saveArea()">
          <h2>{{ area.id ? 'Editar bairro' : 'Cadastrar bairro' }}</h2>
          <label>Cidade<input name="city" required [(ngModel)]="area.city"></label>
          <label>Bairro<input name="district" required [(ngModel)]="area.district"></label>
          <label>CEP inicial<input name="cepStart" inputmode="numeric" required [(ngModel)]="area.cepStart"></label>
          <label>CEP final<input name="cepEnd" inputmode="numeric" required [(ngModel)]="area.cepEnd"></label>
          <label class="wide">Polígono (JSON de pontos, opcional)<input name="polygon" [(ngModel)]="area.polygon" placeholder="[[0,0],[1,0],[1,1],[0,1]]"></label>
          <div class="row"><button type="submit" class="btn primary">Salvar bairro</button>
          <button type="button" class="btn ghost" (click)="areaForm.set(false)">Cancelar</button></div>
        </form>
      }
    }
    @if (view === 'leads') {
      <section class="panel-head"><div><h1>Pedidos de contratação</h1><p>Acompanhamento de pedidos até a instalação.</p></div>
        <z-menu label="Ações dos pedidos" [items]="[{ label: 'Exportar CSV', href: '/api/admin/export.csv?kind=leads' }]"></z-menu></section>
      <div class="clean-toolbar">
        <input type="search" class="search" placeholder="Buscar pedido por nome, bairro ou CEP" aria-label="Buscar pedido"
          [value]="leadQuery()" (input)="leadQuery.set($any($event.target).value)">
        @if (activeStages().length > 1) {
          <button type="button" class="chip-filter" [class.active]="!leadStage()" [attr.aria-pressed]="!leadStage()"
            (click)="leadStage.set('')">Todos{{ !leadStage() ? ' · ' + data.leads.length : '' }}</button>
          @for (stage of activeStages(); track stage) {
            <button type="button" class="chip-filter" [class.active]="leadStage() === stage" [attr.aria-pressed]="leadStage() === stage"
              (click)="leadStage.set(stage)">{{ stage }}{{ leadStage() === stage ? ' · ' + leadsIn(stage).length : '' }}</button>
          }
        }
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Cliente</th><th>Plano</th><th>Bairro e CEP</th><th>Instalação</th><th>Etapa</th><th></th></tr></thead>
        <tbody>
          @for (lead of visibleLeads(); track lead.id) {
            <tr>
              <td><strong>{{ lead.name }}</strong><small>{{ lead.phone }} · {{ lead.email }}</small></td>
              <td>{{ lead.planName || 'sem plano' }}</td>
              <td>{{ lead.district }}, {{ lead.city }}<small class="tabular">CEP {{ cepMask(lead.cep) }}</small></td>
              <td class="tabular">{{ lead.installDate || 'a combinar' }}</td>
              <td><em class="tag" [class.ok]="lead.status === 'instalado'" [class.bad]="lead.status === 'perdido' || lead.status === 'sem cobertura'">{{ lead.status }}</em></td>
              <td class="row end"><button type="button" class="btn ghost small" (click)="selectedLead.set(lead)">Detalhes</button></td>
            </tr>
          } @empty { <tr><td colspan="6" class="empty">Nenhum pedido encontrado.</td></tr> }
        </tbody>
      </table></div>
      @if (selectedLead(); as lead) {
        <div class="drawer-back" (click)="selectedLead.set(null)"></div>
        <aside class="form-panel drawer" aria-label="Detalhes do pedido">
          <h2>{{ lead.name }}</h2>
          <p class="muted">{{ lead.planName || 'Sem plano selecionado' }} · {{ lead.district }}, {{ lead.city }}</p>
          <dl class="detail-list">
            <div><dt>Telefone</dt><dd class="tabular">{{ lead.phone }}</dd></div>
            <div><dt>E-mail</dt><dd>{{ lead.email }}</dd></div>
            <div><dt>Endereço</dt><dd>{{ lead.address }} · CEP {{ cepMask(lead.cep) }}</dd></div>
            <div><dt>Instalação preferida</dt><dd class="tabular">{{ lead.installDate || 'A combinar' }}</dd></div>
          </dl>
          <label class="wide">Etapa do pedido
            <z-select [options]="stageOptions" [value]="lead.status" (valueChange)="moveLead(lead, $event)"></z-select>
          </label>
          <div class="row"><button type="button" class="btn ghost" (click)="selectedLead.set(null)">Fechar</button></div>
        </aside>
      }
    }
    <z-confirm [open]="!!confirmPlan()" title="Desativar este plano?" text="Ele sai do site, mas contratos atuais continuam como estão." action="Desativar"
      (cancel)="confirmPlan.set(null)" (confirm)="disablePlan()"></z-confirm>
    <z-confirm [open]="!!confirmArea()" title="Remover este bairro?" text="A consulta de CEP deixa de responder cobertura para esta faixa." action="Remover"
      (cancel)="confirmArea.set(null)" (confirm)="removeArea()"></z-confirm>
  }`,
})
export class AdminView {
  api = inject(Api);
  @Input() view = 'mapa';
  @Output() navigate = new EventEmitter<{ view: string; filter?: string }>();
  money = money; cepMask = cepMask;
  fiberLines = ['M60 235 C220 160 330 195 470 110 S760 55 850 38', 'M60 235 C260 245 430 235 610 170 S800 120 860 105', 'M470 110 C540 150 580 160 610 170'];
  stages = ['novo', 'contatado', 'instalação agendada', 'instalado', 'sem cobertura', 'perdido'];
  stageOptions: Option[] = this.stages.map((s) => ({ value: s, label: s }));
  planForm = signal(false); areaForm = signal(false);
  mapOpen = signal(true);
  query = signal('');
  onlyActive = signal(false);
  leadQuery = signal('');
  leadStage = signal('');
  selectedLead = signal<Lead | null>(null);
  activePlans(): number { return (this.api.admin()?.plans ?? []).filter((p) => p.active).length; }
  hasInactivePlans(): boolean { return this.activePlans() < (this.api.admin()?.plans.length ?? 0); }
  activeAreas(): number { return (this.api.admin()?.coverage ?? []).filter((a) => a.active).length; }
  hasPausedAreas(): boolean { return this.activeAreas() < (this.api.admin()?.coverage.length ?? 0); }
  activeStages(): string[] { return this.stages.filter((s) => this.leadsIn(s).length > 0); }
  visiblePlans(): Plan[] {
    const q = this.query().trim().toLowerCase();
    return (this.api.admin()?.plans ?? []).filter((p) =>
      (!this.onlyActive() || p.active) && (!q || p.name.toLowerCase().includes(q)));
  }
  visibleAreas(): CoverageArea[] {
    const q = this.query().trim().toLowerCase();
    return (this.api.admin()?.coverage ?? []).filter((a) =>
      (!this.onlyActive() || a.active)
      && (!q || `${a.district} ${a.city}`.toLowerCase().includes(q)));
  }
  visibleLeads(): Lead[] {
    const q = this.leadQuery().trim().toLowerCase();
    const st = this.leadStage();
    return (this.api.admin()?.leads ?? []).filter((l) =>
      (!st || l.status === st)
      && (!q || `${l.name} ${l.district} ${l.city} ${l.cep} ${l.planName ?? ''}`.toLowerCase().includes(q)));
  }
  confirmPlan = signal<Plan | null>(null); confirmArea = signal<CoverageArea | null>(null);
  plan = { id: 0, name: '', downMbps: 300, upMbps: 150, price: 79.9, install: 0, loyaltyMonths: 12, benefits: '', equipment: '', photo: '', featured: false };
  area = { id: 0, city: '', district: '', cepStart: '', cepEnd: '', polygon: '[]' };
  nodes(): { x: number; y: number; label: string }[] {
    const spots = [[90, 200], [450, 108], [770, 52], [600, 165], [790, 115], [255, 76], [320, 200], [690, 68]];
    const areas = (this.api.admin()?.coverage ?? []).slice(0, spots.length);
    return areas.map((a, i) => ({ x: spots[i][0], y: spots[i][1], label: areas.filter((x) => x.district === a.district).length > 1 ? `${a.district} · ${a.city}` : a.district }));
  }
  ruler(plan: Plan): number { const max = Math.max(1, ...(this.api.admin()?.plans ?? []).map((p) => p.downMbps)); return Math.max(6, (plan.downMbps / max) * 100); }
  leadsIn(stage: string): Lead[] { return (this.api.admin()?.leads ?? []).filter((l) => l.status === stage); }
  newPlan(): void { this.plan = { id: 0, name: '', downMbps: 300, upMbps: 150, price: 79.9, install: 0, loyaltyMonths: 12, benefits: '', equipment: '', photo: '', featured: false }; this.planForm.set(true); }
  editPlan(plan: Plan): void {
    this.plan = { id: plan.id, name: plan.name, downMbps: plan.downMbps, upMbps: plan.upMbps, price: plan.priceCents / 100, install: plan.installCents / 100, loyaltyMonths: plan.loyaltyMonths, benefits: plan.benefits, equipment: plan.equipment, photo: plan.photo ?? '', featured: !!plan.featured };
    this.planForm.set(true);
  }
  async savePlan(): Promise<void> {
    const result = await this.api.run(() => this.api.post('/api/admin/plans', { ...this.plan, priceCents: Math.round(this.plan.price * 100), installCents: Math.round(this.plan.install * 100) }));
    if (result) { this.planForm.set(false); this.api.notify('Plano salvo e já vale no site.', { label: 'Cadastrar outro plano', run: () => this.newPlan() }); await this.api.refresh(); }
  }
  async disablePlan(): Promise<void> {
    const plan = this.confirmPlan(); this.confirmPlan.set(null);
    if (plan && await this.api.run(() => this.api.remove(`/api/admin/plans/${plan.id}`))) await this.api.refresh();
  }
  newArea(): void { this.area = { id: 0, city: '', district: '', cepStart: '', cepEnd: '', polygon: '[]' }; this.areaForm.set(true); }
  editArea(area: CoverageArea): void { this.area = { id: area.id, city: area.city, district: area.district, cepStart: area.cepStart, cepEnd: area.cepEnd, polygon: area.polygon }; this.areaForm.set(true); }
  async saveArea(): Promise<void> {
    let polygon: unknown = [];
    try { polygon = JSON.parse(this.area.polygon) as unknown; } catch { this.api.notify('O polígono precisa ser JSON válido.'); return; }
    const result = await this.api.run(() => this.api.post('/api/admin/coverage', { ...this.area, polygon }));
    if (result) { this.areaForm.set(false); this.api.notify('Bairro salvo na base de cobertura.', { label: 'Cadastrar outro bairro', run: () => this.newArea() }); await this.api.refresh(); }
  }
  async removeArea(): Promise<void> {
    const area = this.confirmArea(); this.confirmArea.set(null);
    if (area && await this.api.run(() => this.api.remove(`/api/admin/coverage/${area.id}`))) await this.api.refresh();
  }
  async moveLead(lead: Lead, status: string): Promise<void> {
    const previous = lead.status;
    if (await this.api.run(() => this.api.patch(`/api/admin/leads/${lead.id}`, { status }))) {
      await this.api.loadAdmin();
      const updated = this.api.admin()?.leads.find((l) => l.id === lead.id) ?? null;
      if (this.selectedLead()?.id === lead.id) this.selectedLead.set(updated);
      this.api.notify(`Pedido de ${lead.name}: ${status}.`, {
        label: 'Desfazer',
        run: () => {
          void this.api.patch(`/api/admin/leads/${lead.id}`, { status: previous }).then(async () => {
            await this.api.loadAdmin();
            if (this.selectedLead()?.id === lead.id) {
              this.selectedLead.set(this.api.admin()?.leads.find((l) => l.id === lead.id) ?? null);
            }
          });
        },
      });
    }
  }
}

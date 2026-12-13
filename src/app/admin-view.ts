import { Component, Input, inject, signal } from '@angular/core';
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
      <section class="panel-head"><div><h1>Mapa e planos</h1><p>Vejo onde a fibra passa e quanto cada velocidade custa.</p></div>
        <button type="button" class="btn primary" (click)="newPlan()">Cadastro um plano</button></section>
      <div class="fiber-strip">
        <span class="fiber-line-inline" aria-hidden="true"></span>
        <span>{{ data.coverage.length }} bairros na linha da fibra</span>
        @if (data.metrics.openLeads > 0) { <span class="tag">{{ data.metrics.openLeads }} pedidos abertos</span> }
        @if (data.metrics.installsToday > 0) { <span class="tag">{{ data.metrics.installsToday }} instalações hoje</span> }
        <span class="spacer"></span>
        <button type="button" class="btn ghost small" [attr.aria-expanded]="mapOpen()"
          (click)="mapOpen.set(!mapOpen())">{{ mapOpen() ? 'Oculto o mapa' : 'Vejo o mapa' }}</button>
      </div>
      @if (mapOpen()) {
      <div class="map-panel">
        <svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa de cobertura do provedor">
          <rect width="900" height="300" fill="#f7f8fa"/>
          @for (line of fiberLines; track line) { <path [attr.d]="line" class="fiber-line"/> }
          @for (node of nodes(); track node.label) {
            <g class="fiber-node"><circle [attr.cx]="node.x" [attr.cy]="node.y" r="4"/><circle [attr.cx]="node.x" [attr.cy]="node.y" r="9" class="node-ring"/>
            <text [attr.x]="node.x > 700 ? node.x - 20 : node.x + 20" [attr.y]="node.y + 4" [attr.text-anchor]="node.x > 700 ? 'end' : 'start'">{{ node.label }}</text></g>
          }
        </svg>
      </div>
      }
      <div class="clean-toolbar">
        <input type="search" class="search" placeholder="Busco plano" aria-label="Busco plano"
          [value]="query()" (input)="query.set($any($event.target).value)">
        <button type="button" class="chip-filter" [class.active]="!onlyActive()" [attr.aria-pressed]="!onlyActive()"
          (click)="onlyActive.set(false)">Todos · {{ data.plans.length }}</button>
        <button type="button" class="chip-filter" [class.active]="onlyActive()" [attr.aria-pressed]="onlyActive()"
          (click)="onlyActive.set(true)">Ativos · {{ activePlans() }}</button>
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
                [items]="plan.active ? [{ label: 'Edito' }, { label: 'Desativo', danger: true }] : [{ label: 'Edito' }]"
                (pick)="$event === 'Edito' ? editPlan(plan) : confirmPlan.set(plan)"></z-menu></td>
            </tr>
          } @empty { <tr><td colspan="6" class="empty">Nenhum plano ainda. Cadastro o primeiro para o site mostrar preço.</td></tr> }
        </tbody></table></div>
      @if (planForm()) {
        <form class="form-panel drawer" (ngSubmit)="savePlan()">
          <h2>{{ plan.id ? 'Edito o plano' : 'Cadastro um plano' }}</h2>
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
          <label class="check"><input type="checkbox" name="featured" [(ngModel)]="plan.featured"> Destaco no site</label>
          <div class="row"><button type="submit" class="btn primary">Salvo o plano</button>
          <button type="button" class="btn ghost" (click)="planForm.set(false)">Cancelo</button></div>
        </form>
      }
    }
    @if (view === 'cobertura') {
      <section class="panel-head"><div><h1>Cobertura</h1><p>Cadastro cidade, bairro e faixa de CEP. A consulta do site responde só com esta base.</p></div>
        <button type="button" class="btn primary" (click)="newArea()">Cadastro um bairro</button></section>
      <div class="clean-toolbar">
        <input type="search" class="search" placeholder="Busco bairro ou cidade" aria-label="Busco bairro ou cidade"
          [value]="query()" (input)="query.set($any($event.target).value)">
        <button type="button" class="chip-filter" [class.active]="!onlyActive()" [attr.aria-pressed]="!onlyActive()"
          (click)="onlyActive.set(false)">Todos · {{ data.coverage.length }}</button>
        <button type="button" class="chip-filter" [class.active]="onlyActive()" [attr.aria-pressed]="onlyActive()"
          (click)="onlyActive.set(true)">Atendidos</button>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Bairro</th><th>Cidade</th><th>Faixa de CEP</th><th>Estado</th><th></th></tr></thead>
        <tbody>@for (area of visibleAreas(); track area.id) {
          <tr><td><span class="node-dot"></span><strong>{{ area.district }}</strong></td><td>{{ area.city }}</td>
          <td class="tabular">{{ cepMask(area.cepStart) }} – {{ cepMask(area.cepEnd) }}</td>
          <td><em class="tag" [class.off]="!area.active">{{ area.active ? 'atendido' : 'pausado' }}</em></td>
          <td class="row end"><z-menu [label]="'Ações ' + area.district"
            [items]="[{ label: 'Edito' }, { label: 'Removo', danger: true }]"
            (pick)="$event === 'Edito' ? editArea(area) : confirmArea.set(area)"></z-menu></td></tr>
        } @empty { <tr><td colspan="5" class="empty">Nenhum bairro cadastrado. Sem base, o site não promete cobertura.</td></tr> }</tbody>
      </table></div>
      @if (areaForm()) {
        <form class="form-panel drawer" (ngSubmit)="saveArea()">
          <h2>{{ area.id ? 'Edito o bairro' : 'Cadastro um bairro' }}</h2>
          <label>Cidade<input name="city" required [(ngModel)]="area.city"></label>
          <label>Bairro<input name="district" required [(ngModel)]="area.district"></label>
          <label>CEP inicial<input name="cepStart" inputmode="numeric" required [(ngModel)]="area.cepStart"></label>
          <label>CEP final<input name="cepEnd" inputmode="numeric" required [(ngModel)]="area.cepEnd"></label>
          <label class="wide">Polígono (JSON de pontos, opcional)<input name="polygon" [(ngModel)]="area.polygon" placeholder="[[0,0],[1,0],[1,1],[0,1]]"></label>
          <div class="row"><button type="submit" class="btn primary">Salvo o bairro</button>
          <button type="button" class="btn ghost" (click)="areaForm.set(false)">Cancelo</button></div>
        </form>
      }
    }
    @if (view === 'leads') {
      <section class="panel-head"><div><h1>Pedidos de contratação</h1><p>Acompanho o funil até a instalação.</p></div>
        <z-menu label="Ações dos pedidos" [items]="[{ label: 'Exporto CSV', href: '/api/admin/export.csv?kind=leads' }]"></z-menu></section>
      <div class="funnel">
        @for (stage of stages; track stage) {
          <div class="funnel-col"><h2>{{ stage }} <span>{{ leadsIn(stage).length }}</span></h2>
            @for (lead of leadsIn(stage); track lead.id) {
              <article class="lead-item"><strong>{{ lead.name }}</strong>
                <small>{{ lead.planName || 'sem plano' }} · {{ lead.district }}, {{ lead.city }}</small>
                <small>{{ lead.address }} · CEP {{ cepMask(lead.cep) }}</small>
                <small>{{ lead.phone }} · instalação {{ lead.installDate || 'a combinar' }}</small>
                <z-select [options]="stageOptions" [value]="lead.status" (valueChange)="moveLead(lead, $event)"></z-select>
              </article>
            } @empty { <p class="empty">Nada nesta etapa.</p> }
          </div>
        }
      </div>
    }
    <z-confirm [open]="!!confirmPlan()" title="Desativo este plano?" text="Ele sai do site, mas contratos atuais continuam como estão." action="Desativo"
      (cancel)="confirmPlan.set(null)" (confirm)="disablePlan()"></z-confirm>
    <z-confirm [open]="!!confirmArea()" title="Removo este bairro?" text="A consulta de CEP deixa de responder cobertura para esta faixa." action="Removo"
      (cancel)="confirmArea.set(null)" (confirm)="removeArea()"></z-confirm>
  }`,
})
export class AdminView {
  api = inject(Api);
  @Input() view = 'mapa';
  money = money; cepMask = cepMask;
  fiberLines = ['M60 250 C220 170 330 210 470 120 S760 60 850 40', 'M60 250 C260 260 430 250 610 180 S800 130 860 110', 'M470 120 C540 160 580 170 610 180'];
  stages = ['novo', 'contatado', 'instalação agendada', 'instalado', 'sem cobertura', 'perdido'];
  stageOptions: Option[] = this.stages.map((s) => ({ value: s, label: s }));
  planForm = signal(false); areaForm = signal(false);
  mapOpen = signal(false);
  query = signal('');
  onlyActive = signal(false);
  activePlans(): number { return (this.api.admin()?.plans ?? []).filter((p) => p.active).length; }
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
  confirmPlan = signal<Plan | null>(null); confirmArea = signal<CoverageArea | null>(null);
  plan = { id: 0, name: '', downMbps: 300, upMbps: 150, price: 79.9, install: 0, loyaltyMonths: 12, benefits: '', equipment: '', photo: '', featured: false };
  area = { id: 0, city: '', district: '', cepStart: '', cepEnd: '', polygon: '[]' };
  nodes(): { x: number; y: number; label: string }[] {
    const spots = [[90, 215], [450, 115], [770, 55], [600, 175], [790, 120], [255, 80], [320, 215], [690, 70]];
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
    if (result) { this.planForm.set(false); this.api.notify('Plano salvo e já vale no site.', { label: 'Cadastro outro plano', run: () => this.newPlan() }); await this.api.refresh(); }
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
    if (result) { this.areaForm.set(false); this.api.notify('Bairro salvo na base de cobertura.', { label: 'Cadastro outro bairro', run: () => this.newArea() }); await this.api.refresh(); }
  }
  async removeArea(): Promise<void> {
    const area = this.confirmArea(); this.confirmArea.set(null);
    if (area && await this.api.run(() => this.api.remove(`/api/admin/coverage/${area.id}`))) await this.api.refresh();
  }
  async moveLead(lead: Lead, status: string): Promise<void> {
    const previous = lead.status;
    if (await this.api.run(() => this.api.patch(`/api/admin/leads/${lead.id}`, { status }))) {
      await this.api.loadAdmin();
      this.api.notify(`Pedido de ${lead.name}: ${status}.`, {
        label: 'Desfaço',
        run: () => { void this.api.patch(`/api/admin/leads/${lead.id}`, { status: previous }).then(() => this.api.loadAdmin()); },
      });
    }
  }
}

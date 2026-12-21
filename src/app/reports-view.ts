import { Component, computed, inject, signal } from '@angular/core';
import { Api } from './api';
import { I18n, TPipe, MoneyPipe } from './i18n';
import { Icon } from './icons';
import { Field, Upload } from './widgets';

@Component({
  selector: 'b-reports', standalone: true,
  imports: [Icon, TPipe, MoneyPipe],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'rep.title' | t }}</h1><p>{{ 'rep.sub' | t }}</p></div>
      <div class="row">
        <a class="btn ghost" href="/api/admin/export.csv?kind=faturas"><b-icon name="file-down" [size]="17"></b-icon>{{ 'rep.export' | t }} CSV</a>
        <a class="btn ghost" href="/api/admin/backup.json"><b-icon name="file-down" [size]="17"></b-icon>Backup JSON</a>
      </div>
    </header>

    <div class="metrics">
      <div class="metric"><span>{{ 'rep.subscribers' | t }}</span><strong class="mono">{{ data.metrics.activeContracts }}</strong><small>{{ 'rep.active' | t }}</small></div>
      <div class="metric"><span>{{ 'rep.received' | t }}</span><strong class="mono">{{ data.metrics.receivedCents | money }}</strong><small>{{ 'rep.month' | t }}</small></div>
      <div class="metric"><span>{{ 'rep.openAmount' | t }}</span><strong class="mono">{{ data.metrics.openInvoicesCents | money }}</strong><small>{{ 'rep.overdue' | t }} {{ data.metrics.overdueCents | money }}</small></div>
      <div class="metric"><span>{{ 'rep.installs' | t }}</span><strong class="mono">{{ pendingInstalls() }}</strong><small>{{ 'ops.today' | t }} {{ data.metrics.installsToday }}</small></div>
      <div class="metric"><span>{{ 'rep.tickets' | t }}</span><strong class="mono">{{ data.metrics.openTickets }}</strong><small>{{ 'rep.leads' | t }} {{ data.metrics.openLeads }}</small></div>
      <div class="metric"><span>{{ 'rep.speed' | t }}</span><strong class="mono">{{ avgSpeed() }}</strong><small>Mbps · {{ 'rep.speedCount' | t: { n: data.speedtests.length } }}</small></div>
    </div>

    <section class="band-strip">
      <div class="strip-head"><h2>{{ 'rep.areas' | t }}</h2></div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>{{ 'f.district' | t }}</th><th>{{ 'f.city' | t }}</th><th class="num">{{ 'net.subs' | t }}</th><th class="num">{{ 'net.pending' | t }}</th></tr></thead>
          <tbody>
            @for (a of areas(); track a.name) {
              <tr><td><strong>{{ a.name }}</strong></td><td>{{ a.city }}</td><td class="num mono">{{ a.subs }}</td><td class="num mono">{{ a.pending }}</td></tr>
            } @empty { <tr><td colspan="4" class="empty">{{ 'rep.noData' | t }}</td></tr> }
          </tbody>
        </table>
      </div>
    </section>

    <section class="band-strip" style="margin-top:16px">
      <div class="strip-head"><h2>{{ 'rep.month' | t }}</h2></div>
      <div class="table-wrap">
        <table class="grid">
          <thead><tr><th>{{ 's.reference' | t }}</th><th class="num">{{ 'rep.received' | t }}</th></tr></thead>
          <tbody>
            @for (m of months(); track m.ref) {
              <tr><td class="mono">{{ m.ref }}</td><td class="num mono">{{ m.amount | money }}</td></tr>
            } @empty { <tr><td colspan="2" class="empty">{{ 'rep.noData' | t }}</td></tr> }
          </tbody>
        </table>
      </div>
    </section>
  }`,
})
export class ReportsView {
  api = inject(Api);
  i18n = inject(I18n);
  pendingInstalls(): number {
    const d = this.api.admin(); if (!d) return 0;
    return d.visits.filter((v) => v.kind === 'instalação' && (v.status === 'agendada' || v.status === 'a caminho')).length;
  }
  avgSpeed(): string {
    const d = this.api.admin(); if (!d || !d.speedtests.length) return '—';
    const avg = d.speedtests.reduce((a, s) => a + s.downMbps, 0) / d.speedtests.length;
    return avg.toFixed(1);
  }
  areas = computed(() => {
    const d = this.api.admin(); if (!d) return [];
    return d.coverage.map((a) => ({
      name: a.district, city: a.city,
      subs: d.subscribers.filter((s) => s.cep >= a.cepStart && s.cep <= a.cepEnd).length,
      pending: d.leads.filter((l) => l.cep >= a.cepStart && l.cep <= a.cepEnd && ['novo', 'contatado'].includes(l.status)).length,
    })).sort((a, b) => b.subs - a.subs || b.pending - a.pending);
  });
  months = computed(() => {
    const d = this.api.admin(); if (!d) return [];
    const map = new Map<string, number>();
    for (const p of d.payments.filter((x) => x.status === 'confirmado')) {
      const ref = p.createdAt.slice(0, 7);
      map.set(ref, (map.get(ref) ?? 0) + p.amountCents);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12).map(([ref, amount]) => ({ ref, amount }));
  });
}

@Component({
  selector: 'b-account', standalone: true,
  imports: [TPipe, Field, Upload, Icon],
  template: `
  @if (api.admin(); as data) {
    <header class="page-head">
      <div><h1>{{ 'acc.title' | t }}</h1><p>{{ 'acc.sub' | t }}</p></div>
    </header>
    <form class="panel form-narrow" (submit)="$event.preventDefault(); save()">
      <div class="stack">
        <b-field [label]="'f.providerName' | t" [value]="form.name" (valueChange)="form.name = $event"></b-field>
        <b-field [label]="'f.legalName' | t" [value]="form.legalName" (valueChange)="form.legalName = $event"></b-field>
        <div class="grid2">
          <b-field [label]="'f.cnpj' | t" [value]="form.cnpj" (valueChange)="form.cnpj = $event" [mono]="true"></b-field>
          <b-field [label]="'f.email' | t" type="email" [value]="form.email" (valueChange)="form.email = $event"></b-field>
        </div>
        <div class="grid2">
          <b-field [label]="'f.phone' | t" [value]="form.phone" (valueChange)="form.phone = $event" [mono]="true"></b-field>
          <b-field [label]="'f.whatsapp' | t" [value]="form.whatsapp" (valueChange)="form.whatsapp = $event" [mono]="true"></b-field>
        </div>
        <b-field [label]="'f.address' | t" [value]="form.address" (valueChange)="form.address = $event"></b-field>
        <b-field [label]="'f.campaignTitle' | t" [value]="form.campaignTitle" (valueChange)="form.campaignTitle = $event" [optional]="true"></b-field>
        <b-field [label]="'f.campaignText' | t" [value]="form.campaignText" (valueChange)="form.campaignText = $event" [multiline]="true" [optional]="true"></b-field>
        <div class="field"><span class="fl">{{ 'f.logo' | t }}</span><b-upload [value]="form.logo" (valueChange)="form.logo = $event" [label]="'f.logo' | t" [empty]="'c.noPhoto' | t"></b-upload></div>
        @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
        <div class="row end"><button type="submit" class="btn primary" [disabled]="api.busy()"><b-icon name="check" [size]="17"></b-icon>{{ 'acc.save' | t }}</button></div>
      </div>
    </form>
  }`,
})
export class AccountView {
  api = inject(Api);
  i18n = inject(I18n);
  error = signal('');
  form = this.load();
  private load() {
    const p = this.api.admin()?.provider;
    return {
      name: p?.name ?? '', legalName: p?.legalName ?? '', cnpj: p?.cnpj ?? '', email: p?.email ?? '', phone: p?.phone ?? '',
      whatsapp: p?.whatsapp ?? '', address: p?.address ?? '',
      campaignTitle: p?.campaignTitle ?? '', campaignText: p?.campaignText ?? '', logo: p?.logo ?? '',
    };
  }
  async save(): Promise<void> {
    this.error.set('');
    const out = await this.api.attempt(() => this.api.put('/api/admin/provider', this.form));
    if (!out.ok) { this.error.set(out.error); return; }
    await this.api.refresh();
    this.api.notify(this.i18n.t('acc.saved'));
  }
}

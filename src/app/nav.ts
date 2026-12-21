import { Injectable, signal } from '@angular/core';

/** Destino atual da área logada e atalho opcional (filtro/foco) vindo de uma exceção acionável. */
@Injectable({ providedIn: 'root' })
export class Nav {
  view = signal('ops');
  private hint = '';
  go(view: string, hint = ''): void { this.hint = hint; this.view.set(view); }
  /** Lê e zera o atalho: cada tela nasce nova ao trocar de destino. */
  take(): string { const h = this.hint; this.hint = ''; return h; }
}

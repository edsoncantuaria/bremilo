// Gera src/app/icons.ts a partir do pacote lucide-static (ISC). Sem SVG artesanal de ícone ou marca.
import { readFileSync, writeFileSync } from 'node:fs';

const names = [
  'router', 'network', 'gauge', 'users', 'receipt', 'headset', 'chart-column', 'settings', 'layout-list', 'package',
  'chevron-down', 'chevron-left', 'chevron-right', 'chevron-up', 'plus', 'minus', 'check', 'x', 'triangle-alert',
  'circle-check', 'clock', 'calendar', 'calendar-clock', 'upload', 'ellipsis', 'panel-left-close', 'panel-left-open',
  'log-out', 'info', 'search', 'download', 'wrench', 'wifi', 'wifi-off', 'shield-check', 'file-text', 'printer',
  'camera', 'trash-2', 'pencil', 'rotate-ccw', 'map-pin', 'signal', 'circle-alert', 'eye', 'eye-off', 'send',
  'phone', 'mail', 'user-round', 'arrow-right', 'lock', 'menu', 'hard-hat', 'circle-dollar-sign', 'file-down',
];
const body = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim().replace(/\s*\n\s*/g, ' ');
const entries = names.map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(body(readFileSync(`node_modules/lucide-static/icons/${n}.svg`, 'utf8')))},`);
const type = names.map((n) => JSON.stringify(n)).join(' | ');
const out = `// Gerado por scripts/gen-icons.mjs a partir de lucide-static (ISC). Não editar à mão.
import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';

export type IconName = ${type};

export const LUCIDE_ICONS: Record<IconName, string> = {
${entries.join('\n')}
};

/** Ícone de pacote consagrado (lucide-static), traço herdado de currentColor. */
@Component({
  selector: 'b-icon', standalone: true,
  template: \`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" [attr.width]="size()" [attr.height]="size()" [attr.stroke-width]="stroke()" [innerHTML]="markup()"></svg>\`,
  styles: [':host { display: inline-flex; flex: none; line-height: 0; } svg { display: block; }'],
})
export class Icon {
  name = input.required<IconName>();
  size = input(18);
  stroke = input(1.75);
  private sanitizer = inject(DomSanitizer);
  markup = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(LUCIDE_ICONS[this.name()]));
}
`;
writeFileSync('src/app/icons.ts', out);
process.stdout.write(`icons.ts: ${names.length} ícones\n`);

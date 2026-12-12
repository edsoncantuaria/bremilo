import type { Context } from 'hono';
export const body = async (c: Context): Promise<Record<string, unknown>> => {
  try { const v = await c.req.json() as unknown; return typeof v === 'object' && v !== null ? v as Record<string, unknown> : {}; } catch { return {}; }
};
export const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
export const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);
export const cepDigits = (v: string): string => v.replace(/\D/g, '').padStart(8, '0').slice(0, 8);

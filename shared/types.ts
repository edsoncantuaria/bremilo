export type Role = 'admin' | 'subscriber';
export interface User { id: number; name: string; email: string; role: Role; providerId: number | null; subscriberId: number | null; }
export interface Provider { id: number; name: string; slug: string; legalName: string; cnpj: string; email: string; phone: string; whatsapp: string; address: string; logo: string | null; campaignTitle: string; campaignText: string; }
export interface CoverageArea { id: number; providerId: number; city: string; district: string; cepStart: string; cepEnd: string; polygon: string; active: number; }
export interface Plan { id: number; providerId: number; name: string; downMbps: number; upMbps: number; priceCents: number; installCents: number; loyaltyMonths: number; benefits: string; equipment: string; photo: string | null; featured: number; active: number; }
export interface Lead { id: number; providerId: number; name: string; email: string; phone: string; cep: string; address: string; district: string; city: string; planId: number | null; planName: string | null; installDate: string; status: string; covered: number; createdAt: string; }
export interface Subscriber { id: number; providerId: number; name: string; email: string; document: string; phone: string; address: string; cep: string; city: string; district: string; photo: string | null; status: string; }
export interface Contract { id: number; providerId: number; subscriberId: number; planId: number; planName: string; code: string; status: string; startedAt: string; dueDay: number; priceCents: number; }
export interface Invoice { id: number; providerId: number; subscriberId: number; contractId: number; code: string; reference: string; amountCents: number; paidCents: number; dueDate: string; status: string; barcode: string; }
export interface Payment { id: number; invoiceId: number; invoiceCode?: string; subscriberName?: string; amountCents: number; installments: number; method: string; provider: string; status: string; externalId: string | null; checkoutUrl: string | null; createdAt: string; }
export interface Ticket { id: number; providerId: number; subscriberId: number; subject: string; category: string; description: string; reply: string; photo: string | null; status: string; createdAt: string; }
export interface Visit { id: number; providerId: number; subscriberId: number | null; leadId: number | null; kind: string; date: string; window: string; status: string; notes: string; }
export interface SpeedTest { id: number; subscriberId: number; subscriberName?: string; downMbps: number; upMbps: number; pingMs: number; createdAt: string; }
export interface Metrics {
  subscribers: number;
  activeContracts: number;
  openLeads: number;
  uncoveredLeads: number;
  overdueInvoices: number;
  overdueCents: number;
  openInvoicesCents: number;
  openTickets: number;
  installsToday: number;
  receivedCents: number;
}

export interface PlanChange { id: number; subscriberId: number; subscriberName: string; contractId: number; contractCode: string; planId: number; planName: string; status: string; createdAt: string; }

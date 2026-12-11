import type { PayMethod, Payroll } from '@/types'

export const METHOD_LABEL: Record<PayMethod, string> = { gcash: 'GCash', bank: 'Bank transfer', cash: 'Cash' }
export const REF_LABEL: Record<PayMethod, string> = { gcash: 'GCash reference no.', bank: 'Bank transaction no.', cash: 'Cash voucher no.' }

/** What the worker has said about a payment that was marked paid. */
export type PayAnswer = 'confirmed' | 'disputed' | 'awaiting'
export const payAnswer = (p: Pick<Payroll, 'received_at' | 'dispute_note'>): PayAnswer =>
  p.dispute_note ? 'disputed' : p.received_at ? 'confirmed' : 'awaiting'

/** How the net amount was worked out, in words: "15 days × ₱540, less ₱200". */
export function breakdownText(p: Pick<Payroll, 'days_worked' | 'daily_rate' | 'deductions'>, fmt: (n: number) => string): string {
  if (p.days_worked == null || p.daily_rate == null) return '' // a database that has not had migration 011 yet
  const days = `${Number(p.days_worked)} ${Number(p.days_worked) === 1 ? 'day' : 'days'} × ${fmt(p.daily_rate)}`
  return p.deductions > 0 ? `${days}, less ${fmt(p.deductions)}` : days
}

/** Net pay in pesos, to the centavo: days x daily rate - deductions. The database checks the same sum. */
export const netPay = (days: number, rate: number, deductions: number): number => Math.round(days * rate * 100 - deductions * 100 + 1e-6) / 100

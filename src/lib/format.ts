/** Dates in the reader's own locale (Intl), so "Dec 12" is "12 Dec" where that is how people write it. */
const make = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat(undefined, o)
  return (v: Date | string) => f.format(typeof v === 'string' ? new Date(v) : v)
}
export const shortDate = make({ month: 'short', day: 'numeric' })
export const dateYear = make({ month: 'short', day: 'numeric', year: 'numeric' })
export const dateTime = make({ month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
export const dateTimeYear = make({ month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export const monthYear = make({ month: 'long', year: 'numeric' })

const num = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })
export const decimal = (n: number) => num.format(n)
/** A latitude or longitude for people to read, to `digits` places. */
export const coordinate = (n: number, digits = 5) => n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })

const hours = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'hour', unitDisplay: 'long', maximumFractionDigits: 0 })
const days = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'day', unitDisplay: 'long', maximumFractionDigits: 1 })
/** "1 hour", "5 hours", "2.5 days": pluralised the way the locale does it. */
export const duration = (h: number) => (h >= 48 ? days.format(h / 24) : hours.format(h))

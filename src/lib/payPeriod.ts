const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const RE = /^([A-Z][a-z]{2}) (\d{1,2})[–-](\d{1,2}), (\d{4})$/

/** Sort key for labels like "Nov 16–30, 2026". Unparseable labels sort first. */
export function periodStart(label: string): number {
  const m = RE.exec(label)
  return m ? new Date(Number(m[4]), MONTHS.indexOf(m[1]), Number(m[2])).getTime() : 0
}
export const byPeriodDesc = (a: string, b: string) => periodStart(b) - periodStart(a)

/** The semi-monthly period after `label`, or '' if the label is not in the usual format. */
export function nextPeriod(label: string): string {
  const m = RE.exec(label)
  if (!m) return ''
  const mi = MONTHS.indexOf(m[1]); const year = Number(m[4])
  if (Number(m[2]) === 1) return `${m[1]} 16–${new Date(year, mi + 1, 0).getDate()}, ${year}`
  const ny = mi === 11 ? year + 1 : year
  return `${MONTHS[(mi + 1) % 12]} 1–15, ${ny}`
}

import type { SalesInput } from '@/domain/sales'
import type { SalesSnapshot } from '@/domain/sales-store'

export async function readSales(input: SalesInput) {
  let res = await fetch('/api/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'sales' },
    body: JSON.stringify(input),
    cache: 'no-store',
  })
  if (res.status === 401 && input.mode === 'sample' && process.env.NODE_ENV === 'development')
    res = (await import('./preview')).preview(input)
  const data = (await res.json()) as SalesSnapshot & { message?: string }
  return { res, data }
}

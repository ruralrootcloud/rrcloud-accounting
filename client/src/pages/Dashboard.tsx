import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../api/client'

type Summary = {
  incomeTotal: number
  expenseTotal: number
  net: number
  inventoryCount: number
  lowStockThreshold: number
  lowStockCount: number
  lowStockItems: {
    id: string
    itemName: string
    quantity: number
    price: number
    supplier: string
  }[]
}

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function Dashboard() {
  const [data, setData] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const s = await api<Summary>('/api/dashboard/summary')
        if (!cancelled) setData(s)
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : 'Failed to load summary')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-zinc-900">Dashboard</h1>
        <p className="text-sm text-zinc-600">Today&apos;s snapshot</p>
      </header>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      {!data && !error && <p className="text-zinc-500">Loading…</p>}

      {data && (
        <>
          <section className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Income</p>
              <p className="mt-1 text-lg font-semibold text-emerald-700">{fmt(data.incomeTotal)}</p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Expenses</p>
              <p className="mt-1 text-lg font-semibold text-rose-700">{fmt(data.expenseTotal)}</p>
            </div>
            <div className="col-span-2 rounded-xl border border-sky-200 bg-sky-50 p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-sky-800">Net</p>
              <p className="mt-1 text-2xl font-semibold text-sky-900">{fmt(data.net)}</p>
            </div>
            <div className="col-span-2 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Inventory</p>
              <p className="mt-1 text-lg font-semibold text-zinc-900">{data.inventoryCount} items</p>
              {data.lowStockCount > 0 && (
                <p className="mt-1 text-sm text-amber-800">
                  {data.lowStockCount} at or below threshold ({data.lowStockThreshold})
                </p>
              )}
            </div>
          </section>

          {data.lowStockItems.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-medium text-zinc-800">Low stock</h2>
              <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
                {data.lowStockItems.map((i) => (
                  <li key={i.id} className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="font-medium text-zinc-900">{i.itemName}</span>
                    <span className="tabular-nums text-zinc-600">Qty {i.quantity}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              to="/transactions"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-lg bg-zinc-900 px-4 text-center text-sm font-medium text-white hover:bg-zinc-800"
            >
              Add transaction
            </Link>
            <Link
              to="/inventory"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 text-center text-sm font-medium text-zinc-900 hover:bg-zinc-50"
            >
              Manage stock
            </Link>
          </div>
          <Link
            to="/borrowers/dashboard"
            className="flex min-h-12 w-full items-center justify-center rounded-lg border border-sky-200 bg-sky-50 px-4 text-center text-sm font-medium text-sky-900 hover:bg-sky-100"
          >
            Borrowers summary (by place &amp; name)
          </Link>
        </>
      )}
    </div>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../api/client'

type RepaymentRow = {
  id: string
  borrowerId: string
  place: string
  name: string
  amount: number
  remark: string
  createdAt: string
  updatedAt: string
}

type ListResponse = {
  repayments: RepaymentRow[]
}

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function repaymentMatchesQuery(r: RepaymentRow, raw: string): boolean {
  const q = raw.trim().toLowerCase()
  if (!q) return true
  if (r.name.toLowerCase().includes(q)) return true
  if (r.place.toLowerCase().includes(q)) return true
  if ((r.remark ?? '').toLowerCase().includes(q)) return true
  const digits = q.replace(/[^0-9.]/g, '')
  if (digits) {
    const amt = String(r.amount)
    const amtFormatted = fmt(r.amount).replace(/,/g, '')
    if (amt.includes(digits) || amtFormatted.toLowerCase().includes(digits)) return true
  }
  return false
}

export function Repayments() {
  const [rows, setRows] = useState<RepaymentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<RepaymentRow | null>(null)
  const [editAmount, setEditAmount] = useState('')
  const [editRemark, setEditRemark] = useState('')
  const [saving, setSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await api<ListResponse>('/api/borrowers/repayments')
      setRows(res.repayments)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function startEdit(r: RepaymentRow) {
    setEditing(r)
    setEditAmount(String(r.amount))
    setEditRemark(r.remark ?? '')
    setError(null)
  }

  function cancelEdit() {
    setEditing(null)
    setEditAmount('')
    setEditRemark('')
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editing) return
    const amt = parseFloat(editAmount)
    if (Number.isNaN(amt) || amt <= 0) {
      setError('Enter a repayment amount greater than zero')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await api(`/api/borrowers/${editing.borrowerId}/repayments/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ amount: amt, remark: editRemark.trim() }),
      })
      cancelEdit()
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update repayment')
    } finally {
      setSaving(false)
    }
  }

  const filteredRows = useMemo(
    () => rows.filter((r) => repaymentMatchesQuery(r, searchQuery)),
    [rows, searchQuery]
  )

  const total = filteredRows.reduce((s, r) => s + r.amount, 0)

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900">All repayments</h1>
          <p className="text-sm text-zinc-600">Every payment recorded across loan lines</p>
        </div>
        <Link
          to="/borrowers"
          className="text-sm font-medium text-sky-700 hover:text-sky-800 hover:underline"
        >
          Back to entries
        </Link>
      </header>

      {editing && (
        <form
          onSubmit={handleSaveEdit}
          className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/90 p-4 shadow-sm"
        >
          <h2 className="text-sm font-medium text-amber-950">Edit repayment</h2>
          <p className="text-xs text-amber-900">
            {editing.name} · {editing.place}
          </p>
          <p className="text-xs text-zinc-600">
            Recorded {new Date(editing.createdAt).toLocaleString()}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-1">
              <span className="text-amber-950">Amount</span>
              <input
                required
                type="number"
                inputMode="decimal"
                min={0.01}
                step="0.01"
                autoFocus
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="min-h-11 rounded-lg border border-amber-300 bg-white px-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="text-amber-950">Remark</span>
              <input
                value={editRemark}
                onChange={(e) => setEditRemark(e.target.value)}
                className="min-h-11 rounded-lg border border-amber-300 bg-white px-2"
                placeholder="Optional"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 flex-1 rounded-lg bg-amber-800 font-medium text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              className="min-h-11 rounded-lg border border-amber-400 bg-white px-4 font-medium text-amber-950 hover:bg-amber-100/80"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-zinc-500">Loading…</p>
      ) : (
        <>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600">Search by name, place, remark, or amount</span>
            <input
              type="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter repayments…"
              className="min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2"
            />
          </label>
          {rows.length > 0 && (
            <p className="text-sm tabular-nums text-zinc-700">
              {searchQuery.trim() ? (
                <>
                  Total (matching): <span className="font-medium text-emerald-800">{fmt(total)}</span>
                </>
              ) : (
                <>
                  Total in list: <span className="font-medium text-emerald-800">{fmt(total)}</span>
                </>
              )}
            </p>
          )}
          {searchQuery.trim() && filteredRows.length === 0 && rows.length > 0 && (
            <p className="text-sm text-zinc-500">No repayments match your search.</p>
          )}
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            {rows.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-zinc-500">No repayments yet.</li>
            )}
            {filteredRows.map((r) => (
              <li
                key={r.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-zinc-900">
                    {r.name}
                    <span className="font-normal text-zinc-500"> · {r.place}</span>
                  </p>
                  <p className="mt-0.5 text-sm tabular-nums text-emerald-800">{fmt(r.amount)}</p>
                  {r.remark && <p className="mt-0.5 text-xs text-zinc-600">{r.remark}</p>}
                  <p className="mt-1 text-xs text-zinc-500">
                    {new Date(r.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startEdit(r)}
                  disabled={!!editing}
                  className="shrink-0 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-950 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Edit
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

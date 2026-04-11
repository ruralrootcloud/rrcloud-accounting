import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../api/client'

type Borrower = {
  id: string
  place: string
  name: string
  phone: string
  amount: number
  remark: string
  totalRepaid: number
  outstanding: number
  createdAt: string
  updatedAt: string
}

type ListResponse = {
  borrowers: Borrower[]
}

const emptyForm = {
  place: '',
  name: '',
  phone: '',
  amount: '',
  remark: '',
}

function uniqueSorted(values: string[]) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Case-insensitive match on name, place, remark, or loan amount (numeric substring). */
function borrowerMatchesQuery(b: Borrower, raw: string): boolean {
  const q = raw.trim().toLowerCase()
  if (!q) return true
  if (b.name.toLowerCase().includes(q)) return true
  if (b.place.toLowerCase().includes(q)) return true
  if ((b.remark ?? '').toLowerCase().includes(q)) return true
  const digits = q.replace(/[^0-9.]/g, '')
  if (digits) {
    const amt = String(b.amount)
    const amtFormatted = fmt(b.amount).replace(/,/g, '')
    if (amt.includes(digits) || amtFormatted.toLowerCase().includes(digits)) return true
  }
  return false
}

export function Borrowers() {
  const [list, setList] = useState<Borrower[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [repaymentFor, setRepaymentFor] = useState<Borrower | null>(null)
  const [repayAmount, setRepayAmount] = useState('')
  const [repayRemark, setRepayRemark] = useState('')
  const [repaySaving, setRepaySaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const highlightRowRef = useRef<HTMLLIElement | null>(null)
  const highlightClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearHighlightTimer = useCallback(() => {
    if (highlightClearTimerRef.current) {
      clearTimeout(highlightClearTimerRef.current)
      highlightClearTimerRef.current = null
    }
  }, [])

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await api<ListResponse>('/api/borrowers')
      setList(res.borrowers)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    return () => clearHighlightTimer()
  }, [clearHighlightTimer])

  useEffect(() => {
    if (!highlightedId) return
    highlightRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [highlightedId, list])

  const filteredList = useMemo(
    () => list.filter((b) => borrowerMatchesQuery(b, searchQuery)),
    [list, searchQuery]
  )

  const placeOptions = useMemo(
    () => uniqueSorted(list.map((b) => b.place).filter(Boolean)),
    [list]
  )
  const nameOptions = useMemo(
    () => uniqueSorted(list.map((b) => b.name).filter(Boolean)),
    [list]
  )
  const phoneOptions = useMemo(
    () => uniqueSorted(list.map((b) => b.phone).filter(Boolean)),
    [list]
  )

  function matchBorrowerByName(name: string): Borrower | undefined {
    const t = name.trim()
    if (!t) return undefined
    return list.find((b) => b.name.trim() === t)
  }

  function applyNameAutofill(name: string) {
    const match = matchBorrowerByName(name)
    if (!match) return
    if (editingId && match.id !== editingId) return
    setForm((f) => ({
      ...f,
      name: name,
      place: match.place,
      phone: match.phone,
    }))
  }

  function startEdit(b: Borrower) {
    setEditingId(b.id)
    setForm({
      place: b.place,
      name: b.name,
      phone: b.phone,
      amount: String(b.amount),
      remark: b.remark ?? '',
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm)
  }

  function cancelRepayment() {
    setRepaymentFor(null)
    setRepayAmount('')
    setRepayRemark('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const amount = parseFloat(form.amount)
    if (Number.isNaN(amount) || amount < 0) {
      setError('Enter a valid amount')
      setSaving(false)
      return
    }
    const body = {
      place: form.place.trim(),
      name: form.name.trim(),
      phone: form.phone.trim(),
      amount,
      remark: form.remark.trim(),
    }
    try {
      if (editingId) {
        await api(`/api/borrowers/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      } else {
        const created = await api<Borrower>('/api/borrowers', {
          method: 'POST',
          body: JSON.stringify(body),
        })
        clearHighlightTimer()
        setSearchQuery('')
        const nid = String(created.id)
        setHighlightedId(nid)
        highlightClearTimerRef.current = setTimeout(() => {
          setHighlightedId(null)
          highlightClearTimerRef.current = null
        }, 8000)
      }
      cancelEdit()
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleRepayment(e: React.FormEvent) {
    e.preventDefault()
    if (!repaymentFor) return
    const amt = parseFloat(repayAmount)
    if (Number.isNaN(amt) || amt <= 0) {
      setError('Enter a repayment amount greater than zero')
      return
    }
    setRepaySaving(true)
    setError(null)
    try {
      await api(`/api/borrowers/${repaymentFor.id}/repayments`, {
        method: 'POST',
        body: JSON.stringify({ amount: amt, remark: repayRemark.trim() }),
      })
      cancelRepayment()
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Repayment failed')
    } finally {
      setRepaySaving(false)
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Remove this borrower entry and its repayments?')) return
    setError(null)
    try {
      await api(`/api/borrowers/${id}`, { method: 'DELETE' })
      if (editingId === id) cancelEdit()
      if (repaymentFor?.id === id) cancelRepayment()
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Delete failed')
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900">Borrowers</h1>
          <p className="text-sm text-zinc-600">Loans, repayments, and contact details</p>
        </div>
        <div className="flex flex-col items-end gap-1 sm:flex-row sm:gap-4">
          <Link
            to="/borrowers/repayments"
            className="text-sm font-medium text-amber-800 hover:text-amber-900 hover:underline"
          >
            All repayments
          </Link>
          <Link
            to="/borrowers/dashboard"
            className="text-sm font-medium text-sky-700 hover:text-sky-800 hover:underline"
          >
            Summary by place &amp; name
          </Link>
        </div>
      </header>

      {repaymentFor && (
        <form
          onSubmit={handleRepayment}
          className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 shadow-sm"
        >
          <h2 className="text-sm font-medium text-emerald-950">
            Record repayment — {repaymentFor.name} ({repaymentFor.place})
          </h2>
          <p className="text-xs text-emerald-900">
            Outstanding before this payment: {fmt(repaymentFor.outstanding)}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-1">
              <span className="text-emerald-900">Amount</span>
              <input
                required
                type="number"
                inputMode="decimal"
                min={0.01}
                step="0.01"
                autoFocus
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                className="min-h-11 rounded-lg border border-emerald-300 bg-white px-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="text-emerald-900">Remark (optional)</span>
              <input
                value={repayRemark}
                onChange={(e) => setRepayRemark(e.target.value)}
                className="min-h-11 rounded-lg border border-emerald-300 bg-white px-2"
                placeholder="e.g. Cash, UPI ref"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={repaySaving}
              className="min-h-11 flex-1 rounded-lg bg-emerald-700 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {repaySaving ? 'Saving…' : 'Save repayment'}
            </button>
            <button
              type="button"
              onClick={cancelRepayment}
              className="min-h-11 rounded-lg border border-emerald-400 bg-white px-4 font-medium text-emerald-950 hover:bg-emerald-100/80"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
      >
        <h2 className="text-sm font-medium text-zinc-800">
          {editingId ? 'Edit entry' : 'Add entry'}
        </h2>
        <datalist id="borrower-places">
          {placeOptions.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <datalist id="borrower-names">
          {nameOptions.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <datalist id="borrower-phones">
          {phoneOptions.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600">Place</span>
            <input
              required
              autoFocus={!editingId && !repaymentFor}
              autoComplete="street-address"
              list="borrower-places"
              value={form.place}
              onChange={(e) => setForm((f) => ({ ...f, place: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600">Name</span>
            <input
              required
              list="borrower-names"
              autoComplete="name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              onBlur={(e) => applyNameAutofill(e.target.value)}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600">Phone</span>
            <input
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              list="borrower-phones"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600">Amount (loan)</span>
            <input
              required
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600">Remark</span>
            <input
              value={form.remark}
              onChange={(e) => setForm((f) => ({ ...f, remark: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
              placeholder="Purpose or notes"
            />
          </label>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 flex-1 rounded-lg bg-sky-600 font-medium text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {saving ? 'Saving…' : editingId ? 'Update' : 'Add'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="min-h-11 rounded-lg border border-zinc-300 px-4 font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-zinc-500">Loading…</p>
      ) : (
        <div className="space-y-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600">Search by name, place, remark, or amount</span>
            <input
              type="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter list…"
              className="min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2"
            />
          </label>
          {searchQuery.trim() && filteredList.length === 0 && list.length > 0 && (
            <p className="text-sm text-zinc-500">No entries match your search.</p>
          )}
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {list.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-zinc-500">No borrowers yet.</li>
          )}
          {filteredList.map((b) => {
            const isNew = highlightedId !== null && String(b.id) === highlightedId
            return (
            <li
              key={b.id}
              ref={isNew ? highlightRowRef : undefined}
              className={`scroll-mt-4 flex flex-col gap-2 px-4 py-3 transition-colors duration-500 sm:flex-row sm:items-center sm:justify-between ${
                isNew
                  ? 'bg-amber-50 ring-2 ring-amber-400/90 ring-inset'
                  : ''
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-zinc-900">{b.name}</p>
                <p className="text-sm text-zinc-600">
                  {b.place} · {b.phone}
                </p>
                {b.remark && <p className="mt-0.5 text-xs text-zinc-500">{b.remark}</p>}
                <p className="mt-1 text-xs tabular-nums text-zinc-700">
                  Loan {fmt(b.amount)} · Repaid {fmt(b.totalRepaid)} · Due {fmt(b.outstanding)}
                </p>
                <p className="text-xs text-zinc-500">Updated {new Date(b.updatedAt).toLocaleString()}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRepaymentFor(b)
                    setRepayAmount('')
                    setRepayRemark('')
                    setError(null)
                  }}
                  className="rounded-md px-2 py-1 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
                >
                  Repay
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(b)}
                  className="rounded-md px-2 py-1 text-sm text-sky-700 hover:bg-sky-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(b.id)}
                  className="rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </li>
            )
          })}
        </ul>
        </div>
      )}
    </div>
  )
}

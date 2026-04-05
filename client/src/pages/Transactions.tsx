import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api/client'

type Tx = {
  id: string
  date: string
  description: string
  amount: number
  type: 'debit' | 'credit'
  category: string
}

type ListResponse = {
  items: Tx[]
  total: number
  page: number
  limit: number
}

const emptyForm = {
  date: new Date().toISOString().slice(0, 10),
  description: '',
  amount: '',
  type: 'credit' as 'debit' | 'credit',
  category: '',
}

export function Transactions() {
  const [list, setList] = useState<Tx[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await api<ListResponse>('/api/transactions?limit=100')
      setList(res.items)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function startEdit(t: Tx) {
    setEditingId(t.id)
    setForm({
      date: t.date.slice(0, 10),
      description: t.description,
      amount: String(t.amount),
      type: t.type,
      category: t.category,
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm)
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
      date: new Date(form.date).toISOString(),
      description: form.description.trim(),
      amount,
      type: form.type,
      category: form.category.trim(),
    }
    try {
      if (editingId) {
        await api(`/api/transactions/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      } else {
        await api('/api/transactions', {
          method: 'POST',
          body: JSON.stringify(body),
        })
      }
      cancelEdit()
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this transaction?')) return
    setError(null)
    try {
      await api(`/api/transactions/${id}`, { method: 'DELETE' })
      if (editingId === id) cancelEdit()
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Delete failed')
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-zinc-900">Transactions</h1>
        <p className="text-sm text-zinc-600">Income (credit) and expenses (debit)</p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
      >
        <h2 className="text-sm font-medium text-zinc-800">
          {editingId ? 'Edit entry' : 'New entry'}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-1">
            <span className="text-zinc-600">Date</span>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-1">
            <span className="text-zinc-600">Type</span>
            <select
              value={form.type}
              onChange={(e) =>
                setForm((f) => ({ ...f, type: e.target.value as 'debit' | 'credit' }))
              }
              className="min-h-11 rounded-lg border border-zinc-300 bg-white px-2"
            >
              <option value="credit">Credit (income)</option>
              <option value="debit">Debit (expense)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600">Description</span>
            <input
              required
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600">Amount</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600">Category</span>
            <input
              required
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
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
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {list.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-zinc-500">No transactions yet.</li>
          )}
          {list.map((t) => (
            <li key={t.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-zinc-900">{t.description}</p>
                <p className="text-xs text-zinc-500">
                  {t.date.slice(0, 10)} · {t.category} ·{' '}
                  <span className={t.type === 'credit' ? 'text-emerald-700' : 'text-rose-700'}>
                    {t.type}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-base font-semibold text-zinc-900">
                  {t.amount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => startEdit(t)}
                  className="rounded-md px-2 py-1 text-sm text-sky-700 hover:bg-sky-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(t.id)}
                  className="rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

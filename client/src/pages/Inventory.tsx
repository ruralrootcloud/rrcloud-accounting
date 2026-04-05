import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api/client'

type Item = {
  id: string
  itemName: string
  quantity: number
  price: number
  supplier: string
  updatedAt: string
}

type ListResponse = {
  items: Item[]
}

const emptyForm = {
  itemName: '',
  quantity: '',
  price: '',
  supplier: '',
}

export function Inventory() {
  const [list, setList] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await api<ListResponse>('/api/inventory')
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

  function startEdit(i: Item) {
    setEditingId(i.id)
    setForm({
      itemName: i.itemName,
      quantity: String(i.quantity),
      price: String(i.price),
      supplier: i.supplier ?? '',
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
    const quantity = parseFloat(form.quantity)
    const price = parseFloat(form.price)
    if (Number.isNaN(quantity) || quantity < 0 || Number.isNaN(price) || price < 0) {
      setError('Enter valid quantity and price')
      setSaving(false)
      return
    }
    const body = {
      itemName: form.itemName.trim(),
      quantity,
      price,
      supplier: form.supplier.trim(),
    }
    try {
      if (editingId) {
        await api(`/api/inventory/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      } else {
        await api('/api/inventory', {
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
    if (!window.confirm('Remove this item?')) return
    setError(null)
    try {
      await api(`/api/inventory/${id}`, { method: 'DELETE' })
      if (editingId === id) cancelEdit()
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Delete failed')
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-zinc-900">Inventory</h1>
        <p className="text-sm text-zinc-600">Items on hand</p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
      >
        <h2 className="text-sm font-medium text-zinc-800">
          {editingId ? 'Edit item' : 'Add item'}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600">Item name</span>
            <input
              required
              value={form.itemName}
              onChange={(e) => setForm((f) => ({ ...f, itemName: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600">Quantity</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="1"
              required
              value={form.quantity}
              onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600">Unit price</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              className="min-h-11 rounded-lg border border-zinc-300 px-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600">Supplier</span>
            <input
              value={form.supplier}
              onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))}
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
            <li className="px-4 py-8 text-center text-sm text-zinc-500">No items yet.</li>
          )}
          {list.map((i) => (
            <li key={i.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-zinc-900">{i.itemName}</p>
                <p className="text-xs text-zinc-500">
                  {i.supplier || '—'} · Updated {new Date(i.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-zinc-600">
                  Qty{' '}
                  <strong className="text-zinc-900">{i.quantity}</strong>
                </span>
                <span className="text-sm text-zinc-600">
                  @{' '}
                  {i.price.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => startEdit(i)}
                  className="rounded-md px-2 py-1 text-sm text-sky-700 hover:bg-sky-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(i.id)}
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

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../api/client'

type LoanLine = {
  id: string
  phone: string
  amount: number
  remark: string
  totalRepaid: number
  outstanding: number
  createdAt: string
}

type Group = {
  place: string
  name: string
  loanEntryCount: number
  totalLoaned: number
  totalRepaid: number
  outstanding: number
  loans: LoanLine[]
}

type AggregateResponse = {
  groups: Group[]
}

type RepayPanel =
  | {
      kind: 'waterfall'
      place: string
      name: string
      maxApply: number
    }
  | {
      kind: 'loan'
      borrowerId: string
      headline: string
      subtitle: string
      outstanding: number
    }

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function amountDigitsMatch(n: number, rawQuery: string): boolean {
  const digits = rawQuery.trim().toLowerCase().replace(/[^0-9.]/g, '')
  if (!digits) return false
  const amt = String(n)
  const amtFormatted = fmt(n).replace(/,/g, '')
  return amt.includes(digits) || amtFormatted.toLowerCase().includes(digits)
}

/** Match group header or any loan line: place, name, remark, phone, amounts. */
function groupMatchesQuery(g: Group, raw: string): boolean {
  const q = raw.trim().toLowerCase()
  if (!q) return true
  if (g.place.toLowerCase().includes(q)) return true
  if (g.name.toLowerCase().includes(q)) return true
  if (amountDigitsMatch(g.totalLoaned, raw) || amountDigitsMatch(g.totalRepaid, raw) || amountDigitsMatch(g.outstanding, raw)) {
    return true
  }
  for (const loan of g.loans) {
    if (loan.phone.toLowerCase().includes(q)) return true
    if ((loan.remark ?? '').toLowerCase().includes(q)) return true
    if (
      amountDigitsMatch(loan.amount, raw) ||
      amountDigitsMatch(loan.totalRepaid, raw) ||
      amountDigitsMatch(loan.outstanding, raw)
    ) {
      return true
    }
  }
  return false
}

export function BorrowersDashboard() {
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [panel, setPanel] = useState<RepayPanel | null>(null)
  const [amount, setAmount] = useState('')
  const [remark, setRemark] = useState('')
  const [saving, setSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const load = useCallback(async () => {
    setError(null)
    setInfo(null)
    try {
      const res = await api<AggregateResponse>('/api/borrowers/aggregate')
      setGroups(res.groups)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function openWaterfall(g: Group) {
    if (g.outstanding <= 0) return
    setPanel({
      kind: 'waterfall',
      place: g.place,
      name: g.name,
      maxApply: g.outstanding,
    })
    setAmount('')
    setRemark('')
    setError(null)
    setInfo(null)
  }

  function openLoan(g: Group, loan: LoanLine) {
    if (loan.outstanding <= 0) return
    setPanel({
      kind: 'loan',
      borrowerId: loan.id,
      headline: `${g.name} — ${g.place}`,
      subtitle: `${loan.phone}${loan.remark ? ` · ${loan.remark}` : ''}`,
      outstanding: loan.outstanding,
    })
    setAmount('')
    setRemark('')
    setError(null)
    setInfo(null)
  }

  function closePanel() {
    setPanel(null)
    setAmount('')
    setRemark('')
  }

  async function submitRepay(e: React.FormEvent) {
    e.preventDefault()
    if (!panel) return
    const n = parseFloat(amount)
    if (Number.isNaN(n) || n <= 0) {
      setError('Enter an amount greater than zero')
      return
    }
    if (panel.kind === 'loan' && n > panel.outstanding) {
      setError('Amount is more than due on this loan line')
      return
    }
    setSaving(true)
    setError(null)
    setInfo(null)
    try {
      if (panel.kind === 'loan') {
        await api(`/api/borrowers/${panel.borrowerId}/repayments`, {
          method: 'POST',
          body: JSON.stringify({ amount: n, remark: remark.trim() }),
        })
        setInfo('Repayment recorded.')
      } else {
        const res = await api<{
          remainingCash: number
          message: string
        }>('/api/borrowers/group-repay', {
          method: 'POST',
          body: JSON.stringify({
            place: panel.place,
            name: panel.name,
            amount: n,
            remark: remark.trim(),
          }),
        })
        setInfo(
          res.remainingCash > 0
            ? `${res.message} Leftover not applied: ${fmt(res.remainingCash)}`
            : res.message
        )
      }
      closePanel()
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save repayment')
    } finally {
      setSaving(false)
    }
  }

  const filteredGroups = useMemo(
    () => groups.filter((g) => groupMatchesQuery(g, searchQuery)),
    [groups, searchQuery]
  )

  const grandLoaned = filteredGroups.reduce((s, g) => s + g.totalLoaned, 0)
  const grandRepaid = filteredGroups.reduce((s, g) => s + g.totalRepaid, 0)
  const grandOut = filteredGroups.reduce((s, g) => s + g.outstanding, 0)

  const panelTitle =
    panel?.kind === 'waterfall'
      ? `Pay group — ${panel.name} (${panel.place})`
      : panel?.kind === 'loan'
        ? `Repay one loan`
        : ''

  const panelCap = panel?.kind === 'waterfall' ? panel.maxApply : panel?.kind === 'loan' ? panel.outstanding : 0

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900">Borrowers summary</h1>
          <p className="text-sm text-zinc-600">Totals by place + name — repay here or on Entries</p>
        </div>
        <div className="flex flex-col items-end gap-1 sm:flex-row sm:gap-4">
          <Link
            to="/borrowers/repayments"
            className="text-sm font-medium text-amber-800 hover:text-amber-900 hover:underline"
          >
            All repayments
          </Link>
          <Link
            to="/borrowers"
            className="text-sm font-medium text-sky-700 hover:text-sky-800 hover:underline"
          >
            Back to entries
          </Link>
        </div>
      </header>

      {panel && (
        <form
          onSubmit={submitRepay}
          className="space-y-3 rounded-xl border border-emerald-300 bg-gradient-to-b from-emerald-50 to-white p-4 shadow-md ring-1 ring-emerald-100"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-emerald-950">{panelTitle}</h2>
              {panel.kind === 'loan' && (
                <p className="mt-0.5 text-xs text-emerald-900/90">{panel.headline}</p>
              )}
              {panel.kind === 'loan' && (
                <p className="text-xs text-emerald-800/80">{panel.subtitle}</p>
              )}
              {panel.kind === 'waterfall' && (
                <p className="mt-1 text-xs text-emerald-800">
                  Applies across every loan line for this person, <strong>oldest loan first</strong>, until
                  your amount is used up.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={closePanel}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
            >
              Close
            </button>
          </div>
          <p className="text-xs text-emerald-900">
            Outstanding for this action: <span className="font-semibold tabular-nums">{fmt(panelCap)}</span>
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
                max={panel.kind === 'loan' ? panelCap : undefined}
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-h-11 rounded-lg border border-emerald-300 bg-white px-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="text-emerald-900">Remark (optional)</span>
              <input
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                className="min-h-11 rounded-lg border border-emerald-300 bg-white px-2"
                placeholder="Cash, UPI, note…"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 w-full rounded-lg bg-emerald-700 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {saving ? 'Saving…' : panel.kind === 'waterfall' ? 'Apply waterfall payment' : 'Record repayment'}
          </button>
        </form>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
      {info && !panel && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900" role="status">
          {info}
        </p>
      )}

      {loading ? (
        <p className="text-zinc-500">Loading…</p>
      ) : (
        <>
          {searchQuery.trim() && groups.length > 0 && (
            <p className="text-xs text-zinc-500">Totals apply to matching groups only.</p>
          )}
          <section className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Total lent</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-900">{fmt(grandLoaned)}</p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Total repaid</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-700">{fmt(grandRepaid)}</p>
            </div>
            <div className="col-span-2 rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-amber-900">Outstanding</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-950">{fmt(grandOut)}</p>
            </div>
          </section>

          {groups.length === 0 ? (
            <p className="text-center text-sm text-zinc-500">No borrower entries yet.</p>
          ) : (
            <section className="space-y-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-zinc-600">
                  Search by name, place, remark, phone, or amount
                </span>
                <input
                  type="search"
                  enterKeyHint="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter summary…"
                  className="min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2"
                />
              </label>
              {searchQuery.trim() && filteredGroups.length === 0 && (
                <p className="text-sm text-zinc-500">No groups match your search.</p>
              )}
              <h2 className="mb-2 text-sm font-medium text-zinc-800">By place and name</h2>
              <ul className="space-y-3">
                {filteredGroups.map((g) => (
                  <li
                    key={`${g.place}|${g.name}`}
                    className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm"
                  >
                    <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-medium text-zinc-900">
                          {g.name}
                          <span className="font-normal text-zinc-500"> · {g.place}</span>
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                          {g.loanEntryCount} loan line{g.loanEntryCount === 1 ? '' : 's'}
                        </p>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-xs sm:text-sm">
                          <div>
                            <p className="text-zinc-500">Lent</p>
                            <p className="font-medium tabular-nums text-zinc-900">{fmt(g.totalLoaned)}</p>
                          </div>
                          <div>
                            <p className="text-zinc-500">Repaid</p>
                            <p className="font-medium tabular-nums text-emerald-700">{fmt(g.totalRepaid)}</p>
                          </div>
                          <div>
                            <p className="text-zinc-500">Due</p>
                            <p className="font-medium tabular-nums text-amber-900">{fmt(g.outstanding)}</p>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={g.outstanding <= 0}
                        onClick={() => openWaterfall(g)}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                        title="Oldest loan first"
                      >
                        <span aria-hidden>⌁</span>
                        Pay group (FIFO)
                      </button>
                    </div>

                    <details className="group border-t border-zinc-100 bg-zinc-50/80">
                      <summary className="cursor-pointer list-none px-4 py-2 text-xs font-medium text-zinc-600 marker:content-none [&::-webkit-details-marker]:hidden">
                        <span className="inline-flex items-center gap-1">
                          <span className="text-zinc-400 transition group-open:rotate-90">▸</span>
                          Loan lines &amp; targeted repayments
                        </span>
                      </summary>
                      <ul className="divide-y divide-zinc-200 border-t border-zinc-100 bg-white">
                        {g.loans.map((loan) => (
                          <li key={loan.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 text-sm">
                              <p className="font-medium text-zinc-800">{loan.phone}</p>
                              {loan.remark && <p className="text-xs text-zinc-500">{loan.remark}</p>}
                              <p className="mt-1 text-xs tabular-nums text-zinc-600">
                                Loan {fmt(loan.amount)} · Repaid {fmt(loan.totalRepaid)} ·{' '}
                                <span className="font-medium text-amber-900">Due {fmt(loan.outstanding)}</span>
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={loan.outstanding <= 0}
                              onClick={() => openLoan(g, loan)}
                              className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-900 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Repay this loan
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}

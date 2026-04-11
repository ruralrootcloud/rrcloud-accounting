import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useNavigation } from '@react-navigation/native'
import { api, ApiError } from '../api/client'
import type { BorrowStackParamList } from '../navigation/AppNavigator'
import { colors, commonStyles } from '../theme'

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

function groupMatchesQuery(g: Group, raw: string): boolean {
  const q = raw.trim().toLowerCase()
  if (!q) return true
  if (g.place.toLowerCase().includes(q)) return true
  if (g.name.toLowerCase().includes(q)) return true
  if (
    amountDigitsMatch(g.totalLoaned, raw) ||
    amountDigitsMatch(g.totalRepaid, raw) ||
    amountDigitsMatch(g.outstanding, raw)
  ) {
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

function groupKey(g: Group) {
  return `${g.place}|${g.name}`
}

export function BorrowersDashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<BorrowStackParamList, 'BorrowersSummary'>>()
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [panel, setPanel] = useState<RepayPanel | null>(null)
  const [amount, setAmount] = useState('')
  const [remark, setRemark] = useState('')
  const [saving, setSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedKey, setExpandedKey] = useState<string | null>(null)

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

  async function submitRepay() {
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
        ? 'Repay one loan'
        : ''

  const panelCap =
    panel?.kind === 'waterfall' ? panel.maxApply : panel?.kind === 'loan' ? panel.outstanding : 0

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.scrollContent}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={commonStyles.title}>Borrowers summary</Text>
          <Text style={commonStyles.subtitle}>Totals by place + name — repay here or on Entries</Text>
        </View>
      </View>
      <View style={styles.links}>
        <Pressable onPress={() => navigation.navigate('Repayments')}>
          <Text style={styles.linkAmber}>All repayments</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('BorrowersHome')}>
          <Text style={styles.linkSky}>Back to entries</Text>
        </Pressable>
      </View>

      {panel ? (
        <View style={styles.panelBox}>
          <View style={styles.panelHeader}>
            <View style={styles.flex}>
              <Text style={styles.panelTitle}>{panelTitle}</Text>
              {panel.kind === 'loan' ? (
                <>
                  <Text style={styles.panelSub}>{panel.headline}</Text>
                  <Text style={styles.panelSub2}>{panel.subtitle}</Text>
                </>
              ) : null}
              {panel.kind === 'waterfall' ? (
                <Text style={styles.panelHint}>
                  Applies across every loan line for this person, oldest loan first, until your amount is
                  used up.
                </Text>
              ) : null}
            </View>
            <Pressable onPress={closePanel}>
              <Text style={styles.closeLink}>Close</Text>
            </Pressable>
          </View>
          <Text style={styles.capLine}>
            Outstanding for this action: <Text style={styles.capAmt}>{fmt(panelCap)}</Text>
          </Text>
          <Text style={commonStyles.label}>Amount</Text>
          <TextInput
            style={commonStyles.input}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <Text style={[commonStyles.label, styles.gap]}>Remark (optional)</Text>
          <TextInput
            style={commonStyles.input}
            value={remark}
            onChangeText={setRemark}
            placeholder="Cash, UPI, note…"
          />
          <Pressable
            style={[styles.btnEmerald, saving && styles.disabled]}
            onPress={() => void submitRepay()}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnEmeraldText}>
                {panel.kind === 'waterfall' ? 'Apply waterfall payment' : 'Record repayment'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {error ? (
        <View style={[commonStyles.errorBox, styles.gap]}>
          <Text style={commonStyles.errorText}>{error}</Text>
        </View>
      ) : null}
      {info && !panel ? (
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>{info}</Text>
        </View>
      ) : null}

      {loading ? (
        <Text style={styles.muted}>Loading…</Text>
      ) : (
        <>
          {searchQuery.trim() && groups.length > 0 ? (
            <Text style={styles.hintXs}>Totals apply to matching groups only.</Text>
          ) : null}
          <View style={styles.summaryGrid}>
            <View style={[commonStyles.card, styles.sumCell]}>
              <Text style={styles.statLabel}>TOTAL LENT</Text>
              <Text style={styles.sumVal}>{fmt(grandLoaned)}</Text>
            </View>
            <View style={[commonStyles.card, styles.sumCell]}>
              <Text style={styles.statLabel}>TOTAL REPAID</Text>
              <Text style={[styles.sumVal, styles.repaid]}>{fmt(grandRepaid)}</Text>
            </View>
            <View style={[styles.outCard, styles.sumWide]}>
              <Text style={styles.outLabel}>OUTSTANDING</Text>
              <Text style={styles.outVal}>{fmt(grandOut)}</Text>
            </View>
          </View>

          {groups.length === 0 ? (
            <Text style={styles.empty}>No borrower entries yet.</Text>
          ) : (
            <>
              <Text style={commonStyles.label}>Search by name, place, remark, phone, or amount</Text>
              <TextInput
                style={commonStyles.input}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Filter summary…"
              />
              {searchQuery.trim() && filteredGroups.length === 0 ? (
                <Text style={styles.muted}>No groups match your search.</Text>
              ) : null}
              <Text style={styles.sectionH}>By place and name</Text>
              {filteredGroups.map((g) => {
                const key = groupKey(g)
                const open = expandedKey === key
                return (
                  <View key={key} style={styles.groupCard}>
                    <View style={styles.groupTop}>
                      <View style={styles.flex}>
                        <Text style={styles.groupTitle}>
                          {g.name}
                          <Text style={styles.groupPlace}> · {g.place}</Text>
                        </Text>
                        <Text style={styles.groupMeta}>
                          {g.loanEntryCount} loan line{g.loanEntryCount === 1 ? '' : 's'}
                        </Text>
                        <View style={styles.triple}>
                          <View>
                            <Text style={styles.tripleL}>Lent</Text>
                            <Text style={styles.tripleV}>{fmt(g.totalLoaned)}</Text>
                          </View>
                          <View>
                            <Text style={styles.tripleL}>Repaid</Text>
                            <Text style={[styles.tripleV, styles.repaid]}>{fmt(g.totalRepaid)}</Text>
                          </View>
                          <View>
                            <Text style={styles.tripleL}>Due</Text>
                            <Text style={[styles.tripleV, styles.due]}>{fmt(g.outstanding)}</Text>
                          </View>
                        </View>
                      </View>
                      <Pressable
                        style={[styles.fifoBtn, g.outstanding <= 0 && styles.btnDisabled]}
                        onPress={() => openWaterfall(g)}
                        disabled={g.outstanding <= 0}
                      >
                        <Text style={styles.fifoBtnText}>Pay group (FIFO)</Text>
                      </Pressable>
                    </View>
                    <Pressable
                      style={styles.detailsToggle}
                      onPress={() => setExpandedKey(open ? null : key)}
                    >
                      <Text style={styles.detailsToggleText}>
                        {open ? '▼' : '▸'} Loan lines & targeted repayments
                      </Text>
                    </Pressable>
                    {open ? (
                      <View style={styles.loanList}>
                        {g.loans.map((loan) => (
                          <View key={loan.id} style={styles.loanRow}>
                            <View style={styles.flex}>
                              <Text style={styles.loanPhone}>{loan.phone}</Text>
                              {loan.remark ? <Text style={styles.loanRemark}>{loan.remark}</Text> : null}
                              <Text style={styles.loanNums}>
                                Loan {fmt(loan.amount)} · Repaid {fmt(loan.totalRepaid)} · Due{' '}
                                <Text style={styles.due}>{fmt(loan.outstanding)}</Text>
                              </Text>
                            </View>
                            <Pressable
                              style={[styles.repayLoanBtn, loan.outstanding <= 0 && styles.btnDisabled]}
                              onPress={() => openLoan(g, loan)}
                              disabled={loan.outstanding <= 0}
                            >
                              <Text style={styles.repayLoanBtnText}>Repay this loan</Text>
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                )
              })}
            </>
          )}
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  headerText: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 8, marginBottom: 8 },
  linkAmber: { fontSize: 14, fontWeight: '600', color: colors.amber800 },
  linkSky: { fontSize: 14, fontWeight: '600', color: colors.sky700 },
  panelBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#6ee7b7',
    backgroundColor: '#ecfdf5',
    padding: 16,
    marginBottom: 16,
  },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  flex: { flex: 1, minWidth: 0 },
  panelTitle: { fontSize: 14, fontWeight: '600', color: '#022c22' },
  panelSub: { fontSize: 12, color: '#065f46', marginTop: 4 },
  panelSub2: { fontSize: 12, color: '#047857', marginTop: 2 },
  panelHint: { fontSize: 12, color: '#047857', marginTop: 8 },
  closeLink: { fontSize: 12, fontWeight: '600', color: '#065f46' },
  capLine: { fontSize: 12, color: '#065f46', marginTop: 12, marginBottom: 8 },
  capAmt: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  gap: { marginTop: 12 },
  btnEmerald: {
    marginTop: 16,
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: '#047857',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnEmeraldText: { color: '#fff', fontWeight: '600' },
  disabled: { opacity: 0.6 },
  infoBox: {
    backgroundColor: '#ecfdf5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  infoText: { fontSize: 14, color: '#065f46' },
  muted: { color: colors.zinc500, marginTop: 12 },
  hintXs: { fontSize: 12, color: colors.zinc500, marginBottom: 8 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  sumCell: { width: '47%', padding: 16 },
  sumWide: { width: '100%' },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.zinc500,
    letterSpacing: 0.5,
  },
  sumVal: { marginTop: 8, fontSize: 18, fontWeight: '600', color: colors.zinc900 },
  repaid: { color: colors.emerald700 },
  outCard: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.amber200,
    backgroundColor: colors.amber50,
    padding: 16,
  },
  outLabel: { fontSize: 11, fontWeight: '600', color: colors.amber900, letterSpacing: 0.5 },
  outVal: { marginTop: 8, fontSize: 24, fontWeight: '600', color: colors.amber950 },
  empty: { textAlign: 'center', color: colors.zinc500, marginTop: 16 },
  sectionH: { fontSize: 14, fontWeight: '500', color: colors.zinc800, marginTop: 16, marginBottom: 8 },
  groupCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.zinc200,
    backgroundColor: colors.white,
    marginBottom: 12,
    overflow: 'hidden',
  },
  groupTop: {
    flexDirection: 'column',
    gap: 12,
    padding: 16,
  },
  groupTitle: { fontWeight: '600', fontSize: 16, color: colors.zinc900 },
  groupPlace: { fontWeight: '400', color: colors.zinc500 },
  groupMeta: { fontSize: 12, color: colors.zinc500, marginTop: 4 },
  triple: { flexDirection: 'row', gap: 16, marginTop: 12 },
  tripleL: { fontSize: 12, color: colors.zinc500 },
  tripleV: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'], color: colors.zinc900 },
  due: { color: colors.amber900, fontWeight: '700' },
  fifoBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  fifoBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  btnDisabled: { opacity: 0.4 },
  detailsToggle: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: '#f4f4f5',
    backgroundColor: '#fafafa',
  },
  detailsToggleText: { fontSize: 12, fontWeight: '500', color: colors.zinc600 },
  loanList: { borderTopWidth: 1, borderColor: colors.zinc200 },
  loanRow: {
    flexDirection: 'column',
    gap: 8,
    padding: 16,
    borderBottomWidth: 1,
    borderColor: colors.zinc200,
    backgroundColor: colors.white,
  },
  loanPhone: { fontWeight: '600', color: colors.zinc800 },
  loanRemark: { fontSize: 12, color: colors.zinc500 },
  loanNums: { fontSize: 12, color: colors.zinc600 },
  repayLoanBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  repayLoanBtnText: { fontSize: 14, fontWeight: '600', color: '#065f46' },
})

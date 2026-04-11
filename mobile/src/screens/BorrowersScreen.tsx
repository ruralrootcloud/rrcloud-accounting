import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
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

export function BorrowersScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<BorrowStackParamList, 'BorrowersHome'>>()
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
      name,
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

  async function handleSubmit() {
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

  async function handleRepayment() {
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

  function remove(id: string) {
    Alert.alert('Remove borrower?', 'This removes the entry and its repayments.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setError(null)
          try {
            await api(`/api/borrowers/${id}`, { method: 'DELETE' })
            if (editingId === id) cancelEdit()
            if (repaymentFor?.id === id) cancelRepayment()
            await load()
          } catch (e) {
            setError(e instanceof ApiError ? e.message : 'Delete failed')
          }
        },
      },
    ])
  }

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.scrollContent}>
      <View style={styles.headerRow}>
        <View>
          <Text style={commonStyles.title}>Borrowers</Text>
          <Text style={commonStyles.subtitle}>Loans, repayments, and contact details</Text>
        </View>
      </View>
      <View style={styles.links}>
        <Pressable onPress={() => navigation.navigate('Repayments')}>
          <Text style={styles.linkAmber}>All repayments</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('BorrowersSummary')}>
          <Text style={styles.linkSky}>Summary by place & name</Text>
        </Pressable>
      </View>

      {repaymentFor ? (
        <View style={styles.repayBox}>
          <Text style={styles.repayTitle}>
            Record repayment — {repaymentFor.name} ({repaymentFor.place})
          </Text>
          <Text style={styles.repaySub}>
            Outstanding before this payment: {fmt(repaymentFor.outstanding)}
          </Text>
          <Text style={commonStyles.label}>Amount</Text>
          <TextInput
            style={commonStyles.input}
            keyboardType="decimal-pad"
            value={repayAmount}
            onChangeText={setRepayAmount}
          />
          <Text style={[commonStyles.label, styles.gap]}>Remark (optional)</Text>
          <TextInput
            style={commonStyles.input}
            value={repayRemark}
            onChangeText={setRepayRemark}
            placeholder="e.g. Cash, UPI ref"
          />
          <View style={styles.row}>
            <Pressable
              style={[styles.btnEmerald, styles.flex]}
              onPress={() => void handleRepayment()}
              disabled={repaySaving}
            >
              <Text style={styles.btnEmeraldText}>{repaySaving ? 'Saving…' : 'Save repayment'}</Text>
            </Pressable>
            <Pressable style={styles.btnGhostEmerald} onPress={cancelRepayment}>
              <Text style={styles.btnGhostEmeraldText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={[commonStyles.card, styles.form]}>
        <Text style={styles.formTitle}>{editingId ? 'Edit entry' : 'Add entry'}</Text>
        <Text style={styles.hintSm}>Suggestions — places: {placeOptions.slice(0, 3).join(', ')}
          {placeOptions.length ? '…' : ''}</Text>
        <Text style={commonStyles.label}>Place</Text>
        <TextInput
          style={commonStyles.input}
          value={form.place}
          onChangeText={(v) => setForm((f) => ({ ...f, place: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Name</Text>
        <TextInput
          style={commonStyles.input}
          value={form.name}
          onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
          onEndEditing={(e) => applyNameAutofill(e.nativeEvent.text)}
        />
        {nameOptions.length > 0 ? (
          <Text style={styles.hintSm}>Known names: {nameOptions.slice(0, 5).join(', ')}</Text>
        ) : null}
        <Text style={[commonStyles.label, styles.gap]}>Phone</Text>
        <TextInput
          style={commonStyles.input}
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
        />
        {phoneOptions.length > 0 ? (
          <Text style={styles.hintSm}>Known phones: {phoneOptions.slice(0, 3).join(', ')}</Text>
        ) : null}
        <Text style={[commonStyles.label, styles.gap]}>Amount (loan)</Text>
        <TextInput
          style={commonStyles.input}
          keyboardType="decimal-pad"
          value={form.amount}
          onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Remark</Text>
        <TextInput
          style={commonStyles.input}
          value={form.remark}
          onChangeText={(v) => setForm((f) => ({ ...f, remark: v }))}
          placeholder="Purpose or notes"
        />
        <View style={styles.row}>
          <Pressable
            style={[commonStyles.btnPrimary, styles.flex, saving && styles.disabled]}
            onPress={() => void handleSubmit()}
            disabled={saving}
          >
            <Text style={commonStyles.btnPrimaryText}>{saving ? 'Saving…' : editingId ? 'Update' : 'Add'}</Text>
          </Pressable>
          {editingId ? (
            <Pressable style={styles.cancelBtn} onPress={cancelEdit}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {error ? (
        <View style={[commonStyles.errorBox, styles.gap]}>
          <Text style={commonStyles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <Text style={styles.muted}>Loading…</Text>
      ) : (
        <>
          <Text style={commonStyles.label}>Search by name, place, remark, or amount</Text>
          <TextInput
            style={commonStyles.input}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Filter list…"
          />
          {searchQuery.trim() && filteredList.length === 0 && list.length > 0 ? (
            <Text style={styles.muted}>No entries match your search.</Text>
          ) : null}
          {list.length === 0 ? (
            <Text style={styles.empty}>No borrowers yet.</Text>
          ) : (
            filteredList.map((b) => {
              const isNew = highlightedId !== null && String(b.id) === highlightedId
              return (
                <View
                  key={b.id}
                  style={[styles.listItem, isNew && styles.listItemHighlight]}
                >
                  <View style={styles.listMain}>
                    <Text style={styles.listTitle}>{b.name}</Text>
                    <Text style={styles.listSub}>
                      {b.place} · {b.phone}
                    </Text>
                    {b.remark ? <Text style={styles.remark}>{b.remark}</Text> : null}
                    <Text style={styles.nums}>
                      Loan {fmt(b.amount)} · Repaid {fmt(b.totalRepaid)} · Due {fmt(b.outstanding)}
                    </Text>
                    <Text style={styles.updated}>
                      Updated {new Date(b.updatedAt).toLocaleString()}
                    </Text>
                  </View>
                  <View style={styles.listActions}>
                    <Pressable
                      onPress={() => {
                        setRepaymentFor(b)
                        setRepayAmount('')
                        setRepayRemark('')
                        setError(null)
                      }}
                    >
                      <Text style={styles.emeraldLink}>Repay</Text>
                    </Pressable>
                    <Pressable onPress={() => startEdit(b)}>
                      <Text style={styles.skyLink}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => remove(b.id)}>
                      <Text style={styles.danger}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              )
            })
          )}
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 8, marginBottom: 8 },
  linkAmber: { fontSize: 14, fontWeight: '600', color: colors.amber800 },
  linkSky: { fontSize: 14, fontWeight: '600', color: colors.sky700 },
  repayBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    backgroundColor: '#ecfdf5',
    padding: 16,
    marginBottom: 16,
  },
  repayTitle: { fontSize: 14, fontWeight: '600', color: '#022c22' },
  repaySub: { fontSize: 12, color: '#065f46', marginTop: 4 },
  gap: { marginTop: 12 },
  row: { flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' },
  flex: { flex: 1 },
  btnEmerald: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: '#047857',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnEmeraldText: { color: '#fff', fontWeight: '600' },
  btnGhostEmerald: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#34d399',
    backgroundColor: colors.white,
    justifyContent: 'center',
  },
  btnGhostEmeraldText: { fontWeight: '600', color: '#022c22' },
  form: { marginTop: 8 },
  formTitle: { fontSize: 14, fontWeight: '500', color: colors.zinc800, marginBottom: 8 },
  hintSm: { fontSize: 11, color: colors.zinc500, marginBottom: 8 },
  cancelBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.zinc300,
    borderRadius: 8,
  },
  cancelText: { fontWeight: '600', color: colors.zinc800 },
  disabled: { opacity: 0.6 },
  muted: { color: colors.zinc500, marginTop: 12 },
  empty: { textAlign: 'center', padding: 24, color: colors.zinc500 },
  listItem: {
    padding: 16,
    marginBottom: 8,
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.zinc200,
  },
  listItemHighlight: {
    backgroundColor: colors.amber50,
    borderColor: colors.amber200,
  },
  listMain: { marginBottom: 8 },
  listTitle: { fontWeight: '600', fontSize: 16, color: colors.zinc900 },
  listSub: { fontSize: 14, color: colors.zinc600, marginTop: 4 },
  remark: { fontSize: 12, color: colors.zinc500, marginTop: 4 },
  nums: { fontSize: 12, color: colors.zinc700, marginTop: 8 },
  updated: { fontSize: 12, color: colors.zinc500, marginTop: 4 },
  listActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  emeraldLink: { fontSize: 14, fontWeight: '600', color: '#047857' },
  skyLink: { fontSize: 14, color: colors.sky700 },
  danger: { fontSize: 14, color: '#b91c1c' },
})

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

export function RepaymentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<BorrowStackParamList, 'Repayments'>>()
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

  async function handleSaveEdit() {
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
    <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.scrollContent}>
      <View style={styles.headerRow}>
        <View>
          <Text style={commonStyles.title}>All repayments</Text>
          <Text style={commonStyles.subtitle}>Every payment recorded across loan lines</Text>
        </View>
        <Pressable onPress={() => navigation.navigate('BorrowersHome')}>
          <Text style={styles.backLink}>Back to entries</Text>
        </Pressable>
      </View>

      {editing ? (
        <View style={styles.editBox}>
          <Text style={styles.editTitle}>Edit repayment</Text>
          <Text style={styles.editMeta}>
            {editing.name} · {editing.place}
          </Text>
          <Text style={styles.editMeta2}>Recorded {new Date(editing.createdAt).toLocaleString()}</Text>
          <Text style={commonStyles.label}>Amount</Text>
          <TextInput
            style={commonStyles.input}
            keyboardType="decimal-pad"
            value={editAmount}
            onChangeText={setEditAmount}
          />
          <Text style={[commonStyles.label, styles.gap]}>Remark</Text>
          <TextInput
            style={commonStyles.input}
            value={editRemark}
            onChangeText={setEditRemark}
            placeholder="Optional"
          />
          <View style={styles.row}>
            <Pressable
              style={[styles.btnAmber, styles.flex, saving && styles.disabled]}
              onPress={() => void handleSaveEdit()}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnAmberText}>Save changes</Text>
              )}
            </Pressable>
            <Pressable style={styles.btnGhostAmber} onPress={cancelEdit}>
              <Text style={styles.btnGhostAmberText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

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
            placeholder="Filter repayments…"
          />
          {rows.length > 0 ? (
            <Text style={styles.totalLine}>
              {searchQuery.trim() ? 'Total (matching): ' : 'Total in list: '}
              <Text style={styles.totalAmt}>{fmt(total)}</Text>
            </Text>
          ) : null}
          {searchQuery.trim() && filteredRows.length === 0 && rows.length > 0 ? (
            <Text style={styles.muted}>No repayments match your search.</Text>
          ) : null}
          {rows.length === 0 ? (
            <Text style={styles.empty}>No repayments yet.</Text>
          ) : (
            filteredRows.map((r) => (
              <View key={r.id} style={styles.listItem}>
                <View style={styles.listMain}>
                  <Text style={styles.listTitle}>
                    {r.name}
                    <Text style={styles.place}> · {r.place}</Text>
                  </Text>
                  <Text style={styles.amt}>{fmt(r.amount)}</Text>
                  {r.remark ? <Text style={styles.remark}>{r.remark}</Text> : null}
                  <Text style={styles.date}>{new Date(r.createdAt).toLocaleString()}</Text>
                </View>
                <Pressable
                  style={[styles.editBtn, !!editing && styles.editBtnDisabled]}
                  onPress={() => startEdit(r)}
                  disabled={!!editing}
                >
                  <Text style={styles.editBtnText}>Edit</Text>
                </Pressable>
              </View>
            ))
          )}
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  backLink: { fontSize: 14, fontWeight: '600', color: colors.sky700 },
  editBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.amber200,
    backgroundColor: '#fffbeb',
    padding: 16,
    marginBottom: 16,
  },
  editTitle: { fontSize: 14, fontWeight: '600', color: '#431407' },
  editMeta: { fontSize: 12, color: '#78350f', marginTop: 4 },
  editMeta2: { fontSize: 12, color: colors.zinc600, marginTop: 4 },
  gap: { marginTop: 12 },
  row: { flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' },
  flex: { flex: 1 },
  btnAmber: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: '#92400e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnAmberText: { color: '#fff', fontWeight: '600' },
  btnGhostAmber: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amber200,
    backgroundColor: colors.white,
    justifyContent: 'center',
  },
  btnGhostAmberText: { fontWeight: '600', color: '#431407' },
  disabled: { opacity: 0.6 },
  muted: { color: colors.zinc500, marginTop: 12 },
  totalLine: { fontSize: 14, color: colors.zinc700, marginTop: 12 },
  totalAmt: { fontWeight: '600', color: colors.emerald700 },
  empty: { textAlign: 'center', padding: 24, color: colors.zinc500 },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
    marginBottom: 8,
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.zinc200,
  },
  listMain: { flex: 1, minWidth: 0 },
  listTitle: { fontWeight: '600', color: colors.zinc900 },
  place: { fontWeight: '400', color: colors.zinc500 },
  amt: { fontSize: 14, fontVariant: ['tabular-nums'], color: colors.emerald700, marginTop: 4 },
  remark: { fontSize: 12, color: colors.zinc600, marginTop: 4 },
  date: { fontSize: 12, color: colors.zinc500, marginTop: 8 },
  editBtn: {
    borderWidth: 1,
    borderColor: colors.amber200,
    backgroundColor: '#fffbeb',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  editBtnDisabled: { opacity: 0.5 },
  editBtnText: { fontSize: 14, fontWeight: '600', color: '#431407' },
})

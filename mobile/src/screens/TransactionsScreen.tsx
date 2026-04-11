import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { api, ApiError } from '../api/client'
import { colors, commonStyles } from '../theme'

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

const emptyForm = () => ({
  date: new Date().toISOString().slice(0, 10),
  description: '',
  amount: '',
  type: 'credit' as 'debit' | 'credit',
  category: '',
})

export function TransactionsScreen() {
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
    setForm(emptyForm())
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

  function remove(id: string) {
    Alert.alert('Delete transaction?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setError(null)
          try {
            await api(`/api/transactions/${id}`, { method: 'DELETE' })
            if (editingId === id) cancelEdit()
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
      <Text style={commonStyles.title}>Transactions</Text>
      <Text style={commonStyles.subtitle}>Income (credit) and expenses (debit)</Text>

      <View style={[commonStyles.card, styles.form]}>
        <Text style={styles.formTitle}>{editingId ? 'Edit entry' : 'New entry'}</Text>
        <Text style={commonStyles.label}>Date</Text>
        <TextInput
          style={commonStyles.input}
          placeholder="YYYY-MM-DD"
          value={form.date}
          onChangeText={(v) => setForm((f) => ({ ...f, date: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Type</Text>
        <View style={styles.pickerWrap}>
          <Picker
            selectedValue={form.type}
            onValueChange={(v) => setForm((f) => ({ ...f, type: v as 'debit' | 'credit' }))}
          >
            <Picker.Item label="Credit (income)" value="credit" />
            <Picker.Item label="Debit (expense)" value="debit" />
          </Picker>
        </View>
        <Text style={[commonStyles.label, styles.gap]}>Description</Text>
        <TextInput
          style={commonStyles.input}
          value={form.description}
          onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Amount</Text>
        <TextInput
          style={commonStyles.input}
          keyboardType="decimal-pad"
          value={form.amount}
          onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Category</Text>
        <TextInput
          style={commonStyles.input}
          value={form.category}
          onChangeText={(v) => setForm((f) => ({ ...f, category: v }))}
        />
        <View style={styles.row}>
          <Pressable
            style={[commonStyles.btnPrimary, styles.flex, saving && styles.disabled]}
            onPress={() => void handleSubmit()}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={commonStyles.btnPrimaryText}>{editingId ? 'Update' : 'Add'}</Text>
            )}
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
      ) : list.length === 0 ? (
        <Text style={styles.empty}>No transactions yet.</Text>
      ) : (
        list.map((t) => (
          <View key={t.id} style={styles.listItem}>
            <View style={styles.listMain}>
              <Text style={styles.listTitle}>{t.description}</Text>
              <Text style={styles.listMeta}>
                {t.date.slice(0, 10)} · {t.category} ·{' '}
                <Text style={t.type === 'credit' ? styles.credit : styles.debit}>{t.type}</Text>
              </Text>
            </View>
            <View style={styles.listActions}>
              <Text style={styles.amount}>
                {t.amount.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
              <Pressable onPress={() => startEdit(t)}>
                <Text style={styles.link}>Edit</Text>
              </Pressable>
              <Pressable onPress={() => remove(t.id)}>
                <Text style={styles.danger}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  form: { marginTop: 16 },
  formTitle: { fontSize: 14, fontWeight: '500', color: colors.zinc800, marginBottom: 12 },
  gap: { marginTop: 12 },
  pickerWrap: {
    borderWidth: 1,
    borderColor: colors.zinc300,
    borderRadius: 8,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' },
  flex: { flex: 1 },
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
  muted: { color: colors.zinc500, marginTop: 16 },
  empty: { textAlign: 'center', padding: 32, color: colors.zinc500 },
  listItem: {
    flexDirection: 'column',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: colors.zinc200,
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  listMain: { flex: 1 },
  listTitle: { fontWeight: '600', color: colors.zinc900 },
  listMeta: { fontSize: 12, color: colors.zinc500, marginTop: 4 },
  credit: { color: colors.emerald700 },
  debit: { color: colors.rose700 },
  listActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  amount: { fontSize: 16, fontWeight: '600', color: colors.zinc900 },
  link: { color: colors.sky700, fontSize: 14 },
  danger: { color: '#b91c1c', fontSize: 14 },
})

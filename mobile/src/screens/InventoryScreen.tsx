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
import { api, ApiError } from '../api/client'
import { colors, commonStyles } from '../theme'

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

export function InventoryScreen() {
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

  async function handleSubmit() {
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

  function remove(id: string) {
    Alert.alert('Remove item?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setError(null)
          try {
            await api(`/api/inventory/${id}`, { method: 'DELETE' })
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
      <Text style={commonStyles.title}>Inventory</Text>
      <Text style={commonStyles.subtitle}>Items on hand</Text>

      <View style={[commonStyles.card, styles.form]}>
        <Text style={styles.formTitle}>{editingId ? 'Edit item' : 'Add item'}</Text>
        <Text style={commonStyles.label}>Item name</Text>
        <TextInput
          style={commonStyles.input}
          value={form.itemName}
          onChangeText={(v) => setForm((f) => ({ ...f, itemName: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Quantity</Text>
        <TextInput
          style={commonStyles.input}
          keyboardType="decimal-pad"
          value={form.quantity}
          onChangeText={(v) => setForm((f) => ({ ...f, quantity: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Unit price</Text>
        <TextInput
          style={commonStyles.input}
          keyboardType="decimal-pad"
          value={form.price}
          onChangeText={(v) => setForm((f) => ({ ...f, price: v }))}
        />
        <Text style={[commonStyles.label, styles.gap]}>Supplier</Text>
        <TextInput
          style={commonStyles.input}
          value={form.supplier}
          onChangeText={(v) => setForm((f) => ({ ...f, supplier: v }))}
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
        <Text style={styles.empty}>No items yet.</Text>
      ) : (
        list.map((i) => (
          <View key={i.id} style={styles.listItem}>
            <View style={styles.listMain}>
              <Text style={styles.listTitle}>{i.itemName}</Text>
              <Text style={styles.listMeta}>
                {i.supplier || '—'} · Updated {new Date(i.updatedAt).toLocaleString()}
              </Text>
            </View>
            <View style={styles.listActions}>
              <Text style={styles.metaSm}>
                Qty <Text style={styles.strong}>{i.quantity}</Text>
              </Text>
              <Text style={styles.metaSm}>
                @{' '}
                {i.price.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
              <Pressable onPress={() => startEdit(i)}>
                <Text style={styles.link}>Edit</Text>
              </Pressable>
              <Pressable onPress={() => remove(i.id)}>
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
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.zinc200,
  },
  listMain: { marginBottom: 8 },
  listTitle: { fontWeight: '600', color: colors.zinc900 },
  listMeta: { fontSize: 12, color: colors.zinc500, marginTop: 4 },
  listActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  metaSm: { fontSize: 14, color: colors.zinc600 },
  strong: { fontWeight: '700', color: colors.zinc900 },
  link: { color: colors.sky700, fontSize: 14 },
  danger: { color: '#b91c1c', fontSize: 14 },
})

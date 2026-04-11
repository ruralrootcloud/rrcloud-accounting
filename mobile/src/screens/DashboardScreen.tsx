import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import { useNavigation } from '@react-navigation/native'
import { api, ApiError } from '../api/client'
import type { MainTabParamList } from '../navigation/AppNavigator'
import { colors, commonStyles } from '../theme'

type Summary = {
  incomeTotal: number
  expenseTotal: number
  net: number
  inventoryCount: number
  lowStockThreshold: number
  lowStockCount: number
  lowStockItems: {
    id: string
    itemName: string
    quantity: number
    price: number
    supplier: string
  }[]
}

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function DashboardScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>()
  const [data, setData] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const s = await api<Summary>('/api/dashboard/summary')
        if (!cancelled) setData(s)
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : 'Failed to load summary')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.scrollContent}>
      <Text style={commonStyles.title}>Dashboard</Text>
      <Text style={commonStyles.subtitle}>Today&apos;s snapshot</Text>

      {error ? (
        <View style={[commonStyles.errorBox, styles.gap]}>
          <Text style={commonStyles.errorText}>{error}</Text>
        </View>
      ) : null}

      {!data && !error ? <Text style={styles.muted}>Loading…</Text> : null}

      {data ? (
        <>
          <View style={styles.grid}>
            <View style={[commonStyles.card, styles.cell]}>
              <Text style={styles.statLabel}>INCOME</Text>
              <Text style={[styles.statValue, styles.income]}>{fmt(data.incomeTotal)}</Text>
            </View>
            <View style={[commonStyles.card, styles.cell]}>
              <Text style={styles.statLabel}>EXPENSES</Text>
              <Text style={[styles.statValue, styles.expense]}>{fmt(data.expenseTotal)}</Text>
            </View>
            <View style={[styles.netCard, styles.wide]}>
              <Text style={styles.netLabel}>NET</Text>
              <Text style={styles.netValue}>{fmt(data.net)}</Text>
            </View>
            <View style={[commonStyles.card, styles.wide]}>
              <Text style={styles.statLabel}>INVENTORY</Text>
              <Text style={styles.statValue}>{data.inventoryCount} items</Text>
              {data.lowStockCount > 0 ? (
                <Text style={styles.warn}>
                  {data.lowStockCount} at or below threshold ({data.lowStockThreshold})
                </Text>
              ) : null}
            </View>
          </View>

          {data.lowStockItems.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Low stock</Text>
              <View style={styles.list}>
                {data.lowStockItems.map((i) => (
                  <View key={i.id} style={styles.listRow}>
                    <Text style={styles.listName}>{i.itemName}</Text>
                    <Text style={styles.listMeta}>Qty {i.quantity}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              style={[styles.btnDark, styles.flex]}
              onPress={() => navigation.navigate('Transactions')}
            >
              <Text style={styles.btnDarkText}>Add transaction</Text>
            </Pressable>
            <Pressable
              style={[styles.btnOutline, styles.flex]}
              onPress={() => navigation.navigate('Inventory')}
            >
              <Text style={styles.btnOutlineText}>Manage stock</Text>
            </Pressable>
          </View>
          <Pressable
            style={styles.btnSky}
            onPress={() =>
              navigation.navigate('BorrowStack', {
                screen: 'BorrowersSummary',
              })
            }
          >
            <Text style={styles.btnSkyText}>Borrowers summary (by place & name)</Text>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  gap: { marginTop: 16 },
  muted: { color: colors.zinc500, marginTop: 16 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  cell: { width: '47%', padding: 16 },
  wide: { width: '100%', padding: 16 },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.zinc500,
    letterSpacing: 0.5,
  },
  statValue: { marginTop: 8, fontSize: 18, fontWeight: '600', color: colors.zinc900 },
  income: { color: colors.emerald700 },
  expense: { color: colors.rose700 },
  netCard: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.sky200,
    backgroundColor: colors.sky50,
    padding: 16,
  },
  netLabel: { fontSize: 11, fontWeight: '600', color: colors.sky800, letterSpacing: 0.5 },
  netValue: { marginTop: 8, fontSize: 24, fontWeight: '600', color: colors.sky900 },
  warn: { marginTop: 8, fontSize: 14, color: colors.amber800 },
  section: { marginTop: 24 },
  sectionTitle: { fontSize: 14, fontWeight: '500', color: colors.zinc800, marginBottom: 8 },
  list: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.zinc200,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.zinc200,
  },
  listName: { fontWeight: '500', color: colors.zinc900 },
  listMeta: { color: colors.zinc600 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 24 },
  flex: { flex: 1 },
  btnDark: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: colors.zinc900,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDarkText: { color: colors.white, fontWeight: '600', fontSize: 14 },
  btnOutline: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.zinc300,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutlineText: { color: colors.zinc900, fontWeight: '600', fontSize: 14 },
  btnSky: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.sky200,
    backgroundColor: colors.sky50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  btnSkyText: { color: colors.sky900, fontWeight: '600', fontSize: 14, textAlign: 'center' },
})

import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useAuth } from '../context/AuthContext'
import { colors, commonStyles } from '../theme'

export function AccountScreen() {
  const { user, logout } = useAuth()

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.scrollContent}>
      <Text style={commonStyles.title}>Account</Text>
      <Text style={commonStyles.subtitle}>Signed in as {user?.email}</Text>

      <View style={[commonStyles.card, styles.card]}>
        <View style={styles.row}>
          <Text style={styles.dt}>Name</Text>
          <Text style={styles.dd}>{user?.name}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.dt}>Role</Text>
          <Text style={styles.dd}>{user?.role}</Text>
        </View>
      </View>

      <Pressable style={styles.signOut} onPress={() => void logout()}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  card: { marginTop: 24 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 8,
  },
  dt: { fontSize: 14, color: colors.zinc500 },
  dd: { fontSize: 14, fontWeight: '500', color: colors.zinc900, textTransform: 'capitalize' },
  signOut: {
    marginTop: 24,
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: colors.red50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: { fontSize: 16, fontWeight: '600', color: colors.red900 },
})

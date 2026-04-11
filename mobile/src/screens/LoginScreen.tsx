import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useNavigation } from '@react-navigation/native'
import { ApiError } from '../api/client'
import type { AuthStackParamList } from '../navigation/AppNavigator'
import { useAuth } from '../context/AuthContext'
import { colors, commonStyles } from '../theme'

export function LoginScreen() {
  const { login } = useAuth()
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList, 'Login'>>()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit() {
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter email and password')
      return
    }
    setPending(true)
    try {
      await login(email.trim(), password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in')
    } finally {
      setPending(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.outer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>RRCloud</Text>
        <Text style={commonStyles.subtitle}>Sign in to your workspace</Text>

        <View style={styles.form}>
          <Text style={commonStyles.label}>Email</Text>
          <TextInput
            style={commonStyles.input}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <Text style={[commonStyles.label, styles.gap]}>Password</Text>
          <TextInput
            style={commonStyles.input}
            secureTextEntry
            autoComplete="password"
            value={password}
            onChangeText={setPassword}
          />
          {error ? (
            <View style={[commonStyles.errorBox, styles.gap]}>
              <Text style={commonStyles.errorText}>{error}</Text>
            </View>
          ) : null}
          <Pressable
            style={[commonStyles.btnPrimary, styles.gap, pending && styles.disabled]}
            onPress={handleSubmit}
            disabled={pending}
          >
            {pending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={commonStyles.btnPrimaryText}>Sign in</Text>
            )}
          </Pressable>
        </View>

        <Pressable onPress={() => navigation.navigate('Register')} style={styles.linkWrap}>
          <Text style={styles.linkMuted}>
            No account? <Text style={styles.link}>Create one</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 24, paddingTop: 48 },
  brand: { fontSize: 24, fontWeight: '600', color: colors.zinc900 },
  form: { marginTop: 32 },
  gap: { marginTop: 16 },
  disabled: { opacity: 0.6 },
  linkWrap: { marginTop: 24, alignItems: 'center' },
  linkMuted: { fontSize: 14, color: colors.zinc600 },
  link: { fontWeight: '600', color: colors.sky700 },
})

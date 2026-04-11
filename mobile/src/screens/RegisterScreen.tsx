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

export function RegisterScreen() {
  const { register } = useAuth()
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList, 'Register'>>()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit() {
    setError(null)
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    setPending(true)
    try {
      await register(name.trim(), email.trim(), password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not register')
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
        <Text style={styles.title}>Create account</Text>
        <Text style={commonStyles.subtitle}>Start tracking books and stock</Text>

        <View style={styles.form}>
          <Text style={commonStyles.label}>Name</Text>
          <TextInput
            style={commonStyles.input}
            autoComplete="name"
            value={name}
            onChangeText={setName}
          />
          <Text style={[commonStyles.label, styles.gap]}>Email</Text>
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
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
          />
          <Text style={styles.hint}>At least 6 characters</Text>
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
              <Text style={commonStyles.btnPrimaryText}>Create account</Text>
            )}
          </Pressable>
        </View>

        <Pressable onPress={() => navigation.navigate('Login')} style={styles.linkWrap}>
          <Text style={styles.linkMuted}>
            Already have an account? <Text style={styles.link}>Sign in</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 24, paddingTop: 48 },
  title: { fontSize: 24, fontWeight: '600', color: colors.zinc900 },
  form: { marginTop: 32 },
  gap: { marginTop: 16 },
  hint: { fontSize: 12, color: colors.zinc500, marginTop: 4 },
  disabled: { opacity: 0.6 },
  linkWrap: { marginTop: 24, alignItems: 'center' },
  linkMuted: { fontSize: 14, color: colors.zinc600 },
  link: { fontWeight: '600', color: colors.sky700 },
})

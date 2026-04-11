import { StyleSheet } from 'react-native'

export const colors = {
  bg: '#fafafa',
  white: '#ffffff',
  zinc500: '#71717a',
  zinc600: '#52525b',
  zinc700: '#3f3f46',
  zinc800: '#27272a',
  zinc900: '#18181b',
  zinc200: '#e4e4e7',
  zinc300: '#d4d4d8',
  sky600: '#0284c7',
  sky700: '#0369a1',
  sky50: '#f0f9ff',
  sky200: '#bae6fd',
  sky800: '#075985',
  sky900: '#0c4a6e',
  red50: '#fef2f2',
  red800: '#991b1b',
  red900: '#7f1d1d',
  emerald700: '#047857',
  rose700: '#be123c',
  amber50: '#fffbeb',
  amber800: '#92400e',
  amber900: '#78350f',
  amber950: '#451a03',
  amber200: '#fde68a',
}

export const commonStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 120,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.zinc900,
  },
  subtitle: {
    fontSize: 14,
    color: colors.zinc600,
    marginTop: 4,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.zinc200,
    padding: 16,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.zinc300,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    backgroundColor: colors.white,
    color: colors.zinc900,
  },
  label: {
    fontSize: 14,
    color: colors.zinc600,
    marginBottom: 4,
  },
  btnPrimary: {
    minHeight: 44,
    backgroundColor: colors.sky600,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnPrimaryText: {
    color: colors.white,
    fontWeight: '600',
    fontSize: 16,
  },
  errorBox: {
    backgroundColor: colors.red50,
    padding: 12,
    borderRadius: 8,
  },
  errorText: {
    color: colors.red800,
    fontSize: 14,
  },
})

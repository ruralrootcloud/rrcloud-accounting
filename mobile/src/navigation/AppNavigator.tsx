import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { NavigationContainer, DefaultTheme, type NavigatorScreenParams } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { Text } from 'react-native'
import { useAuth } from '../context/AuthContext'
import { AccountScreen } from '../screens/AccountScreen'
import { BorrowersDashboardScreen } from '../screens/BorrowersDashboardScreen'
import { BorrowersScreen } from '../screens/BorrowersScreen'
import { DashboardScreen } from '../screens/DashboardScreen'
import { InventoryScreen } from '../screens/InventoryScreen'
import { LoginScreen } from '../screens/LoginScreen'
import { RegisterScreen } from '../screens/RegisterScreen'
import { RepaymentsScreen } from '../screens/RepaymentsScreen'
import { TransactionsScreen } from '../screens/TransactionsScreen'
import { colors } from '../theme'

export type AuthStackParamList = {
  Login: undefined
  Register: undefined
}

export type BorrowStackParamList = {
  BorrowersHome: undefined
  Repayments: undefined
  BorrowersSummary: undefined
}

export type MainTabParamList = {
  Dashboard: undefined
  Transactions: undefined
  Inventory: undefined
  BorrowStack: NavigatorScreenParams<BorrowStackParamList> | undefined
  Account: undefined
}

const AuthStack = createNativeStackNavigator<AuthStackParamList>()
const BorrowStack = createNativeStackNavigator<BorrowStackParamList>()
const MainTabs = createBottomTabNavigator<MainTabParamList>()

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.bg,
    card: colors.white,
    text: colors.zinc900,
    border: colors.zinc200,
    primary: colors.sky600,
  },
}

function BorrowStackNavigator() {
  return (
    <BorrowStack.Navigator
      screenOptions={{
        headerTintColor: colors.sky700,
        headerTitleStyle: { color: colors.zinc900 },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.white },
      }}
    >
      <BorrowStack.Screen
        name="BorrowersHome"
        component={BorrowersScreen}
        options={{ title: 'Borrowers' }}
      />
      <BorrowStack.Screen name="Repayments" component={RepaymentsScreen} options={{ title: 'All repayments' }} />
      <BorrowStack.Screen
        name="BorrowersSummary"
        component={BorrowersDashboardScreen}
        options={{ title: 'Borrowers summary' }}
      />
    </BorrowStack.Navigator>
  )
}

function MainTabNavigator() {
  return (
    <MainTabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.sky600,
        tabBarInactiveTintColor: colors.zinc500,
        tabBarStyle: {
          borderTopColor: colors.zinc200,
          paddingBottom: 4,
          paddingTop: 4,
          height: 56,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}
    >
      <MainTabs.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>◎</Text>,
        }}
      />
      <MainTabs.Screen
        name="Transactions"
        component={TransactionsScreen}
        options={{
          tabBarLabel: 'Ledger',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>≡</Text>,
        }}
      />
      <MainTabs.Screen
        name="Inventory"
        component={InventoryScreen}
        options={{
          tabBarLabel: 'Stock',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>▤</Text>,
        }}
      />
      <MainTabs.Screen
        name="BorrowStack"
        component={BorrowStackNavigator}
        options={{
          tabBarLabel: 'Borrow',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>◇</Text>,
        }}
      />
      <MainTabs.Screen
        name="Account"
        component={AccountScreen}
        options={{
          tabBarLabel: 'Account',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>◉</Text>,
        }}
      />
    </MainTabs.Navigator>
  )
}

function AuthNavigator() {
  return (
    <AuthStack.Navigator
      screenOptions={{
        headerTintColor: colors.sky700,
        headerTitleStyle: { color: colors.zinc900 },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.white },
      }}
    >
      <AuthStack.Screen name="Login" component={LoginScreen} options={{ title: 'Sign in' }} />
      <AuthStack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
    </AuthStack.Navigator>
  )
}

export function AppNavigator() {
  const { token, ready } = useAuth()

  if (!ready) {
    return null
  }

  return (
    <NavigationContainer theme={navTheme}>
      {token ? <MainTabNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  )
}

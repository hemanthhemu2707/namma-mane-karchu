import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

const API_BASE = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

type Expense = { id: number; name: string; date: string; price: string | number; userName?: string; categoryName?: string };
type Metrics = { familyName?: string; familySpentThisMonth?: number; personalSpentThisMonth?: number; personalNetBalance?: number; familyMembersCount?: number };

async function apiRequest<T>(path: string, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
  return data;
}

const money = (value: unknown) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function App() {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async (activeToken: string) => {
    const [metricData, expenseData] = await Promise.all([
      apiRequest<{ metrics: Metrics }>('/expenses/metrics', activeToken),
      apiRequest<{ expenses: Expense[] }>('/expenses?limit=20', activeToken)
    ]);
    setMetrics(metricData.metrics);
    setExpenses(expenseData.expenses || []);
  }, []);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    loadDashboard(token).catch(err => {
      setError(err.message || 'Unable to load your household data.');
      if (String(err.message).toLowerCase().includes('token') || String(err.message).toLowerCase().includes('account')) setToken('');
    }).finally(() => setLoading(false));
  }, [token, loadDashboard]);

  const signIn = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await apiRequest<{ token: string }>('/auth/login', undefined, { userNameOrEmail: email.trim(), password });
      setToken(result.token);
      setPassword('');
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    if (!token) return;
    setRefreshing(true);
    try { await loadDashboard(token); }
    catch (err: any) { setError(err.message || 'Refresh failed.'); }
    finally { setRefreshing(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.brand}>₹</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Namma Mane Karchu</Text>
          <Text style={styles.subtitle}>{metrics?.familyName || 'Household expenses'}</Text>
        </View>
        {!!token && <Pressable onPress={() => { setToken(''); setMetrics(null); setExpenses([]); }}><Text style={styles.signOut}>Sign out</Text></Pressable>}
      </View>

      {!token ? (
        <KeyboardAvoidingView style={styles.center} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.card}>
            <Text style={styles.heading}>Sign in</Text>
            <Text style={styles.muted}>Use your household account to view shared expenses.</Text>
            <TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Username or email" value={email} onChangeText={setEmail} />
            <TextInput style={styles.input} secureTextEntry placeholder="Password" value={password} onChangeText={setPassword} onSubmitEditing={signIn} />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={styles.button} onPress={signIn} disabled={loading || !email || !password}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign in</Text>}
            </Pressable>
            <Text style={styles.hint}>Set EXPO_PUBLIC_API_URL to your deployed API URL when testing on a device.</Text>
          </View>
        </KeyboardAvoidingView>
      ) : loading && !metrics ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#5f259f" /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#5f259f" />}>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Text style={styles.sectionTitle}>This bill cycle</Text>
          <View style={styles.metrics}>
            <Metric title="Household spend" value={money(metrics?.familySpentThisMonth)} />
            <Metric title="Your spend" value={money(metrics?.personalSpentThisMonth)} />
          </View>
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={styles.muted}>Your net balance</Text>
            <Text style={styles.balance}>{money(metrics?.personalNetBalance)}</Text>
            <Text style={styles.muted}>{metrics?.familyMembersCount || 0} household members</Text>
          </View>
          <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Recent expenses</Text>
          {expenses.map(expense => (
            <View key={expense.id} style={styles.expense}>
              <View style={{ flex: 1 }}>
                <Text style={styles.expenseName}>{expense.name}</Text>
                <Text style={styles.muted}>{expense.categoryName || 'Expense'} · {expense.userName || 'Household member'} · {new Date(expense.date).toLocaleDateString()}</Text>
              </View>
              <Text style={styles.expenseAmount}>{money(expense.price)}</Text>
            </View>
          ))}
          {!expenses.length && <Text style={styles.muted}>No expenses recorded yet.</Text>}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Metric({ title, value }: { title: string; value: string }) {
  return <View style={styles.metric}><Text style={styles.muted}>{title}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f2f9' },
  header: { backgroundColor: '#5f259f', paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brand: { width: 42, height: 42, borderRadius: 14, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', backgroundColor: '#fff', color: '#5f259f', fontWeight: '800', fontSize: 24 },
  title: { color: '#fff', fontSize: 17, fontWeight: '800' },
  subtitle: { color: '#e7d9f5', fontSize: 12, marginTop: 2 },
  signOut: { color: '#fff', fontWeight: '700', padding: 8 },
  center: { flex: 1, justifyContent: 'center', padding: 20 },
  content: { padding: 18, paddingBottom: 36 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, shadowColor: '#32134d', shadowOpacity: 0.08, shadowRadius: 14, elevation: 2 },
  heading: { fontSize: 22, fontWeight: '800', color: '#271632', marginBottom: 6 },
  muted: { color: '#77717c', fontSize: 12 },
  input: { borderWidth: 1, borderColor: '#e6e1eb', borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, marginTop: 14 },
  button: { borderRadius: 12, backgroundColor: '#5f259f', minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  hint: { color: '#847d89', fontSize: 11, lineHeight: 16, marginTop: 14 },
  error: { color: '#a12636', backgroundColor: '#fff0f1', padding: 12, borderRadius: 10, marginBottom: 12 },
  sectionTitle: { color: '#32253c', fontWeight: '800', fontSize: 18, marginBottom: 12 },
  metrics: { flexDirection: 'row', gap: 10 },
  metric: { backgroundColor: '#fff', borderRadius: 16, padding: 16, flex: 1, minHeight: 90, justifyContent: 'space-between' },
  metricValue: { color: '#5f259f', fontSize: 18, fontWeight: '800', marginTop: 8 },
  balance: { color: '#261832', fontWeight: '800', fontSize: 28, marginVertical: 8 },
  expense: { backgroundColor: '#fff', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 9, gap: 12 },
  expenseName: { color: '#312539', fontWeight: '700', fontSize: 14, marginBottom: 4 },
  expenseAmount: { color: '#30213b', fontWeight: '800', fontSize: 14 }
});

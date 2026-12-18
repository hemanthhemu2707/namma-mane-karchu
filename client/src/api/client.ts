import { beginProgress } from '../components/Progress';
const API_BASE = '/api';
const tokenStore = window.ReactNativeWebView ? sessionStorage : localStorage;

export function getStoredToken(): string | null {
  return tokenStore.getItem('nmk_token');
}

export function setStoredToken(token: string): void {
  tokenStore.setItem('nmk_token', token);
}

export function clearStoredToken(): void {
  tokenStore.removeItem('nmk_token');
  localStorage.removeItem('nmk_user');
  clearApiCache();
}

// In-Memory Fast Cache for Instant App Transitions
const apiCache = new Map<string, { timestamp: number; data: any }>();
const CACHE_TTL_MS = 25000; // 25 seconds

const pendingReads = new Map<string, Promise<unknown>>();

export function clearApiCache(prefix?: string): void {
  for (const key of pendingReads.keys()) {
    if (!prefix || key.startsWith(prefix)) pendingReads.delete(key);
  }
  if (!prefix) {
    apiCache.clear();
  } else {
    for (const key of apiCache.keys()) {
      if (key.startsWith(prefix)) {
        apiCache.delete(key);
      }
    }
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}, useCache = false): Promise<T> {
  const token = getStoredToken();
  const cacheKey = `${endpoint}_${token || 'anon'}`;

  // Serve from memory cache if available & fresh
  const isGet = options.method === undefined || options.method === 'GET';
  if (useCache && isGet) {
    const cached = apiCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
      return cached.data as T;
    }
  }

  if (!isGet || options.signal) return performRequest<T>(endpoint, options, token);

  const pending = pendingReads.get(cacheKey);
  if (pending) return pending as Promise<T>;

  const result = performRequest<T>(endpoint, options, token);
  pendingReads.set(cacheKey, result);
  try {
    const data = await result;
    // A write or logout may have invalidated this read while it was in flight.
    if (useCache && pendingReads.get(cacheKey) === result) {
      apiCache.set(cacheKey, { timestamp: Date.now(), data });
    }
    return data;
  } finally {
    if (pendingReads.get(cacheKey) === result) pendingReads.delete(cacheKey);
  }
}

async function performRequest<T>(endpoint: string, options: RequestInit, token: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const done = endpoint === '/admin/whatsapp/status' ? undefined : beginProgress();
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      cache: 'no-store',
      headers
    });

    const data = await response.json();

    if (!response.ok) {
      throw Object.assign(new Error(data.message || `Request failed with status ${response.status}`), { status:response.status });
    }

    return data as T;
  } finally {
    done?.();
  }
}

export const api = {
  // Auth
  login: (credentials: { userNameOrEmail: string; password: string; roleType?: number }) => {
    clearApiCache();
    return request<any>('/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
  },

  register: (payload: any) =>
    request<any>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  requestPasswordReset: (email: string) =>
    request<any>('/auth/password-reset/request', { method: 'POST', body: JSON.stringify({ email }) }),

  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    request<any>('/auth/password-reset/complete', { method: 'POST', body: JSON.stringify(payload) }),

  getMe: () =>
    request<any>('/auth/me', {}, false),

  updateProfile: (profile: any) => {
    clearApiCache();
    return request<any>('/auth/profile', { method: 'PUT', body: JSON.stringify(profile) });
  },

  // Expenses & Metrics (Cached for instant tab switching)
  getMetrics: (params?: { startDate?: string; endDate?: string; indiaDays?: boolean }) => {
    const query = new URLSearchParams();
    if (params?.indiaDays) query.append('indiaDays','1');
    if (params?.startDate) query.append('startDate', params.startDate);
    if (params?.endDate) query.append('endDate', params.endDate);
    const qStr = query.toString();
    return request<any>(`/expenses/metrics${qStr ? `?${qStr}` : ''}`, {}, true);
  },

  getCustomBill: (params: { startDate: string; endDate: string; userId?: number | string }) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
    });
    return request<any>(`/expenses/custom-bill?${query.toString()}`);
  },

  getExpenseTrends: (year?: number) => {
    const url = year ? `/expenses/trends?year=${year}` : '/expenses/trends';
    return request<any>(url, {}, true);
  },

  getCategories: () =>
    request<any>('/expenses/categories', {}, true),

  getExpenses: (params: Record<string, any> = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
    });
    return request<any>(`/expenses?${query.toString()}`);
  },

  createExpense: (payload: any) => {
    clearApiCache('/expenses');
    clearApiCache('/settlements');
    return request<any>('/expenses', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateExpense: (id: number, payload: any) => {
    clearApiCache('/expenses');
    clearApiCache('/settlements');
    return request<any>(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  deleteExpense: (id: number) => {
    clearApiCache('/expenses');
    clearApiCache('/settlements');
    return request<any>(`/expenses/${id}`, { method: 'DELETE' });
  },

  // Settlements
  getSettlementReport: (params: { month?: number; year?: number; startDate?: string; endDate?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.month) query.append('month', String(params.month));
    if (params.year) query.append('year', String(params.year));
    if (params.startDate) query.append('startDate', params.startDate);
    if (params.endDate) query.append('endDate', params.endDate);
    return request<any>(`/settlements/report?${query.toString()}`, {}, true);
  },

  recordSettlement: (payload: any) => {
    clearApiCache('/settlements');
    return request<any>('/settlements', { method: 'POST', body: JSON.stringify(payload) });
  },

  confirmSettlement: (settleId: number, status: 'CONFIRMED' | 'REJECTED') => {
    clearApiCache('/settlements');
    clearApiCache('/expenses');
    return request<any>(`/settlements/${settleId}/confirm`, { method: 'PUT', body: JSON.stringify({ status }) });
  },

  getSettlementHistory: (params: { startDate?: string; endDate?: string; status?: string; userId?: number | string; search?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.startDate) query.append('startDate', params.startDate);
    if (params.endDate) query.append('endDate', params.endDate);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.userId && params.userId !== 'ALL') query.append('userId', String(params.userId));
    if (params.search) query.append('search', params.search);
    return request<any>(`/settlements/history?${query.toString()}`);
  },

  // Home Vault
  getDocuments: (params: { category?: string; search?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.category) query.append('category', params.category);
    if (params.search) query.append('search', params.search);
    return request<any>(`/vault?${query.toString()}`);
  },

  createDocument: (payload: any) =>
    request<any>('/vault', { method: 'POST', body: JSON.stringify(payload) }),

  updateDocument: (docId: number, payload: any) =>
    request<any>(`/vault/${docId}`, { method: 'PUT', body: JSON.stringify(payload) }),

  deleteDocument: (docId: number) =>
    request<any>(`/vault/${docId}`, { method: 'DELETE' }),

  // Admin Console
  getAdminSettings: () =>
    request<any>('/admin/settings'),

  updateAdminSettings: (payload: any) => {
    clearApiCache();
    return request<any>('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
  },

  getPendingMembers: () =>
    request<any>('/admin/pending-members'),

  approveMember: (userId: number) => {
    clearApiCache();
    return request<any>(`/admin/approve-member/${userId}`, { method: 'POST' });
  },

  rejectMember: (userId: number) => {
    clearApiCache();
    return request<any>(`/admin/pending-members/${userId}`, { method: 'DELETE' });
  },

  toggleMemberStatus: (userId: number, isActive: boolean) => {
    clearApiCache();
    return request<any>(`/admin/member-status/${userId}`, { method: 'PUT', body: JSON.stringify({ isActive }) });
  },

  updateMemberRoleOrStatus: (userId: number, updates: { isActive?: boolean; isAdmin?: boolean }) => {
    clearApiCache();
    return request<any>(`/admin/member-status/${userId}`, { method: 'PUT', body: JSON.stringify(updates) });
  },

  createCategory: (payload: { name: string; description?: string; budgetCeiling?: number }) => {
    clearApiCache('/expenses/categories');
    return request<any>('/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateCategory: (id: number, payload: { name: string; description?: string; budgetCeiling?: number }) => {
    clearApiCache('/expenses/categories');
    return request<any>(`/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  deleteCategory: (id: number) => {
    clearApiCache('/expenses/categories');
    return request<any>(`/admin/categories/${id}`, { method: 'DELETE' });
  },

  saveEmailConfig: (payload: any) =>
    request<any>('/admin/email-config', { method: 'POST', body: JSON.stringify(payload) }),

  sendTestEmailToAllMembers: () =>
    request<any>('/admin/email-test-all', { method: 'POST' }),

  triggerManualDailyDigest: (slot: 'MORNING' | 'EVENING' = 'MORNING') =>
    request<any>('/admin/trigger-daily-digest', { method: 'POST', body: JSON.stringify({ slot }) }),

  sendSettlementReminder: (debtorId: number, message?: string) =>
    request<any>('/admin/send-reminder', { method: 'POST', body: JSON.stringify({ debtorId, message }) }),

  // WhatsApp Web Automation Endpoints
  getWhatsAppStatus: () =>
    request<any>('/admin/whatsapp/status'),

  requestWhatsAppPairing: (phoneNumber?: string) =>
    request<any>('/admin/whatsapp/pair', { method: 'POST', body: JSON.stringify({ phoneNumber }) }),

  createWhatsAppLiveStream: (
    options: { phoneNumber?: string; onMessage: (data: any) => void; onError?: (err: any) => void }
  ): (() => void) => {
    const token = getStoredToken();
    const phoneParam = options.phoneNumber ? `?phoneNumber=${encodeURIComponent(options.phoneNumber)}` : '';
    const url = `${API_BASE}/admin/whatsapp/pair-live${phoneParam}`;

    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`
          },
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error(`Stream failed with status ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('ReadableStream not supported');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('data:')) {
              try {
                const data = JSON.parse(trimmed.slice(5).trim());
                options.onMessage(data);
              } catch (_) {}
            }
          }
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          options.onError?.(err);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  },

  disconnectWhatsApp: () =>
    request<any>('/admin/whatsapp/disconnect', { method: 'POST' }),

  getWhatsAppGroups: () =>
    request<any>('/admin/whatsapp/groups'),

  saveWhatsAppConfig: (payload: any) =>
    request<any>('/admin/whatsapp/config', { method: 'POST', body: JSON.stringify(payload) }),

  sendTestWhatsAppStatement: () =>
    request<any>('/admin/whatsapp/test', { method: 'POST' }),

  // Household Info Items (Customizable Details / Utilities)
  getHomePin: () => request<{destination:string;source:string}>('/household-map'),

  getHouseholdInfo: (activeOnly = false) =>
    request<any>(`/household-info?activeOnly=${activeOnly}`, {}, true),

  createHouseholdInfo: (payload: any) => {
    clearApiCache('/household-info');
    return request<any>('/admin/household-info', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateHouseholdInfo: (id: number, payload: any) => {
    clearApiCache('/household-info');
    return request<any>(`/admin/household-info/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  deleteHouseholdInfo: (id: number) => {
    clearApiCache('/household-info');
    return request<any>(`/admin/household-info/${id}`, { method: 'DELETE' });
  },

  // Shared Household Grocery & Pantry Checklist
  getGroceryItems: () =>
    request<any>('/grocery', {}, true),

  createGroceryItem: (payload: { name: string; quantity?: string; category?: string; estimatedCost?: number }) => {
    clearApiCache('/grocery');
    return request<any>('/grocery', { method: 'POST', body: JSON.stringify(payload) });
  },

  toggleGroceryPurchased: (id: number) => {
    clearApiCache('/grocery');
    return request<any>(`/grocery/${id}/toggle`, { method: 'PUT' });
  },

  updateGroceryItem: (id: number, payload: any) => {
    clearApiCache('/grocery');
    return request<any>(`/grocery/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  deleteGroceryItem: (id: number) => {
    clearApiCache('/grocery');
    return request<any>(`/grocery/${id}`, { method: 'DELETE' });
  },

  convertGroceryToExpense: (payload: {
    itemIds?: number[];
    totalAmount: number;
    name?: string;
    paidByUserId?: number;
    categoryId?: number;
  }) => {
    clearApiCache('/grocery');
    clearApiCache('/expenses');
    return request<any>('/grocery/convert-to-expense', { method: 'POST', body: JSON.stringify(payload) });
  },

  // Recurring Standing Bills & Rent Auto-Scheduler
  getRecurringBills: () =>
    request<any>('/recurring-bills', {}, true),

  createRecurringBill: (payload: {
    title: string;
    amount: number;
    categoryId?: number;
    paidByUserId?: number;
    dayOfMonth?: number;
  }) => {
    clearApiCache('/recurring-bills');
    return request<any>('/recurring-bills', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateRecurringBill: (id: number, payload: any) => {
    clearApiCache('/recurring-bills');
    return request<any>(`/recurring-bills/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  deleteRecurringBill: (id: number) => {
    clearApiCache('/recurring-bills');
    return request<any>(`/recurring-bills/${id}`, { method: 'DELETE' });
  },

  postRecurringBillNow: (id: number) => {
    clearApiCache('/recurring-bills');
    clearApiCache('/expenses');
    return request<any>(`/recurring-bills/${id}/post-now`, { method: 'POST' });
  },

  // Household Savings Pots (Gullak)
  getSavingsPots: () =>
    request<any>('/savings-pots', {}, true),

  createSavingsPot: (payload: {
    name: string;
    targetAmount: number;
    description?: string;
  }) => {
    clearApiCache('/savings-pots');
    return request<any>('/savings-pots', { method: 'POST', body: JSON.stringify(payload) });
  },

  contributeToSavingsPot: (id: number, payload: { amount: number; notes?: string }) => {
    clearApiCache('/savings-pots');
    return request<any>(`/savings-pots/${id}/contribute`, { method: 'POST', body: JSON.stringify(payload) });
  },

  deleteSavingsPot: (id: number) => {
    clearApiCache('/savings-pots');
    return request<any>(`/savings-pots/${id}`, { method: 'DELETE' });
  },

  // Trips & Events Sub-Ledger
  getTrips: () =>
    request<any>('/trips', {}, true),

  createTrip: (payload: {
    title: string;
    destination?: string;
    startDate?: string;
    endDate?: string;
    budget?: number;
  }) => {
    clearApiCache('/trips');
    return request<any>('/trips', { method: 'POST', body: JSON.stringify(payload) });
  },

  getTripDetails: (id: number) =>
    request<any>(`/trips/${id}`, {}, true),

  settleTrip: (id: number) => {
    clearApiCache('/trips');
    return request<any>(`/trips/${id}/settle`, { method: 'POST' });
  },

  deleteTrip: (id: number) => {
    clearApiCache('/trips');
    return request<any>(`/trips/${id}`, { method: 'DELETE' });
  }
};

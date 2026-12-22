/**
 * FinSight — REST API Client Layer
 * Connects frontend hubs directly to the persistent SQLite3 + FastAPI backend.
 * Provides transparent fallback and synchronization with FinSight.store.
 */

(function (window) {
  'use strict';

  // Automatically determine base URL
  const isDirectBackend = window.location.port === '8000';
  const BASE_URL = isDirectBackend ? '/api' : 'http://127.0.0.1:8000/api';

  const AUTH_TOKEN_KEY = 'finsight_auth_token';
  const AUTH_USER_KEY = 'finsight_auth_user';

  function getStoredToken() {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const defaultHeaders = {
      'Accept': 'application/json'
    };

    const token = getStoredToken();
    if (token) {
      defaultHeaders['Authorization'] = `Bearer ${token}`;
    }

    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      defaultHeaders['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    const config = {
      ...options,
      headers: {
        ...defaultHeaders,
        ...(options.headers || {})
      }
    };

    try {
      const response = await fetch(url, config);
      if (!response.ok) {
        let errorMsg = `Request failed (${response.status})`;
        try {
          const errJson = await response.json();
          if (errJson && errJson.detail) errorMsg = errJson.detail;
        } catch (e) {
          errorMsg = await response.text() || errorMsg;
        }
        if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/register') {
          try {
            localStorage.removeItem(AUTH_TOKEN_KEY);
            localStorage.removeItem(AUTH_USER_KEY);
          } catch (e) {}
          const err = new Error(errorMsg);
          err.status = 401;
          throw err;
        }
        console.warn(`[FinSight API] Request to ${endpoint} failed (${response.status}):`, errorMsg);
        const err = new Error(errorMsg);
        err.status = response.status;
        throw err;
      }
      return await response.json();
    } catch (err) {
      console.warn(`[FinSight API] Error for ${endpoint}:`, err.message);
      throw err;
    }
  }

  const api = {
    baseUrl: BASE_URL,

    getToken() {
      return getStoredToken();
    },

    getUser() {
      try {
        const raw = localStorage.getItem(AUTH_USER_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    },

    clearStoreCache() {
      try {
        Object.keys(localStorage).forEach(k => {
          if (k.startsWith('finsight_') && k !== AUTH_TOKEN_KEY && k !== AUTH_USER_KEY && k !== 'finsight_active_user_id') {
            localStorage.removeItem(k);
          }
        });
      } catch (e) {}
      try {
        sessionStorage.clear();
      } catch (e) {}
    },

    setSession(token, user) {
      try {
        localStorage.removeItem('finsight_logged_out');
        localStorage.setItem(AUTH_TOKEN_KEY, token);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
        if (user && user.id) {
          localStorage.setItem('finsight_active_user_id', user.id);
        }
      } catch (e) {}
    },

    clearSession() {
      try {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        localStorage.removeItem('finsight_active_user_id');
      } catch (e) {}
      this.clearStoreCache();
    },

    // Authentication Endpoints
    async login(email, password) {
      const data = await request('/auth/login', {
        method: 'POST',
        body: { email, password }
      });
      if (data && data.token && data.user) {
        this.clearStoreCache();
        this.setSession(data.token, data.user);
      }
      return data;
    },

    async register(name, email, password) {
      const data = await request('/auth/register', {
        method: 'POST',
        body: { name, email, password }
      });
      if (data && data.token && data.user) {
        this.clearStoreCache();
        this.setSession(data.token, data.user);
      }
      return data;
    },

    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' });
      } catch (e) {}
      this.clearSession();
    },

    async getMe() {
      return await request('/auth/me');
    },

    async checkHealth() {
      try {
        const data = await request('/health');
        return data && data.status === 'healthy';
      } catch (e) {
        return false;
      }
    },

    // Accounts
    async getAccounts() {
      return await request('/accounts');
    },
    async createAccount(account) {
      return await request('/accounts', { method: 'POST', body: account });
    },
    async deleteAccount(id) {
      return await request(`/accounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async toggleAccountMask(id) {
      return await request(`/accounts/${encodeURIComponent(id)}/toggle-mask`, { method: 'POST' });
    },
    async syncAccounts() {
      return await request('/accounts/sync', { method: 'POST' });
    },
    async getAccountsSummary() {
      return await request('/accounts/summary');
    },

    // Transactions
    async getTransactions(filters = {}) {
      const params = new URLSearchParams();
      if (filters.month) params.append('month', filters.month);
      if (filters.category) params.append('category', filters.category);
      if (filters.type) params.append('type', filters.type);
      if (filters.search) params.append('search', filters.search);
      if (filters.limit) params.append('limit', filters.limit);
      const q = params.toString() ? `?${params.toString()}` : '';
      return await request(`/transactions${q}`);
    },
    async createTransaction(tx) {
      return await request('/transactions', { method: 'POST', body: tx });
    },
    async deleteTransaction(id) {
      return await request(`/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async getTransactionStats(month) {
      const q = month ? `?month=${encodeURIComponent(month)}` : '';
      return await request(`/transactions/stats${q}`);
    },

    // Goals
    async getGoals() {
      return await request('/goals');
    },
    async createGoal(goal) {
      return await request('/goals', { method: 'POST', body: goal });
    },
    async updateGoal(id, updates) {
      return await request(`/goals/${encodeURIComponent(id)}`, { method: 'PUT', body: updates });
    },
    async deleteGoal(id) {
      return await request(`/goals/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async contributeGoal(id, amount, account) {
      return await request(`/goals/${encodeURIComponent(id)}/contribute`, {
        method: 'POST',
        body: { amount: Number(amount), account: account || 'Liquid Funds' }
      });
    },
    async getGoalContributions() {
      return await request('/goals/contributions');
    },

    // Transfers
    async getTransfers() {
      return await request('/transfers');
    },
    async createTransfer(transfer) {
      return await request('/transfers', { method: 'POST', body: transfer });
    },
    async clearTransfers() {
      return await request('/transfers', { method: 'DELETE' });
    },

    // Rules
    async getRules() {
      return await request('/rules');
    },
    async createRule(rule) {
      return await request('/rules', { method: 'POST', body: rule });
    },
    async toggleRule(id) {
      return await request(`/rules/${encodeURIComponent(id)}/toggle`, { method: 'POST' });
    },
    async deleteRule(id) {
      return await request(`/rules/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async testRule(text) {
      return await request('/rules/test', { method: 'POST', body: { text } });
    },

    // Gateways
    async getGateways() {
      return await request('/gateways');
    },
    async toggleGateway(id) {
      return await request(`/gateways/${encodeURIComponent(id)}/toggle`, { method: 'POST' });
    },
    async getSyncStream() {
      return await request('/gateways/stream');
    },
    async addSyncStreamEvent(item) {
      return await request('/gateways/stream', { method: 'POST', body: item });
    },

    // Insights
    async getInsights() {
      return await request('/insights');
    },
    async dismissInsight(id) {
      return await request(`/insights/${encodeURIComponent(id)}/dismiss`, { method: 'POST' });
    },
    async applyInsight(id) {
      return await request(`/insights/${encodeURIComponent(id)}/apply`, { method: 'POST' });
    },
    async resetInsights() {
      return await request('/insights/reset', { method: 'POST' });
    },

    // Analytics
    async getAnalytics(timeframe = '1Y') {
      return await request(`/analytics?timeframe=${encodeURIComponent(timeframe)}`);
    },
    async updateAnalyticsTargets(targets) {
      return await request('/analytics/targets', { method: 'POST', body: targets });
    },
    getAuditExportUrl() {
      return `${BASE_URL}/analytics/export`;
    },

    // Scanner
    async getScannerState() {
      return await request('/scanner');
    },
    async parseReceipt(filename, receiptType = 'shopping') {
      return await request('/scanner/parse', {
        method: 'POST',
        body: { filename, receiptType }
      });
    },
    async commitScannedReceipt(tx) {
      return await request('/scanner/commit', { method: 'POST', body: tx });
    },

    // Dashboard Aggregator
    async getDashboardSummary(month) {
      const m = month || ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][new Date().getMonth()];
      return await request(`/dashboard/summary?month=${encodeURIComponent(m)}`);
    },

    // Monthly Category Budgets
    async getBudgets() {
      return await request('/budgets');
    },
    async upsertBudget(budget) {
      return await request('/budgets', { method: 'POST', body: budget });
    },
    async saveBudgetsBulk(budgets) {
      return await request('/budgets/bulk', { method: 'PUT', body: { budgets } });
    },
    async deleteBudget(budgetId) {
      return await request(`/budgets/${encodeURIComponent(budgetId)}`, { method: 'DELETE' });
    }
  };

  // Attach to window.FinSight
  if (!window.FinSight) {
    window.FinSight = {};
  }
  window.FinSight.api = api;

})(window);


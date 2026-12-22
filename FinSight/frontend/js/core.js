/**
 * FinSight — Core Architecture & Shared In-Browser Storage Engine
 * Provides pure client-side temporary data persistence using JS only (localStorage + sessionStorage).
 * Handles reactive cross-page state, form draft autosave, modals, currency formatters, and notifications.
 */

(function (window, document) {
  'use strict';

  // Storage Keys for temporary client-side data
  const STORAGE_KEYS = {
    TRANSACTIONS: 'finsight_transactions_v1',
    ACCOUNTS: 'finsight_accounts_v1',
    RULES: 'finsight_rules_v1',
    GOALS: 'finsight_goals_v1',
    GOAL_CONTRIBUTIONS: 'finsight_goal_contribs_v1',
    TRANSFERS: 'finsight_transfers_v1',
    GATEWAYS: 'finsight_gateways_v1',
    SYNC_STREAM: 'finsight_sync_stream_v1',
    INSIGHTS_STATE: 'finsight_insights_v1',
    ANALYTICS_TARGETS: 'finsight_analytics_targets_v1',
    SCANNER_STATE: 'finsight_scanner_state_v1',
    BUDGETS: 'finsight_budgets_v1'
  };

  // Default Monthly Category Budgets
  const DEFAULT_BUDGETS = [
    { id: 'bdg-food', category: 'Food', label: 'Food & Dining', icon: '🍔', monthlyLimit: 8000, alertThreshold: 85 },
    { id: 'bdg-shopping', category: 'Shopping', label: 'Shopping & Retail', icon: '🛒', monthlyLimit: 10000, alertThreshold: 85 },
    { id: 'bdg-utilities', category: 'Utilities', label: 'Utilities & Bills', icon: '⚡', monthlyLimit: 5000, alertThreshold: 85 },
    { id: 'bdg-commute', category: 'Commute', label: 'Commute & Travel', icon: '🚗', monthlyLimit: 4000, alertThreshold: 85 },
    { id: 'bdg-entertainment', category: 'Entertainment', label: 'Entertainment & Subscriptions', icon: '🎬', monthlyLimit: 2500, alertThreshold: 85 },
    { id: 'bdg-investments', category: 'Investments', label: 'Investments & SIPs', icon: '📈', monthlyLimit: 15000, alertThreshold: 90 },
    { id: 'bdg-health', category: 'Health', label: 'Health & Medical', icon: '🏥', monthlyLimit: 3000, alertThreshold: 85 },
    { id: 'bdg-general', category: 'General', label: 'General Expenses', icon: '💳', monthlyLimit: 5000, alertThreshold: 85 }
  ];

  // Default Seed Accounts
  const DEFAULT_ACCOUNTS = [
    {
      id: 'hdfc-salary',
      institution: 'HDFC Bank',
      logoText: 'HDFC BANK',
      type: 'bank',
      subType: 'Corporate Salary Account',
      accountNumber: '•••• •••• •••• 8831',
      fullNumber: '5010 0482 9188 31',
      isMasked: true,
      balance: 284500,
      statusText: '● Live Sync',
      statusClass: 'live',
      cardClass: 'card-hdfc',
      footerLeft: 'Primary Operating A/c',
      footerRight: 'IFSC: HDFC0001241',
      rawCode: 'HDFC0001241',
      isCustom: false
    },
    {
      id: 'icici-privilege',
      institution: 'ICICI Bank',
      logoText: 'ICICI BANK',
      type: 'bank',
      subType: 'iMobile Privilege Savings',
      accountNumber: '•••• •••• •••• 4109',
      fullNumber: '0011 0156 4109 00',
      isMasked: true,
      balance: 145000,
      statusText: '● Live Sync',
      statusClass: 'live',
      cardClass: 'card-icici',
      footerLeft: 'Auto-Sweep Enabled (6.8%)',
      footerRight: 'IFSC: ICIC0000842',
      rawCode: 'ICIC0000842',
      isCustom: false
    },
    {
      id: 'zerodha-demat',
      institution: 'Zerodha',
      logoText: 'ZERODHA',
      type: 'demat',
      subType: 'Demat & Mutual Funds',
      accountNumber: 'UCC: NT9021 • CDSL',
      fullNumber: '1208160098273611',
      isMasked: true,
      balance: 412800,
      statusText: '● Synced',
      statusClass: 'live',
      cardClass: 'card-zerodha',
      badgeText: '+18.4% Return',
      badgeClass: 'demat-badge',
      footerLeft: '3 Active SIPs (₹10k/mo)',
      footerRight: 'Nifty 50, Flexi, Midcap',
      rawCode: 'NT9021',
      isCustom: false
    },
    {
      id: 'hdfc-regalia',
      institution: 'HDFC Regalia Gold',
      logoText: 'HDFC REGALIA GOLD',
      type: 'credit',
      subType: 'Visa Signature Credit Card',
      accountNumber: '•••• •••• •••• 6022',
      fullNumber: '4528 8901 2345 6022',
      isMasked: true,
      balance: 18410,
      creditLimit: 400000,
      statusText: 'Bill Due in 27d',
      statusClass: 'card-alert',
      cardClass: 'card-regalia',
      footerLeft: 'Available Limit: ₹3,81,590',
      footerRight: 'Points: 14,200 pts',
      rawCode: '6022',
      isCustom: false
    },
    {
      id: 'cash-wallet',
      institution: 'Physical Cash Wallet',
      logoText: 'CASH WALLET',
      type: 'bank',
      subType: 'Physical Cash & Currency Notes',
      accountNumber: 'Cash In Hand',
      fullNumber: 'Cash In Hand',
      isMasked: false,
      balance: 14500,
      statusText: '● Active Cash',
      statusClass: 'live',
      cardClass: 'card-cash',
      footerLeft: 'Wallet & Petty Cash',
      footerRight: 'Immediate Liquidity',
      rawCode: 'CASH',
      isCustom: false
    }
  ];

  // Default Seed Goals
  const DEFAULT_GOALS = [
    {
      id: 'goal-emergency',
      name: 'Emergency Fund (6 Months)',
      category: 'Safety',
      icon: '🛡️',
      color: 'purple',
      targetAmount: 200000,
      currentAmount: 145000,
      targetDate: '2027-03-31',
      createdDate: '2026-06-01',
      description: 'Liquid cash reserve for medical or emergency runway'
    },
    {
      id: 'goal-car',
      name: 'New Electric Car (Tata Curvv.ev)',
      category: 'Vehicle',
      icon: '🚗',
      color: 'teal',
      targetAmount: 450000,
      currentAmount: 210000,
      targetDate: '2027-08-15',
      createdDate: '2026-07-15',
      description: 'Downpayment and on-road registration fund'
    },
    {
      id: 'goal-vacation',
      name: 'Bali & Komodo Island Vacation',
      category: 'Travel',
      icon: '🏝️',
      color: 'pink',
      targetAmount: 120000,
      currentAmount: 84000,
      targetDate: '2027-01-20',
      createdDate: '2026-08-10',
      description: 'Resort stay, flights, and scuba certification'
    },
    {
      id: 'goal-laptop',
      name: 'Apple MacBook Pro M4 Max',
      category: 'Work & Tech',
      icon: '💻',
      color: 'orange',
      targetAmount: 180000,
      currentAmount: 65000,
      targetDate: '2027-06-30',
      createdDate: '2026-09-01',
      description: 'Hardware upgrade for development & machine learning'
    }
  ];

  // Default Goal Contributions
  const DEFAULT_GOAL_CONTRIBUTIONS = [
    { id: 'gc-1', goalId: 'goal-emergency', goalName: 'Emergency Fund (6 Months)', amount: 15000, date: 'Yesterday, 10:30 AM', account: 'HDFC Salary A/c' },
    { id: 'gc-2', goalId: 'goal-car', goalName: 'New Electric Car (Tata Curvv.ev)', amount: 20000, date: '28 Oct 2026', account: 'ICICI Savings A/c' },
    { id: 'gc-3', goalId: 'goal-vacation', goalName: 'Bali & Komodo Island Vacation', amount: 8000, date: '15 Oct 2026', account: 'HDFC Salary A/c' }
  ];

  // Default Seed Transactions
  const DEFAULT_TRANSACTIONS = [
    { id: 'TX-101', merchant: 'Amazon India', desc: 'Electronics & Gadgets', category: 'Shopping', method: 'HDFC Millennia Card', account: 'HDFC', amount: 1240, type: 'expense', date: 'Today, 2:45 PM', status: 'Completed', icon: '🛒', iconClass: 'shopping-icon' },
    { id: 'TX-102', merchant: 'Netflix Premium 4K', desc: 'Monthly Subscription', category: 'Entertainment', method: 'Auto-Debit e-Mandate', account: 'HDFC', amount: 649, type: 'expense', date: 'Today, 8:15 AM', status: 'Completed', icon: '🎬', iconClass: 'media-icon' },
    { id: 'TX-103', merchant: 'TechCorp Salary Credit', desc: 'Monthly Salary Credit', category: 'Income', method: 'NEFT Inward Direct', account: 'HDFC', amount: 65000, type: 'income', date: '1 Sep, 10:00 AM', status: 'Completed', icon: '💼', iconClass: 'salary-icon' },
    { id: 'TX-104', merchant: 'Zomato Gourmet', desc: 'Dinner Delivery', category: 'Food', method: 'UPI Instant (GPay)', account: 'ICICI', amount: 560, type: 'expense', date: 'Yesterday, 9:20 PM', status: 'Completed', icon: '🍔', iconClass: 'food-icon' },
    { id: 'TX-105', merchant: 'Uber Premier Ride', desc: 'Airport Commute', category: 'Commute', method: 'Paytm UPI Push', account: 'ICICI', amount: 340, type: 'expense', date: '14 Sep, 6:30 PM', status: 'Completed', icon: '🚗', iconClass: 'travel-icon' },
    { id: 'TX-106', merchant: 'Freelance UI Design Milestone', desc: 'SaaS Client Wireframes', category: 'Income', method: 'Direct Bank Wire', account: 'ICICI', amount: 18500, type: 'income', date: '12 Sep, 3:15 PM', status: 'Completed', icon: '💻', iconClass: 'freelance-icon' },
    { id: 'TX-107', merchant: 'Adani Electricity Mumbai', desc: 'Residential Power Utility', category: 'Utilities', method: 'BillDesk Auto-Debit', account: 'HDFC', amount: 1890, type: 'expense', date: '28 Aug, 4:10 PM', status: 'Completed', icon: '⚡', iconClass: 'util-icon' },
    { id: 'TX-108', merchant: 'Swiggy Instamart', desc: 'Grocery Essentials', category: 'Food', method: 'ICICI iMobile UPI', account: 'ICICI', amount: 420, type: 'expense', date: '27 Aug, 11:45 AM', status: 'Completed', icon: '🍎', iconClass: 'grocery-icon' },
    { id: 'TX-109', merchant: 'Zerodha Coin Nifty 50 SIP', desc: 'Automated Index Allocation', category: 'Investments', method: 'NACH Mandate', account: 'Zerodha', amount: 10000, type: 'expense', date: '25 Aug, 9:00 AM', status: 'Completed', icon: '📈', iconClass: 'invest-icon' },
    { id: 'TX-110', merchant: 'Starbucks Reserve', desc: 'Beverages & Pastries', category: 'Food', method: 'ICICI Coral Card', account: 'ICICI', amount: 380, type: 'expense', date: '24 Aug, 5:15 PM', status: 'Completed', icon: '☕', iconClass: 'coffee-icon' }
  ];

  // Default Inter-Account Transfers
  const DEFAULT_TRANSFERS = [
    { id: 'TXN-9082', fromName: 'HDFC Salary A/c', toName: 'Zerodha Trading Wallet', amount: 10000, date: 'Yesterday, 09:30 AM', status: 'Completed' },
    { id: 'TXN-8741', fromName: 'ICICI Savings A/c', toName: 'HDFC Regalia Credit Card', amount: 22500, date: '28 Sep, 02:15 PM', status: 'Completed' }
  ];

  // Default Classification Rules
  const DEFAULT_RULES = [
    { id: 'rule-food', name: 'Food & Dining Matcher', category: 'Food', icon: '🍔', keywords: ['zomato', 'swiggy', 'starbucks', "mcdonald's", 'dominos', 'burger', 'kfc', 'cafe', 'restaurant', 'subway', 'dine'], confidence: '99.8%', active: true, matches: 42 },
    { id: 'rule-commute', name: 'Commute & Fuel Matcher', category: 'Commute', icon: '🚗', keywords: ['uber', 'ola', 'rapido', 'indian oil', 'fastag', 'metro', 'bharat petroleum', 'hpcl', 'fuel', 'toll'], confidence: '98.6%', active: true, matches: 28 },
    { id: 'rule-shopping', name: 'Retail & Shopping Matcher', category: 'Shopping', icon: '🛒', keywords: ['amazon', 'flipkart', 'myntra', 'zara', 'nykaa', 'decathlon', 'ajio', 'tata cliq', 'retail'], confidence: '97.4%', active: true, matches: 31 },
    { id: 'rule-utilities', name: 'Utilities & Telecom Matcher', category: 'Utilities', icon: '⚡', keywords: ['adani electricity', 'tata power', 'airtel', 'jio', 'billdesk', 'broadband', 'bescom', 'water bill', 'electricity'], confidence: '99.9%', active: true, matches: 19 }
  ];

  // Default Gateways
  const DEFAULT_GATEWAYS = [
    { id: 'gw-gpay', name: 'Google Pay (GPay)', handle: 'nikhil@okaxis', icon: '🔵', desc: 'Captures instant push notifications and UPI QR transfers initiated via Google Pay.', status: 'Connected', txCount: 28 },
    { id: 'gw-phonepe', name: 'PhonePe', handle: 'nikhil@ybl', icon: '🟣', desc: 'Auto-syncs utility bills, mobile recharges, and merchant scan-and-pay transactions.', status: 'Connected', txCount: 18 },
    { id: 'gw-cred', name: 'CRED Pay & Cards', handle: 'HDFC Regalia & ICICI Cards', icon: '⚫', desc: 'Real-time credit card statement reconciliation, unbilled transactions, and bill due reminders.', status: 'Connected', txCount: 14 },
    { id: 'gw-paytm', name: 'Paytm UPI & FASTag', handle: 'Wallet & Vehicle FASTag', icon: '🔷', desc: 'Captures highway toll deductions and quick micro-wallet payments automatically.', status: 'Connected', txCount: 6 },
    { id: 'gw-sms', name: 'On-Device Bank SMS Engine', handle: 'Local Sandboxed Processing', icon: '📱', desc: 'Reads incoming bank debit/credit SMS locally on your device with 0 cloud transmission. Privacy-first architecture.', status: 'Active', txCount: '100% Private' }
  ];

  // Default Sync Stream
  const DEFAULT_SYNC_STREAM = [
    { time: 'Just now', gateway: 'Google Pay', title: 'Amazon India • HDFC Card', status: 'Instant Webhook', amount: '-₹1,240' },
    { time: 'Today, 8:15 AM', gateway: 'CRED', title: 'Netflix 4K • e-Mandate', status: 'Auto-Matched', amount: '-₹649' },
    { time: 'Yesterday, 9:20 PM', gateway: 'PhonePe', title: 'Zomato Gourmet • UPI Push', status: 'Instant Webhook', amount: '-₹560' },
    { time: '14 Sep, 6:30 PM', gateway: 'Paytm', title: 'Uber Premier • Wallet Debit', status: 'Instant Webhook', amount: '-₹340' }
  ];

  // Global FinSight Object
  const FinSight = {
    calendar: {
      MONTH_SHORT: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      MONTH_FULL: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],

      getDaysInMonth(year, monthIndex) {
        return new Date(year, monthIndex + 1, 0).getDate();
      },

      getCurrentMonthInfo(date = new Date()) {
        const d = date instanceof Date ? date : new Date(date);
        const year = d.getFullYear();
        const monthIndex = d.getMonth();
        const shortName = this.MONTH_SHORT[monthIndex];
        const fullName = this.MONTH_FULL[monthIndex];
        const days = this.getDaysInMonth(year, monthIndex);
        const mm = String(monthIndex + 1).padStart(2, '0');
        return {
          key: shortName,
          shortName,
          fullName,
          name: `${fullName} ${year}`,
          year,
          monthIndex,
          day: d.getDate(),
          days,
          yearMonthKey: `${year}-${mm}`,
          isCurrent: true
        };
      },

      getRollingMonths(count = 6, endDate = new Date()) {
        const d = endDate instanceof Date ? endDate : new Date(endDate);
        const endYear = d.getFullYear();
        const endMonth = d.getMonth();
        const result = [];

        for (let offset = count - 1; offset >= 0; offset--) {
          const dt = new Date(endYear, endMonth - offset, 1);
          const year = dt.getFullYear();
          const monthIndex = dt.getMonth();
          const shortName = this.MONTH_SHORT[monthIndex];
          const fullName = this.MONTH_FULL[monthIndex];
          const days = this.getDaysInMonth(year, monthIndex);
          const mm = String(monthIndex + 1).padStart(2, '0');
          result.push({
            key: shortName,
            shortName,
            fullName,
            name: `${fullName} ${year}`,
            year,
            monthIndex,
            days,
            yearMonthKey: `${year}-${mm}`,
            isCurrent: offset === 0
          });
        }
        return result;
      },

      syncMonthSelects(referenceDate = new Date()) {
        const select = document.getElementById('txMonth');
        if (!select) return;

        const hasActiveOption = Boolean(select.querySelector('option[value="active"]'));
        const months = this.getRollingMonths(6, referenceDate).reverse(); // Most recent month first

        let optionsHtml = '';
        if (hasActiveOption) {
          optionsHtml += '<option value="active" selected>Active Selected Month</option>';
        }

        months.forEach((m, idx) => {
          const selectedAttr = !hasActiveOption && idx === 0 ? ' selected' : '';
          optionsHtml += `<option value="${m.key}" data-year="${m.year}"${selectedAttr}>${m.name}${m.isCurrent ? ' (Current)' : ''}</option>`;
        });

        select.innerHTML = optionsHtml;
      },

      formatTxDateLabel(targetMonthKey, referenceDate = new Date()) {
        const current = this.getCurrentMonthInfo(referenceDate);
        if (!targetMonthKey || targetMonthKey === current.key) {
          return `Today, ${current.day} ${current.shortName} ${current.year}`;
        }
        const months = this.getRollingMonths(12, referenceDate);
        const found = months.find(m => m.key === targetMonthKey);
        const year = found ? found.year : current.year;
        return `Logged, ${targetMonthKey} ${year}`;
      }
    },

    formatINR(value, includeDecimals = false) {
      const num = Number(value) || 0;
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: includeDecimals ? 2 : 0,
        maximumFractionDigits: includeDecimals ? 2 : 0
      }).format(num);
    },

    formatCompactINR(value) {
      const num = Math.abs(Number(value)) || 0;
      if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
      if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`;
      return `₹${num.toFixed(0)}`;
    },

    toastTimeout: null,
    showToast(message, duration = 3500, variant = 'info') {
      let toastEl = document.querySelector('.dashboard-toast');
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'dashboard-toast';
        toastEl.setAttribute('role', 'status');
        toastEl.setAttribute('aria-live', 'polite');
        document.body.appendChild(toastEl);
      }

      if (this.toastTimeout) clearTimeout(this.toastTimeout);

      toastEl.textContent = message;
      toastEl.classList.remove('toast-danger', 'toast-warning', 'toast-info');
      if (variant === 'danger' || variant === 'warning') {
        toastEl.classList.add(`toast-${variant}`);
      }
      toastEl.classList.add('visible');

      this.toastTimeout = setTimeout(() => {
        toastEl.classList.remove('visible');
      }, duration);
    },

    /**
     * Evaluate whether adding/updating a transaction breaches or nears a monthly category budget
     */
    evaluateBudgetAlertForTx(newTx) {
      if (!newTx || newTx.type !== 'expense') return null;
      const categoryRaw = (newTx.category || 'General').trim();
      const budgets = this.store ? this.store.getBudgets() : DEFAULT_BUDGETS;
      const budget = budgets.find(b =>
        b.category.toLowerCase() === categoryRaw.toLowerCase() ||
        b.label.toLowerCase() === categoryRaw.toLowerCase()
      );
      if (!budget || !(Number(budget.monthlyLimit) > 0)) return null;

      const currentShort = this.calendar.getCurrentMonthInfo().shortName;
      const txMonth = newTx.month || currentShort;

      let spent = 0;
      if (typeof this.getDashboardCategorySpend === 'function') {
        spent = this.getDashboardCategorySpend(budget.category, txMonth);
      } else {
        const txs = this.store ? this.store.getTransactions() : [];
        const shortRegex = new RegExp(`\\b(${this.calendar.MONTH_SHORT.join('|')})\\b`, 'i');
        txs.forEach(t => {
          if (t.type !== 'expense') return;
          const tCat = (t.category || 'General').trim().toLowerCase();
          if (tCat !== budget.category.toLowerCase()) return;
          let m = t.month;
          if (!m && t.date) {
            const match = String(t.date).match(shortRegex);
            if (match) m = match[1].charAt(0).toUpperCase() + match[1].slice(1, 3).toLowerCase();
            else m = currentShort;
          }
          if (!m) m = currentShort;
          if (m === txMonth) spent += (Number(t.amount) || 0);
        });
      }

      const limit = Number(budget.monthlyLimit);
      const pct = Math.round((spent / limit) * 100);
      const threshold = Number(budget.alertThreshold) || 85;

      if (spent > limit) {
        const overBy = spent - limit;
        const alertObj = {
          id: newTx.id || Date.now().toString(),
          status: 'exceeded',
          category: budget.category,
          label: budget.label,
          spent,
          limit,
          pct,
          overBy,
          month: txMonth,
          variant: 'danger',
          duration: 6500,
          message: `🚨 Budget Exceeded (${budget.label}): ${this.formatINR(spent)} / ${this.formatINR(limit)} (+${this.formatINR(overBy)} over!)`
        };
        this.lastBudgetAlert = alertObj;
        return alertObj;
      }

      if (pct >= threshold) {
        const remaining = Math.max(0, limit - spent);
        const alertObj = {
          id: newTx.id || Date.now().toString(),
          status: 'warning',
          category: budget.category,
          label: budget.label,
          spent,
          limit,
          pct,
          remaining,
          month: txMonth,
          variant: 'warning',
          duration: 5500,
          message: `⚠️ Budget Reminder (${budget.label}): ${pct}% used (${this.formatINR(remaining)} left this month)`
        };
        this.lastBudgetAlert = alertObj;
        return alertObj;
      }

      this.lastBudgetAlert = null;
      return null;
    },

    /**
     * Keep transaction category dropdowns synced with allocated & custom budgets
     */
    syncCategorySelects() {
      const select = document.getElementById('txCategory');
      if (!select || !this.store) return;
      const currentVal = select.value;
      const budgets = this.store.getBudgets();
      const sourceCats = (Array.isArray(budgets) && budgets.length > 0)
        ? budgets
        : [
            { category: 'Shopping', label: 'Shopping & Retail' },
            { category: 'Food', label: 'Food & Dining' },
            { category: 'Utilities', label: 'Utilities & Bills' },
            { category: 'Commute', label: 'Commute & Travel' },
            { category: 'Entertainment', label: 'Entertainment & Subscriptions' },
            { category: 'Investments', label: 'Investments & SIPs' },
            { category: 'Health', label: 'Health & Medical' },
            { category: 'General', label: 'General Expenses' }
          ];

      const options = sourceCats.map(b => `<option value="${b.category}">${b.label || b.category}</option>`);
      options.push('<option value="Income">Salary / Income</option>');
      select.innerHTML = options.join('');

      if (currentVal && Array.from(select.options).some(o => o.value === currentVal)) {
        select.value = currentVal;
      }
    },

    openModal(modalId) {
      const modal = document.getElementById(modalId);
      if (!modal) return;
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';

      const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea');
      if (firstInput) setTimeout(() => firstInput.focus(), 80);
    },

    closeModal(modalId) {
      const modal = typeof modalId === 'string' ? document.getElementById(modalId) : modalId;
      if (!modal) return;
      modal.classList.remove('active');
      document.body.style.overflow = '';
      const form = modal.querySelector('form');
      if (form) form.reset();
    },

    initModals() {
      document.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-backdrop')) {
          e.preventDefault();
          const modal = e.target.closest('.modal-overlay');
          if (modal) FinSight.closeModal(modal);
        }
        if (e.target.closest('.modal-close') || e.target.closest('.modal-close-btn')) {
          e.preventDefault();
          const modal = e.target.closest('.modal-overlay');
          if (modal) FinSight.closeModal(modal);
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          const activeModal = document.querySelector('.modal-overlay.active, .modal-overlay:target');
          if (activeModal) {
            FinSight.closeModal(activeModal);
            if (window.location.hash) {
              history.pushState('', document.title, window.location.pathname + window.location.search);
            }
          }
        }
      });

      document.addEventListener('click', (e) => {
        const link = e.target.closest('a[href^="#"]');
        if (link) {
          const hash = link.getAttribute('href');
          if (hash && hash.length > 1) {
            const targetModal = document.querySelector(hash);
            if (targetModal && targetModal.classList.contains('modal-overlay')) {
              e.preventDefault();
              FinSight.openModal(hash.substring(1));
            }
          }
        }
      });
    },

    /**
     * Unified Pure Client-Side Temporary Browser Store (using JS only)
     */
    store: {
      _hasAuthToken() {
        try {
          return Boolean(
            (window.FinSight && window.FinSight.api && window.FinSight.api.getToken()) ||
            localStorage.getItem('finsight_auth_token')
          );
        } catch (e) {
          return false;
        }
      },

      _get(key, defaultValue) {
        try {
          const item = localStorage.getItem(key);
          if (item) return JSON.parse(item);
          // When authenticated, return clean blank state instead of writing demo defaults into localStorage
          if (this._hasAuthToken()) {
            if (Array.isArray(defaultValue)) return [];
            if (key === STORAGE_KEYS.ANALYTICS_TARGETS) {
              return { projectedCorpus: 0, targetDate: '—', emergencyMonths: 0, monthlyTarget: 0, timeframe: '1Y' };
            }
            if (key === STORAGE_KEYS.SCANNER_STATE) {
              return { billsParsed: 0, totalExtracted: 0, autoMatchRate: '0%' };
            }
            if (key === STORAGE_KEYS.INSIGHTS_STATE) {
              return { autoOptimized: false, dismissed: [], configured: [], rules: {}, serverInsights: [] };
            }
            return defaultValue;
          }
          localStorage.setItem(key, JSON.stringify(defaultValue));
          return defaultValue;
        } catch (e) {
          return defaultValue;
        }
      },

      _set(key, value) {
        try {
          localStorage.setItem(key, JSON.stringify(value));
          window.dispatchEvent(new CustomEvent('finsight:store-update', { detail: { key } }));
        } catch (e) {
          console.warn('FinSight Store: Error writing to browser storage', e);
        }
      },

      // Accounts
      getAccounts() {
        if (this._hasAuthToken()) {
          return this._get(STORAGE_KEYS.ACCOUNTS, []);
        }
        let accs = this._get(STORAGE_KEYS.ACCOUNTS, DEFAULT_ACCOUNTS);
        const hasCash = accs.some(a =>
          a.id === 'cash-wallet' ||
          a.id === 'cash' ||
          (a.rawCode && a.rawCode.toUpperCase() === 'CASH') ||
          (a.institution && a.institution.toLowerCase().includes('cash'))
        );
        if (!hasCash) {
          accs.push({
            id: 'cash-wallet',
            institution: 'Physical Cash Wallet',
            logoText: 'CASH WALLET',
            type: 'bank',
            subType: 'Physical Cash & Currency Notes',
            accountNumber: 'Cash In Hand',
            fullNumber: 'Cash In Hand',
            isMasked: false,
            balance: 14500,
            statusText: '● Active Cash',
            statusClass: 'live',
            cardClass: 'card-cash',
            footerLeft: 'Wallet & Petty Cash',
            footerRight: 'Immediate Liquidity',
            rawCode: 'CASH',
            isCustom: false
          });
          this.saveAccounts(accs);
        }
        return accs;
      },
      saveAccounts(accs) {
        this._set(STORAGE_KEYS.ACCOUNTS, accs);
        FinSight.updateNavBadges();
      },
      addAccount(acc) {
        const accs = this.getAccounts();
        if (!acc.id) acc.id = 'acc-' + Date.now();
        accs.push(acc);
        this.saveAccounts(accs);
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.createAccount(acc).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }
        return accs;
      },
      deleteAccount(id) {
        let accs = this.getAccounts();
        accs = accs.filter(a => a.id !== id);
        this.saveAccounts(accs);
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.deleteAccount(id).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }
        return accs;
      },

      // Transactions
      getTransactions() {
        return this._get(STORAGE_KEYS.TRANSACTIONS, DEFAULT_TRANSACTIONS);
      },
      saveTransactions(txs) {
        this._set(STORAGE_KEYS.TRANSACTIONS, txs);
        FinSight.updateNavBadges();
      },
      addTransaction(newTx) {
        const list = this.getTransactions();
        if (!newTx.id) newTx.id = 'TX-' + Date.now();
        newTx.type = (newTx.type || '').toString().trim().toLowerCase();
        newTx.amount = Number(newTx.amount);

        if (newTx.type !== 'expense' && newTx.type !== 'income') {
          FinSight.showToast('⚠️ Transaction type must be "expense" or "income".', 4000, 'danger');
          return null;
        }
        if (!Number.isFinite(newTx.amount) || newTx.amount <= 0) {
          FinSight.showToast('⚠️ Transaction amount must be greater than ₹0.', 4000, 'danger');
          return null;
        }

        // Resolve target account BEFORE committing to enforce balance rules
        const amt = newTx.amount;
        const accs = this.getAccounts();
        let target = null;
        if (newTx.accountId === 'cash' || newTx.accountId === 'cash-wallet' || (newTx.account && newTx.account.toLowerCase().includes('cash'))) {
          target = accs.find(a => a.id === 'cash-wallet' || a.id === 'cash' || a.institution.toLowerCase().includes('cash'));
        } else if (newTx.accountId) {
          target = accs.find(a => a.id === newTx.accountId);
        }
        if (!target && newTx.account) {
          target = accs.find(a => a.institution && (a.institution.toLowerCase().includes(newTx.account.toLowerCase().split(' ')[0]) || (newTx.account.toLowerCase().includes(a.institution.toLowerCase().split(' ')[0]))));
        }
        if (!target) {
          target = accs.find(a => (a.type || '').toLowerCase() === 'bank') || accs[0];
        }

        if (target && newTx.type === 'expense') {
          const curBal = Number(target.balance) || 0;
          if (target.type === 'credit') {
            const limit = Number(target.creditLimit) || 0;
            if (limit > 0 && curBal + amt > limit) {
              FinSight.showToast(`⚠️ Expense exceeds credit limit on ${target.institution}.`, 4500, 'danger');
              return null;
            }
          } else if (curBal < amt) {
            FinSight.showToast(`⚠️ Insufficient balance in ${target.institution} (${FinSight.formatINR(curBal)} available).`, 4500, 'danger');
            return null;
          }
        }

        if (!newTx.month && FinSight.calendar) {
          newTx.month = FinSight.calendar.getCurrentMonthInfo().key;
        }
        if (!newTx.date && FinSight.calendar) {
          newTx.date = FinSight.calendar.formatTxDateLabel(newTx.month);
        }

        // Track pending transaction ID so syncWithBackend doesn't overwrite before POST settles
        if (!window._pendingFinSightTxIds) window._pendingFinSightTxIds = new Set();
        window._pendingFinSightTxIds.add(newTx.id);
        try {
          sessionStorage.setItem('finsight_last_added_tx', JSON.stringify({
            id: newTx.id,
            merchant: newTx.merchant,
            amount: newTx.amount,
            type: newTx.type,
            month: newTx.month,
            date: newTx.date,
            category: newTx.category
          }));
        } catch (e) { }

        list.unshift(newTx);
        this.saveTransactions(list);

        if (target) {
          if (newTx.type === 'expense') {
            if (target.type === 'credit') {
              target.balance = (target.balance || 0) + amt; // Credit dues increase
            } else {
              target.balance = (target.balance || 0) - amt; // Bank/Cash decreases
            }
          } else if (newTx.type === 'income') {
            if (target.type === 'credit') {
              target.balance = Math.max(0, (target.balance || 0) - amt);
            } else {
              target.balance = (target.balance || 0) + amt; // Bank/Cash increases
            }
          }
          this.saveAccounts(accs);
        }

        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.createTransaction(newTx)
            .then(() => {
              if (window._pendingFinSightTxIds) window._pendingFinSightTxIds.delete(newTx.id);
            })
            .catch(err => {
              if (window._pendingFinSightTxIds) window._pendingFinSightTxIds.delete(newTx.id);
              console.warn('[FinSight Backend] Sync error:', err);
            });
        }

        // Check monthly category budget limit & trigger reminder if approaching or exceeded
        if (newTx.type === 'expense') {
          const alertObj = FinSight.evaluateBudgetAlertForTx(newTx);
          if (alertObj) {
            setTimeout(() => {
              FinSight.showToast(alertObj.message, alertObj.duration, alertObj.variant);
            }, 140);
          }
        }

        return list;
      },
      deleteTransaction(id) {
        let list = this.getTransactions();
        const txToDelete = list.find(t => t.id === id);
        list = list.filter(t => t.id !== id);
        this.saveTransactions(list);

        // Revert account balance adjustment
        if (txToDelete && txToDelete.amount) {
          const amt = Number(txToDelete.amount);
          if (!isNaN(amt) && amt > 0) {
            const accs = this.getAccounts();
            let target = null;
            if (txToDelete.accountId === 'cash' || txToDelete.accountId === 'cash-wallet' || (txToDelete.account && txToDelete.account.toLowerCase().includes('cash'))) {
              target = accs.find(a => a.id === 'cash-wallet' || a.id === 'cash' || a.institution.toLowerCase().includes('cash'));
            } else if (txToDelete.accountId) {
              target = accs.find(a => a.id === txToDelete.accountId);
            }
            if (!target && txToDelete.account) {
              target = accs.find(a => a.institution && (a.institution.toLowerCase().includes(txToDelete.account.toLowerCase().split(' ')[0]) || (txToDelete.account.toLowerCase().includes(a.institution.toLowerCase().split(' ')[0]))));
            }
            if (!target) target = accs[0];

            if (target) {
              if (txToDelete.type === 'expense') {
                if (target.type === 'credit') {
                  target.balance = Math.max(0, (target.balance || 0) - amt);
                } else {
                  target.balance = (target.balance || 0) + amt;
                }
              } else if (txToDelete.type === 'income') {
                if (target.type !== 'credit') {
                  target.balance = (target.balance || 0) - amt;
                }
              }
              this.saveAccounts(accs);
            }
          }
        }

        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.deleteTransaction(id).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }

        return list;
      },

      // Goals
      getGoals() {
        return this._get(STORAGE_KEYS.GOALS, DEFAULT_GOALS);
      },
      saveGoals(goals) {
        this._set(STORAGE_KEYS.GOALS, goals);
        FinSight.updateNavBadges();
      },
      addGoal(goal) {
        const goals = this.getGoals();
        if (!goal.id) goal.id = 'goal-' + Date.now();
        if (typeof goal.currentAmount !== 'number') goal.currentAmount = 0;
        goals.unshift(goal);
        this.saveGoals(goals);
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.createGoal(goal).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }
        return goals;
      },
      updateGoal(id, updates) {
        const goals = this.getGoals();
        const idx = goals.findIndex(g => g.id === id);
        if (idx !== -1) {
          goals[idx] = { ...goals[idx], ...updates };
          this.saveGoals(goals);
          if (window.FinSight && window.FinSight.api) {
            window.FinSight.api.updateGoal(id, updates).catch(err => console.warn('[FinSight Backend] Sync error:', err));
          }
        }
        return goals;
      },
      deleteGoal(id) {
        let goals = this.getGoals();
        goals = goals.filter(g => g.id !== id);
        this.saveGoals(goals);
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.deleteGoal(id).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }
        return goals;
      },
      addFundsToGoal(goalId, amount, accountName = 'Liquid Funds') {
        const amt = Number(amount);
        if (!Number.isFinite(amt) || amt <= 0) {
          FinSight.showToast('⚠️ Goal contribution amount must be greater than ₹0.', 4000, 'danger');
          return null;
        }

        const goals = this.getGoals();
        const goal = goals.find(g => g.id === goalId);
        if (!goal) return null;

        // Require a real non-credit source account with sufficient balance BEFORE crediting the goal
        const accs = this.getAccounts();
        const accLower = (accountName || 'Liquid Funds').trim().toLowerCase();
        const isGeneric = ['liquid funds', 'other', 'default', 'bank'].includes(accLower);
        let matchingAcc = null;

        if (!isGeneric) {
          if (accLower.includes('cash')) {
            matchingAcc = accs.find(a => a.type !== 'credit' && (a.id === 'cash-wallet' || a.id === 'cash' || (a.institution && a.institution.toLowerCase().includes('cash'))));
          }
          if (!matchingAcc) {
            matchingAcc = accs.find(a => a.type !== 'credit' && ((a.id && a.id.toLowerCase() === accLower) || (a.institution && (a.institution.toLowerCase() === accLower || accountName.toLowerCase().includes(a.institution.toLowerCase().split(' ')[0])))));
          }
        } else {
          matchingAcc = accs
            .filter(a => a.type !== 'credit' && (Number(a.balance) || 0) >= amt)
            .sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0))[0] || null;
        }

        if (!matchingAcc || (Number(matchingAcc.balance) || 0) < amt) {
          const avail = matchingAcc ? FinSight.formatINR(matchingAcc.balance || 0) : '₹0';
          FinSight.showToast(`⚠️ Insufficient funds for goal contribution (${avail} available).`, 4500, 'danger');
          return null;
        }

        matchingAcc.balance = (Number(matchingAcc.balance) || 0) - amt;
        this.saveAccounts(accs);

        goal.currentAmount = (goal.currentAmount || 0) + amt;
        this.saveGoals(goals);

        // Record contribution
        const contribs = this.getGoalContributions();
        contribs.unshift({
          id: 'gc-' + Date.now(),
          goalId: goal.id,
          goalName: goal.name,
          amount: amt,
          date: 'Just now',
          account: matchingAcc.institution || accountName
        });
        this.saveGoalContributions(contribs);

        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.contributeGoal(goalId, amt, matchingAcc.institution || accountName).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }

        return goal;
      },

      // Goal Contributions
      getGoalContributions() {
        return this._get(STORAGE_KEYS.GOAL_CONTRIBUTIONS, DEFAULT_GOAL_CONTRIBUTIONS);
      },
      saveGoalContributions(list) {
        this._set(STORAGE_KEYS.GOAL_CONTRIBUTIONS, list);
      },

      // Transfers
      getTransfers() {
        return this._get(STORAGE_KEYS.TRANSFERS, DEFAULT_TRANSFERS);
      },
      saveTransfers(list) {
        this._set(STORAGE_KEYS.TRANSFERS, list);
      },
      addTransfer(t) {
        const amt = Number(t && t.amount);
        if (!Number.isFinite(amt) || amt <= 0) {
          FinSight.showToast('⚠️ Transfer amount must be greater than ₹0.', 4000, 'danger');
          return null;
        }
        const fromName = (t.fromName || '').trim();
        const toName = (t.toName || '').trim();
        if (!fromName || !toName || fromName.toLowerCase() === toName.toLowerCase()) {
          FinSight.showToast('⚠️ Source and destination accounts must be valid and different.', 4000, 'danger');
          return null;
        }
        const list = this.getTransfers();
        list.unshift({ ...t, amount: amt });
        this.saveTransfers(list);
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.createTransfer({ ...t, amount: amt }).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }
        return list;
      },

      // Rules
      getRules() {
        return this._get(STORAGE_KEYS.RULES, DEFAULT_RULES);
      },
      saveRules(rules) {
        this._set(STORAGE_KEYS.RULES, rules);
      },
      addRule(rule) {
        const rules = this.getRules();
        if (!rule.id) rule.id = 'rule-' + Date.now();
        rules.push(rule);
        this.saveRules(rules);
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.createRule(rule).catch(err => console.warn('[FinSight Backend] Sync error:', err));
        }
        return rules;
      },
      toggleRule(id) {
        const rules = this.getRules();
        const r = rules.find(rule => rule.id === id);
        if (r) {
          r.active = !r.active;
          this.saveRules(rules);
          if (window.FinSight && window.FinSight.api) {
            window.FinSight.api.toggleRule(id).catch(err => console.warn('[FinSight Backend] Sync error:', err));
          }
        }
        return rules;
      },

      // Gateways
      getGateways() {
        return this._get(STORAGE_KEYS.GATEWAYS, DEFAULT_GATEWAYS);
      },
      saveGateways(list) {
        this._set(STORAGE_KEYS.GATEWAYS, list);
      },
      addGateway(gw) {
        const list = this.getGateways();
        if (!gw.id) gw.id = 'gw-' + Date.now();
        list.push(gw);
        this.saveGateways(list);
        return list;
      },

      // Sync Stream
      getSyncStream() {
        return this._get(STORAGE_KEYS.SYNC_STREAM, DEFAULT_SYNC_STREAM);
      },
      saveSyncStream(list) {
        this._set(STORAGE_KEYS.SYNC_STREAM, list);
      },
      addSyncEvent(evt) {
        const list = this.getSyncStream();
        list.unshift(evt);
        this.saveSyncStream(list);
        return list;
      },

      // Insights State
      getInsightsState() {
        return this._get(STORAGE_KEYS.INSIGHTS_STATE, {
          autoOptimized: false,
          dismissed: [],
          rules: { foodCap: 8000, autoSweep: false, pauseStreaming: false, elssBookmarked: false }
        });
      },
      saveInsightsState(st) {
        this._set(STORAGE_KEYS.INSIGHTS_STATE, st);
      },

      // Analytics Targets
      getAnalyticsTargets() {
        return this._get(STORAGE_KEYS.ANALYTICS_TARGETS, {
          projectedCorpus: 985000,
          monthlyTarget: 35000,
          timeframe: '1Y'
        });
      },
      saveAnalyticsTargets(targets) {
        this._set(STORAGE_KEYS.ANALYTICS_TARGETS, targets);
      },

      // Scanner State
      getScannerState() {
        return this._get(STORAGE_KEYS.SCANNER_STATE, {
          billsParsed: 24,
          totalExtracted: 42890
        });
      },
      saveScannerState(st) {
        this._set(STORAGE_KEYS.SCANNER_STATE, st);
      },

      // Monthly Category Budgets
      getBudgets() {
        return this._get(STORAGE_KEYS.BUDGETS, DEFAULT_BUDGETS);
      },
      saveBudgets(budgets) {
        const clean = Array.isArray(budgets) ? budgets : DEFAULT_BUDGETS;
        this._set(STORAGE_KEYS.BUDGETS, clean);
        FinSight.syncCategorySelects();
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.saveBudgetsBulk(clean).catch(err => {
            console.warn('[FinSight Backend] Budget bulk sync error:', err);
          });
        }
      },
      upsertBudget(budget) {
        const list = this.getBudgets();
        const cat = (budget.category || '').trim();
        if (!cat) return list;
        const idx = list.findIndex(b => b.category.toLowerCase() === cat.toLowerCase());
        const item = {
          id: budget.id || (idx >= 0 ? list[idx].id : `bdg-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`),
          category: cat,
          label: (budget.label || '').trim() || cat,
          icon: budget.icon || '💳',
          monthlyLimit: Math.max(0, Number(budget.monthlyLimit) || 0),
          alertThreshold: Math.min(100, Math.max(10, Number(budget.alertThreshold) || 85))
        };
        if (idx >= 0) {
          list[idx] = item;
        } else {
          list.push(item);
        }
        this._set(STORAGE_KEYS.BUDGETS, list);
        FinSight.syncCategorySelects();
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.upsertBudget(item).catch(err => {
            console.warn('[FinSight Backend] Budget upsert sync error:', err);
          });
        }
        return list;
      },
      deleteBudget(budgetId) {
        let list = this.getBudgets();
        list = list.filter(b => b.id !== budgetId);
        this._set(STORAGE_KEYS.BUDGETS, list);
        FinSight.syncCategorySelects();
        if (window.FinSight && window.FinSight.api) {
          window.FinSight.api.deleteBudget(budgetId).catch(err => {
            console.warn('[FinSight Backend] Budget delete sync error:', err);
          });
        }
        return list;
      },

      /**
       * Reset all temporary browser data back to initial demo seeds
       */
      resetAllData() {
        Object.values(STORAGE_KEYS).forEach(key => {
          try {
            localStorage.removeItem(key);
          } catch (e) { }
        });
        try {
          sessionStorage.clear();
        } catch (e) { }

        FinSight.showToast('🔄 Browser storage reset to initial demo state!');
        setTimeout(() => window.location.reload(), 450);
      },

      /**
       * Asynchronously synchronize with persistent SQLite + FastAPI backend
       */
      async syncWithBackend() {
        if (!window.FinSight || !window.FinSight.api) return;
        try {
          const isHealthy = await window.FinSight.api.checkHealth();
          if (!isHealthy) return;
          if (!window.FinSight.api.getToken()) return;

          // Update storage status pill to indicate persistent SQLite backend connected
          const pillLabel = document.querySelector('.storage-label');
          const storageDot = document.querySelector('.storage-dot');
          const pill = document.getElementById('storageStatusPill');
          if (pillLabel) pillLabel.textContent = 'SQLite Backend Active';
          if (storageDot) storageDot.style.background = 'var(--accent-teal)';
          if (pill) pill.title = 'Connected to persistent SQLite3 database (finsight.db) via FastAPI backend.';

          // Ensure localStorage doesn't hold another account's cached data
          const sessionUser = window.FinSight.api.getUser();
          const activeId = localStorage.getItem('finsight_active_user_id');
          if (sessionUser && sessionUser.id && activeId && activeId !== sessionUser.id) {
            if (typeof window.FinSight.api.clearStoreCache === 'function') {
              window.FinSight.api.clearStoreCache();
            }
            localStorage.setItem('finsight_active_user_id', sessionUser.id);
          }

          // Parallel fetch from SQLite backend across all hubs
          const [accs, txs, goals, goalContribs, rules, transfers, gateways, stream, budgets, scannerSt, analyticsRes, insightsRes] = await Promise.allSettled([
            window.FinSight.api.getAccounts(),
            window.FinSight.api.getTransactions(),
            window.FinSight.api.getGoals(),
            window.FinSight.api.getGoalContributions(),
            window.FinSight.api.getRules(),
            window.FinSight.api.getTransfers(),
            window.FinSight.api.getGateways(),
            window.FinSight.api.getSyncStream(),
            window.FinSight.api.getBudgets(),
            window.FinSight.api.getScannerState(),
            window.FinSight.api.getAnalytics(),
            window.FinSight.api.getInsights()
          ]);

          let hasChanges = false;
          if (accs.status === 'fulfilled' && Array.isArray(accs.value)) {
            localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accs.value));
            hasChanges = true;
          }
          if (txs.status === 'fulfilled' && Array.isArray(txs.value)) {
            let mergedTxs = txs.value;
            if (window._pendingFinSightTxIds && window._pendingFinSightTxIds.size > 0) {
              const localTxs = this.getTransactions() || [];
              const remoteIds = new Set(mergedTxs.map(t => t.id));
              const pendingLocal = localTxs.filter(t => window._pendingFinSightTxIds.has(t.id) && !remoteIds.has(t.id));
              if (pendingLocal.length > 0) {
                mergedTxs = [...pendingLocal, ...mergedTxs];
              }
            }
            localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(mergedTxs));
            hasChanges = true;
          }
          if (goals.status === 'fulfilled' && Array.isArray(goals.value)) {
            localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(goals.value));
            hasChanges = true;
          }
          if (goalContribs.status === 'fulfilled' && Array.isArray(goalContribs.value)) {
            localStorage.setItem(STORAGE_KEYS.GOAL_CONTRIBUTIONS, JSON.stringify(goalContribs.value));
            hasChanges = true;
          }
          if (rules.status === 'fulfilled' && Array.isArray(rules.value)) {
            localStorage.setItem(STORAGE_KEYS.RULES, JSON.stringify(rules.value));
            hasChanges = true;
          }
          if (transfers.status === 'fulfilled' && Array.isArray(transfers.value)) {
            localStorage.setItem(STORAGE_KEYS.TRANSFERS, JSON.stringify(transfers.value));
            hasChanges = true;
          }
          if (gateways.status === 'fulfilled' && Array.isArray(gateways.value)) {
            localStorage.setItem(STORAGE_KEYS.GATEWAYS, JSON.stringify(gateways.value));
            hasChanges = true;
          }
          if (stream.status === 'fulfilled' && Array.isArray(stream.value)) {
            localStorage.setItem(STORAGE_KEYS.SYNC_STREAM, JSON.stringify(stream.value));
            hasChanges = true;
          }
          if (budgets.status === 'fulfilled' && Array.isArray(budgets.value)) {
            localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets.value));
            FinSight.syncCategorySelects();
            hasChanges = true;
          }
          if (scannerSt.status === 'fulfilled' && scannerSt.value) {
            localStorage.setItem(STORAGE_KEYS.SCANNER_STATE, JSON.stringify(scannerSt.value));
            hasChanges = true;
          }
          if (analyticsRes.status === 'fulfilled' && analyticsRes.value && analyticsRes.value.targets) {
            localStorage.setItem(STORAGE_KEYS.ANALYTICS_TARGETS, JSON.stringify(analyticsRes.value.targets));
            hasChanges = true;
          }
          if (insightsRes.status === 'fulfilled' && Array.isArray(insightsRes.value)) {
            const existingIns = this._get(STORAGE_KEYS.INSIGHTS_STATE, { autoOptimized: false, dismissed: [], configured: [] });
            existingIns.serverInsights = insightsRes.value;
            localStorage.setItem(STORAGE_KEYS.INSIGHTS_STATE, JSON.stringify(existingIns));
            hasChanges = true;
          }

          if (hasChanges) {
            FinSight.updateNavBadges();
            window.dispatchEvent(new CustomEvent('finsight:store-update', { detail: { key: 'all' } }));
          }
        } catch (err) {
          console.log('[FinSight Backend Sync] Local mode active:', err.message);
        }
      }
    },

    /**
     * Form Autosave & Draft Recovery (using sessionStorage)
     * Keeps unsubmitted user typing preserved in the browser across modal closes or page reloads.
     */
    initFormAutosave() {
      const forms = document.querySelectorAll('form[id]');
      forms.forEach(form => {
        const formId = form.id;
        const draftKey = `finsight_draft_${formId}`;

        // Restore draft if present
        try {
          const saved = sessionStorage.getItem(draftKey);
          if (saved) {
            const data = JSON.parse(saved);
            Object.keys(data).forEach(field => {
              const input = form.elements[field];
              if (input && !input.value) {
                input.value = data[field];
              }
            });
          }
        } catch (e) { }

        // Listen for user typing
        form.addEventListener('input', () => {
          const formData = {};
          Array.from(form.elements).forEach(el => {
            const key = el.name || el.id;
            if (key && el.type !== 'password' && el.type !== 'submit' && el.type !== 'button') {
              formData[key] = el.value;
            }
          });
          try {
            sessionStorage.setItem(draftKey, JSON.stringify(formData));
          } catch (e) { }
        });

        // Clear draft on submit
        form.addEventListener('submit', () => {
          try {
            sessionStorage.removeItem(draftKey);
          } catch (e) { }
        });
      });
    },

    /**
     * In-Browser Storage Status Pill
     * Renders a clear indicator in the sidebar so the user knows data is stored in the browser with 1-click reset.
     */
    initStorageIndicator() {
      const sidebar = document.querySelector('.sidebar');
      if (!sidebar) return;

      let pill = document.getElementById('storageStatusPill');
      if (!pill) {
        const userBox = sidebar.querySelector('.user-box');
        pill = document.createElement('div');
        pill.className = 'storage-status-pill';
        pill.id = 'storageStatusPill';
        pill.title = 'All data you enter is stored temporarily in your browser using JavaScript only (zero server required).';
        pill.innerHTML = `
          <div class="storage-left">
            <span class="storage-dot"></span>
            <span class="storage-label">Local Storage Active</span>
          </div>
          <button type="button" class="storage-reset-btn" id="resetDemoDataBtn" title="Reset temporary data to defaults">Reset</button>
        `;

        if (userBox) {
          userBox.parentNode.insertBefore(pill, userBox.nextSibling);
        } else {
          sidebar.appendChild(pill);
        }
      }

      const resetBtn = document.getElementById('resetDemoDataBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          if (confirm('Reset all temporary data stored in this browser back to default demo state?')) {
            FinSight.store.resetAllData();
          }
        });
      }
    },

    /**
     * Dynamic Nav Badges
     */
    updateNavBadges() {
      const goalsBadge = document.getElementById('goalsNavBadge') || document.querySelector('a[href="goals.html"] .nav-badge');
      if (goalsBadge) {
        goalsBadge.textContent = this.store.getGoals().length;
      }

      const accountsBadge = document.getElementById('accountsNavBadge') || document.querySelector('a[href="accounts.html"] .nav-badge');
      if (accountsBadge) {
        accountsBadge.textContent = this.store.getAccounts().length;
      }

      const txNavBadge = document.querySelector('a[href="transactions.html"] .nav-badge');
      if (txNavBadge) {
        txNavBadge.textContent = this.store.getTransactions().length;
      }
    },

    /**
     * Authenticated User Profile & Account Switcher in Sidebar
     */
    async initUserAuthProfile() {
      if (!this.api) return;

      const userBox = document.querySelector('.sidebar .user-box');
      if (!userBox) return;

      // Render active user info immediately from cache if available
      let currentUser = this.api.getUser();
      const renderProfile = (user) => {
        if (!user) return;
        const avatarEl = userBox.querySelector('.avatar');
        const nameEl = userBox.querySelector('.user-name');
        const statusEl = userBox.querySelector('.user-status');

        if (avatarEl) avatarEl.textContent = user.avatarInitials || 'US';
        if (nameEl) nameEl.textContent = user.name || 'User';
        if (statusEl) statusEl.textContent = user.email || 'Active Account';

        // Personalize dashboard greeting if present
        const greetingH1 = document.querySelector('.top-bar h1');
        if (greetingH1 && greetingH1.textContent.toLowerCase().includes('good')) {
          const firstName = (user.name || 'User').split(' ')[0];
          greetingH1.textContent = `Good evening, ${firstName}`;
        }
      };

      if (currentUser) {
        renderProfile(currentUser);
      }

      // Add Sign Out / Switch Account action controls to userBox
      if (!document.getElementById('authUserActions')) {
        const actionsDiv = document.createElement('div');
        actionsDiv.id = 'authUserActions';
        actionsDiv.style.cssText = 'display: flex; gap: 6px; margin-top: 8px;';
        actionsDiv.innerHTML = `
          <a href="login.html" id="switchAccountBtn" style="flex: 1; text-align: center; font-size: 11px; font-weight: 600; padding: 5px 8px; border-radius: 7px; background: rgba(124, 58, 237, 0.25); color: #ddd6fe; text-decoration: none; border: 1px solid rgba(124, 58, 237, 0.4);">Switch / + Account</a>
          <button type="button" id="logoutBtn" style="font-size: 11px; font-weight: 600; padding: 5px 8px; border-radius: 7px; background: rgba(239, 68, 68, 0.18); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.3); cursor: pointer;">Logout</button>
        `;
        const userInfo = userBox.querySelector('.user-info');
        if (userInfo) {
          userInfo.appendChild(actionsDiv);
        } else {
          userBox.appendChild(actionsDiv);
        }

        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
          logoutBtn.addEventListener('click', async () => {
            localStorage.setItem('finsight_logged_out', '1');
            await FinSight.api.logout();
            if (typeof FinSight.api.clearStoreCache === 'function') {
              FinSight.api.clearStoreCache();
            }
            Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
            window.location.href = 'login.html';
          });
        }
      }

      // Verify token with backend if available, otherwise handle unauthenticated access
      if (this.api.getToken()) {
        try {
          const prevUserId = localStorage.getItem('finsight_active_user_id');
          const freshUser = await this.api.getMe();
          if (freshUser) {
            if (prevUserId && prevUserId !== freshUser.id && typeof this.api.clearStoreCache === 'function') {
              this.api.clearStoreCache();
            }
            this.api.setSession(this.api.getToken(), freshUser);
            renderProfile(freshUser);
            if (prevUserId && prevUserId !== freshUser.id && this.store && typeof this.store.syncWithBackend === 'function') {
              this.store.syncWithBackend();
            }
          }
        } catch (err) {
          // Invalid or expired session token -> redirect to login
          if (err.status === 401 || (err.message && (err.message.includes('401') || err.message.toLowerCase().includes('sign in') || err.message.toLowerCase().includes('authentication')))) {
            this.api.clearSession();
            Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
            window.location.href = 'login.html';
          }
        }
      } else {
        // Backend enforces strict Bearer authentication -> redirect unauthenticated users to login
        const isHealthOk = await this.api.checkHealth();
        if (isHealthOk) {
          this.api.clearSession();
          Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
          window.location.href = 'login.html';
        }
      }
    },

    /**
     * Initialize on DOM ready
     */
    init() {
      this.calendar.syncMonthSelects();
      this.syncCategorySelects();
      this.initModals();
      this.initFormAutosave();
      this.initStorageIndicator();
      this.updateNavBadges();
      setTimeout(() => {
        this.initUserAuthProfile();
        if (this.store && typeof this.store.syncWithBackend === 'function') {
          this.store.syncWithBackend();
        }
      }, 50);
    }
  };

  // Expose to window
  window.FinSight = FinSight;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => FinSight.init());
  } else {
    FinSight.init();
  }

})(window, document);

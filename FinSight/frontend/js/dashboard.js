/**
 * FinSight — Dashboard Controller
 * Powers index.html: Interactive Month Switcher, Dynamic Monthly Cashflow Graphs,
 * SVG chart tooltips, recent transaction rendering, AI advice carousel, and real-time parameter recalculation.
 */

(function () {
  'use strict';

  // Default fallback monthly budgets (overridden dynamically by FinSight.store.getBudgets())
  const DEFAULT_BUDGET_FALLBACK = [
    { id: 'bdg-food', category: 'Food', label: 'Food & Dining', icon: '🍔', monthlyLimit: 8000, alertThreshold: 85 },
    { id: 'bdg-shopping', category: 'Shopping', label: 'Shopping & Retail', icon: '🛒', monthlyLimit: 10000, alertThreshold: 85 },
    { id: 'bdg-utilities', category: 'Utilities', label: 'Utilities & Bills', icon: '⚡', monthlyLimit: 5000, alertThreshold: 85 },
    { id: 'bdg-commute', category: 'Commute', label: 'Commute & Travel', icon: '🚗', monthlyLimit: 4000, alertThreshold: 85 },
    { id: 'bdg-entertainment', category: 'Entertainment', label: 'Entertainment & Subscriptions', icon: '🎬', monthlyLimit: 2500, alertThreshold: 85 },
    { id: 'bdg-investments', category: 'Investments', label: 'Investments & SIPs', icon: '📈', monthlyLimit: 15000, alertThreshold: 90 },
    { id: 'bdg-health', category: 'Health', label: 'Health & Medical', icon: '🏥', monthlyLimit: 3000, alertThreshold: 85 },
    { id: 'bdg-general', category: 'General', label: 'General Expenses', icon: '💳', monthlyLimit: 5000, alertThreshold: 85 }
  ];

  function getAllocatedBudgets() {
    if (window.FinSight && FinSight.store && typeof FinSight.store.getBudgets === 'function') {
      const list = FinSight.store.getBudgets();
      if (FinSight.store._hasAuthToken && FinSight.store._hasAuthToken()) {
        return Array.isArray(list) ? list : [];
      }
      if (Array.isArray(list) && list.length > 0) return list;
    }
    return DEFAULT_BUDGET_FALLBACK;
  }

  function findBudgetConfig(categoryKey) {
    const keyLower = (categoryKey || 'General').trim().toLowerCase();
    const budgets = getAllocatedBudgets();
    return budgets.find(b =>
      b.category.toLowerCase() === keyLower ||
      (b.label && b.label.toLowerCase() === keyLower)
    ) || { category: categoryKey || 'General', label: categoryKey || 'General', icon: '💳', monthlyLimit: 5000, alertThreshold: 85 };
  }

  function getTotalMonthlyBudgetCap() {
    const budgets = getAllocatedBudgets();
    const sum = budgets.reduce((acc, b) => acc + (Number(b.monthlyLimit) || 0), 0);
    if (window.FinSight && FinSight.store && FinSight.store._hasAuthToken && FinSight.store._hasAuthToken()) {
      return sum;
    }
    return sum > 0 ? sum : 35000;
  }

  // Historical baseline presets keyed by YYYY-MM for demo continuity
  const HISTORICAL_BASELINES = {
    '2026-04': {
      baseInflow: 62000,
      baseOutflow: 28500,
      intervals: [
        { label: '1–7 Apr', income: 62000, spend: 5800, note: 'TechCorp Salary Credit' },
        { label: '8–14 Apr', income: 0, spend: 7900, note: 'Dining & Weekend Getaway' },
        { label: '15–21 Apr', income: 0, spend: 6200, note: 'Shopping & Groceries' },
        { label: '22–28 Apr', income: 0, spend: 5800, note: 'Utilities & Fuel' },
        { label: '29–30 Apr', income: 0, spend: 2800, note: 'End-of-month Dining' }
      ],
      categories: [
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 7900 },
        { name: 'Travel & Trips', key: 'Commute', icon: '🏖️', amount: 6850 },
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 6800 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 3850 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 3100 }
      ]
    },
    '2026-05': {
      baseInflow: 65000,
      baseOutflow: 31200,
      intervals: [
        { label: '1–7 May', income: 65000, spend: 6400, note: 'TechCorp Salary Credit' },
        { label: '8–14 May', income: 0, spend: 8900, note: 'Summer Wardrobe & Retail' },
        { label: '15–21 May', income: 0, spend: 6700, note: 'Dining & Health Checkup' },
        { label: '22–28 May', income: 0, spend: 5800, note: 'Power & Broadband Utility' },
        { label: '29–31 May', income: 0, spend: 3400, note: 'Weekend Entertainment' }
      ],
      categories: [
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 9200 },
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 8800 },
        { name: 'Health & Medical', key: 'Health', icon: '🏥', amount: 5700 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 4100 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 3400 }
      ]
    },
    '2026-06': {
      baseInflow: 65000,
      baseOutflow: 27800,
      intervals: [
        { label: '1–7 Jun', income: 65000, spend: 5200, note: 'TechCorp Salary Credit' },
        { label: '8–14 Jun', income: 0, spend: 5800, note: 'Dining & Food Orders' },
        { label: '15–21 Jun', income: 0, spend: 8400, note: 'Software Subscriptions & Tech' },
        { label: '22–28 Jun', income: 0, spend: 5600, note: 'Electricity & Gas Bills' },
        { label: '29–30 Jun', income: 0, spend: 2800, note: 'Commute & Fuel' }
      ],
      categories: [
        { name: 'Tech & Hardware', key: 'General', icon: '💻', amount: 7450 },
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 7450 },
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 6100 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 3900 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 2900 }
      ]
    },
    '2026-07': {
      baseInflow: 68000,
      baseOutflow: 34500,
      intervals: [
        { label: '1–7 Jul', income: 65000, spend: 6100, note: 'TechCorp Salary Credit' },
        { label: '8–14 Jul', income: 0, spend: 12400, note: 'Amazon Prime Day Electronics' },
        { label: '15–21 Jul', income: 3000, spend: 6800, note: 'Freelance Wire & Dining' },
        { label: '22–28 Jul', income: 0, spend: 5900, note: 'Utilities & Subscriptions' },
        { label: '29–31 Jul', income: 0, spend: 3300, note: 'Weekend Trip & Commute' }
      ],
      categories: [
        { name: 'Shopping (Prime Sale)', key: 'Shopping', icon: '🛒', amount: 12800 },
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 8100 },
        { name: 'Travel & Trips', key: 'Commute', icon: '🏝️', amount: 5500 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 4200 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 3900 }
      ]
    },
    '2026-08': {
      baseInflow: 68000,
      baseOutflow: 29400,
      intervals: [
        { label: '1–7 Aug', income: 65000, spend: 5900, note: 'TechCorp Salary Credit' },
        { label: '8–14 Aug', income: 0, spend: 7800, note: 'Dining & Getaway' },
        { label: '15–21 Aug', income: 3000, spend: 6200, note: 'Freelance Wire & Shopping' },
        { label: '22–28 Aug', income: 0, spend: 6100, note: 'Adani Power & Fuel' },
        { label: '29–31 Aug', income: 0, spend: 3400, note: 'Zerodha SIP & Dining' }
      ],
      categories: [
        { name: 'Investments & SIP', key: 'Investments', icon: '📈', amount: 10000 },
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 8900 },
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 5650 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 4050 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 800 }
      ]
    },
    '2026-09': {
      baseInflow: 74000,
      baseOutflow: 28410,
      intervals: [
        { label: '1–7 Sep', income: 65000, spend: 6450, note: 'TechCorp Salary & Groceries' },
        { label: '8–14 Sep', income: 9000, spend: 5820, note: 'Freelance Wire & Dining' },
        { label: '15–21 Sep', income: 0, spend: 7140, note: 'Amazon India & Subscriptions' },
        { label: '22–28 Sep', income: 0, spend: 5910, note: 'Utilities & Uber Premier' },
        { label: '29–30 Sep', income: 0, spend: 3090, note: 'Weekend Dining & Coffee' }
      ],
      categories: [
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 9420 },
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 7850 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 4140 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 3150 },
        { name: 'Streaming', key: 'Entertainment', icon: '🎬', amount: 1849 },
        { name: 'Health & Fitness', key: 'Health', icon: '🏥', amount: 2001 }
      ]
    },
    '2026-10': {
      baseInflow: 76000,
      baseOutflow: 32650,
      intervals: [
        { label: '1–7 Oct', income: 68000, spend: 6900, note: 'TechCorp Salary & Groceries' },
        { label: '8–14 Oct', income: 0, spend: 9400, note: 'Festive Shopping & Gifts' },
        { label: '15–21 Oct', income: 8000, spend: 7200, note: 'Freelance Retainer & Dining' },
        { label: '22–28 Oct', income: 0, spend: 5850, note: 'Adani Power & Broadband' },
        { label: '29–31 Oct', income: 0, spend: 3300, note: 'Diwali Outings & Fuel' }
      ],
      categories: [
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 10850 },
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 9100 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 4350 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 3650 },
        { name: 'Investments & SIP', key: 'Investments', icon: '📈', amount: 4700 }
      ]
    },
    '2026-11': {
      baseInflow: 72500,
      baseOutflow: 29800,
      intervals: [
        { label: '1–7 Nov', income: 68000, spend: 6150, note: 'TechCorp Salary Credit' },
        { label: '8–14 Nov', income: 0, spend: 7450, note: 'Winter Wardrobe & Dining' },
        { label: '15–21 Nov', income: 4500, spend: 6800, note: 'Dividend Credit & Groceries' },
        { label: '22–28 Nov', income: 0, spend: 6100, note: 'Utilities & Metro Pass' },
        { label: '29–30 Nov', income: 0, spend: 3300, note: 'Weekend Cafe & Movies' }
      ],
      categories: [
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 8950 },
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 8100 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 4250 },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: 3400 },
        { name: 'Streaming', key: 'Entertainment', icon: '🎬', amount: 2100 },
        { name: 'Health & Fitness', key: 'Health', icon: '🏥', amount: 3000 }
      ]
    },
    '2026-12': {
      baseInflow: 81000,
      baseOutflow: 31400,
      intervals: [
        { label: '1–7 Dec', income: 70000, spend: 6800, note: 'TechCorp Salary & Year-End Groceries' },
        { label: '8–14 Dec', income: 11000, spend: 7900, note: 'Year-End Bonus & Dining' },
        { label: '15–21 Dec', income: 0, spend: 7400, note: 'Holiday Travel & Gifts' },
        { label: '22–28 Dec', income: 0, spend: 5900, note: 'Utilities & Subscriptions' },
        { label: '29–31 Dec', income: 0, spend: 3400, note: 'New Year Eve Celebration' }
      ],
      categories: [
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 9600 },
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: 8900 },
        { name: 'Commute & Travel', key: 'Commute', icon: '🚗', amount: 5200 },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: 4300 },
        { name: 'Streaming', key: 'Entertainment', icon: '🎬', amount: 1900 },
        { name: 'Health & Fitness', key: 'Health', icon: '🏥', amount: 1500 }
      ]
    }
  };

  function getCalendarMonths(count = 6, refDate = new Date()) {
    if (window.FinSight && window.FinSight.calendar) {
      return window.FinSight.calendar.getRollingMonths(count, refDate);
    }
    const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const list = [];
    for (let offset = count - 1; offset >= 0; offset--) {
      const dt = new Date(refDate.getFullYear(), refDate.getMonth() - offset, 1);
      const y = dt.getFullYear();
      const m = dt.getMonth();
      const days = new Date(y, m + 1, 0).getDate();
      list.push({
        key: SHORT[m],
        shortName: SHORT[m],
        fullName: FULL[m],
        name: `${FULL[m]} ${y}`,
        year: y,
        monthIndex: m,
        days,
        yearMonthKey: `${y}-${String(m + 1).padStart(2, '0')}`,
        isCurrent: offset === 0
      });
    }
    return list;
  }

  function buildWeeklyIntervals(shortName, days) {
    const endLabel = days > 29 ? `29–${days} ${shortName}` : (days === 29 ? `29 ${shortName}` : `22–${days} ${shortName}`);
    const intervals = [
      { label: `1–7 ${shortName}`, income: 0, spend: 0, note: '' },
      { label: `8–14 ${shortName}`, income: 0, spend: 0, note: '' },
      { label: `15–21 ${shortName}`, income: 0, spend: 0, note: '' }
    ];
    if (days > 28) {
      intervals.push({ label: `22–28 ${shortName}`, income: 0, spend: 0, note: '' });
      intervals.push({ label: endLabel, income: 0, spend: 0, note: '' });
    } else {
      intervals.push({ label: `22–${days} ${shortName}`, income: 0, spend: 0, note: '' });
    }
    return intervals;
  }

  function generateDummyMonthBaseline(m) {
    const idx = m.monthIndex || 0;
    const salary = 66000 + ((idx % 4) * 2000);
    const sideInflow = idx % 2 === 0 ? 5500 + ((idx % 3) * 1500) : 0;
    const w1Spend = 5400 + ((idx * 350) % 1600);
    const w2Spend = 6800 + ((idx * 450) % 2100);
    const w3Spend = 6100 + ((idx * 300) % 1800);
    const w4Spend = 5300 + ((idx * 250) % 1400);
    const w5Spend = m.days > 28 ? (2900 + ((idx * 200) % 900)) : 0;

    const intervals = buildWeeklyIntervals(m.shortName, m.days);
    if (intervals[0]) { intervals[0].income = salary; intervals[0].spend = w1Spend; intervals[0].note = 'Monthly Salary & Essentials'; }
    if (intervals[1]) { intervals[1].income = 0; intervals[1].spend = w2Spend; intervals[1].note = 'Dining & Retail Shopping'; }
    if (intervals[2]) { intervals[2].income = sideInflow; intervals[2].spend = w3Spend; intervals[2].note = sideInflow ? 'Freelance / Dividend & Groceries' : 'Groceries & Commute'; }
    if (intervals[3]) { intervals[3].income = 0; intervals[3].spend = w4Spend; intervals[3].note = 'Utilities & Subscriptions'; }
    if (intervals[4]) { intervals[4].income = 0; intervals[4].spend = w5Spend; intervals[4].note = 'End-of-Month Dining & Leisure'; }

    const totalOutflow = intervals.reduce((acc, it) => acc + it.spend, 0);
    const foodAmt = Math.round(totalOutflow * 0.31);
    const shopAmt = Math.round(totalOutflow * 0.27);
    const utilAmt = Math.round(totalOutflow * 0.15);
    const commuteAmt = Math.round(totalOutflow * 0.12);
    const entAmt = Math.max(0, totalOutflow - (foodAmt + shopAmt + utilAmt + commuteAmt));

    return {
      baseInflow: salary + sideInflow,
      baseOutflow: totalOutflow,
      intervals,
      categories: [
        { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: foodAmt },
        { name: 'Shopping', key: 'Shopping', icon: '🛒', amount: shopAmt },
        { name: 'Utilities', key: 'Utilities', icon: '⚡', amount: utilAmt },
        { name: 'Commute', key: 'Commute', icon: '🚗', amount: commuteAmt },
        { name: 'Entertainment', key: 'Entertainment', icon: '🎬', amount: entAmt }
      ]
    };
  }

  function buildCalendarMonthsConfig(refDate = new Date()) {
    const rolling = getCalendarMonths(6, refDate);
    return rolling.map(m => {
      const hist = HISTORICAL_BASELINES[m.yearMonthKey] || generateDummyMonthBaseline(m);
      return {
        key: m.key,
        name: m.name,
        shortName: m.shortName,
        year: m.year,
        yearMonthKey: m.yearMonthKey,
        isCurrent: m.isCurrent,
        title: `${m.name} Cashflow Breakdown`,
        subtitle: `Weekly analysis of inflows vs outbound expenditures for ${m.name}`,
        tag: m.isCurrent ? `${m.shortName} ${m.year} (Current)` : `${m.shortName} ${m.year}`,
        days: m.days,
        baseInflow: hist.baseInflow,
        baseOutflow: hist.baseOutflow,
        intervals: JSON.parse(JSON.stringify(hist.intervals)),
        categories: JSON.parse(JSON.stringify(hist.categories))
      };
    });
  }

  function buildSixMonthTrendConfig(monthsConfig) {
    const first = monthsConfig[0];
    const last = monthsConfig[monthsConfig.length - 1];
    let totalDays = 0;
    let baseInflow = 0;
    let baseOutflow = 0;
    const intervals = [];
    const categoryTotals = {};

    monthsConfig.forEach(m => {
      totalDays += m.days;
      baseInflow += m.baseInflow;
      baseOutflow += m.baseOutflow;
      intervals.push({
        label: m.shortName,
        year: m.year,
        income: m.baseInflow,
        spend: m.baseOutflow,
        note: `${m.name} Total`
      });
      m.categories.forEach(c => {
        const key = c.key || c.name;
        if (!categoryTotals[key]) {
          categoryTotals[key] = { name: c.name, key, icon: c.icon, amount: 0 };
        }
        categoryTotals[key].amount += c.amount;
      });
    });

    return {
      key: '6M',
      name: `6-Month Combined Trend (${first.shortName} ${first.year} – ${last.shortName} ${last.year})`,
      shortName: '6M Trend',
      year: last.year,
      title: '6-Month Cashflow Trend Overview',
      subtitle: `Comparative trajectory from ${first.name} through ${last.name}`,
      tag: '6M Overview',
      days: totalDays,
      baseInflow,
      baseOutflow,
      intervals,
      categories: Object.values(categoryTotals)
    };
  }

  let MONTHS_CONFIG = buildCalendarMonthsConfig();
  let SIX_MONTH_TREND = buildSixMonthTrendConfig(MONTHS_CONFIG);
  let trackedCalendarYM = MONTHS_CONFIG[MONTHS_CONFIG.length - 1].yearMonthKey;

  // State — defaults to current calendar month
  let activeMonthIndex = MONTHS_CONFIG.length - 1;
  let activeMonthKey = MONTHS_CONFIG[activeMonthIndex].key;
  let is6MView = false;
  let activeTxFilter = 'all';
  let activeSeriesMode = 'all'; // 'all' | 'spend' | 'income'

  // Smart Insights Carousel Dataset
  const INSIGHTS = [
    {
      content: `<p>Food spending is up <strong>22%</strong> this month, mostly from delivery orders on weekdays.</p><p>Cutting <strong>2 orders a week</strong> could save about <strong>₹1,800/month</strong> towards your Net Worth target.</p>`,
      actionText: '🎯 Set Food Budget Rule',
      actionToast: 'Food budget limit rule configured! Alert threshold set at ₹8,000.'
    },
    {
      content: `<p>You maintain <strong>₹1,45,000</strong> in secondary ICICI savings earning 2.70% p.a.</p><p>Activating <strong>Auto-Sweep FD linkage</strong> earns <strong>6.80% p.a. (+₹7,800/yr)</strong> with zero lock-in penalty.</p>`,
      actionText: '⚡ Enable Auto-Sweep Linkage',
      actionToast: 'Auto-Sweep linked to ICICI Savings! Estimated annual interest: +₹7,800.'
    },
    {
      content: `<p>You have <strong>₹45,000 remaining headroom</strong> under Section 80C before 31 March.</p><p>Allocating into <strong>ELSS Mutual Funds</strong> saves 30% direct tax while compounding capital.</p>`,
      actionText: '📈 Explore ELSS Tax-Savers',
      actionToast: 'Section 80C ELSS portfolio recommendations opened.'
    }
  ];
  let currentInsightIdx = 0;

  const SEED_TX_IDS = ['TX-101', 'TX-102', 'TX-103', 'TX-104', 'TX-105', 'TX-106', 'TX-107', 'TX-108', 'TX-109', 'TX-110'];
  const SEED_TX_META = {
    'TX-101': { month: 'Sep', category: 'Shopping', amount: 1240, type: 'expense' },
    'TX-102': { month: 'Sep', category: 'Entertainment', amount: 649, type: 'expense' },
    'TX-103': { month: 'Sep', category: 'Income', amount: 65000, type: 'income' },
    'TX-104': { month: 'Sep', category: 'Food', amount: 560, type: 'expense' },
    'TX-105': { month: 'Sep', category: 'Commute', amount: 340, type: 'expense' },
    'TX-106': { month: 'Sep', category: 'Income', amount: 18500, type: 'income' },
    'TX-107': { month: 'Aug', category: 'Utilities', amount: 1890, type: 'expense' },
    'TX-108': { month: 'Aug', category: 'Food', amount: 420, type: 'expense' },
    'TX-109': { month: 'Aug', category: 'Investments', amount: 10000, type: 'expense' },
    'TX-110': { month: 'Aug', category: 'Food', amount: 380, type: 'expense' }
  };

  function isDefaultDemoUser() {
    const u = window.FinSight && window.FinSight.api ? window.FinSight.api.getUser() : null;
    return !u || !u.id || u.id === 'user-nikhil-demo';
  }

  const ALL_MONTH_KEYS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const ALL_MONTH_FULL = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

  /**
   * Helper: Parse which month a transaction belongs to
   */
  function parseTxMonth(t) {
    if (t.month) {
      const mTrim = String(t.month).trim();
      const idxShort = ALL_MONTH_KEYS.findIndex(k => k.toLowerCase() === mTrim.toLowerCase());
      if (idxShort !== -1) return ALL_MONTH_KEYS[idxShort];
      const idxFull = ALL_MONTH_FULL.findIndex(f => f === mTrim.toLowerCase());
      if (idxFull !== -1) return ALL_MONTH_KEYS[idxFull];
      const ymMatch = mTrim.match(/^\d{4}-(\d{2})$/);
      if (ymMatch) {
        const mNum = parseInt(ymMatch[1], 10);
        if (mNum >= 1 && mNum <= 12) return ALL_MONTH_KEYS[mNum - 1];
      }
    }
    const str = `${t.date || ''} ${t.desc || ''}`.toLowerCase();
    for (let i = 0; i < ALL_MONTH_FULL.length; i++) {
      if (str.includes(ALL_MONTH_FULL[i])) return ALL_MONTH_KEYS[i];
    }
    for (let i = 0; i < ALL_MONTH_KEYS.length; i++) {
      if (new RegExp(`\\b${ALL_MONTH_KEYS[i].toLowerCase()}\\b`).test(str)) {
        return ALL_MONTH_KEYS[i];
      }
    }
    return is6MView ? MONTHS_CONFIG[MONTHS_CONFIG.length - 1].key : activeMonthKey; // fallback to active view
  }

  function resolveBucketIndex(tx, intervalCount, monthKey) {
    const maxIdx = Math.max(0, intervalCount - 1);
    const dateStr = tx.date || '';
    const dateLower = dateStr.toLowerCase();

    // Check explicit day like "14 Sep", "Today, 1 Dec 2026", or "28 Aug"
    const dayFirst = dateStr.match(/(?:^|\s)(\d{1,2})\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i);
    let dayNum = dayFirst ? parseInt(dayFirst[1], 10) : null;

    if (dayNum === null) {
      const currentKey = MONTHS_CONFIG[MONTHS_CONFIG.length - 1]?.key;
      if (dateLower.includes('today') && monthKey === currentKey) {
        dayNum = new Date().getDate();
      } else if (dateLower.includes('yesterday') && monthKey === currentKey) {
        const yd = new Date();
        yd.setDate(yd.getDate() - 1);
        dayNum = yd.getDate();
      }
    }

    if (dayNum !== null && !isNaN(dayNum)) {
      if (dayNum <= 7) return 0;
      if (dayNum <= 14) return Math.min(1, maxIdx);
      if (dayNum <= 21) return Math.min(2, maxIdx);
      if (dayNum <= 28) return Math.min(3, maxIdx);
      return maxIdx;
    }
    return maxIdx;
  }

  /**
   * Compute dynamic adjustment from user-entered transactions in FinSight.store
   */
  function getUserDeltasForMonth(targetMonthKey) {
    if (!window.FinSight || !FinSight.store) return { inflow: 0, outflow: 0, txs: [], deletedSeeds: [] };
    const allTxs = FinSight.store.getTransactions() || [];
    const demoMode = isDefaultDemoUser();
    let inflow = 0;
    let outflow = 0;
    const txs = [];
    const presentIds = new Set(allTxs.map(t => t.id));

    allTxs.forEach(t => {
      if (demoMode && SEED_TX_IDS.includes(t.id)) return;

      const m = parseTxMonth(t);
      if (targetMonthKey === '6M' || m === targetMonthKey) {
        if (t.type === 'income') inflow += (Number(t.amount) || 0);
        else outflow += (Number(t.amount) || 0);
        txs.push(t);
      }
    });

    // If demo user deleted any seed transaction, subtract it from base totals
    const deletedSeeds = [];
    if (demoMode) {
      SEED_TX_IDS.forEach(seedId => {
        if (!presentIds.has(seedId)) {
          const meta = SEED_TX_META[seedId];
          if (meta && (targetMonthKey === '6M' || meta.month === targetMonthKey)) {
            if (meta.type === 'income') inflow -= meta.amount;
            else outflow -= meta.amount;
            deletedSeeds.push(meta);
          }
        }
      });
    }

    return { inflow, outflow, txs, deletedSeeds };
  }

  /**
   * Build complete dataset for requested month or 6M
   */
  function getActiveDataset() {
    const demoMode = isDefaultDemoUser();

    if (is6MView) {
      const copy = JSON.parse(JSON.stringify(SIX_MONTH_TREND));
      if (!demoMode) {
        copy.baseInflow = 0;
        copy.baseOutflow = 0;
        copy.intervals.forEach(it => { it.income = 0; it.spend = 0; });
        copy.categories = [];
      }

      let totalAddedInflow = 0;
      let totalAddedOutflow = 0;

      // Adjust each month interval in 6M overview
      MONTHS_CONFIG.forEach((mConf, idx) => {
        const delta = getUserDeltasForMonth(mConf.key);
        if (copy.intervals[idx]) {
          copy.intervals[idx].income = Math.max(0, copy.intervals[idx].income + delta.inflow);
          copy.intervals[idx].spend = Math.max(0, copy.intervals[idx].spend + delta.outflow);
          copy.intervals[idx].addedIncome = Math.max(0, delta.inflow);
          copy.intervals[idx].addedSpend = Math.max(0, delta.outflow);
        }
        totalAddedInflow += delta.inflow;
        totalAddedOutflow += delta.outflow;

        // Apply category changes
        delta.txs.forEach(t => {
          if (t.type === 'expense') {
            const catMatch = copy.categories.find(c => (c.key && c.key === t.category) || c.name.toLowerCase().includes((t.category || '').toLowerCase()));
            if (catMatch) catMatch.amount += (Number(t.amount) || 0);
            else {
              copy.categories.push({
                name: t.category || 'General',
                key: t.category || 'General',
                icon: t.icon || '💳',
                amount: Number(t.amount) || 0
              });
            }
          }
        });
        delta.deletedSeeds.forEach(meta => {
          if (meta.type === 'expense') {
            const catMatch = copy.categories.find(c => c.key === meta.category);
            if (catMatch) catMatch.amount = Math.max(0, catMatch.amount - meta.amount);
          }
        });
      });

      copy.inflow = Math.max(0, copy.baseInflow + totalAddedInflow);
      copy.outflow = Math.max(0, copy.baseOutflow + totalAddedOutflow);
      return copy;
    }

    const base = MONTHS_CONFIG[activeMonthIndex] || MONTHS_CONFIG[MONTHS_CONFIG.length - 1];
    return buildSingleMonthDataset(base);
  }

  function buildSingleMonthDataset(base) {
    const demoMode = isDefaultDemoUser();
    const copy = JSON.parse(JSON.stringify(base));
    if (!demoMode) {
      copy.baseInflow = 0;
      copy.baseOutflow = 0;
      copy.intervals.forEach(it => { it.income = 0; it.spend = 0; it.note = ''; });
      copy.categories = [];
    }

    const delta = getUserDeltasForMonth(copy.key);

    copy.inflow = Math.max(0, copy.baseInflow + delta.inflow);
    copy.outflow = Math.max(0, copy.baseOutflow + delta.outflow);

    // Apply delta to intervals (distribute into week buckets based on calendar day)
    if (copy.intervals.length > 0) {
      if (demoMode && delta.deletedSeeds.length > 0) {
        delta.deletedSeeds.forEach(meta => {
          const last = copy.intervals[copy.intervals.length - 1];
          if (meta.type === 'income') last.income = Math.max(0, last.income - meta.amount);
          else last.spend = Math.max(0, last.spend - meta.amount);
        });
      }
      delta.txs.forEach(t => {
        const amt = Number(t.amount) || 0;
        const bucketIdx = resolveBucketIndex(t, copy.intervals.length, copy.key);
        if (t.type === 'income') {
          copy.intervals[bucketIdx].income += amt;
          copy.intervals[bucketIdx].addedIncome = (copy.intervals[bucketIdx].addedIncome || 0) + amt;
        } else {
          copy.intervals[bucketIdx].spend += amt;
          copy.intervals[bucketIdx].addedSpend = (copy.intervals[bucketIdx].addedSpend || 0) + amt;
        }
      });
    }

    // Apply custom transactions to categories
    if (delta.txs.length > 0) {
      delta.txs.forEach(t => {
        if (t.type === 'expense') {
          const tCatLower = (t.category || 'General').trim().toLowerCase();
          const match = copy.categories.find(c =>
            (c.key && c.key.toLowerCase() === tCatLower) ||
            c.name.toLowerCase() === tCatLower ||
            c.name.toLowerCase().includes(tCatLower)
          );
          if (match) {
            match.amount += (Number(t.amount) || 0);
          } else {
            const cfg = findBudgetConfig(t.category || 'General');
            copy.categories.unshift({
              name: cfg.label || t.category || 'General',
              key: cfg.category || t.category || 'General',
              icon: t.icon || cfg.icon || '💳',
              amount: Number(t.amount) || 0
            });
          }
        }
      });
    }

    delta.deletedSeeds.forEach(meta => {
      if (meta.type === 'expense') {
        const match = copy.categories.find(c => c.key === meta.category);
        if (match) match.amount = Math.max(0, match.amount - meta.amount);
      }
    });

    return copy;
  }

  if (window.FinSight) {
    window.FinSight.getDashboardCategorySpend = function (categoryKey, monthKey) {
      const targetBase = MONTHS_CONFIG.find(m => m.key === monthKey) || MONTHS_CONFIG[MONTHS_CONFIG.length - 1];
      const ds = buildSingleMonthDataset(targetBase);
      const keyLower = (categoryKey || 'General').trim().toLowerCase();
      return ds.categories.reduce((sum, c) => {
        const matches = (c.key && c.key.toLowerCase() === keyLower) ||
          (c.name && c.name.toLowerCase() === keyLower) ||
          (c.name && c.name.toLowerCase().includes(keyLower));
        return matches ? sum + (Number(c.amount) || 0) : sum;
      }, 0);
    };
  }

  function formatShortVal(val) {
    const num = Number(val) || 0;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
    if (num >= 1000) {
      const k = num / 1000;
      return `₹${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
    }
    return `₹${Math.round(num)}`;
  }

  /**
   * Render SVG Graph for Current Active Month or 6M Trend
   */
  function renderSvgChart(dataset) {
    const svg = document.getElementById('cashflowSvg');
    if (!svg) return;

    const intervals = dataset.intervals;
    const numPoints = intervals.length;
    const showIncome = activeSeriesMode !== 'spend';
    const showSpend = activeSeriesMode !== 'income';

    // Determine max value dynamically from active series data
    let rawMax = 0;
    intervals.forEach(it => {
      if (showIncome && it.income > rawMax) rawMax = it.income;
      if (showSpend && it.spend > rawMax) rawMax = it.spend;
    });
    const roundStep = rawMax <= 10000 ? 1000 : 5000;
    let maxVal = rawMax > 0 ? Math.ceil((rawMax * 1.18) / roundStep) * roundStep : 10000;
    if (maxVal < 4000) maxVal = 4000;

    const baselineY = 185;
    const topY = 28;
    const availableHeight = baselineY - topY; // 157px

    // Generate grid & Y-scale
    const ySteps = 4;
    let gridLinesHtml = '';
    let yLabelsHtml = '';
    for (let i = 0; i <= ySteps; i++) {
      const y = baselineY - (availableHeight * (i / ySteps));
      gridLinesHtml += `M55 ${y}H740`;
      const rawStepVal = maxVal * (i / ySteps);
      const labelStr = rawStepVal === 0 ? '₹0' : formatShortVal(rawStepVal);
      yLabelsHtml += `<text x="48" y="${y + 4}">${labelStr}</text>`;
    }

    // Calculate Column Positions
    const leftMargin = 100;
    const rightMargin = 710;
    const spacing = (rightMargin - leftMargin) / (numPoints - 1 || 1);
    const singleSeries = activeSeriesMode !== 'all';
    const barWidth = singleSeries ? (is6MView ? 28 : 34) : (is6MView ? 18 : 22);

    let barsHtml = '';
    let trendPathD = '';
    const pointsData = [];

    intervals.forEach((it, idx) => {
      const centerX = leftMargin + (idx * spacing);

      // Heights (minimum 6px when positive so changes stay crisp)
      const incomeH = it.income > 0 ? Math.max(6, Math.round((it.income / maxVal) * availableHeight)) : 3;
      const spendH = it.spend > 0 ? Math.max(6, Math.round((it.spend / maxVal) * availableHeight)) : 3;

      const incomeY = baselineY - incomeH;
      const spendY = baselineY - spendH;

      const incomeX = singleSeries ? Math.round(centerX - barWidth / 2) : Math.round(centerX - barWidth - 3);
      const spendX = singleSeries ? Math.round(centerX - barWidth / 2) : Math.round(centerX + 3);

      const incomeCenterX = incomeX + barWidth / 2;
      const spendCenterX = spendX + barWidth / 2;

      // Trendline connects the active series tops
      const trendX = showSpend ? spendCenterX : incomeCenterX;
      const trendY = showSpend ? spendY : incomeY;
      if (idx === 0) {
        trendPathD += `M${trendX} ${trendY}`;
      } else {
        trendPathD += ` L${trendX} ${trendY}`;
      }

      pointsData.push({
        label: it.label,
        income: it.income,
        spend: it.spend,
        addedIncome: it.addedIncome || 0,
        addedSpend: it.addedSpend || 0,
        net: it.income - it.spend,
        note: it.note || '',
        year: it.year || dataset.year || new Date().getFullYear(),
        monthKey: is6MView ? it.label : dataset.key,
        centerX,
        spendY,
        incomeY
      });

      const hasAddedInc = (it.addedIncome || 0) > 0;
      const hasAddedExp = (it.addedSpend || 0) > 0;

      const incomeLabelText = hasAddedInc ? `${formatShortVal(it.income)} (+${formatShortVal(it.addedIncome)})` : formatShortVal(it.income);
      const spendLabelText = hasAddedExp ? `${formatShortVal(it.spend)} (+${formatShortVal(it.addedSpend)})` : formatShortVal(it.spend);

      const incomeLabel = (showIncome && it.income > 0)
        ? `<text x="${incomeCenterX}" y="${Math.max(14, incomeY - 6)}" fill="${hasAddedInc ? '#7c3aed' : '#059669'}" font-size="${hasAddedInc ? '10' : '9.5'}" text-anchor="middle" font-weight="${hasAddedInc ? '800' : '700'}">${incomeLabelText}</text>`
        : '';
      const spendLabel = (showSpend && it.spend > 0)
        ? `<text x="${spendCenterX}" y="${Math.max(14, spendY - 6)}" fill="${hasAddedExp ? '#7c3aed' : '#e11d48'}" font-size="${hasAddedExp ? '10' : '9.5'}" text-anchor="middle" font-weight="${hasAddedExp ? '800' : '700'}">${spendLabelText}</text>`
        : '';

      const incomeBar = showIncome
        ? `<rect class="bar-income" x="${incomeX}" y="${incomeY}" width="${barWidth}" height="${incomeH}" rx="4" fill="url(#incomeGradient)" opacity="${it.income > 0 ? 1 : 0.25}" ${hasAddedInc ? 'stroke="#7c3aed" stroke-width="2"' : ''}/>`
        : '';
      const spendBar = showSpend
        ? `<rect class="bar-spend" x="${spendX}" y="${spendY}" width="${barWidth}" height="${spendH}" rx="4" fill="url(#spendGradient)" opacity="${it.spend > 0 ? 1 : 0.25}" ${hasAddedExp ? 'stroke="#7c3aed" stroke-width="2"' : ''}/>`
        : '';

      barsHtml += `
        <g class="chart-month-group" data-idx="${idx}" tabindex="0" role="button" aria-label="${it.label}: Income ${FinSight.formatINR(it.income)}, Spending ${FinSight.formatINR(it.spend)}">
          ${incomeBar}
          ${spendBar}
          ${incomeLabel}
          ${spendLabel}
          <text x="${centerX}" y="208" fill="#64748b" font-size="12" text-anchor="middle" font-weight="600">${it.label}</text>
        </g>
      `;
    });

    svg.innerHTML = `
      <defs>
        <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
        <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f43f5e"/>
          <stop offset="100%" stop-color="#e11d48"/>
        </linearGradient>
      </defs>
      <!-- Grid Lines -->
      <g fill="none" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="3 3">
        <path d="${gridLinesHtml}"/>
      </g>
      <!-- Y-Axis Labels -->
      <g fill="#94a3b8" font-size="11" text-anchor="end" font-weight="500">
        ${yLabelsHtml}
      </g>
      <!-- Connecting Spend Trendline -->
      <path d="${trendPathD}" fill="none" stroke="#ec4899" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 4" opacity="0.75"/>
      <!-- Column Bars -->
      ${barsHtml}
    `;

    attachSvgTooltips(pointsData);
  }

  /**
   * SVG Tooltips and click-to-switch handlers
   */
  function attachSvgTooltips(pointsData) {
    const tooltip = document.getElementById('chartTooltip');
    const container = document.getElementById('chartContainer');
    const groups = document.querySelectorAll('#cashflowSvg .chart-month-group');
    if (!tooltip || !container || groups.length === 0) return;

    groups.forEach((group, idx) => {
      const data = pointsData[idx];
      if (!data) return;

      group.addEventListener('mouseenter', (e) => {
        const netSign = data.net >= 0 ? '+' : '';
        const netColor = data.net >= 0 ? '#7c3aed' : '#e11d48';

        tooltip.innerHTML = `
          <strong>${data.label} ${is6MView ? data.year : `(${activeMonthKey} ${data.year})`}</strong><br>
          <span style="color:#10b981;">● Inflow: ${FinSight.formatINR(data.income)}</span><br>
          <span style="color:#f43f5e;">● Outflow: ${FinSight.formatINR(data.spend)}</span><br>
          <span style="color:${netColor}; font-weight:700;">★ Net: ${netSign}${FinSight.formatINR(data.net)}</span>
          ${data.note ? `<br><small style="color:#64748b; font-size:10px;">${data.note}</small>` : ''}
          ${is6MView ? `<br><small style="color:#7c3aed; font-weight:600;">➔ Click to zoom into ${data.label}</small>` : ''}
        `;
        tooltip.style.opacity = '1';
        tooltip.style.visibility = 'visible';
        positionTooltip(e);
      });

      group.addEventListener('mousemove', positionTooltip);

      group.addEventListener('mouseleave', () => {
        tooltip.style.opacity = '0';
        tooltip.style.visibility = 'hidden';
      });

      // If in 6M overview, clicking a month column zooms into that month
      if (is6MView) {
        group.style.cursor = 'pointer';
        group.addEventListener('click', () => {
          const targetMonth = data.monthKey;
          const foundIdx = MONTHS_CONFIG.findIndex(m => m.key === targetMonth);
          if (foundIdx !== -1) {
            selectMonth(foundIdx);
            FinSight.showToast(`🔍 Zoomed into ${MONTHS_CONFIG[foundIdx].name} detailed weekly view.`);
          }
        });
      }
    });

    function positionTooltip(e) {
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      tooltip.style.left = `${Math.min(rect.width - 190, Math.max(10, x - 85))}px`;
      tooltip.style.top = `${Math.max(10, y - 85)}px`;
    }
  }

  /**
   * Recalculate ALL Dashboard Parameters Dynamically
   */
  function updateDashboardMetrics(dataset) {
    const mainTitle = document.getElementById('chartMainTitle');
    const viewTag = document.getElementById('chartViewTag');
    const subtitle = document.getElementById('chartSubtitle');

    if (mainTitle) mainTitle.textContent = dataset.title;
    if (viewTag) viewTag.textContent = dataset.tag;
    if (subtitle) subtitle.textContent = dataset.subtitle;

    // 1. Metric Snapshot Bar (4 parameters)
    const inflowEl = document.getElementById('summaryIncome');
    const spendEl = document.getElementById('summarySpend');
    const netEl = document.getElementById('summaryNet');
    const burnEl = document.getElementById('summaryBurn');

    const net = dataset.inflow - dataset.outflow;
    const netPct = dataset.inflow > 0 ? Math.round((net / dataset.inflow) * 100) : 0;
    const netSign = net >= 0 ? '+' : '';
    const dailyBurn = Math.round(dataset.outflow / (dataset.days || 30));

    if (inflowEl) inflowEl.textContent = FinSight.formatINR(dataset.inflow);
    if (spendEl) spendEl.textContent = FinSight.formatINR(dataset.outflow);
    if (netEl) netEl.textContent = `${netSign}${FinSight.formatINR(net)} (${netPct}%)`;
    if (burnEl) burnEl.textContent = `₹${dailyBurn.toLocaleString('en-IN')}/day`;

    // 2. Category Breakdown Pills (Sorted by Spend Amount)
    const breakdownTitle = document.getElementById('breakdownTitle');
    const catContainer = document.getElementById('catPillsContainer');

    if (breakdownTitle) {
      breakdownTitle.textContent = `Top Outflow Drivers (${dataset.shortName}):`;
    }

    if (catContainer) {
      const sortedCats = [...dataset.categories].filter(c => c.amount > 0).sort((a, b) => b.amount - a.amount);
      if (sortedCats.length === 0) {
        catContainer.innerHTML = `<span class="cat-pill" style="color:var(--text-muted);">No outflows recorded for ${dataset.shortName} yet</span>`;
      } else {
        const scale = is6MView ? MONTHS_CONFIG.length : 1;
        catContainer.innerHTML = sortedCats.map(c => {
          const catKey = c.key || c.name || 'General';
          const cfg = findBudgetConfig(catKey);
          const limit = (Number(cfg.monthlyLimit) || 5000) * scale;
          const isOver = limit > 0 && c.amount > limit;
          const badgeStyle = isOver ? 'border-color: #f43f5e; background: #fff1f2;' : '';

          return `
            <span class="cat-pill" style="${badgeStyle}">
              ${c.icon} ${c.name} <strong>${FinSight.formatINR(c.amount)}</strong>
              ${isOver ? '<span style="color:#e11d48; font-size:10px; font-weight:800;">● Over</span>' : ''}
            </span>
          `;
        }).join('');
      }
    }

    // 3. Top KPI Card: Net Worth (Computed from accounts in store)
    const netWorthVal = document.getElementById('netWorthVal');
    const netWorthSubtext = document.getElementById('netWorthSubtext');
    const netWorthChange = document.getElementById('netWorthChange');

    if (window.FinSight && FinSight.store) {
      const accounts = FinSight.store.getAccounts() || [];
      let liquidCash = 0;
      let investedTotal = 0;
      let creditDues = 0;

      accounts.forEach(a => {
        const bal = Number(a.balance) || 0;
        if (a.type === 'credit') creditDues += bal;
        else if (a.type === 'demat') investedTotal += bal;
        else liquidCash += bal;
      });

      const totalWorth = (liquidCash + investedTotal) - creditDues;
      if (netWorthVal) netWorthVal.textContent = FinSight.formatINR(totalWorth);
      if (netWorthSubtext) {
        netWorthSubtext.textContent = `Liquid: ${FinSight.formatCompactINR(liquidCash)} • Invested: ${FinSight.formatCompactINR(investedTotal)} • Dues: ${FinSight.formatCompactINR(creditDues)}`;
      }
      if (netWorthChange) {
        if (isDefaultDemoUser()) {
          const baseline = 816200;
          const diff = totalWorth - baseline;
          const diffSign = diff >= 0 ? '+' : '';
          const pct = ((diff / baseline) * 100).toFixed(1);
          netWorthChange.textContent = `▲ ${diffSign}${FinSight.formatINR(diff)} (${pct}%)`;
          netWorthChange.className = diff >= 0 ? 'card-change positive' : 'card-change negative';
        } else {
          netWorthChange.textContent = `● ${accounts.length} Active Account${accounts.length === 1 ? '' : 's'}`;
          netWorthChange.className = 'card-change positive';
        }
      }
    }

    // 4. Top KPI Card: Monthly Spend
    const monthlySpendVal = document.getElementById('monthlySpendVal');
    const spendBudgetCap = document.getElementById('spendBudgetCap');
    const spendVsLastMonth = document.getElementById('spendVsLastMonth');

    if (monthlySpendVal) monthlySpendVal.textContent = FinSight.formatINR(dataset.outflow);

    const scale = is6MView ? MONTHS_CONFIG.length : 1;
    const budgetCap = getTotalMonthlyBudgetCap() * scale;
    const utilPct = budgetCap > 0 ? ((dataset.outflow / budgetCap) * 100).toFixed(1) : '0.0';
    if (spendBudgetCap) {
      spendBudgetCap.textContent = budgetCap > 0
        ? `Cap: ${FinSight.formatINR(budgetCap)} (${utilPct}% utilized)`
        : 'Cap: ₹0 (No budgets allocated)';
    }

    // Comparison vs Previous Month
    if (spendVsLastMonth) {
      if (!is6MView && activeMonthIndex > 0) {
        const prevBase = MONTHS_CONFIG[activeMonthIndex - 1];
        const prevDelta = getUserDeltasForMonth(prevBase.key);
        const prevBaseOutflow = isDefaultDemoUser() ? prevBase.baseOutflow : 0;
        const prevSpend = Math.max(0, prevBaseOutflow + prevDelta.outflow);
        if (prevSpend > 0) {
          const diffSpend = dataset.outflow - prevSpend;
          const diffPct = Math.round((diffSpend / prevSpend) * 100);
          const diffSign = diffPct >= 0 ? '+' : '';

          spendVsLastMonth.textContent = `${diffPct >= 0 ? '▲' : '▼'} ${diffSign}${diffPct}% vs last month`;
          spendVsLastMonth.className = diffPct > 0 ? 'card-change negative' : 'card-change positive';
        } else {
          spendVsLastMonth.textContent = `● Active ${dataset.shortName} Spend`;
          spendVsLastMonth.className = 'card-change neutral';
        }
      } else {
        spendVsLastMonth.textContent = `▲ Aggregate 6-Month Trajectory`;
        spendVsLastMonth.className = 'card-change neutral';
      }
    }

    // 5. Top KPI Card: Savings Rate
    const savingsRateVal = document.getElementById('savingsRateVal');
    const savingsRateGoalDiff = document.getElementById('savingsRateGoalDiff');
    const savingsCycleSubtext = document.getElementById('savingsCycleSubtext');

    const effectiveRate = Math.max(0, netPct);
    if (savingsRateVal) savingsRateVal.textContent = `${effectiveRate}%`;

    if (savingsRateGoalDiff) {
      const targetRate = 40;
      const rateDiff = effectiveRate - targetRate;
      if (rateDiff >= 0) {
        savingsRateGoalDiff.textContent = `Goal: 40% target (+${rateDiff}% ahead)`;
        savingsRateGoalDiff.className = 'card-change positive';
      } else {
        savingsRateGoalDiff.textContent = `Goal: 40% target (${rateDiff}% behind)`;
        savingsRateGoalDiff.className = 'card-change negative';
      }
    }

    if (savingsCycleSubtext) {
      savingsCycleSubtext.textContent = `${FinSight.formatINR(Math.max(0, net))} saved this cycle`;
    }

    // 6. Top KPI Card: Budgets on Track & Category Budgets Tracker
    const budgetsOnTrackVal = document.getElementById('budgetsOnTrackVal');
    const budgetsOverText = document.getElementById('budgetsOverText');
    const budgetsAttentionText = document.getElementById('budgetsAttentionText');

    const budgetMetrics = computeBudgetStatuses(dataset);
    const totalMonitored = budgetMetrics.items.length;
    const onTrackCount = Math.max(0, totalMonitored - budgetMetrics.overItems.length);

    if (budgetsOnTrackVal) budgetsOnTrackVal.textContent = `${onTrackCount} / ${totalMonitored} On Track`;

    if (budgetsOverText) {
      if (totalMonitored === 0) {
        budgetsOverText.textContent = `No budgets allocated yet`;
        budgetsOverText.className = 'card-change neutral';
      } else if (budgetMetrics.overItems.length > 0) {
        budgetsOverText.textContent = `${budgetMetrics.overItems.length} categor${budgetMetrics.overItems.length === 1 ? 'y' : 'ies'} over budget`;
        budgetsOverText.className = 'card-change negative';
      } else if (budgetMetrics.warnItems.length > 0) {
        budgetsOverText.textContent = `${budgetMetrics.warnItems.length} approaching limit`;
        budgetsOverText.className = 'card-change neutral';
      } else {
        budgetsOverText.textContent = `All categories within limit 🎉`;
        budgetsOverText.className = 'card-change positive';
      }
    }

    if (budgetsAttentionText) {
      if (totalMonitored === 0) {
        budgetsAttentionText.textContent = `Click Allocate Budgets to set limits`;
      } else if (budgetMetrics.overItems.length > 0) {
        const names = budgetMetrics.overItems.slice(0, 2).map(x => x.label.split(' & ')[0]);
        budgetsAttentionText.textContent = `${names.join(' & ')} exceeded limit`;
      } else if (budgetMetrics.warnItems.length > 0) {
        const names = budgetMetrics.warnItems.slice(0, 2).map(x => x.label.split(' & ')[0]);
        budgetsAttentionText.textContent = `${names.join(' & ')} nearing threshold`;
      } else {
        budgetsAttentionText.textContent = `Zero budget breaches this cycle`;
      }
    }

    renderCategoryBudgets(dataset, budgetMetrics);
    renderBudgetAlertBanner(dataset, budgetMetrics);

    // Trigger visual pulse animation on updated cards
    document.querySelectorAll('.card, .chart-card').forEach(card => {
      card.classList.remove('param-updated');
      void card.offsetWidth; // force reflow
      card.classList.add('param-updated');
      setTimeout(() => card.classList.remove('param-updated'), 850);
    });
  }

  /**
   * Compute spent vs allocated monthly limits for every category
   */
  function computeBudgetStatuses(dataset) {
    const budgets = getAllocatedBudgets();
    const scale = is6MView ? MONTHS_CONFIG.length : 1;
    const cats = dataset && Array.isArray(dataset.categories) ? dataset.categories : [];

    const items = budgets.map(b => {
      const catLower = b.category.toLowerCase();
      const labelLower = (b.label || b.category).toLowerCase();
      const spent = cats.reduce((sum, c) => {
        const ck = (c.key || '').toLowerCase();
        const cn = (c.name || '').toLowerCase();
        if (ck === catLower || cn === catLower || cn === labelLower || cn.includes(catLower)) {
          return sum + (Number(c.amount) || 0);
        }
        return sum;
      }, 0);

      const limit = (Number(b.monthlyLimit) || 0) * scale;
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const threshold = Number(b.alertThreshold) || 85;
      const isOver = limit > 0 && spent > limit;
      const isWarn = !isOver && limit > 0 && pct >= threshold;

      return {
        id: b.id,
        category: b.category,
        label: b.label || b.category,
        icon: b.icon || '💳',
        spent,
        limit,
        baseMonthlyLimit: Number(b.monthlyLimit) || 0,
        alertThreshold: threshold,
        pct,
        isOver,
        isWarn,
        overBy: Math.max(0, spent - limit),
        remaining: Math.max(0, limit - spent)
      };
    });

    const overItems = items.filter(i => i.isOver);
    const warnItems = items.filter(i => i.isWarn);
    return { items, overItems, warnItems };
  }

  /**
   * Render Category Budgets Card dynamically from allocated limits & actual spending
   */
  function renderCategoryBudgets(dataset, metricsArg) {
    const listEl = document.getElementById('budgetItemsList');
    const overallTag = document.getElementById('budgetOverallTag');
    const subtitleEl = document.getElementById('budgetCardSubtitle');
    if (!listEl) return;

    const metrics = metricsArg || computeBudgetStatuses(dataset);
    const { items, overItems, warnItems } = metrics;

    if (subtitleEl) {
      subtitleEl.textContent = is6MView
        ? `6-month cumulative limits (${dataset.shortName})`
        : `${dataset.shortName} ${dataset.year || ''} allocations & tracking`.trim();
    }

    if (overallTag) {
      const onTrack = Math.max(0, items.length - overItems.length);
      overallTag.classList.remove('over-tag', 'warn-tag');
      if (overItems.length > 0) {
        overallTag.classList.add('over-tag');
        overallTag.textContent = `${overItems.length} Exceeded`;
      } else if (warnItems.length > 0) {
        overallTag.classList.add('warn-tag');
        overallTag.textContent = `${warnItems.length} Near Limit`;
      } else {
        overallTag.textContent = `${onTrack} of ${items.length} on track`;
      }
    }

    if (items.length === 0) {
      listEl.innerHTML = `<div style="padding: 18px 8px; text-align: center; color: var(--text-muted); font-size: 13px;">No monthly budgets allocated yet. Click <strong>✎ Allocate</strong> to set limits per expense category.</div>`;
      return;
    }

    // Sort: over budget first, then warning, then highest utilization %
    const sorted = [...items].sort((a, b) => {
      if (a.isOver !== b.isOver) return a.isOver ? -1 : 1;
      if (a.isWarn !== b.isWarn) return a.isWarn ? -1 : 1;
      return b.pct - a.pct;
    });

    listEl.innerHTML = sorted.map(item => {
      const barWidth = Math.min(100, Math.max(0, item.pct));
      let barClass = 'bar-teal';
      let numClass = 'success-text';
      let statusPill = `<span class="budget-status-pill status-ok">${FinSight.formatINR(item.remaining)} left</span>`;

      if (item.isOver) {
        barClass = 'bar-danger';
        numClass = 'warning-text';
        statusPill = `<span class="budget-status-pill status-over">🚨 Over by ${FinSight.formatINR(item.overBy)}</span>`;
      } else if (item.isWarn) {
        barClass = 'bar-amber';
        numClass = '';
        statusPill = `<span class="budget-status-pill status-warn">⚠️ ${item.pct}% used (≥${item.alertThreshold}%)</span>`;
      } else if (item.pct >= 60) {
        barClass = 'bar-purple';
        numClass = '';
      }

      return `
        <div class="budget-item">
          <div class="budget-info">
            <span class="budget-name">${item.icon} ${item.label}</span>
            <span class="budget-numbers ${numClass}">${FinSight.formatINR(item.spent)} / ${FinSight.formatINR(item.limit)} (${item.pct}%)</span>
          </div>
          <div class="budget-progress-bg">
            <div class="budget-progress-bar ${barClass}" style="width: ${barWidth}%;"></div>
          </div>
          <div class="budget-footer-meta">
            <span>Alert at ${item.alertThreshold}%</span>
            ${statusPill}
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Show prominent in-page reminder banner whenever any category exceeds or nears budget
   */
  function renderBudgetAlertBanner(dataset, metricsArg) {
    const banner = document.getElementById('budgetAlertBanner');
    if (!banner) return;

    const metrics = metricsArg || computeBudgetStatuses(dataset);
    const { overItems, warnItems } = metrics;

    if (overItems.length === 0 && warnItems.length === 0) {
      banner.style.display = 'none';
      banner.innerHTML = '';
      return;
    }

    const isDanger = overItems.length > 0;
    banner.className = `budget-alert-banner ${isDanger ? 'severity-danger' : 'severity-warning'}`;
    banner.style.display = 'flex';

    const chips = [
      ...overItems.map(i => `<span class="budget-alert-chip">${i.icon} ${i.label}: Over by ${FinSight.formatINR(i.overBy)} (${i.pct}%)</span>`),
      ...warnItems.map(i => `<span class="budget-alert-chip">${i.icon} ${i.label}: ${i.pct}% used</span>`)
    ].join('');

    const headline = isDanger
      ? `<strong>Budget Exceeded Reminder (${dataset.shortName}):</strong> ${overItems.length} expense field${overItems.length === 1 ? '' : 's'} crossed your monthly allocation.`
      : `<strong>Budget Reminder (${dataset.shortName}):</strong> ${warnItems.length} expense field${warnItems.length === 1 ? '' : 's'} reached your alert threshold.`;

    banner.innerHTML = `
      <div class="budget-alert-left">
        <span class="budget-alert-icon">${isDanger ? '🚨' : '⚠️'}</span>
        <div>
          <div>${headline}</div>
          <div class="budget-alert-chips" style="margin-top: 6px;">${chips}</div>
        </div>
      </div>
      <a href="#budgetModal" class="budget-alert-cta">Adjust Budgets</a>
    `;
  }

  /**
   * Switch Active Month
   */
  function selectMonth(monthIndexOrKey) {
    const chartWrapper = document.getElementById('chartContainer');
    if (chartWrapper) {
      chartWrapper.classList.add('fading');
    }

    if (monthIndexOrKey === '6M') {
      is6MView = true;
    } else {
      is6MView = false;
      if (typeof monthIndexOrKey === 'number') {
        activeMonthIndex = Math.max(0, Math.min(MONTHS_CONFIG.length - 1, monthIndexOrKey));
        activeMonthKey = MONTHS_CONFIG[activeMonthIndex].key;
      } else {
        const idx = MONTHS_CONFIG.findIndex(m => m.key === monthIndexOrKey);
        if (idx !== -1) {
          activeMonthIndex = idx;
          activeMonthKey = monthIndexOrKey;
        }
      }
    }

    // Update Month Switcher Buttons
    const monthButtons = document.querySelectorAll('.month-pill-group .month-btn');
    monthButtons.forEach(btn => {
      const m = btn.getAttribute('data-month');
      if (is6MView && m === '6M') {
        btn.classList.add('active');
      } else if (!is6MView && m === activeMonthKey) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Update Prev/Next button states
    const prevBtn = document.getElementById('prevMonthBtn');
    const nextBtn = document.getElementById('nextMonthBtn');
    if (prevBtn) prevBtn.disabled = !is6MView && activeMonthIndex === 0;
    if (nextBtn) nextBtn.disabled = !is6MView && activeMonthIndex === MONTHS_CONFIG.length - 1;

    // Sync the transaction modal month dropdown if available
    const txMonthSelect = document.getElementById('txMonth');
    if (txMonthSelect && !is6MView) {
      txMonthSelect.value = activeMonthKey;
    }

    setTimeout(() => {
      const dataset = getActiveDataset();
      renderSvgChart(dataset);
      updateDashboardMetrics(dataset);
      if (chartWrapper) {
        chartWrapper.classList.remove('fading');
      }
    }, 100);
  }

  /**
   * Month Switcher Buttons (Dynamically synced to rolling 6-month calendar)
   */
  function renderMonthSwitcherButtons() {
    const pillGroup = document.getElementById('monthPillGroup');
    if (!pillGroup) return;

    pillGroup.innerHTML = MONTHS_CONFIG.map(m => `
      <button class="month-btn${!is6MView && m.key === activeMonthKey ? ' active' : ''}" data-month="${m.key}" type="button" title="${m.name}">${m.shortName}</button>
    `).join('') + `<button class="month-btn trend-btn${is6MView ? ' active' : ''}" data-month="6M" type="button" title="View 6-Month Combined Trend Overview">6M Trend</button>`;

    const monthButtons = pillGroup.querySelectorAll('.month-btn');
    monthButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const month = btn.getAttribute('data-month');
        selectMonth(month);
        const name = is6MView ? '6-Month Trend Overview' : MONTHS_CONFIG[activeMonthIndex].name;
        FinSight.showToast(`📅 Switched cashflow graph to ${name}.`);
      });
    });
  }

  function initMonthSwitcher() {
    renderMonthSwitcherButtons();

    const prevBtn = document.getElementById('prevMonthBtn');
    const nextBtn = document.getElementById('nextMonthBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (is6MView) {
          selectMonth(MONTHS_CONFIG.length - 1);
        } else if (activeMonthIndex > 0) {
          selectMonth(activeMonthIndex - 1);
        }
        FinSight.showToast(`📅 Switched to ${MONTHS_CONFIG[activeMonthIndex].name}.`);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (is6MView) {
          selectMonth(0);
        } else if (activeMonthIndex < MONTHS_CONFIG.length - 1) {
          selectMonth(activeMonthIndex + 1);
        }
        FinSight.showToast(`📅 Switched to ${MONTHS_CONFIG[activeMonthIndex].name}.`);
      });
    }
  }

  /**
   * Sync with system calendar if month rolls over automatically
   */
  function checkCalendarRollover(refDate = new Date()) {
    const rolling = getCalendarMonths(6, refDate);
    const latestYM = rolling[rolling.length - 1].yearMonthKey;
    if (latestYM !== trackedCalendarYM) {
      trackedCalendarYM = latestYM;
      MONTHS_CONFIG = buildCalendarMonthsConfig(refDate);
      SIX_MONTH_TREND = buildSixMonthTrendConfig(MONTHS_CONFIG);
      activeMonthIndex = MONTHS_CONFIG.length - 1;
      activeMonthKey = MONTHS_CONFIG[activeMonthIndex].key;
      is6MView = false;

      if (window.FinSight && window.FinSight.calendar) {
        window.FinSight.calendar.syncMonthSelects(refDate);
      }
      renderMonthSwitcherButtons();
      selectMonth(activeMonthKey);
      FinSight.showToast(`📅 Calendar synced to ${MONTHS_CONFIG[activeMonthIndex].name}! Monthly chart updated automatically.`);
    }
  }

  /**
   * Render Recent Transactions from FinSight.store
   */
  function renderRecentTransactions(highlightId = null) {
    const tableBody = document.getElementById('txTableBody');
    if (!tableBody || !window.FinSight || !FinSight.store) return;

    const allTxs = FinSight.store.getTransactions() || [];
    const filterButtons = document.querySelectorAll('.tx-header-actions .tx-filter-btn');

    // Count totals for filter buttons
    const countExpense = allTxs.filter(t => t.type === 'expense').length;
    const countIncome = allTxs.filter(t => t.type === 'income').length;
    filterButtons.forEach(btn => {
      const f = btn.getAttribute('data-filter');
      if (f === 'all') btn.textContent = `All (${allTxs.length})`;
      if (f === 'expense') btn.textContent = `Expense (${countExpense})`;
      if (f === 'income') btn.textContent = `Income (${countIncome})`;
    });

    const filtered = allTxs.filter(t => {
      if (activeTxFilter === 'all') return true;
      return t.type === activeTxFilter;
    });

    if (filtered.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="3" style="text-align: center; padding: 32px; color: var(--text-muted); font-style: italic;">
            No transactions found in this view.
          </td>
        </tr>
      `;
      return;
    }

    const iconMap = {
      Shopping: '🛒',
      Food: '🍔',
      Utilities: '⚡',
      Income: '💼',
      Entertainment: '🎬',
      Commute: '🚗',
      Investments: '📈',
      Health: '🏥'
    };

    tableBody.innerHTML = filtered.slice(0, 10).map(t => {
      const isExpense = t.type === 'expense';
      const badgeClass = isExpense ? 'tx-badge-negative' : 'tx-badge-positive';
      const sign = isExpense ? '-' : '+';
      const icon = t.icon || iconMap[t.category] || '💳';
      const methodInfo = t.method || t.account || 'HDFC Bank';
      const dateInfo = t.date || 'Today';
      const isNew = highlightId && t.id === highlightId ? 'tx-row-new' : '';

      return `
        <tr class="tx-item-row ${isNew}" data-type="${t.type}" data-id="${t.id}">
          <td>
            <div class="tx-title-wrapper">
              <span class="tx-icon">${icon}</span>
              <div>
                <span class="tx-name">${t.merchant || t.desc || 'Transaction'}</span>
                <span class="tx-date">${dateInfo} • ${methodInfo}</span>
              </div>
            </div>
          </td>
          <td><span class="tx-category-tag">${t.category || 'General'}</span></td>
          <td class="tx-amount-col">
            <div style="display:flex; align-items:center; justify-content:flex-end; gap:8px;">
              <span class="${badgeClass}">${sign}${FinSight.formatINR(t.amount)}</span>
              <button type="button" class="tx-row-delete-btn" data-delete-id="${t.id}" title="Delete transaction and revert parameters" style="background:transparent; border:none; cursor:pointer; font-size:12px; color:#94a3b8; padding:2px 4px; border-radius:4px;">✕</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Attach delete listeners
    tableBody.querySelectorAll('.tx-row-delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-delete-id');
        if (confirm('Delete this transaction? Net worth, cashflow graphs, and all parameters will automatically revert.')) {
          FinSight.store.deleteTransaction(id);
          renderRecentTransactions();
          const ds = getActiveDataset();
          renderSvgChart(ds);
          updateDashboardMetrics(ds);
          FinSight.showToast('Transaction removed & all parameters recalibrated.');
        }
      });
    });
  }

  /**
   * Recent Transactions Filter Buttons (All / Expense / Income)
   */
  function initTxFilters() {
    const filterButtons = document.querySelectorAll('.tx-header-actions .tx-filter-btn');
    filterButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        filterButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeTxFilter = btn.getAttribute('data-filter') || 'all';
        renderRecentTransactions();
      });
    });
  }

  /**
   * Smart Insights Carousel
   */
  function initInsightCarousel() {
    const prevBtn = document.getElementById('prevInsightBtn');
    const nextBtn = document.getElementById('nextInsightBtn');
    const counter = document.getElementById('insightCounter');
    const content = document.getElementById('insightContent');
    const actionBtn = document.getElementById('insightActionBtn');
    const actionText = document.getElementById('insightActionText');

    function updateInsight(index) {
      currentInsightIdx = (index + INSIGHTS.length) % INSIGHTS.length;
      const item = INSIGHTS[currentInsightIdx];

      if (content) {
        content.style.opacity = '0';
        setTimeout(() => {
          content.innerHTML = item.content;
          content.style.opacity = '1';
        }, 150);
      }

      if (counter) counter.textContent = `${currentInsightIdx + 1} of ${INSIGHTS.length}`;
      if (actionText) actionText.textContent = item.actionText;
    }

    if (prevBtn) prevBtn.addEventListener('click', () => updateInsight(currentInsightIdx - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => updateInsight(currentInsightIdx + 1));

    if (actionBtn) {
      actionBtn.addEventListener('click', () => {
        const item = INSIGHTS[currentInsightIdx];
        FinSight.showToast(item.actionToast);
      });
    }
  }

  /**
   * Form Handlers: Add Transaction & Set Goal
   * Seamlessly recalibrates graphs, account balances, and all 9 parameters
   */
  function initForms() {
    // Goal Form
    const goalForm = document.getElementById('goalForm');
    if (goalForm) {
      goalForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('goalName').value.trim();
        const amount = Number(document.getElementById('goalAmount').value);
        const date = document.getElementById('goalDate').value;

        // Auto-detect category & icon based on keyword
        const nameLower = name.toLowerCase();
        let category = 'Savings Target';
        let icon = '🎯';
        let color = 'purple';

        if (nameLower.includes('car') || nameLower.includes('bike') || nameLower.includes('vehicle')) {
          category = 'Vehicle'; icon = '🚗'; color = 'teal';
        } else if (nameLower.includes('emergency') || nameLower.includes('fund') || nameLower.includes('reserve')) {
          category = 'Safety'; icon = '🛡️'; color = 'purple';
        } else if (nameLower.includes('trip') || nameLower.includes('vacation') || nameLower.includes('travel') || nameLower.includes('holiday')) {
          category = 'Travel'; icon = '🏝️'; color = 'pink';
        } else if (nameLower.includes('house') || nameLower.includes('home') || nameLower.includes('flat') || nameLower.includes('downpayment')) {
          category = 'Real Estate'; icon = '🏠'; color = 'teal';
        } else if (nameLower.includes('mac') || nameLower.includes('laptop') || nameLower.includes('phone') || nameLower.includes('tech')) {
          category = 'Work & Tech'; icon = '💻'; color = 'orange';
        }

        const newGoal = {
          id: 'goal-' + Date.now(),
          name: name,
          category: category,
          icon: icon,
          color: color,
          targetAmount: amount,
          currentAmount: 0,
          targetDate: date,
          createdDate: new Date().toISOString().split('T')[0],
          description: `Target set on ${new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}`
        };

        FinSight.store.addGoal(newGoal);
        FinSight.closeModal('goalModal');
        FinSight.showToast(`🎯 Goal "${name}" (${FinSight.formatINR(amount)}) saved! Track progress on Goals page ➔`, 4500);
      });
    }

    // Transaction Form
    const txForm = document.getElementById('txForm');
    if (txForm) {
      txForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const title = document.getElementById('txTitle').value.trim();
        const type = document.getElementById('txType').value;
        const category = document.getElementById('txCategory').value;
        const monthChoice = document.getElementById('txMonth')?.value || 'active';
        const accountId = document.getElementById('txAccount')?.value || 'hdfc-salary';
        const amount = Number(document.getElementById('txAmount').value);

        const currentMonthConf = MONTHS_CONFIG[MONTHS_CONFIG.length - 1];
        const targetMonth = monthChoice === 'active' ? (is6MView ? currentMonthConf.key : activeMonthKey) : monthChoice;
        const targetMonthObj = MONTHS_CONFIG.find(m => m.key === targetMonth) || currentMonthConf;
        const targetYear = targetMonthObj ? targetMonthObj.year : new Date().getFullYear();
        const txDateStr = (window.FinSight && window.FinSight.calendar)
          ? window.FinSight.calendar.formatTxDateLabel(targetMonth)
          : `Today, ${targetMonth} ${targetYear}`;

        const iconMap = {
          Shopping: '🛒',
          Food: '🍔',
          Utilities: '⚡',
          Income: '💼',
          Entertainment: '🎬',
          Commute: '🚗',
          Investments: '📈',
          Health: '🏥'
        };
        const budgetCfg = findBudgetConfig(category);
        // Look up account name
        let accountName = 'HDFC Bank';
        if (accountId === 'icici-privilege') accountName = 'ICICI Savings';
        else if (accountId === 'hdfc-regalia') accountName = 'HDFC Regalia Card';
        else if (accountId === 'zerodha-demat') accountName = 'Zerodha Demat';
        else if (accountId === 'cash' || accountId === 'cash-wallet') accountName = 'Physical Cash';

        const icon = (accountId === 'cash' || accountId === 'cash-wallet')
          ? '💵'
          : (iconMap[category] || (budgetCfg && budgetCfg.icon) || (type === 'income' ? '💼' : '💸'));

        const newTx = {
          id: 'TX-' + Date.now(),
          merchant: title,
          desc: `${category} • ${targetMonth} ${targetYear}`,
          category: category,
          method: accountName,
          account: accountName,
          accountId: accountId,
          amount: amount,
          type: type,
          month: targetMonth,
          date: txDateStr,
          status: 'Completed',
          icon: icon
        };

        // 1. Save into client-side store (returns null if rejected for invalid amount/type or insufficient balance)
        const savedList = FinSight.store.addTransaction(newTx);
        if (!savedList) return;

        // Ensure the matching series is visible (or auto-focus Spending when adding an expense if income dwarfs spend!)
        if (type === 'expense') {
          activeSeriesMode = 'spend';
          if (typeof window._syncDashboardLegend === 'function') window._syncDashboardLegend();
        } else if (type === 'income' && activeSeriesMode === 'spend') {
          activeSeriesMode = 'all';
          if (typeof window._syncDashboardLegend === 'function') window._syncDashboardLegend();
        }

        // 2. If entered for another month, switch to that month so the user visibly sees the change!
        if (!is6MView && activeMonthKey !== targetMonth) {
          const idx = MONTHS_CONFIG.findIndex(m => m.key === targetMonth);
          if (idx !== -1) {
            selectMonth(idx);
          }
        } else {
          // Re-render active chart and parameters
          const dataset = getActiveDataset();
          renderSvgChart(dataset);
          updateDashboardMetrics(dataset);
        }

        // 3. Re-render recent transactions with highlight animation
        renderRecentTransactions(newTx.id);

        // 4. Close modal and reset form
        FinSight.closeModal('txModal');

        const sign = type === 'expense' ? '-' : '+';
        FinSight.showToast(`⚡ Recorded ${sign}${FinSight.formatINR(amount)} for "${title}"! Graph, Net Worth, Monthly Spend & Budgets dynamically updated.`, 5000);
      });
    }
  }

  /**
   * Listen for Cross-Page Store Updates
   */
  function initStoreListener() {
    const refreshAll = () => {
      renderRecentTransactions();
      const dataset = getActiveDataset();
      renderSvgChart(dataset);
      updateDashboardMetrics(dataset);
    };

    window.addEventListener('finsight:store-update', refreshAll);
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.includes('finsight')) {
        refreshAll();
      }
    });
    window.addEventListener('pageshow', () => {
      checkCalendarRollover();
      refreshAll();
    });
    window.addEventListener('focus', () => checkCalendarRollover());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkCalendarRollover();
    });
    setInterval(() => checkCalendarRollover(), 60000);
  }

  /**
   * Initialize on DOM ready
   */
  function initSeriesFilterPills() {
    const legend = document.querySelector('.chart-controls .chart-legend');
    if (!legend) return;

    const renderLegendButtons = () => {
      legend.innerHTML = `
        <button type="button" class="legend-item series-filter-btn ${activeSeriesMode === 'all' ? 'active' : ''}" data-series="all" style="border:1px solid ${activeSeriesMode === 'all' ? '#7c3aed' : '#e2e8f0'}; background:${activeSeriesMode === 'all' ? '#f5f3ff' : '#fff'}; color:${activeSeriesMode === 'all' ? '#6d28d9' : '#475569'}; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
          Both
        </button>
        <button type="button" class="legend-item series-filter-btn ${activeSeriesMode === 'income' ? 'active' : ''}" data-series="income" style="border:1px solid ${activeSeriesMode === 'income' ? '#10b981' : '#e2e8f0'}; background:${activeSeriesMode === 'income' ? '#ecfdf5' : '#fff'}; color:${activeSeriesMode === 'income' ? '#047857' : '#475569'}; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
          <span class="legend-dot income-dot"></span> Income
        </button>
        <button type="button" class="legend-item series-filter-btn ${activeSeriesMode === 'spend' ? 'active' : ''}" data-series="spend" style="border:1px solid ${activeSeriesMode === 'spend' ? '#f43f5e' : '#e2e8f0'}; background:${activeSeriesMode === 'spend' ? '#fff1f2' : '#fff'}; color:${activeSeriesMode === 'spend' ? '#be123c' : '#475569'}; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
          <span class="legend-dot spend-dot"></span> Spending
        </button>
      `;

      legend.querySelectorAll('.series-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          activeSeriesMode = btn.getAttribute('data-series') || 'all';
          renderLegendButtons();
          const ds = getActiveDataset();
          renderSvgChart(ds);
        });
      });
    };

    renderLegendButtons();
    window._syncDashboardLegend = renderLegendButtons;
  }

  /**
   * Budget Allocation Modal & Custom Field Management
   */
  function initBudgetManager() {
    const form = document.getElementById('budgetAllocationForm');
    const container = document.getElementById('budgetRowsContainer');
    const totalEl = document.getElementById('budgetModalTotalCap');
    const addCustomBtn = document.getElementById('addCustomBudgetBtn');
    if (!form || !container) return;

    const recalcTotal = () => {
      if (!totalEl) return;
      let sum = 0;
      container.querySelectorAll('.budget-limit-input').forEach(inp => {
        sum += Math.max(0, Number(inp.value) || 0);
      });
      totalEl.textContent = FinSight.formatINR(sum);
    };

    const renderModalRows = () => {
      const ds = getActiveDataset();
      const statuses = computeBudgetStatuses(ds).items;

      container.innerHTML = statuses.map(item => `
        <div class="budget-editor-row" data-budget-id="${item.id || ''}" data-category="${item.category}" data-label="${item.label}" data-icon="${item.icon}">
          <div class="budget-editor-cat">
            <span class="budget-editor-cat-icon">${item.icon}</span>
            <div style="min-width:0;">
              <div class="budget-editor-cat-name">${item.label}</div>
              <span class="budget-editor-spent">Spent (${ds.shortName}): ${FinSight.formatINR(item.spent)}</span>
            </div>
          </div>
          <div class="budget-field-wrap">
            <label>Monthly Limit (₹)</label>
            <input type="number" class="budget-limit-input" value="${item.baseMonthlyLimit}" min="0" step="100" required>
          </div>
          <div class="budget-field-wrap">
            <label>Alert At (%)</label>
            <input type="number" class="budget-threshold-input" value="${item.alertThreshold}" min="10" max="100" step="5" required>
          </div>
          <button type="button" class="budget-delete-row-btn" title="Remove expense category">&times;</button>
        </div>
      `).join('');

      container.querySelectorAll('.budget-limit-input').forEach(inp => {
        inp.addEventListener('input', recalcTotal);
      });

      container.querySelectorAll('.budget-delete-row-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const row = btn.closest('.budget-editor-row');
          if (!row) return;
          if (container.querySelectorAll('.budget-editor-row').length <= 1) {
            FinSight.showToast('Keep at least one category budget active.', 3000, 'warning');
            return;
          }
          const bid = row.getAttribute('data-budget-id');
          row.remove();
          if (bid && window.FinSight && FinSight.store) {
            FinSight.store.deleteBudget(bid);
          }
          recalcTotal();
        });
      });

      recalcTotal();
    };

    // Refresh modal contents whenever opened via any #budgetModal trigger link
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href="#budgetModal"]');
      if (link) {
        setTimeout(renderModalRows, 20);
      }
    });

    if (addCustomBtn) {
      addCustomBtn.addEventListener('click', () => {
        const nameInput = document.getElementById('newBudgetCategory');
        const iconSelect = document.getElementById('newBudgetIcon');
        const limitInput = document.getElementById('newBudgetLimit');

        const catName = (nameInput?.value || '').trim();
        const icon = iconSelect?.value || '💳';
        const limitVal = Math.max(0, Number(limitInput?.value) || 5000);

        if (!catName) {
          FinSight.showToast('Please enter a name for the custom expense field.', 3000, 'warning');
          if (nameInput) nameInput.focus();
          return;
        }

        if (window.FinSight && FinSight.store) {
          FinSight.store.upsertBudget({
            category: catName,
            label: catName,
            icon: icon,
            monthlyLimit: limitVal,
            alertThreshold: 85
          });
        }
        if (nameInput) nameInput.value = '';
        if (limitInput) limitInput.value = '';
        renderModalRows();
        FinSight.showToast(`✅ Added "${catName}" (${FinSight.formatINR(limitVal)}/mo) to your budget fields!`, 3500);
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const rows = Array.from(container.querySelectorAll('.budget-editor-row'));
      const updated = rows.map(row => ({
        id: row.getAttribute('data-budget-id') || undefined,
        category: row.getAttribute('data-category'),
        label: row.getAttribute('data-label'),
        icon: row.getAttribute('data-icon') || '💳',
        monthlyLimit: Math.max(0, Number(row.querySelector('.budget-limit-input')?.value) || 0),
        alertThreshold: Math.min(100, Math.max(10, Number(row.querySelector('.budget-threshold-input')?.value) || 85))
      }));

      if (window.FinSight && FinSight.store) {
        FinSight.store.saveBudgets(updated);
      }

      FinSight.closeModal('budgetModal');
      const ds = getActiveDataset();
      updateDashboardMetrics(ds);
      FinSight.showToast(`💾 Monthly budgets saved (${FinSight.formatINR(getTotalMonthlyBudgetCap())} total cap)!`, 4500);
    });

    renderModalRows();
  }

  function initDashboard() {
    if (window.FinSight && window.FinSight.calendar) {
      window.FinSight.calendar.syncMonthSelects();
      window.FinSight.syncCategorySelects();
    }
    initSeriesFilterPills();
    initMonthSwitcher();
    initTxFilters();
    initInsightCarousel();
    initForms();
    initBudgetManager();
    initStoreListener();

    // Initial render — synced automatically to current calendar month
    renderRecentTransactions();
    const currentCalendarMonthKey = MONTHS_CONFIG[MONTHS_CONFIG.length - 1].key;
    selectMonth(currentCalendarMonthKey);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboard);
  } else {
    initDashboard();
  }

})();

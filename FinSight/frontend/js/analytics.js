/**
 * FinSight — Analytics & Intelligence Controller
 * Powers analytics.html: Dynamic 12-Month/YTD/6M cashflow & net worth trajectory,
 * reactive SVG chart rendering, real-time category spending distribution,
 * dynamic KPI recalculation from in-browser storage, and financial audit export.
 */

(function () {
  'use strict';

  // Safe Store & Formatting Helpers
  const formatINR = (val, dec) => window.FinSight ? window.FinSight.formatINR(val, dec) : '₹' + Number(val).toLocaleString('en-IN');
  const formatCompactINR = (val) => window.FinSight ? window.FinSight.formatCompactINR(val) : '₹' + val;
  const showToast = (msg, dur) => { if (window.FinSight && window.FinSight.showToast) window.FinSight.showToast(msg, dur); };
  const getStore = () => (window.FinSight && window.FinSight.store) ? window.FinSight.store : null;

  // Historical baseline presets keyed by YYYY-MM for demo continuity
  const HISTORICAL_TRAJECTORY_BASE = {
    '2025-10': { inflow: 62000, outflow: 32000 },
    '2025-11': { inflow: 64000, outflow: 31000 },
    '2025-12': { inflow: 78000, outflow: 42000 },
    '2026-01': { inflow: 62000, outflow: 28000 },
    '2026-02': { inflow: 65000, outflow: 29500 },
    '2026-03': { inflow: 65000, outflow: 27800 },
    '2026-04': { inflow: 68000, outflow: 34500 },
    '2026-05': { inflow: 68000, outflow: 30000 },
    '2026-06': { inflow: 65000, outflow: 27800 },
    '2026-07': { inflow: 68000, outflow: 34500 },
    '2026-08': { inflow: 68000, outflow: 29400 },
    '2026-09': { inflow: 74000, outflow: 28410 },
    '2026-10': { inflow: 76000, outflow: 32650 },
    '2026-11': { inflow: 72500, outflow: 29800 },
    '2026-12': { inflow: 81000, outflow: 31400 }
  };

  function generateDummyTrajectoryPoint(m) {
    const idx = m.monthIndex || 0;
    const inflow = 66000 + ((idx % 4) * 2000) + (idx % 2 === 0 ? 5500 + ((idx % 3) * 1500) : 0);
    const outflow = 26500 + ((idx * 1300) % 6800);
    return { inflow, outflow };
  }

  function getCalendarMonths(count = 12, refDate = new Date()) {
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
      list.push({
        key: SHORT[m],
        shortName: SHORT[m],
        fullName: FULL[m],
        name: `${FULL[m]} ${y}`,
        year: y,
        monthIndex: m,
        yearMonthKey: `${y}-${String(m + 1).padStart(2, '0')}`,
        isCurrent: offset === 0
      });
    }
    return list;
  }

  function buildBaseTrajectory(demoMode, refDate = new Date()) {
    return getCalendarMonths(12, refDate).map(m => {
      const hist = demoMode ? (HISTORICAL_TRAJECTORY_BASE[m.yearMonthKey] || generateDummyTrajectoryPoint(m)) : null;
      return {
        key: m.key,
        month: `${m.shortName} ${m.year}`,
        year: m.year,
        yearMonthKey: m.yearMonthKey,
        inflow: hist ? hist.inflow : 0,
        outflow: hist ? hist.outflow : 0
      };
    });
  }

  // Base September Category Distribution
  const BASE_SEPTEMBER_CATEGORIES = [
    { name: 'Food & Dining', key: 'Food', icon: '🍔', amount: 9420, barClass: 'bar-danger' },
    { name: 'Shopping & Retail', key: 'Shopping', icon: '🛒', amount: 7850, barClass: 'bar-purple' },
    { name: 'Utilities & Bills', key: 'Utilities', icon: '⚡', amount: 4140, barClass: 'bar-amber' },
    { name: 'Commute & Fuel', key: 'Commute', icon: '🚗', amount: 3150, barClass: 'bar-teal' },
    { name: 'Entertainment & Subscriptions', key: 'Entertainment', icon: '🎬', amount: 1849, barClass: 'bar-purple' },
    { name: 'Health & Fitness', key: 'Health', icon: '🏥', amount: 2001, barClass: 'bar-teal' }
  ];

  const CATEGORY_META = {
    'Food': { name: 'Food & Dining', key: 'Food', icon: '🍔', barClass: 'bar-danger' },
    'Shopping': { name: 'Shopping & Retail', key: 'Shopping', icon: '🛒', barClass: 'bar-purple' },
    'Utilities': { name: 'Utilities & Bills', key: 'Utilities', icon: '⚡', barClass: 'bar-amber' },
    'Commute': { name: 'Commute & Fuel', key: 'Commute', icon: '🚗', barClass: 'bar-teal' },
    'Entertainment': { name: 'Entertainment & Subscriptions', key: 'Entertainment', icon: '🎬', barClass: 'bar-purple' },
    'Health': { name: 'Health & Fitness', key: 'Health', icon: '🏥', barClass: 'bar-teal' },
    'Investments': { name: 'Investments & SIP', key: 'Investments', icon: '📈', barClass: 'bar-purple' },
    'Income': { name: 'Salary & Inflows', key: 'Income', icon: '💼', barClass: 'bar-teal' },
    'General': { name: 'General & Lifestyle', key: 'General', icon: '🛍️', barClass: 'bar-teal' }
  };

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

  // State
  let activeTimeframe = '1Y'; // '1Y' | 'YTD' | '6M'
  let activeSeriesMode = 'all'; // 'all' | 'outflow' | 'inflow'

  // Cached DOM Elements
  const elements = {};

  function cacheElements() {
    elements.tfButtons = document.querySelectorAll('.timeframe-selector .tf-btn');
    elements.summaryInflowLabel = document.getElementById('summaryInflowLabel');
    elements.summaryInflowVal = document.getElementById('summaryInflowVal');
    elements.summaryOutflowLabel = document.getElementById('summaryOutflowLabel');
    elements.summaryOutflowVal = document.getElementById('summaryOutflowVal');
    elements.summaryNetLabel = document.getElementById('summaryNetLabel');
    elements.summaryNetVal = document.getElementById('summaryNetVal');

    elements.chartContainer = document.getElementById('chartContainer');
    elements.svg = document.getElementById('trajectorySvg');

    elements.categorySubtitle = document.getElementById('categorySpendSubtitle');
    elements.categoryList = document.getElementById('categoryAnalyticsList');

    // KPI Cards
    elements.healthScoreVal = document.getElementById('healthScoreVal');
    elements.healthScoreChange = document.getElementById('healthScoreChange');
    elements.healthScoreSubtext = document.getElementById('healthScoreSubtext');

    elements.avgSavingsVal = document.getElementById('avgSavingsVal');
    elements.avgSavingsEfficiency = document.getElementById('avgSavingsEfficiency');
    elements.avgIncomeSubtext = document.getElementById('avgIncomeSubtext');

    elements.wealthDeltaVal = document.getElementById('wealthDeltaVal');
    elements.wealthDeltaChange = document.getElementById('wealthDeltaChange');
    elements.wealthDeltaSubtext = document.getElementById('wealthDeltaSubtext');

    elements.projectedCorpusVal = document.getElementById('projectedCorpusVal');
    elements.projectedCorpusStatus = document.getElementById('projectedCorpusStatus');
    elements.projectedCorpusSubtext = document.getElementById('projectedCorpusSubtext');

    elements.downloadReportBtn = document.getElementById('downloadReportBtn');
    elements.setGoalBtn = document.getElementById('setGoalBtn');
  }

  /**
   * Helper: Parse which month a transaction belongs to
   */
  function parseTxMonthKey(t) {
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const FULL = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    if (t.month) {
      const mTrim = String(t.month).trim();
      const idxS = MONTHS.findIndex(k => k.toLowerCase() === mTrim.toLowerCase());
      if (idxS !== -1) return MONTHS[idxS];
      const idxF = FULL.findIndex(f => f === mTrim.toLowerCase());
      if (idxF !== -1) return MONTHS[idxF];
      const ym = mTrim.match(/^\d{4}-(\d{2})$/);
      if (ym) {
        const mn = parseInt(ym[1], 10);
        if (mn >= 1 && mn <= 12) return MONTHS[mn - 1];
      }
    }
    const str = `${t.date || ''} ${t.desc || ''}`.toLowerCase();
    for (let i = 0; i < FULL.length; i++) {
      if (str.includes(FULL[i])) return MONTHS[i];
    }
    for (let i = 0; i < MONTHS.length; i++) {
      if (new RegExp(`\\b${MONTHS[i].toLowerCase()}\\b`).test(str)) return MONTHS[i];
    }
    return MONTHS[new Date().getMonth()]; // default to current calendar month
  }

  /**
   * Aggregate dynamic trajectory from base data and user-entered transactions
   */
  function getAdjustedTrajectory() {
    const demoMode = isDefaultDemoUser();
    const list = buildBaseTrajectory(demoMode);

    const store = getStore();
    if (!store) return list;

    const allTxs = store.getTransactions() || [];
    const presentIds = new Set(allTxs.map(t => t.id));

    allTxs.forEach(t => {
      if (demoMode && SEED_TX_IDS.includes(t.id)) return;

      const mKey = parseTxMonthKey(t);
      const targetMonth = list.find(m => m.key === mKey);
      if (targetMonth) {
        const amt = Number(t.amount) || 0;
        if (t.type === 'expense') {
          targetMonth.outflow += amt;
          targetMonth.addedOutflow = (targetMonth.addedOutflow || 0) + amt;
        } else if (t.type === 'income') {
          targetMonth.inflow += amt;
          targetMonth.addedInflow = (targetMonth.addedInflow || 0) + amt;
        }
      }
    });

    if (demoMode) {
      SEED_TX_IDS.forEach(seedId => {
        if (!presentIds.has(seedId)) {
          const meta = SEED_TX_META[seedId];
          const targetMonth = meta && list.find(m => m.key === meta.month);
          if (targetMonth) {
            if (meta.type === 'expense') targetMonth.outflow = Math.max(0, targetMonth.outflow - meta.amount);
            else if (meta.type === 'income') targetMonth.inflow = Math.max(0, targetMonth.inflow - meta.amount);
          }
        }
      });
    }

    return list;
  }

  /**
   * Get sliced trajectory based on active timeframe
   */
  function getSlicedTrajectory(fullTrajectory) {
    if (activeTimeframe === '6M') {
      return fullTrajectory.slice(-6); // Last 6 calendar months
    } else if (activeTimeframe === 'YTD') {
      const currentYear = new Date().getFullYear();
      const ytd = fullTrajectory.filter(m => m.year === currentYear);
      return ytd.length > 0 ? ytd : fullTrajectory;
    }
    return fullTrajectory; // 1Y (12 rolling months)
  }

  /**
   * Aggregate active category spending breakdown
   */
  function getAdjustedCategories(highlightTx) {
    const demoMode = isDefaultDemoUser();
    const categories = demoMode ? JSON.parse(JSON.stringify(BASE_SEPTEMBER_CATEGORIES)) : [];
    const store = getStore();
    if (!store) return categories;

    const allTxs = store.getTransactions() || [];
    const presentIds = new Set(allTxs.map(t => t.id));

    allTxs.forEach(t => {
      if (demoMode && SEED_TX_IDS.includes(t.id)) return;
      if (t.type && t.type.toLowerCase() === 'income') return;

      const amt = Number(t.amount) || 0;
      if (isNaN(amt) || amt <= 0) return;

      const catKey = t.category || 'General';

      // Fuzzy matching across existing categories
      const match = categories.find(c =>
        (c.key && c.key.toLowerCase() === catKey.toLowerCase()) ||
        c.name.toLowerCase().includes(catKey.toLowerCase()) ||
        catKey.toLowerCase().includes(c.name.toLowerCase().split(' ')[0]) ||
        (catKey.toLowerCase().includes('food') && c.key === 'Food') ||
        (catKey.toLowerCase().includes('dine') && c.key === 'Food') ||
        (catKey.toLowerCase().includes('shop') && c.key === 'Shopping') ||
        (catKey.toLowerCase().includes('travel') && c.key === 'Commute') ||
        (catKey.toLowerCase().includes('cab') && c.key === 'Commute') ||
        (catKey.toLowerCase().includes('fuel') && c.key === 'Commute') ||
        (catKey.toLowerCase().includes('bill') && c.key === 'Utilities') ||
        (catKey.toLowerCase().includes('stream') && c.key === 'Entertainment') ||
        (catKey.toLowerCase().includes('movie') && c.key === 'Entertainment') ||
        (catKey.toLowerCase().includes('gym') && c.key === 'Health') ||
        (catKey.toLowerCase().includes('medic') && c.key === 'Health')
      );

      const isThisRecent = highlightTx && (highlightTx.id === t.id);

      if (match) {
        match.amount += amt;
        if (isThisRecent) {
          match.recentDelta = (match.recentDelta || 0) + amt;
          match.isRecentlyUpdated = true;
        }
      } else {
        const meta = CATEGORY_META[catKey] || {
          name: catKey,
          key: catKey,
          icon: t.icon || '🏷️',
          barClass: 'bar-teal'
        };
        categories.push({
          name: meta.name,
          key: meta.key || catKey,
          icon: t.icon || meta.icon || '🏷️',
          amount: amt,
          barClass: meta.barClass || 'bar-teal',
          recentDelta: isThisRecent ? amt : 0,
          isRecentlyUpdated: isThisRecent
        });
      }
    });

    if (demoMode) {
      SEED_TX_IDS.forEach(seedId => {
        if (!presentIds.has(seedId)) {
          const meta = SEED_TX_META[seedId];
          if (meta && meta.month === 'Sep' && meta.type === 'expense') {
            const match = categories.find(c => c.key === meta.category);
            if (match) match.amount = Math.max(0, match.amount - meta.amount);
          }
        }
      });
    }

    return categories.filter(c => c.amount > 0);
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
   * Render SVG 12-Month Trajectory Chart
   */
  function renderTrajectoryChart(sliced) {
    if (!elements.svg) return;

    const showInflow = activeSeriesMode !== 'outflow';
    const showOutflow = activeSeriesMode !== 'inflow';

    let rawMax = 0;
    sliced.forEach(m => {
      if (showInflow && m.inflow > rawMax) rawMax = m.inflow;
      if (showOutflow && m.outflow > rawMax) rawMax = m.outflow;
    });

    // Dynamic headroom without inflated 80k floor
    const roundStep = rawMax <= 10000 ? 1000 : 5000;
    let maxVal = rawMax > 0 ? Math.ceil((rawMax * 1.18) / roundStep) * roundStep : 10000;
    if (maxVal < 5000) maxVal = 5000;

    const availableHeight = 157;
    const baselineY = 185;
    const ySteps = 4;

    let gridLinesHtml = '';
    let yLabelsHtml = '';

    for (let i = 0; i <= ySteps; i++) {
      const y = baselineY - (availableHeight * (i / ySteps));
      gridLinesHtml += `M55 ${y}H740 `;
      const rawStepVal = maxVal * (i / ySteps);
      const labelStr = rawStepVal === 0 ? '₹0' : formatShortVal(rawStepVal);
      yLabelsHtml += `<text x="48" y="${y + 4}">${labelStr}</text>`;
    }

    const numPoints = sliced.length;
    const leftMargin = numPoints <= 6 ? 90 : (numPoints <= 9 ? 75 : 65);
    const rightMargin = numPoints <= 6 ? 700 : (numPoints <= 9 ? 715 : 725);
    const spacing = (rightMargin - leftMargin) / (numPoints - 1 || 1);
    const singleSeries = activeSeriesMode !== 'all';
    const barWidth = singleSeries ? (numPoints <= 6 ? 26 : 18) : (numPoints <= 6 ? 18 : (numPoints <= 9 ? 15 : 12));

    let barsHtml = '';
    let trendPathD = '';
    const pointsData = [];

    sliced.forEach((m, idx) => {
      const centerX = Math.round(leftMargin + (idx * spacing));

      const inflowH = m.inflow > 0 ? Math.max(6, Math.round((m.inflow / maxVal) * availableHeight)) : 3;
      const outflowH = m.outflow > 0 ? Math.max(6, Math.round((m.outflow / maxVal) * availableHeight)) : 3;

      const inflowY = baselineY - inflowH;
      const outflowY = baselineY - outflowH;

      const inflowX = singleSeries ? Math.round(centerX - barWidth / 2) : Math.round(centerX - barWidth - 2);
      const outflowX = singleSeries ? Math.round(centerX - barWidth / 2) : Math.round(centerX + 2);

      const inflowCenterX = inflowX + barWidth / 2;
      const spendCenterX = outflowX + barWidth / 2;
      const trendX = showOutflow ? spendCenterX : inflowCenterX;
      const trendY = showOutflow ? outflowY : inflowY;

      if (idx === 0) {
        trendPathD += `M${trendX} ${trendY}`;
      } else {
        trendPathD += ` L${trendX} ${trendY}`;
      }

      pointsData.push({
        month: m.month,
        inflow: m.inflow,
        outflow: m.outflow,
        surplus: m.inflow - m.outflow,
        centerX,
        inflowY,
        outflowY
      });

      const hasAddedInc = (m.addedInflow || 0) > 0;
      const hasAddedOut = (m.addedOutflow || 0) > 0;
      const showLabels = numPoints <= 6 || idx === numPoints - 1 || hasAddedOut || hasAddedInc;

      const outText = hasAddedOut ? `${formatShortVal(m.outflow)} (+${formatShortVal(m.addedOutflow)})` : formatShortVal(m.outflow);
      const inText = hasAddedInc ? `${formatShortVal(m.inflow)} (+${formatShortVal(m.addedInflow)})` : formatShortVal(m.inflow);

      const outLabel = (showOutflow && showLabels && m.outflow > 0)
        ? `<text x="${spendCenterX}" y="${Math.max(14, outflowY - 6)}" fill="${hasAddedOut ? '#7c3aed' : '#e11d48'}" font-size="${hasAddedOut ? '9.5' : '9'}" text-anchor="middle" font-weight="${hasAddedOut ? '800' : '700'}">${outText}</text>`
        : '';
      const inLabel = (showInflow && (hasAddedInc || (singleSeries && showLabels)) && m.inflow > 0)
        ? `<text x="${inflowCenterX}" y="${Math.max(14, inflowY - 6)}" fill="${hasAddedInc ? '#7c3aed' : '#059669'}" font-size="9.5" text-anchor="middle" font-weight="700">${inText}</text>`
        : '';

      const inBar = showInflow
        ? `<rect class="bar-income" x="${inflowX}" y="${inflowY}" width="${barWidth}" height="${inflowH}" rx="3" fill="url(#analyticsIncomeGradient)" opacity="${m.inflow > 0 ? 1 : 0.25}" ${hasAddedInc ? 'stroke="#7c3aed" stroke-width="2"' : ''}/>`
        : '';
      const outBar = showOutflow
        ? `<rect class="bar-spend" x="${outflowX}" y="${outflowY}" width="${barWidth}" height="${outflowH}" rx="3" fill="url(#analyticsSpendGradient)" opacity="${m.outflow > 0 ? 1 : 0.25}" ${hasAddedOut ? 'stroke="#7c3aed" stroke-width="2"' : ''}/>`
        : '';

      barsHtml += `
        <g class="chart-month-group" data-idx="${idx}" tabindex="0" role="button" aria-label="${m.month}: Inflow ${formatINR(m.inflow)}, Outflow ${formatINR(m.outflow)}">
          ${inBar}
          ${outBar}
          ${inLabel}
          ${outLabel}
          <text x="${centerX}" y="208" fill="#64748b" font-size="11" text-anchor="middle" font-weight="600">${m.key}</text>
        </g>
      `;
    });

    elements.svg.innerHTML = `
      <defs>
        <linearGradient id="analyticsIncomeGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
        <linearGradient id="analyticsSpendGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f43f5e"/>
          <stop offset="100%" stop-color="#e11d48"/>
        </linearGradient>
      </defs>
      <!-- Horizontal Grid Lines -->
      <g fill="none" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="3 3">
        <path d="${gridLinesHtml.trim()}"/>
      </g>
      <!-- Y-Axis Scale Labels -->
      <g fill="#94a3b8" font-size="11" text-anchor="end" font-weight="500">
        ${yLabelsHtml}
      </g>
      <!-- Connecting Spend Trajectory Trendline -->
      <path d="${trendPathD}" fill="none" stroke="#ec4899" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 4" opacity="0.65"/>
      <!-- Trajectory Inflow/Outflow Bars -->
      ${barsHtml}
    `;

    attachSvgTooltips(pointsData);
  }

  /**
   * Hover Tooltip for SVG bars
   */
  function attachSvgTooltips(pointsData) {
    const container = elements.chartContainer;
    if (!container) return;

    let tooltip = document.getElementById('chartTooltip');
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.id = 'chartTooltip';
      tooltip.className = 'chart-tooltip';
      container.parentElement.appendChild(tooltip);
    }

    const groups = elements.svg.querySelectorAll('.chart-month-group');
    groups.forEach((group, idx) => {
      const data = pointsData[idx];
      if (!data) return;

      group.addEventListener('mouseenter', (e) => {
        const netSign = data.surplus >= 0 ? '+' : '';
        const badgeClass = data.surplus >= 0 ? 'positive' : 'negative';
        const rate = data.inflow > 0 ? Math.round((data.surplus / data.inflow) * 100) : 0;

        tooltip.innerHTML = `
          <div class="tooltip-header">
            <strong>${data.month}</strong>
            <span class="tooltip-badge ${badgeClass}">${rate}% Saved</span>
          </div>
          <div class="tooltip-row">
            <span class="tooltip-dot" style="background:#10b981;"></span>
            <span class="tooltip-label">Gross Inflow:</span>
            <span class="tooltip-val income-val">${formatINR(data.inflow)}</span>
          </div>
          <div class="tooltip-row">
            <span class="tooltip-dot" style="background:#f43f5e;"></span>
            <span class="tooltip-label">Total Outflow:</span>
            <span class="tooltip-val spend-val">${formatINR(data.outflow)}</span>
          </div>
          <div class="tooltip-row" style="margin-top:5px; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.15);">
            <span class="tooltip-label" style="color:#cbd5e1; font-weight:600;">Net Surplus:</span>
            <span class="tooltip-val" style="color:${data.surplus >= 0 ? '#a7f3d0' : '#fecdd3'};">${netSign}${formatINR(data.surplus)}</span>
          </div>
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
    });

    function positionTooltip(e) {
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      tooltip.style.left = `${Math.min(rect.width - 210, Math.max(10, x - 100))}px`;
      tooltip.style.top = `${Math.max(10, y - 95)}px`;
    }
  }

  /**
   * Render Chart Summary Bar (Inflow, Outflow, Net)
   */
  function renderSummaryBar(sliced) {
    let totalInflow = 0;
    let totalOutflow = 0;

    sliced.forEach(m => {
      totalInflow += m.inflow;
      totalOutflow += m.outflow;
    });

    const net = totalInflow - totalOutflow;
    const netSign = net >= 0 ? '+' : '';
    const pct = totalInflow > 0 ? ((net / totalInflow) * 100).toFixed(1) : '0.0';

    const prefix = activeTimeframe === '1Y' ? 'Annual' : (activeTimeframe === 'YTD' ? 'YTD' : '6M');

    if (elements.summaryInflowLabel) elements.summaryInflowLabel.textContent = `${prefix} Gross Inflow:`;
    if (elements.summaryInflowVal) elements.summaryInflowVal.textContent = formatINR(totalInflow);

    if (elements.summaryOutflowLabel) elements.summaryOutflowLabel.textContent = `${prefix} Total Outflow:`;
    if (elements.summaryOutflowVal) elements.summaryOutflowVal.textContent = formatINR(totalOutflow);

    if (elements.summaryNetLabel) elements.summaryNetLabel.textContent = `Net Accumulated:`;
    if (elements.summaryNetVal) elements.summaryNetVal.textContent = `${netSign}${formatINR(net)} (${pct}%)`;
  }

  /**
   * Render Category Spending Breakdown Progress Bars
   */
  function renderCategoryBreakdown(categories) {
    if (!elements.categoryList) return;

    let totalSpend = 0;
    categories.forEach(c => totalSpend += c.amount);

    if (elements.categorySubtitle) {
      elements.categorySubtitle.textContent = `Proportional breakdown of ${formatINR(totalSpend)} monthly spend`;
    }

    // Sort descending by amount
    const sorted = [...categories].sort((a, b) => b.amount - a.amount);

    let html = '';
    sorted.forEach(cat => {
      const pct = totalSpend > 0 ? ((cat.amount / totalSpend) * 100).toFixed(1) : '0.0';
      const recentBadge = (cat.isRecentlyUpdated && cat.recentDelta > 0)
        ? `<span class="cat-recent-tag">+${formatINR(cat.recentDelta)} updated</span>`
        : '';

      html += `
        <div class="cat-stat-row">
          <div class="cat-stat-header">
            <span class="cat-stat-name">
              <span>${cat.icon} ${cat.name}</span>
              ${recentBadge}
            </span>
            <span class="cat-stat-val">${formatINR(cat.amount)} (${pct}%)</span>
          </div>
          <div class="budget-progress-bg">
            <div class="budget-progress-bar ${cat.barClass || 'bar-teal'}" style="width: ${Math.min(100, Math.max(4, pct))}%;"></div>
          </div>
        </div>
      `;
    });

    elements.categoryList.innerHTML = html || '<p style="color:var(--text-muted); font-size:13px; padding:12px 0;">No expenses logged yet.</p>';

    // Visual pulse effect on Category Spending Card and Trajectory Chart Card
    document.querySelectorAll('.transactions-box, .chart-card').forEach(box => {
      box.classList.remove('param-updated');
      void box.offsetWidth;
      box.classList.add('param-updated');
      setTimeout(() => box.classList.remove('param-updated'), 800);
    });
  }

  /**
   * Recalculate KPIs based on store state and trajectory
   */
  function renderKPIs(fullTrajectory, currentCategories) {
    let annualInflow = 0;
    let annualOutflow = 0;
    fullTrajectory.forEach(m => {
      annualInflow += m.inflow;
      annualOutflow += m.outflow;
    });

    const annualNet = annualInflow - annualOutflow;
    const hasActivity = annualInflow > 0 || annualOutflow > 0;
    const avgMonthlyIncome = fullTrajectory.length > 0 ? Math.round(annualInflow / fullTrajectory.length) : 0;
    const avgMonthlySavings = fullTrajectory.length > 0 ? Math.round(annualNet / fullTrajectory.length) : 0;
    const savingsEfficiency = annualInflow > 0 ? ((annualNet / annualInflow) * 100).toFixed(1) : '0.0';

    // 1. Health Score (0 when no activity yet; dynamic 75 - 96 once user logs cashflow)
    const score = hasActivity
      ? Math.min(96, Math.max(75, Math.round(68 + Number(savingsEfficiency) * 0.4)))
      : 0;
    if (elements.healthScoreVal) elements.healthScoreVal.textContent = `${score} / 100`;
    if (elements.healthScoreChange) {
      if (!hasActivity) elements.healthScoreChange.textContent = 'Add transactions to score';
      else elements.healthScoreChange.textContent = score >= 88 ? 'Top 5% of savers' : 'Above average efficiency';
    }

    // 2. Avg Monthly Savings
    if (elements.avgSavingsVal) elements.avgSavingsVal.textContent = formatINR(avgMonthlySavings);
    if (elements.avgSavingsEfficiency) elements.avgSavingsEfficiency.textContent = `${savingsEfficiency}% savings efficiency`;
    if (elements.avgIncomeSubtext) elements.avgIncomeSubtext.textContent = `Avg monthly income: ${formatINR(avgMonthlyIncome)}`;

    // 3. Annual Wealth Delta
    if (elements.wealthDeltaVal) elements.wealthDeltaVal.textContent = `${annualNet >= 0 ? '+' : ''}${formatINR(annualNet)}`;
    const yoyCompounding = ((annualNet / 720000) * 100).toFixed(1);
    if (elements.wealthDeltaChange) {
      elements.wealthDeltaChange.textContent = hasActivity ? `▲ +${yoyCompounding}% year-over-year` : 'No yearly activity yet';
    }

    // 4. Projected Corpus
    const store = getStore();
    if (store) {
      const targets = store.getAnalyticsTargets() || { projectedCorpus: 0 };
      if (elements.projectedCorpusVal) elements.projectedCorpusVal.textContent = formatINR(Number(targets.projectedCorpus) || 0);
    }

    // Visual pulse effect on cards
    document.querySelectorAll('.cards-grid .card').forEach(card => {
      card.classList.remove('param-updated');
      void card.offsetWidth;
      card.classList.add('param-updated');
      setTimeout(() => card.classList.remove('param-updated'), 800);
    });
  }

  /**
   * Master Refresh Routine
   */
  function refreshAnalytics(highlightTx) {
    const fullTrajectory = getAdjustedTrajectory();
    const sliced = getSlicedTrajectory(fullTrajectory);
    const categories = getAdjustedCategories(highlightTx);

    renderTrajectoryChart(sliced);
    renderSummaryBar(sliced);
    renderCategoryBreakdown(categories);
    renderKPIs(fullTrajectory, categories);
  }

  /**
   * Timeframe Selector Click Handler
   */
  function initTimeframe() {
    if (!elements.tfButtons) return;

    elements.tfButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        elements.tfButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        activeTimeframe = btn.getAttribute('data-timeframe') || '1Y';

        const chartWrapper = elements.chartContainer;
        if (chartWrapper) {
          chartWrapper.style.opacity = '0.4';
          setTimeout(() => chartWrapper.style.opacity = '1', 150);
        }

        refreshAnalytics();
        showToast(`📈 Trajectory scope changed to ${activeTimeframe}.`);
      });
    });
  }

  /**
   * Download Comprehensive Annual Wealth & Analytics Report
   */
  function initReportDownload() {
    if (!elements.downloadReportBtn) return;

    elements.downloadReportBtn.addEventListener('click', () => {
      showToast('📄 Preparing FinSight Comprehensive Wealth & Analytics Report...');

      setTimeout(() => {
        const fullTrajectory = getAdjustedTrajectory();
        const categories = getAdjustedCategories();

        let totalInflow = 0;
        let totalOutflow = 0;
        fullTrajectory.forEach(m => {
          totalInflow += m.inflow;
          totalOutflow += m.outflow;
        });
        const net = totalInflow - totalOutflow;
        const efficiency = totalInflow > 0 ? ((net / totalInflow) * 100).toFixed(1) : '51.0';

        let catSummary = '';
        categories.forEach(c => {
          catSummary += `- ${c.name.padEnd(26, ' ')} ${formatINR(c.amount)}\n`;
        });

        let accountsInfo = '';
        const store = getStore();
        if (store) {
          const accs = store.getAccounts() || [];
          accs.forEach(a => {
            accountsInfo += `- ${a.institution.padEnd(26, ' ')} ${formatINR(a.balance)} (${a.subType})\n`;
          });
        }

        const activeUser = window.FinSight && window.FinSight.api ? window.FinSight.api.getUser() : null;
        const holderName = activeUser ? `${activeUser.name} (${activeUser.email})` : 'Nikhil Tyagi (Pro Member)';

        const reportContent = `
========================================================================
            FINSIGHT — ANNUAL WEALTH & CASHFLOW AUDIT (FY 2026-27)
========================================================================
Report Generated: ${new Date().toLocaleDateString('en-IN', { dateStyle: 'full' })}
Account Holder: ${holderName}
Sync Mode: Persistent SQLite3 Backend Engine

1. FINANCIAL HEALTH SCORECARD
------------------------------------------------------------------------
- Financial Health Score: ${elements.healthScoreVal ? elements.healthScoreVal.textContent : '88 / 100'}
- Avg Monthly Savings:    ${elements.avgSavingsVal ? elements.avgSavingsVal.textContent : '₹35,070'} (${efficiency}% Capital Efficiency)
- Annual Wealth Delta:    +${formatINR(net)}
- Projected Corpus:       ${elements.projectedCorpusVal ? elements.projectedCorpusVal.textContent : '₹9,85,000'} (Target Dec 2026)

2. ANNUAL INFLOW VS OUTFLOW SUMMARY (12-MONTH TRAJECTORY)
------------------------------------------------------------------------
- Gross Annual Inflow:    ${formatINR(totalInflow, true)}
- Total Annual Outflow:   ${formatINR(totalOutflow, true)}
- Net Capital Retained:   +${formatINR(net, true)} (${efficiency}% Retained)

3. ACTIVE MONTHLY EXPENDITURE BREAKDOWN
------------------------------------------------------------------------
${catSummary.trim()}

4. ASSET ALLOCATION & LIQUIDITY ACCOUNTS
------------------------------------------------------------------------
${accountsInfo.trim()}

========================================================================
FinSight Intelligence Engine • Verified Bank-Grade Sync • End of Report
========================================================================
        `.trim();

        const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `FinSight-Annual-Audit-Report-${new Date().getFullYear()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('✅ Dynamic Financial Audit Report downloaded successfully!');
      }, 600);
    });
  }

  /**
   * Adjust Target Milestone Modal
   */
  function initAdjustTargets() {
    if (!elements.setGoalBtn) return;

    elements.setGoalBtn.addEventListener('click', () => {
      const store = getStore();
      const saved = store ? store.getAnalyticsTargets() : { projectedCorpus: 985000 };
      const currentCorpus = saved.projectedCorpus || 985000;
      const target = prompt('Enter your target portfolio milestone for Dec 2026 (₹):', currentCorpus);
      if (target && !isNaN(Number(target))) {
        const val = Number(target);
        if (elements.projectedCorpusVal) {
          elements.projectedCorpusVal.textContent = formatINR(val);
        }
        if (store) {
          store.saveAnalyticsTargets({ ...saved, projectedCorpus: val });
        }
        showToast(`🎯 Portfolio target milestone updated to ${formatINR(val)}! Persisted in browser.`);
      }
    });
  }

  /**
   * Initialize Transaction Logging Modal in Analytics
   */
  function initTxModal() {
    const openBtn = document.getElementById('openTxModalBtn');
    const txForm = document.getElementById('txForm');
    const cancelBtn = document.querySelector('#txModal .modal-cancel-btn');

    if (openBtn) {
      openBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.FinSight && FinSight.openModal) {
          FinSight.openModal('txModal');
        } else {
          const m = document.getElementById('txModal');
          if (m) m.classList.add('active');
        }
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.FinSight && FinSight.closeModal) {
          FinSight.closeModal('txModal');
        } else {
          const m = document.getElementById('txModal');
          if (m) m.classList.remove('active');
        }
      });
    }

    if (txForm) {
      txForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('txTitle')?.value.trim() || 'Custom Spend';
        const amount = Number(document.getElementById('txAmount')?.value) || 0;
        const category = document.getElementById('txCategory')?.value || 'Food';
        const type = document.getElementById('txType')?.value || 'expense';
        const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const curShort = MONTHS[new Date().getMonth()];
        const month = document.getElementById('txMonth')?.value || curShort;
        const accountId = document.getElementById('txAccount')?.value || 'hdfc-salary';
        const txYear = new Date().getFullYear();
        const txDateStr = (window.FinSight && window.FinSight.calendar)
          ? window.FinSight.calendar.formatTxDateLabel(month)
          : `Today, ${month} ${txYear}`;

        let accountName = 'HDFC Bank';
        if (accountId === 'icici-privilege') accountName = 'ICICI Savings';
        else if (accountId === 'hdfc-regalia') accountName = 'HDFC Regalia Card';
        else if (accountId === 'zerodha-demat') accountName = 'Zerodha Demat';
        else if (accountId === 'cash' || accountId === 'cash-wallet') accountName = 'Physical Cash';

        const iconMap = {
          Shopping: '🛒',
          Food: '🍔',
          Utilities: '⚡',
          Income: '💼',
          Entertainment: '🎬',
          Commute: '🚗',
          Investments: '📈',
          Health: '🏥',
          General: '🛍️'
        };
        const icon = (accountId === 'cash' || accountId === 'cash-wallet') ? '💵' : (iconMap[category] || (type === 'income' ? '💼' : '💸'));

        const newTx = {
          id: 'TX-' + Date.now(),
          merchant: title,
          desc: `${category} • ${month} ${txYear}`,
          category: category,
          method: accountName,
          account: accountName,
          accountId: accountId,
          amount: amount,
          type: type,
          month: month,
          date: txDateStr,
          status: 'Completed',
          icon: icon
        };

        const store = getStore();
        if (store) {
          store.addTransaction(newTx);
        }

        if (type === 'expense') {
          activeSeriesMode = 'outflow';
          if (typeof window._syncAnalyticsLegend === 'function') window._syncAnalyticsLegend();
        } else if (type === 'income' && activeSeriesMode === 'outflow') {
          activeSeriesMode = 'all';
          if (typeof window._syncAnalyticsLegend === 'function') window._syncAnalyticsLegend();
        }

        refreshAnalytics(newTx);

        if (window.FinSight && FinSight.closeModal) {
          FinSight.closeModal('txModal');
        } else {
          const m = document.getElementById('txModal');
          if (m) m.classList.remove('active');
        }

        showToast(`🎉 Logged "${title}" (${formatINR(amount)}) in ${category}! Category Spending Distribution updated.`);
      });
    }
  }

  function initSeriesFilterPills() {
    const legend = document.querySelector('.chart-controls .chart-legend');
    if (!legend) return;

    const renderLegendButtons = () => {
      legend.innerHTML = `
        <button type="button" class="legend-item series-filter-btn ${activeSeriesMode === 'all' ? 'active' : ''}" data-series="all" style="border:1px solid ${activeSeriesMode === 'all' ? '#7c3aed' : '#e2e8f0'}; background:${activeSeriesMode === 'all' ? '#f5f3ff' : '#fff'}; color:${activeSeriesMode === 'all' ? '#6d28d9' : '#475569'}; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
          Both
        </button>
        <button type="button" class="legend-item series-filter-btn ${activeSeriesMode === 'inflow' ? 'active' : ''}" data-series="inflow" style="border:1px solid ${activeSeriesMode === 'inflow' ? '#10b981' : '#e2e8f0'}; background:${activeSeriesMode === 'inflow' ? '#ecfdf5' : '#fff'}; color:${activeSeriesMode === 'inflow' ? '#047857' : '#475569'}; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
          <span class="legend-dot income-dot"></span> Inflow
        </button>
        <button type="button" class="legend-item series-filter-btn ${activeSeriesMode === 'outflow' ? 'active' : ''}" data-series="outflow" style="border:1px solid ${activeSeriesMode === 'outflow' ? '#f43f5e' : '#e2e8f0'}; background:${activeSeriesMode === 'outflow' ? '#fff1f2' : '#fff'}; color:${activeSeriesMode === 'outflow' ? '#be123c' : '#475569'}; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
          <span class="legend-dot spend-dot"></span> Outflow
        </button>
      `;

      legend.querySelectorAll('.series-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          activeSeriesMode = btn.getAttribute('data-series') || 'all';
          renderLegendButtons();
          refreshAnalytics();
        });
      });
    };

    renderLegendButtons();
    window._syncAnalyticsLegend = renderLegendButtons;
  }

  function init() {
    if (window.FinSight && window.FinSight.calendar) {
      window.FinSight.calendar.syncMonthSelects();
    }
    cacheElements();
    initSeriesFilterPills();
    initTimeframe();
    initReportDownload();
    initAdjustTargets();
    initTxModal();

    const allTxs = (getStore() && getStore().getTransactions()) || [];
    refreshAnalytics(allTxs[0]);

    // Cross-page reactive updates
    window.addEventListener('finsight:store-update', () => {
      const txs = (getStore() && getStore().getTransactions()) || [];
      refreshAnalytics(txs[0]);
    });

    window.addEventListener('storage', (e) => {
      if (e.key && e.key.includes('finsight')) {
        const txs = (getStore() && getStore().getTransactions()) || [];
        refreshAnalytics(txs[0]);
      }
    });

    window.addEventListener('pageshow', () => {
      const txs = (getStore() && getStore().getTransactions()) || [];
      refreshAnalytics(txs[0]);
    });

    window.addEventListener('focus', () => {
      const txs = (getStore() && getStore().getTransactions()) || [];
      refreshAnalytics(txs[0]);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

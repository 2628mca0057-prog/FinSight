/**
 * FinSight — Transactions Ledger Controller
 * Powers transactions.html: Dynamic store hydration, interactive SVG category distribution graph,
 * live search, multi-criteria filtering, CSV export, transaction creation, delete actions, and reactive KPI recalculations.
 */

(function () {
  'use strict';

  let currentSearchQuery = '';
  let currentTypeFilter = 'all';
  let currentCategoryFilter = 'all';
  let currentAccountFilter = 'all';

  const elements = {};

  function cacheElements() {
    elements.search = document.getElementById('txLedgerSearch');
    elements.typeButtons = document.querySelectorAll('.tx-toolbar-controls .tx-filter-btn');
    elements.categoryFilter = document.getElementById('categorySelectFilter');
    elements.accountFilter = document.getElementById('accountSelectFilter');
    elements.exportBtn = document.getElementById('exportBtn');
    elements.ledgerBody = document.getElementById('txLedgerBody');
    elements.txForm = document.getElementById('txForm');

    // KPI Cards
    elements.kpiOutflow = document.querySelector('.card-purple .card-value');
    elements.kpiOutflowSub = document.querySelector('.card-purple .card-change');
    elements.kpiInflow = document.querySelector('.card-pink .card-value');
    elements.kpiInflowSub = document.querySelector('.card-pink .card-change');
    elements.kpiSurplus = document.querySelector('.card-orange .card-value');
    elements.kpiSurplusSub = document.querySelector('.card-orange .card-change');
    elements.kpiReconciled = document.querySelector('.card-teal .card-value');

    // Graph elements
    elements.svg = document.getElementById('txDistributionSvg');
    elements.tooltip = document.getElementById('txChartTooltip');
    elements.chartContainer = document.getElementById('txChartContainer');
    elements.pillsContainer = document.getElementById('txCatPillsContainer');
  }

  /**
   * Recalculate KPIs based on current transactions
   */
  function updateKPIs(transactions) {
    let totalOutflow = 0;
    let totalInflow = 0;
    let expenseCount = 0;
    let incomeCount = 0;

    transactions.forEach(t => {
      const amt = Number(t.amount) || 0;
      if (t.type === 'expense') {
        totalOutflow += amt;
        expenseCount++;
      } else {
        totalInflow += amt;
        incomeCount++;
      }
    });

    const netSurplus = totalInflow - totalOutflow;
    const surplusSign = netSurplus >= 0 ? '+' : '';
    const surplusPct = totalInflow > 0 ? Math.round((netSurplus / totalInflow) * 100) : 0;

    if (elements.kpiOutflow) elements.kpiOutflow.textContent = FinSight.formatINR(totalOutflow);
    if (elements.kpiOutflowSub) elements.kpiOutflowSub.textContent = `${expenseCount} expense entries`;

    if (elements.kpiInflow) elements.kpiInflow.textContent = FinSight.formatINR(totalInflow);
    if (elements.kpiInflowSub) elements.kpiInflowSub.textContent = `${incomeCount} credited deposits`;

    if (elements.kpiSurplus) elements.kpiSurplus.textContent = `${surplusSign}${FinSight.formatINR(netSurplus)}`;
    if (elements.kpiSurplusSub) elements.kpiSurplusSub.textContent = `${surplusPct}% savings retained`;

    if (elements.kpiReconciled) elements.kpiReconciled.textContent = `${transactions.length} / ${transactions.length}`;

    // Visual pulse on cards
    document.querySelectorAll('.cards-grid .card').forEach(card => {
      card.classList.remove('param-updated');
      void card.offsetWidth;
      card.classList.add('param-updated');
      setTimeout(() => card.classList.remove('param-updated'), 800);
    });
  }

  /**
   * Render Interactive SVG Category Spending Graph
   */
  function renderCategoryChart(allTxs) {
    if (!elements.svg) return;

    // Aggregate spending & income per category
    const catMap = {
      'Food': { name: 'Food', icon: '🍔', spend: 0, income: 0, count: 0 },
      'Shopping': { name: 'Shopping', icon: '🛒', spend: 0, income: 0, count: 0 },
      'Utilities': { name: 'Utilities', icon: '⚡', spend: 0, income: 0, count: 0 },
      'Commute': { name: 'Commute', icon: '🚗', spend: 0, income: 0, count: 0 },
      'Entertainment': { name: 'Media', icon: '🎬', spend: 0, income: 0, count: 0 },
      'Investments': { name: 'Invest', icon: '📈', spend: 0, income: 0, count: 0 },
      'Health': { name: 'Health', icon: '🏥', spend: 0, income: 0, count: 0 },
      'Income': { name: 'Salary', icon: '💼', spend: 0, income: 0, count: 0 }
    };

    allTxs.forEach(t => {
      const cat = t.category || 'General';
      const amt = Number(t.amount) || 0;
      let target = catMap[cat];
      if (!target) {
        catMap[cat] = { name: cat.slice(0, 8), icon: t.icon || '🏷️', spend: 0, income: 0, count: 0 };
        target = catMap[cat];
      }
      if (t.type === 'income') {
        target.income += amt;
      } else {
        target.spend += amt;
      }
      target.count++;
    });

    const categories = Object.values(catMap).filter(c => c.count > 0 || ['Food', 'Shopping', 'Utilities', 'Commute', 'Income'].includes(c.name));

    // Determine max value for Y-scale
    let maxVal = 20000;
    categories.forEach(c => {
      if (c.spend > maxVal) maxVal = c.spend;
      if (c.income > maxVal) maxVal = c.income;
    });
    maxVal = Math.ceil(maxVal * 1.15 / 5000) * 5000;

    const baselineY = 155;
    const topY = 20;
    const availableHeight = baselineY - topY; // 135px

    // Grid lines & labels
    let gridLines = '';
    let yLabels = '';
    const steps = 3;
    for (let i = 0; i <= steps; i++) {
      const y = baselineY - (availableHeight * (i / steps));
      gridLines += `M55 ${y}H740`;
      const val = Math.round((maxVal * (i / steps)) / 1000);
      yLabels += `<text x="45" y="${y + 4}">₹${val}k</text>`;
    }

    // Column positions
    const leftMargin = 95;
    const rightMargin = 710;
    const numCols = categories.length;
    const spacing = (rightMargin - leftMargin) / (numCols - 1 || 1);
    const barWidth = 16;

    let barsHtml = '';
    let trendPath = '';
    const points = [];

    categories.forEach((cat, idx) => {
      const centerX = leftMargin + (idx * spacing);
      const spendH = Math.max(3, Math.round((cat.spend / maxVal) * availableHeight));
      const incomeH = Math.max(3, Math.round((cat.income / maxVal) * availableHeight));

      const spendY = baselineY - spendH;
      const incomeY = baselineY - incomeH;

      const incomeX = Math.round(centerX - barWidth - 2);
      const spendX = Math.round(centerX + 2);

      if (idx === 0) trendPath += `M${centerX} ${spendY}`;
      else trendPath += ` L${centerX} ${spendY}`;

      points.push({
        name: cat.name,
        icon: cat.icon,
        spend: cat.spend,
        income: cat.income,
        count: cat.count,
        centerX,
        spendY
      });

      barsHtml += `
        <g class="chart-month-group" data-cat-name="${cat.name}" style="cursor: pointer;" tabindex="0" role="button">
          ${cat.income > 0 ? `<rect class="bar-income" x="${incomeX}" y="${incomeY}" width="${barWidth}" height="${incomeH}" rx="3" fill="url(#txIncomeGrad)"/>` : ''}
          ${cat.spend > 0 ? `<rect class="bar-spend" x="${spendX}" y="${spendY}" width="${barWidth}" height="${spendH}" rx="3" fill="url(#txSpendGrad)"/>` : ''}
          <text x="${centerX}" y="176" fill="#64748b" font-size="11" text-anchor="middle" font-weight="600">${cat.name}</text>
        </g>
      `;
    });

    elements.svg.innerHTML = `
      <defs>
        <linearGradient id="txIncomeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
        <linearGradient id="txSpendGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f43f5e"/>
          <stop offset="100%" stop-color="#e11d48"/>
        </linearGradient>
      </defs>
      <g fill="none" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="3 3">
        <path d="${gridLines}"/>
      </g>
      <g fill="#94a3b8" font-size="10" text-anchor="end" font-weight="500">
        ${yLabels}
      </g>
      <path d="${trendPath}" fill="none" stroke="#ec4899" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 4" opacity="0.6"/>
      ${barsHtml}
    `;

    // Tooltip listeners
    const groupEls = elements.svg.querySelectorAll('.chart-month-group');
    groupEls.forEach((group, idx) => {
      const p = points[idx];
      if (!p) return;

      group.addEventListener('mouseenter', (e) => {
        if (!elements.tooltip) return;
        elements.tooltip.innerHTML = `
          <strong>${p.icon} ${p.name}</strong><br>
          ${p.income > 0 ? `<span style="color:#10b981;">● Inflow: ${FinSight.formatINR(p.income)}</span><br>` : ''}
          <span style="color:#f43f5e;">● Outflow: ${FinSight.formatINR(p.spend)}</span><br>
          <small style="color:#64748b;">${p.count} recorded transaction${p.count === 1 ? '' : 's'}</small><br>
          <small style="color:#7c3aed; font-weight:700;">➔ Click to filter table</small>
        `;
        elements.tooltip.style.opacity = '1';
        elements.tooltip.style.visibility = 'visible';
        positionTooltip(e);
      });

      group.addEventListener('mousemove', positionTooltip);

      group.addEventListener('mouseleave', () => {
        if (elements.tooltip) {
          elements.tooltip.style.opacity = '0';
          elements.tooltip.style.visibility = 'hidden';
        }
      });

      // Click to filter by category
      group.addEventListener('click', () => {
        if (elements.categoryFilter) {
          const matchOpt = Array.from(elements.categoryFilter.options).find(o => o.value.toLowerCase().includes(p.name.toLowerCase()));
          if (matchOpt) {
            elements.categoryFilter.value = matchOpt.value;
            currentCategoryFilter = matchOpt.value;
            applyFilters();
            FinSight.showToast(`🔍 Filtered ledger to ${matchOpt.value}`);
          }
        }
      });
    });

    function positionTooltip(e) {
      if (!elements.chartContainer || !elements.tooltip) return;
      const rect = elements.chartContainer.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      elements.tooltip.style.left = `${Math.min(rect.width - 170, Math.max(10, x - 80))}px`;
      elements.tooltip.style.top = `${Math.max(10, y - 80)}px`;
    }

    // Render Category Breakdown Pills below chart
    if (elements.pillsContainer) {
      const topExpenseCats = categories.filter(c => c.spend > 0).sort((a, b) => b.spend - a.spend);
      elements.pillsContainer.innerHTML = topExpenseCats.map(c => `
        <span class="cat-pill" style="cursor:pointer;" title="Click to filter by ${c.name}">
          ${c.icon} ${c.name} <strong>${FinSight.formatINR(c.spend)}</strong>
        </span>
      `).join('');

      elements.pillsContainer.querySelectorAll('.cat-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          const name = pill.textContent.trim().split(' ')[1] || '';
          if (elements.categoryFilter) {
            const opt = Array.from(elements.categoryFilter.options).find(o => o.value.toLowerCase().includes(name.toLowerCase()));
            if (opt) {
              elements.categoryFilter.value = opt.value;
              currentCategoryFilter = opt.value;
              applyFilters();
            }
          }
        });
      });
    }
  }

  /**
   * Filter and search evaluation
   */
  function applyFilters() {
    if (!elements.ledgerBody) return;
    const rows = elements.ledgerBody.querySelectorAll('.tx-ledger-row');

    let visibleCount = 0;
    let visibleOutflow = 0;
    let visibleInflow = 0;

    rows.forEach(row => {
      const type = row.getAttribute('data-type') || '';
      const cat = row.getAttribute('data-cat') || '';
      const acc = row.getAttribute('data-acc') || '';
      const text = row.textContent.toLowerCase();

      const matchesSearch = !currentSearchQuery || text.includes(currentSearchQuery);
      const matchesType = currentTypeFilter === 'all' || type === currentTypeFilter;
      const matchesCategory = currentCategoryFilter === 'all' || cat.toLowerCase() === currentCategoryFilter.toLowerCase();
      const matchesAccount = currentAccountFilter === 'all' || acc.toLowerCase().includes(currentAccountFilter.toLowerCase());

      if (matchesSearch && matchesType && matchesCategory && matchesAccount) {
        row.style.display = '';
        visibleCount++;

        const amountEl = row.querySelector('.tx-amount-col span');
        if (amountEl) {
          const rawAmt = Number(amountEl.textContent.replace(/[^\d.-]/g, '')) || 0;
          if (type === 'income') visibleInflow += Math.abs(rawAmt);
          else visibleOutflow += Math.abs(rawAmt);
        }
      } else {
        row.style.display = 'none';
      }
    });

    let emptyRow = document.getElementById('emptyLedgerRow');
    if (visibleCount === 0) {
      if (!emptyRow) {
        emptyRow = document.createElement('tr');
        emptyRow.id = 'emptyLedgerRow';
      }
      emptyRow.innerHTML = `
        <td colspan="6" style="text-align: center; padding: 36px 20px; color: var(--text-muted); font-style: italic;">
          🔍 No transactions match your active search and filter criteria.
        </td>
      `;
      elements.ledgerBody.appendChild(emptyRow);
      emptyRow.style.display = '';
    } else if (emptyRow) {
      emptyRow.style.display = 'none';
    }
  }

  /**
   * Render Ledger Table from FinSight.store
   */
  function renderLedger(highlightId = null) {
    if (!elements.ledgerBody || !window.FinSight || !FinSight.store) return;

    const allTxs = FinSight.store.getTransactions() || [];
    updateKPIs(allTxs);
    renderCategoryChart(allTxs);

    // Filter toolbar counters
    const countExpense = allTxs.filter(t => t.type === 'expense').length;
    const countIncome = allTxs.filter(t => t.type === 'income').length;
    if (elements.typeButtons) {
      elements.typeButtons.forEach(btn => {
        const filter = btn.getAttribute('data-filter');
        if (filter === 'all') btn.textContent = `All (${allTxs.length})`;
        if (filter === 'expense') btn.textContent = `Expenses (${countExpense})`;
        if (filter === 'income') btn.textContent = `Income (${countIncome})`;
      });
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

    let visibleCount = 0;

    const rowsHtml = allTxs.map(t => {
      const type = t.type || 'expense';
      const cat = t.category || 'General';
      const acc = t.account || 'HDFC';
      const textToSearch = `${t.merchant || ''} ${t.desc || ''} ${cat} ${t.method || ''} ${acc}`.toLowerCase();

      const matchesSearch = !currentSearchQuery || textToSearch.includes(currentSearchQuery);
      const matchesType = currentTypeFilter === 'all' || type === currentTypeFilter;
      const matchesCategory = currentCategoryFilter === 'all' || cat.toLowerCase() === currentCategoryFilter.toLowerCase();
      const matchesAccount = currentAccountFilter === 'all' || acc.toLowerCase().includes(currentAccountFilter.toLowerCase());

      const isVisible = matchesSearch && matchesType && matchesCategory && matchesAccount;
      if (isVisible) visibleCount++;

      const isExpense = type === 'expense';
      const badgeClass = isExpense ? 'tx-badge-negative' : 'tx-badge-positive';
      const sign = isExpense ? '-' : '+';
      const icon = (acc === 'Cash' || acc === 'Physical Cash') ? '💵' : (t.icon || iconMap[cat] || '💳');
      const statusText = t.status || 'Completed';
      const statusClass = statusText.toLowerCase() === 'completed' ? 'status-completed' : 'status-pending';
      const isNew = highlightId && t.id === highlightId ? 'tx-row-new' : '';

      return `
        <tr class="tx-ledger-row ${isNew}" data-type="${type}" data-cat="${cat}" data-acc="${acc}" data-id="${t.id}" style="${isVisible ? '' : 'display: none;'}">
          <td><span class="tx-date-cell">${t.date || 'Today'}</span></td>
          <td>
            <div class="tx-title-wrapper">
              <span class="tx-icon">${icon}</span>
              <div>
                <span class="tx-name">${t.merchant || t.desc || 'Transaction'}</span>
                <span class="tx-date">${t.desc || cat}</span>
              </div>
            </div>
          </td>
          <td><span class="tx-category-tag">${cat}</span></td>
          <td><span class="tx-method-pill">${t.method || 'Bank Transfer'}</span></td>
          <td><span class="tx-status-badge ${statusClass}">${statusText}</span></td>
          <td class="tx-amount-col">
            <div style="display:flex; align-items:center; justify-content:flex-end; gap:8px;">
              <span class="${badgeClass}">${sign}${FinSight.formatINR(t.amount)}</span>
              <button type="button" class="tx-delete-btn" data-delete-id="${t.id}" title="Delete record" style="background:transparent; border:none; cursor:pointer; font-size:12px; color:#94a3b8; padding:3px 6px; border-radius:4px; transition:color 0.15s;">✕</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    elements.ledgerBody.innerHTML = rowsHtml;

    // Attach row delete actions
    elements.ledgerBody.querySelectorAll('.tx-delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-delete-id');
        if (confirm('Delete this transaction? All ledger figures, account balances, and graphs will automatically revert.')) {
          FinSight.store.deleteTransaction(id);
          renderLedger();
          FinSight.showToast('Transaction removed & all graphs and accounts updated.');
        }
      });
      btn.addEventListener('mouseenter', () => btn.style.color = '#ef4444');
      btn.addEventListener('mouseleave', () => btn.style.color = '#94a3b8');
    });

    applyFilters();
  }

  /**
   * Search input listener
   */
  function initSearch() {
    if (!elements.search) return;
    elements.search.addEventListener('input', (e) => {
      currentSearchQuery = e.target.value.trim().toLowerCase();
      applyFilters();
    });
  }

  /**
   * Toolbar filters: Type buttons & dropdowns
   */
  function initFilters() {
    if (elements.typeButtons) {
      elements.typeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          elements.typeButtons.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          currentTypeFilter = btn.getAttribute('data-filter') || 'all';
          applyFilters();
        });
      });
    }

    if (elements.categoryFilter) {
      elements.categoryFilter.addEventListener('change', (e) => {
        currentCategoryFilter = e.target.value;
        applyFilters();
      });
    }

    if (elements.accountFilter) {
      elements.accountFilter.addEventListener('change', (e) => {
        currentAccountFilter = e.target.value;
        applyFilters();
      });
    }
  }

  /**
   * CSV Ledger Export
   */
  function initExport() {
    if (!elements.exportBtn) return;

    elements.exportBtn.addEventListener('click', () => {
      const allTxs = FinSight.store.getTransactions() || [];
      const csvData = [
        ['Date & Time', 'Merchant / Details', 'Category', 'Payment Method', 'Status', 'Type', 'Amount (INR)']
      ];

      allTxs.forEach(t => {
        csvData.push([
          `"${(t.date || '').replace(/"/g, '""')}"`,
          `"${(t.merchant || t.desc || '').replace(/"/g, '""')}"`,
          `"${(t.category || '').replace(/"/g, '""')}"`,
          `"${(t.method || '').replace(/"/g, '""')}"`,
          `"${(t.status || 'Completed').replace(/"/g, '""')}"`,
          `"${t.type}"`,
          `"${t.amount}"`
        ]);
      });

      if (csvData.length === 1) {
        FinSight.showToast('⚠️ No transactions visible to export.');
        return;
      }

      const csvContent = 'data:text/csv;charset=utf-8,' + csvData.map(e => e.join(',')).join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      const today = new Date().toISOString().split('T')[0];
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `FinSight-Transactions-Ledger-${today}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      FinSight.showToast(`📥 Exported ${csvData.length - 1} transactions to CSV!`);
    });
  }

  /**
   * Add new transaction via Modal Form
   */
  function initTxForm() {
    if (!elements.txForm) return;

    elements.txForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const title = document.getElementById('txTitle')?.value.trim() || 'Untitled Transaction';
      const type = document.getElementById('txType')?.value || 'expense';
      const category = document.getElementById('txCategory')?.value || 'Shopping';
      const curMonth = (window.FinSight && window.FinSight.calendar)
        ? window.FinSight.calendar.getCurrentMonthInfo().key
        : ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][new Date().getMonth()];
      const month = document.getElementById('txMonth')?.value || curMonth;
      const accountId = document.getElementById('txAccount')?.value || 'hdfc-salary';
      const amount = Number(document.getElementById('txAmount')?.value) || 0;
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
        Health: '🏥'
      };
      const icon = (accountId === 'cash' || accountId === 'cash-wallet') ? '💵' : (iconMap[category] || (type === 'income' ? '💼' : '💳'));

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

      const savedList = FinSight.store.addTransaction(newTx);
      if (!savedList) return;
      renderLedger(newTx.id);

      FinSight.closeModal('txModal');
      FinSight.showToast(`✅ Added "${title}" (${FinSight.formatINR(amount)})! Graph, ledger & account balances updated across all pages.`);
    });
  }

  function init() {
    cacheElements();
    initSearch();
    initFilters();
    initExport();
    initTxForm();

    renderLedger();

    // Listen for store updates from ANY page
    window.addEventListener('finsight:store-update', () => {
      renderLedger();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

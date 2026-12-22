/**
 * FinSight — Smart Insights Controller
 * Powers insights.html: Automated financial advisory, one-click auto-optimization,
 * interactive action triggers, and temporary in-browser preference storage.
 */

(function () {
  'use strict';

  function getState() {
    return (window.FinSight && FinSight.store) ? FinSight.store.getInsightsState() : {
      autoOptimized: false,
      dismissed: [],
      configured: []
    };
  }

  function saveState(st) {
    if (window.FinSight && FinSight.store) {
      FinSight.store.saveInsightsState(st);
    }
  }

  function isDefaultDemoUser() {
    const u = window.FinSight && FinSight.api ? FinSight.api.getUser() : null;
    return !u || !u.id || u.id === 'user-nikhil-demo';
  }

  function restoreSavedState() {
    const state = getState();
    const cardsColumn = document.querySelector('.insights-cards-column');

    if (!isDefaultDemoUser()) {
      const serverInsights = Array.isArray(state.serverInsights) ? state.serverInsights : [];
      if (serverInsights.length === 0) {
        const kpiVals = document.querySelectorAll('.cards-grid .card .card-value');
        const kpiSubs = document.querySelectorAll('.cards-grid .card .card-subtext');
        const kpiChanges = document.querySelectorAll('.cards-grid .card .card-change');
        if (kpiVals[0]) kpiVals[0].textContent = '₹0 / yr';
        if (kpiVals[1]) kpiVals[1].textContent = '+₹0 / yr';
        if (kpiVals[2]) kpiVals[2].textContent = '0 Services';
        if (kpiVals[3]) kpiVals[3].textContent = '₹0';
        if (kpiChanges[0]) kpiChanges[0].textContent = 'No recommendations yet';
        if (kpiChanges[1]) kpiChanges[1].textContent = 'Add accounts to analyze';
        if (kpiChanges[2]) kpiChanges[2].textContent = '₹0 / month leakage';
        if (kpiChanges[3]) kpiChanges[3].textContent = 'No tax gaps flagged';
        if (kpiSubs[0]) kpiSubs[0].textContent = 'Start logging transactions';
        if (kpiSubs[1]) kpiSubs[1].textContent = 'Awaiting account balances';
        if (kpiSubs[2]) kpiSubs[2].textContent = 'No subscriptions detected';
        if (kpiSubs[3]) kpiSubs[3].textContent = 'Add investments to track';

        if (cardsColumn) {
          cardsColumn.innerHTML = `
            <div class="insight-feed-card" style="text-align: center; padding: 34px 20px;">
              <p style="color: var(--text-muted); font-size: 14px; margin: 0;">
                No insights generated yet for this account. Add bank accounts and log transactions to unlock personalized recommendations.
              </p>
            </div>
          `;
        }
        return;
      }
    }

    const cards = document.querySelectorAll('.insight-feed-card');

    if (state.autoOptimized) {
      const autoApplyBtn = document.getElementById('autoApplyBtn');
      if (autoApplyBtn) {
        autoApplyBtn.disabled = false;
        autoApplyBtn.innerHTML = '<span class="btn-icon">✓</span><span>All Optimized</span>';
        autoApplyBtn.style.background = '#059669';
      }

      const potentialSavingsEl = document.querySelector('.card-purple .card-value');
      if (potentialSavingsEl) {
        potentialSavingsEl.innerHTML = '<span style="color: #10b981;">₹32,400 Unlocked!</span>';
      }
    }

    cards.forEach((card, idx) => {
      if (state.dismissed && state.dismissed.includes(idx)) {
        card.style.display = 'none';
      } else if (state.autoOptimized || (state.configured && state.configured.includes(idx))) {
        card.style.borderColor = '#10b981';
        const actions = card.querySelector('.feed-card-actions');
        if (actions) {
          actions.innerHTML = `
            <span style="color: #059669; font-weight: 700; font-size: 13px; display: flex; align-items: center; gap: 6px;">
              ✓ Recommendation Active (Saved in Browser)
            </span>
          `;
        }
      }
    });
  }

  /**
   * One-Click "Auto-Optimize"
   */
  function initAutoOptimize() {
    const autoApplyBtn = document.getElementById('autoApplyBtn');
    if (!autoApplyBtn) return;

    autoApplyBtn.addEventListener('click', () => {
      autoApplyBtn.disabled = true;
      autoApplyBtn.innerHTML = '<span class="btn-icon">⏳</span><span>Optimizing...</span>';

      setTimeout(() => {
        const cards = document.querySelectorAll('.insight-feed-card');
        cards.forEach((card, idx) => {
          setTimeout(() => {
            card.style.transition = 'all 0.4s ease';
            card.style.borderColor = '#10b981';
            const actions = card.querySelector('.feed-card-actions');
            if (actions) {
              actions.innerHTML = `
                <span style="color: #059669; font-weight: 700; font-size: 13px; display: flex; align-items: center; gap: 6px;">
                  ✓ Recommendation Automatically Applied & Active
                </span>
              `;
            }
          }, idx * 120);
        });

        // Update KPI card
        const potentialSavingsEl = document.querySelector('.card-purple .card-value');
        if (potentialSavingsEl) {
          potentialSavingsEl.innerHTML = '<span style="color: #10b981;">₹32,400 Unlocked!</span>';
        }

        autoApplyBtn.disabled = false;
        autoApplyBtn.innerHTML = '<span class="btn-icon">✓</span><span>All Optimized</span>';
        autoApplyBtn.style.background = '#059669';

        const state = getState();
        state.autoOptimized = true;
        saveState(state);

        FinSight.showToast('🎉 All 4 financial optimizations applied! Projected savings: +₹32,400/yr.', 4500);
      }, 700);
    });
  }

  /**
   * Alert Rules Button
   */
  function initAlertRules() {
    const rulesBtn = document.getElementById('rulesBtn');
    if (!rulesBtn) return;

    rulesBtn.addEventListener('click', () => {
      FinSight.showToast('⚙️ Alert Rules: 4 active anomaly triggers monitored in real time.', 3000);
    });
  }

  /**
   * Individual Card Buttons Handlers
   */
  function initCardActions() {
    const cards = document.querySelectorAll('.insight-feed-card');

    cards.forEach((card, index) => {
      const primaryBtn = card.querySelector('.feed-card-actions .btn-primary');
      const secondaryBtn = card.querySelector('.feed-card-actions .btn-secondary');

      if (primaryBtn) {
        primaryBtn.addEventListener('click', () => {
          primaryBtn.disabled = true;
          primaryBtn.textContent = '✓ Configured & Active';
          primaryBtn.style.background = '#059669';
          primaryBtn.style.borderColor = '#059669';

          const state = getState();
          if (!state.configured) state.configured = [];
          if (!state.configured.includes(index)) state.configured.push(index);
          saveState(state);

          if (index === 0) {
            FinSight.showToast('🎯 Food delivery cap set to ₹8,000/mo. Saved in browser!');
          } else if (index === 1) {
            FinSight.showToast('⚡ Auto-Sweep FD activated on ICICI Account! Now earning 6.80% p.a.');
          } else if (index === 2) {
            FinSight.showToast('🔍 Reviewing active mandates: 2 dormant streaming subscriptions paused (+₹949/mo).');
          } else if (index === 3) {
            FinSight.showToast('📈 Section 80C ELSS portfolio allocation saved to Q4 investment plan!');
          }
        });
      }

      if (secondaryBtn) {
        secondaryBtn.addEventListener('click', () => {
          if (secondaryBtn.textContent.includes('Dismiss')) {
            card.style.transition = 'all 0.3s ease';
            card.style.opacity = '0';
            card.style.transform = 'translateX(20px)';
            setTimeout(() => card.remove(), 300);

            const state = getState();
            if (!state.dismissed) state.dismissed = [];
            if (!state.dismissed.includes(index)) state.dismissed.push(index);
            saveState(state);

            FinSight.showToast('Insight dismissed for this billing cycle.');
          } else if (secondaryBtn.textContent.includes('Bookmark')) {
            secondaryBtn.textContent = '★ Bookmarked';
            secondaryBtn.style.color = '#7c3aed';
            FinSight.showToast('★ Bookmarked for Q4 tax-saving planning window.');
          } else {
            FinSight.showToast('Reminder scheduled.');
          }
        });
      }
    });
  }

  function init() {
    restoreSavedState();
    initAutoOptimize();
    initAlertRules();
    initCardActions();

    window.addEventListener('finsight:store-update', (e) => {
      if (!e.detail || !e.detail.key || e.detail.key === 'all' || e.detail.key.includes('insight')) {
        restoreSavedState();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

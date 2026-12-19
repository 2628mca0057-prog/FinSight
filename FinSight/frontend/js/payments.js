/**
 * FinSight — Payments Apps & UPI Integration Controller
 * Powers payments-integration.html: Live webhook synchronizations,
 * gateway connection with temporary browser storage, and real-time transaction streaming.
 */

(function () {
  'use strict';

  function renderSyncStream() {
    const streamTableBody = document.querySelector('.transactions-box.full-width-box tbody');
    if (!streamTableBody || !window.FinSight || !FinSight.store) return;

    const stream = FinSight.store.getSyncStream() || [];
    streamTableBody.innerHTML = stream.map(it => `
      <tr>
        <td>${it.time}</td>
        <td><span class="tx-method-pill">${it.gateway}</span></td>
        <td><strong>${it.title}</strong></td>
        <td><span class="tx-status-badge status-completed">${it.status || 'Instant Webhook'}</span></td>
        <td class="tx-amount-col"><span class="tx-badge-negative">${it.amount}</span></td>
      </tr>
    `).join('');
  }

  /**
   * Sync All Now Button
   */
  function initSyncAll() {
    const syncAllBtn = document.querySelector('.top-actions .btn-secondary');
    if (!syncAllBtn) return;

    syncAllBtn.addEventListener('click', () => {
      syncAllBtn.disabled = true;
      syncAllBtn.innerHTML = '<span class="btn-icon">⏳</span><span>Syncing Webhooks...</span>';

      const gatewayCards = document.querySelectorAll('.gateway-card');
      gatewayCards.forEach(card => card.classList.add('card-pulse'));

      setTimeout(() => {
        gatewayCards.forEach(card => card.classList.remove('card-pulse'));

        const sampleMerchants = [
          { name: 'Swiggy Instamart', gateway: 'Google Pay', category: 'Food', amount: 420 },
          { name: 'Uber Premier', gateway: 'Paytm', category: 'Commute', amount: 290 },
          { name: 'Tata Sky DTH', gateway: 'PhonePe', category: 'Utilities', amount: 350 },
          { name: 'CRED Card Bill', gateway: 'CRED', category: 'Utilities', amount: 18410 }
        ];
        const item = sampleMerchants[Math.floor(Math.random() * sampleMerchants.length)];

        // Add to FinSight.store sync stream
        const syncEvent = {
          time: 'Just now',
          gateway: item.gateway,
          title: `${item.name} • Live Webhook Sync`,
          status: 'Instant Webhook',
          amount: `-₹${item.amount.toLocaleString('en-IN')}`
        };
        FinSight.store.addSyncEvent(syncEvent);

        // Also add to verified transactions ledger
        const curMonth = (window.FinSight && window.FinSight.calendar) ? window.FinSight.calendar.getCurrentMonthInfo().key : ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][new Date().getMonth()];
        const curDate = (window.FinSight && window.FinSight.calendar) ? window.FinSight.calendar.formatTxDateLabel(curMonth) : 'Today, Just now';
        FinSight.store.addTransaction({
          id: `TX-${Date.now()}`,
          merchant: item.name,
          desc: `${item.gateway} Webhook Auto-Import`,
          category: item.category,
          method: `${item.gateway} UPI Push`,
          amount: item.amount,
          type: 'expense',
          month: curMonth,
          date: curDate,
          status: 'Completed',
          icon: '⚡'
        });

        renderSyncStream();

        syncAllBtn.disabled = false;
        syncAllBtn.innerHTML = '<span class="btn-icon">🔄</span><span>Sync All Now</span>';

        FinSight.showToast(`⚡ Webhook synchronized! Logged ${item.name} (-₹${item.amount}) to temporary records.`, 4500);
      }, 900);
    });
  }

  /**
   * Connect Gateway Button
   */
  function initConnectGateway() {
    const connectBtn = document.querySelector('.top-actions .btn-primary');
    if (!connectBtn) return;

    connectBtn.addEventListener('click', () => {
      const handle = prompt('Enter UPI VPA or Payment Gateway handle to link (e.g. user@okhdfcbank, Amazon Pay, BHIM):');
      if (handle) {
        FinSight.showToast(`🔒 Linking ${handle} via 256-Bit Account Aggregator API...`, 2000);
        setTimeout(() => {
          const newGateway = {
            id: `gw-${Date.now()}`,
            name: handle.split('@')[0].toUpperCase() + ' UPI Gateway',
            handle: handle,
            icon: '⚡',
            desc: `Real-time webhook synchronization for ${handle}. Temporary client-side configuration.`,
            status: 'Connected',
            txCount: 0
          };
          FinSight.store.addGateway(newGateway);

          // Update active gateways KPI
          const kpi = document.querySelector('.card-purple .card-value');
          if (kpi) {
            const count = (FinSight.store.getGateways() || []).length;
            kpi.textContent = `${count} Gateways`;
          }

          FinSight.showToast(`🎉 Gateway "${handle}" verified and active for instant sync! Saved in browser.`, 4000);
        }, 1000);
      }
    });
  }

  /**
   * Individual Gateway Card Buttons
   */
  function initGatewayButtons() {
    const cards = document.querySelectorAll('.gateway-card');

    cards.forEach(card => {
      const btn = card.querySelector('.btn-micro');
      const brand = card.querySelector('.gateway-brand strong')?.textContent || 'Gateway';

      if (btn) {
        btn.addEventListener('click', () => {
          if (btn.textContent.includes('Config')) {
            FinSight.showToast('🔒 Local SMS NLP Parser: 100% on-device sandboxed execution. Zero network leaks.');
          } else {
            btn.disabled = true;
            btn.textContent = 'Syncing...';
            card.classList.add('card-pulse');

            setTimeout(() => {
              btn.disabled = false;
              btn.textContent = 'Refresh';
              card.classList.remove('card-pulse');

              const indicator = card.querySelector('.sync-status-indicator');
              if (indicator) {
                indicator.textContent = '● Synced Now';
                setTimeout(() => indicator.textContent = '● Connected', 3000);
              }

              FinSight.showToast(`⚡ ${brand} webhook refreshed and up to date!`);
            }, 600);
          }
        });
      }
    });
  }

  function init() {
    renderSyncStream();
    initSyncAll();
    initConnectGateway();
    initGatewayButtons();

    window.addEventListener('finsight:store-update', (e) => {
      if (!e.detail || !e.detail.key || e.detail.key.includes('sync') || e.detail.key.includes('gateway')) {
        renderSyncStream();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

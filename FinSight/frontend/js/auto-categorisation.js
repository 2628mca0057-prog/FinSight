/**
 * FinSight — Auto-Categorisation Engine Controller
 * Powers auto-categorisation.html: Interactive ML sandbox pattern simulator,
 * rule toggle switches, custom rule creation with in-browser storage, and JSON rule export.
 */

(function () {
  'use strict';

  function getRules() {
    return (window.FinSight && FinSight.store) ? FinSight.store.getRules() : [];
  }

  /**
   * Render All Rules from FinSight.store
   */
  function renderRules() {
    const container = document.querySelector('.rules-list-container');
    if (!container) return;

    const rules = getRules();

    if (rules.length === 0) {
      container.innerHTML = `
        <div class="rule-card-item" style="text-align: center; padding: 28px; color: var(--text-muted);">
          No categorisation rules created yet. Click <strong>+ Create New Rule</strong> to add your first pattern.
        </div>
      `;
      return;
    }

    container.innerHTML = rules.map(rule => {
      const activeClass = rule.active ? 'active' : '';
      const toggleText = rule.active ? 'Active' : 'Paused';
      const toggleBg = rule.active ? 'rgba(16, 185, 129, 0.15)' : 'rgba(148, 163, 184, 0.2)';
      const toggleColor = rule.active ? '#059669' : '#64748b';
      const kwString = Array.isArray(rule.keywords) ? rule.keywords.slice(0, 7).join(', ') : '';

      return `
        <div class="rule-card-item" data-rule-id="${rule.id}">
          <div class="rule-header-row">
            <div class="rule-title-group">
              <span class="rule-icon">${rule.icon || '🏷️'}</span>
              <div>
                <strong>${rule.name}</strong>
                <span class="rule-pattern">Contains: ${kwString}</span>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="tx-category-tag">${rule.category}</span>
              <button type="button" class="rule-delete-btn" data-rule-id="${rule.id}" title="Delete Rule" style="background:transparent; border:none; cursor:pointer; color:#94a3b8; font-size:12px; padding:2px 4px;">✕</button>
            </div>
          </div>
          <div class="rule-stats-bar">
            <span>Matched: ${rule.matches || 0} transactions</span>
            <span class="success-text">Confidence: ${rule.confidence || '98.0%'}</span>
            <span class="rule-toggle ${activeClass}" data-rule-id="${rule.id}" style="cursor: pointer; background: ${toggleBg}; color: ${toggleColor}; padding: 4px 10px; border-radius: 6px; font-weight: 700; font-size: 11px;">
              ${toggleText}
            </span>
          </div>
        </div>
      `;
    }).join('');

    // Attach Toggle Listeners
    container.querySelectorAll('.rule-toggle').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-rule-id');
        FinSight.store.toggleRule(id);
        renderRules();

        const updated = getRules().find(r => r.id === id);
        if (updated) {
          const state = updated.active ? 'activated' : 'paused';
          FinSight.showToast(`Rule "${updated.name}" is now ${state}.`);
        }

        const input = document.getElementById('sandboxInput');
        if (input) runSandboxMatcher(input.value);
      });
    });

    // Attach Delete Listeners
    container.querySelectorAll('.rule-delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-rule-id');
        if (confirm('Delete this categorization rule from temporary browser storage?')) {
          if (FinSight.store.deleteRule) {
            FinSight.store.deleteRule(id);
          } else {
            let rs = FinSight.store.getRules().filter(r => r.id !== id);
            FinSight.store.saveRules(rs);
          }
          renderRules();
          FinSight.showToast('Rule removed from classifier.');
        }
      });
    });

    // Update KPI Card
    const kpiRules = document.querySelector('.card-purple .card-value');
    if (kpiRules) {
      kpiRules.textContent = `${rules.length + 14} Rules`;
    }
  }

  /**
   * Interactive Sandbox Simulation
   */
  function runSandboxMatcher(text) {
    const resultEl = document.getElementById('sandboxResult');
    if (!resultEl) return;

    const query = (text || '').trim().toLowerCase();
    if (!query) {
      resultEl.innerHTML = `
        <span>Predicted Category:</span>
        <span class="text-muted" style="color: var(--text-muted);">Type merchant string above to test...</span>
      `;
      return;
    }

    const rules = getRules();
    let matchedRule = null;

    for (const rule of rules) {
      if (!rule.active) continue;
      if (Array.isArray(rule.keywords)) {
        for (const kw of rule.keywords) {
          if (query.includes(kw.toLowerCase())) {
            matchedRule = rule;
            break;
          }
        }
      }
      if (matchedRule) break;
    }

    if (matchedRule) {
      resultEl.innerHTML = `
        <span>Predicted Category:</span>
        <strong class="positive-text" style="color: #059669;">
          ${matchedRule.icon || '🏷️'} ${matchedRule.name.split(' Matcher')[0]} (${matchedRule.confidence || '99%'} Match)
        </strong>
      `;
    } else {
      resultEl.innerHTML = `
        <span>Predicted Category:</span>
        <strong style="color: #f59e0b;">
          ❓ Uncategorised (Confidence < 80% — Human Review)
        </strong>
      `;
    }
  }

  function initSandbox() {
    const input = document.getElementById('sandboxInput');
    if (!input) return;

    input.addEventListener('input', (e) => {
      runSandboxMatcher(e.target.value);
    });

    runSandboxMatcher(input.value);
  }

  /**
   * Custom Rule Builder Form
   */
  function initRuleForm() {
    const form = document.getElementById('ruleForm');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const keywordInput = document.getElementById('ruleKeyword');
      const categorySelect = document.getElementById('ruleCategory');
      const confSlider = document.getElementById('ruleConfidence');

      const rawKeywords = keywordInput ? keywordInput.value.trim() : '';
      const category = categorySelect ? categorySelect.value : 'General';
      const confidence = confSlider ? `${confSlider.value}.0%` : '95.0%';

      if (!rawKeywords) return;

      const keywordsList = rawKeywords.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

      const iconMap = {
        Health: '🏥',
        Food: '🍔',
        Shopping: '🛒',
        Utilities: '⚡',
        Commute: '🚗',
        Entertainment: '🎬'
      };
      const icon = iconMap[category] || '🏷️';
      const name = `${category} Pattern Matcher`;

      const newRule = {
        id: `rule-${Date.now()}`,
        name: name,
        category: category,
        icon: icon,
        keywords: keywordsList,
        confidence: confidence,
        active: true,
        matches: 0
      };

      FinSight.store.addRule(newRule);
      renderRules();

      form.reset();
      const confVal = document.getElementById('confVal');
      if (confVal) confVal.textContent = '95%';

      FinSight.showToast(`🪄 Added custom rule for [${rawKeywords}]! Persisted in browser.`);

      // Test sandbox with first keyword
      const input = document.getElementById('sandboxInput');
      if (input && keywordsList.length > 0) {
        input.value = `${keywordsList[0]} store purchase`;
        runSandboxMatcher(input.value);
      }
    });
  }

  /**
   * Export Rules Button
   */
  function initExportRules() {
    const exportBtn = document.querySelector('.top-actions .btn-secondary');
    if (!exportBtn) return;

    exportBtn.addEventListener('click', () => {
      const rules = getRules();
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(rules, null, 2));
      const a = document.createElement('a');
      a.href = dataStr;
      a.download = `finsight-categorisation-rules.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      FinSight.showToast('📋 Exported ML classification rules JSON file.');
    });
  }

  function init() {
    renderRules();
    initSandbox();
    initRuleForm();
    initExportRules();

    window.addEventListener('finsight:store-update', (e) => {
      if (!e.detail || !e.detail.key || e.detail.key === 'all' || e.detail.key.includes('rule')) {
        renderRules();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

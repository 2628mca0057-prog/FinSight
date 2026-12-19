/**
 * FinSight — Authentication Page Controller (login.html)
 * Handles Login and Account Creation (Register).
 */

(function (window, document) {
  'use strict';

  function clearCachedFinSightStore() {
    const keys = [
      'finsight_transactions_v1',
      'finsight_accounts_v1',
      'finsight_rules_v1',
      'finsight_goals_v1',
      'finsight_goal_contribs_v1',
      'finsight_transfers_v1',
      'finsight_gateways_v1',
      'finsight_sync_stream_v1',
      'finsight_insights_v1',
      'finsight_analytics_targets_v1',
      'finsight_scanner_state_v1',
      'finsight_budgets_v1'
    ];
    keys.forEach(k => {
      try {
        localStorage.removeItem(k);
      } catch (e) {}
    });
    try {
      sessionStorage.clear();
    } catch (e) {}
  }

  function showError(msg) {
    const errBox = document.getElementById('authError');
    if (errBox) {
      errBox.textContent = msg;
      errBox.classList.add('visible');
    }
  }

  function hideError() {
    const errBox = document.getElementById('authError');
    if (errBox) {
      errBox.classList.remove('visible');
    }
  }

  function initTabs() {
    const tabLogin = document.getElementById('tabLogin');
    const tabRegister = document.getElementById('tabRegister');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const heading = document.getElementById('authHeading');

    function setTab(mode) {
      hideError();
      if (mode === 'login') {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        heading.innerHTML = '<h2>Welcome back</h2><p>Sign in with your FinSight email and password</p>';
      } else {
        tabRegister.classList.add('active');
        tabLogin.classList.remove('active');
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
        heading.innerHTML = '<h2>Create your account</h2><p>Start managing your wealth, accounts, and goals</p>';
      }
    }

    if (tabLogin) tabLogin.addEventListener('click', () => setTab('login'));
    if (tabRegister) tabRegister.addEventListener('click', () => setTab('register'));

    // Check URL hash or query param
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'register') {
      setTab('register');
    }
  }

  function initForms() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideError();
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value.trim();
        const btn = document.getElementById('loginSubmitBtn');

        btn.disabled = true;
        btn.textContent = 'Signing in...';

        try {
          clearCachedFinSightStore();
          await window.FinSight.api.login(email, password);
          window.location.href = 'index.html';
        } catch (err) {
          showError(err.message || 'Sign in failed. Please verify your credentials.');
          btn.disabled = false;
          btn.textContent = 'Sign In to FinSight';
        }
      });
    }

    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideError();
        const name = document.getElementById('regName').value.trim();
        const email = document.getElementById('regEmail').value.trim();
        const password = document.getElementById('regPassword').value.trim();
        const btn = document.getElementById('registerSubmitBtn');

        btn.disabled = true;
        btn.textContent = 'Creating workspace...';

        try {
          clearCachedFinSightStore();
          await window.FinSight.api.register(name, email, password);
          window.location.href = 'index.html';
        } catch (err) {
          showError(err.message || 'Registration failed.');
          btn.disabled = false;
          btn.textContent = 'Create New Account';
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initForms();
  });

})(window, document);

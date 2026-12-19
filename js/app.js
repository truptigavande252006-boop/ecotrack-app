/**
 * EcoTrack - Main Application Controller (Phase 1)
 * ---------------------------------------------------------------------------
 * Coordinates navigation across all 7 views, manages User Dashboard KPIs,
 * powers the Usage Tracker CRUD & live formula previews, and handles Demo/Cloud
 * session switching without any external framework or build step.
 */

(function () {
  'use strict';

  const {
    AWSConfig,
    AuthService,
    SampleData,
    StorageService,
    Formulas,
    Charts
  } = window.EcoTrack;

  const VIEW_META = {
    dashboard: {
      title: 'User Dashboard',
      subtitle: 'Monthly electricity overview, slab bill estimate, and top savings insights'
    },
    'usage-tracker': {
      title: 'Electricity Usage Tracker',
      subtitle: 'Log daily/monthly meter usage or manage Indian household appliances'
    },
    'bill-estimator': {
      title: 'Indian Electricity Bill Estimator',
      subtitle: 'Calculate estimated monthly bills using telescopic slabs or custom flat rates'
    },
    'energy-analytics': {
      title: 'Energy Analytics',
      subtitle: 'Consumption trends, appliance energy share, peak periods, and spike detection'
    },
    'what-if-simulator': {
      title: 'What-If Simulator',
      subtitle: 'Phase 2 Roadmap — Model savings before upgrading appliances or habits'
    },
    recommendations: {
      title: 'Smart Recommendations',
      subtitle: 'Phase 2 Roadmap — Actionable energy-saving checklists ranked by ₹ impact'
    },
    'monthly-reports': {
      title: 'Monthly Reports',
      subtitle: 'Phase 2 Roadmap — Downloadable monthly statements and CO₂ footprint'
    }
  };

  const appState = {
    activeView: 'dashboard',
    dashboardBasis: 'combined', // 'combined' | 'appliances' | 'logs'
    chartType: 'bar',           // 'bar' | 'line'
    entryTab: 'appliance',      // 'appliance' | 'usage-log'
    billMode: 'telescopic',     // 'telescopic' | 'flat'
    analyticsTimeframe: 'daily', // 'daily' | 'weekly' | 'monthly'
    analyticsShareChart: 'doughnut', // 'doughnut' | 'bar'
    searchQuery: '',
    filterType: 'all',
    filterCategory: 'all',
    confirmClearPending: false,
    confirmClearTimer: null
  };

  // ---- Initialization ----

  document.addEventListener('DOMContentLoaded', () => {
    populateAppliancePresets();
//    populateStateTariffPresets();
    setDefaultLogDate();
    bindNavigationEvents();
    bindSidebarEvents();
    bindAuthModalEvents();
    bindDashboardEvents();
    bindTrackerEvents();
//    bindBillEstimatorEvents();
//    bindEnergyAnalyticsEvents();

    // Support direct hash navigation if valid
    const initialHash = (window.location.hash || '').replace('#', '');
    if (VIEW_META[initialHash]) {
      appState.activeView = initialHash;
    }

    renderSessionHeader();
    switchView(appState.activeView, false);
    refreshAll();
    refreshIcons();
  });

  // ---- Helpers ----

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(amount) {
    return Number(amount || 0).toLocaleString('en-IN');
  }

  function setDefaultLogDate() {
    const dateInput = document.getElementById('log-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }
  }

  function showToast(message, tone = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const palette = tone === 'error'
      ? 'bg-rose-600 text-white'
      : tone === 'info'
        ? 'bg-[#0F172A] text-white'
        : 'bg-[#059669] text-white';

    const toast = document.createElement('div');
    toast.className = `pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium transition-all duration-200 ${palette}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      setTimeout(() => toast.remove(), 220);
    }, 2800);
  }

  // ---- Navigation & Responsive Sidebar ----

  function bindNavigationEvents() {
    document.addEventListener('click', (e) => {
      const navTrigger = e.target.closest('[data-nav]');
      if (!navTrigger) return;
      e.preventDefault();
      const viewName = navTrigger.getAttribute('data-nav');
      if (VIEW_META[viewName]) {
        switchView(viewName, true);
        closeMobileSidebar();
      }
    });
  }

  function switchView(viewName, updateHash) {
    appState.activeView = viewName;

    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.getAttribute('data-view') === viewName);
    });

    document.querySelectorAll('#sidebar [data-nav].nav-item').forEach((btn) => {
      const isActive = btn.getAttribute('data-nav') === viewName;
      const upcoming = isUpcomingView(btn.getAttribute('data-nav'));
      btn.classList.toggle('bg-emerald-600', isActive);
      btn.classList.toggle('text-white', isActive);
      btn.classList.toggle('shadow-sm', isActive);
      btn.classList.toggle('text-slate-300', !isActive && !upcoming);
      btn.classList.toggle('text-slate-400', !isActive && upcoming);
      btn.classList.toggle('hover:bg-slate-800/80', !isActive);
    });

    const meta = VIEW_META[viewName] || VIEW_META.dashboard;
    const titleEl = document.getElementById('header-view-title');
    const subEl = document.getElementById('header-view-subtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    if (updateHash) {
      history.replaceState(null, '', `#${viewName}`);
    }

    if (viewName === 'dashboard') {
      renderDashboard();
    } else if (viewName === 'bill-estimator') {
      renderBillEstimator();
    } else if (viewName === 'energy-analytics') {
      renderEnergyAnalytics();
    }
  }

  function isUpcomingView(viewName) {
    return !['dashboard', 'usage-tracker', 'bill-estimator', 'energy-analytics'].includes(viewName);
  }

  function bindSidebarEvents() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const mobileBtn = document.getElementById('mobile-menu-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');
    const collapseBtn = document.getElementById('sidebar-collapse-btn');

    if (mobileBtn) {
      mobileBtn.addEventListener('click', () => {
        sidebar.classList.remove('-translate-x-full');
        backdrop.classList.remove('hidden');
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', closeMobileSidebar);
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeMobileSidebar);
    }

    if (collapseBtn && sidebar) {
      collapseBtn.addEventListener('click', () => {
        sidebar.classList.toggle('sidebar-collapsed');
        const collapsed = sidebar.classList.contains('sidebar-collapsed');
        const icon = document.getElementById('collapse-icon');
        if (icon) {
          icon.setAttribute('data-lucide', collapsed ? 'panel-left-open' : 'panel-left-close');
          refreshIcons();
        }
      });
    }
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.add('-translate-x-full');
    if (backdrop) backdrop.classList.add('hidden');
  }

  // ---- Auth / Demo Mode Header & Modal ----

  function bindAuthModalEvents() {
    const authBtn = document.getElementById('auth-toggle-btn');
    const modal = document.getElementById('auth-modal');
    const closeModalBtn = document.getElementById('auth-modal-close');
    const previewForm = document.getElementById('auth-preview-form');
    const switchDemoBtn = document.getElementById('switch-demo-btn');
    const headerResetBtn = document.getElementById('reset-demo-btn');
    const modalResetBtn = document.getElementById('modal-reset-demo-btn');

    const openModal = () => {
      const session = AuthService.getSession();
      const nameInput = document.getElementById('auth-name');
      const emailInput = document.getElementById('auth-email');
      const houseInput = document.getElementById('auth-household');
      if (nameInput && session.mode === 'cloud') nameInput.value = session.user.name || '';
      if (emailInput && session.mode === 'cloud') emailInput.value = session.user.email || '';
      if (houseInput && session.mode === 'cloud') houseInput.value = session.user.householdType || '';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    };

    const closeModal = () => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    };

    if (authBtn) authBtn.addEventListener('click', openModal);
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
    }

    if (previewForm) {
      previewForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('auth-name').value;
        const email = document.getElementById('auth-email').value;
        const household = document.getElementById('auth-household').value;

        AuthService.signInLocalPreview(email, name, household);
        renderSessionHeader();
        closeModal();
        showToast('Switched to Cloud Preview session (Cognito stub)');
      });
    }

    if (switchDemoBtn) {
      switchDemoBtn.addEventListener('click', () => {
        AuthService.switchToDemoMode();
        renderSessionHeader();
        closeModal();
        showToast('Switched back to Demo Mode', 'info');
      });
    }

    const handleResetDemo = () => {
      StorageService.resetToSampleData();
      resetApplianceForm();
      resetLogForm();
      refreshAll();
      closeModal();
      showToast('Restored default Indian household sample data');
    };

    if (headerResetBtn) headerResetBtn.addEventListener('click', handleResetDemo);
    if (modalResetBtn) modalResetBtn.addEventListener('click', handleResetDemo);
  }

  function renderSessionHeader() {
    const session = AuthService.getSession();
    const labelEl = document.getElementById('auth-btn-label');
    const dotEl = document.getElementById('auth-status-dot');
    const householdEl = document.getElementById('dashboard-household-label');

    if (session.mode === 'cloud' && session.isAuthenticated) {
      if (labelEl) labelEl.textContent = session.user.name;
      if (dotEl) {
        dotEl.className = 'w-2 h-2 rounded-full bg-sky-500';
      }
      if (householdEl) {
        householdEl.textContent = `${session.user.householdType} — ${session.user.name} (${AWSConfig.region})`;
      }
    } else {
      if (labelEl) labelEl.textContent = 'Demo Mode';
      if (dotEl) {
        dotEl.className = 'w-2 h-2 rounded-full bg-emerald-500';
      }
      if (householdEl) {
        householdEl.textContent = `${session.user.householdType} — ${session.user.name}`;
      }
    }
  }

  // ---- Dashboard (View 1) ----

  function bindDashboardEvents() {
    document.querySelectorAll('.basis-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.dashboardBasis = btn.getAttribute('data-basis') || 'combined';
        document.querySelectorAll('.basis-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('bg-white', active);
          b.classList.toggle('text-[#0F172A]', active);
          b.classList.toggle('font-semibold', active);
          b.classList.toggle('shadow-sm', active);
          b.classList.toggle('text-slate-600', !active);
          b.classList.toggle('font-medium', !active);
        });
        renderDashboard();
      });
    });

    document.querySelectorAll('.chart-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.chartType = btn.getAttribute('data-chart-type') || 'bar';
        document.querySelectorAll('.chart-type-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('bg-white', active);
          b.classList.toggle('text-[#0F172A]', active);
          b.classList.toggle('font-semibold', active);
          b.classList.toggle('shadow-sm', active);
          b.classList.toggle('text-slate-600', !active);
          b.classList.toggle('font-medium', !active);
        });
        renderDashboardChartOnly();
      });
    });
  }

  function renderDashboard() {
    const metrics = StorageService.getDashboardMetrics(appState.dashboardBasis);

    // Sample Demo Data badge visibility
    const sampleBadge = document.getElementById('sample-data-badge');
    if (sampleBadge) {
      sampleBadge.classList.toggle('hidden', !metrics.hasSampleData);
    }

    // KPI 1: Total Monthly Consumption
    const totalEl = document.getElementById('kpi-total-kwh');
    const totalSubEl = document.getElementById('kpi-total-sub');
    if (totalEl) totalEl.textContent = metrics.totalMonthlyKwh.toFixed(1);
    if (totalSubEl) {
      if (metrics.basis === 'appliances') {
        totalSubEl.textContent = `${metrics.appliancesCount} tracked appliance(s)`;
      } else if (metrics.basis === 'logs') {
        totalSubEl.textContent = `${metrics.logsCount} direct usage log(s)`;
      } else {
        totalSubEl.textContent = `${metrics.appliancesCount} appliance(s) (${metrics.applianceMonthlyTotal} kWh) + ${metrics.logsCount} log(s) (${metrics.logsMonthlyTotal} kWh)`;
      }
    }

    // KPI 2: Estimated Monthly Bill (₹)
    const billEl = document.getElementById('kpi-estimated-bill');
    const billSubEl = document.getElementById('kpi-bill-sub');
    if (billEl) billEl.textContent = formatINR(metrics.estimatedBill.totalRupees);
    if (billSubEl) {
      billSubEl.textContent = metrics.totalMonthlyKwh > 0
        ? `Energy ₹${formatINR(Math.round(metrics.estimatedBill.energyCharges))} + Fixed ₹${metrics.estimatedBill.fixedCharge}`
        : 'Add usage to estimate domestic slab bill';
    }

    // KPI 3: Avg Daily Usage
    const avgEl = document.getElementById('kpi-avg-daily');
    if (avgEl) avgEl.textContent = metrics.avgDailyKwh.toFixed(2);

    // KPI 4: Month-over-Month Change (%)
    const momEl = document.getElementById('kpi-mom-change');
    const momPill = document.getElementById('kpi-mom-pill');
    const momIconWrap = document.getElementById('kpi-mom-icon-wrap');
    const momSub = document.getElementById('kpi-mom-sub');

    const delta = metrics.momChangePercent;
    const sign = delta > 0 ? '+' : '';
    if (momEl) momEl.textContent = `${sign}${delta.toFixed(1)}%`;
    if (momSub) momSub.textContent = `vs ${metrics.previousMonthTotalKwh.toFixed(1)} kWh previous month`;

    if (momEl && momPill && momIconWrap) {
      if (delta <= 0) {
        momEl.className = 'text-2xl sm:text-3xl font-bold text-emerald-600';
        momPill.className = 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700';
        momPill.textContent = delta === 0 ? 'Even' : 'Reduced';
        momIconWrap.className = 'w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center';
        momIconWrap.innerHTML = '<i data-lucide="trending-down" class="w-4 h-4"></i>';
      } else {
        momEl.className = 'text-2xl sm:text-3xl font-bold text-rose-600';
        momPill.className = 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700';
        momPill.textContent = 'Higher';
        momIconWrap.className = 'w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center';
        momIconWrap.innerHTML = '<i data-lucide="trending-up" class="w-4 h-4"></i>';
      }
    }

    renderTopInsights(metrics);
    renderSlabBreakdown(metrics);
    renderDashboardChartOnly(metrics);
    refreshIcons();
  }

  function renderDashboardChartOnly(metricsInput) {
    const metrics = metricsInput || StorageService.getDashboardMetrics(appState.dashboardBasis);
    Charts.renderMonthlyComparisonChart(
      'monthlyComparisonChart',
      appState.chartType,
      metrics.currentMonthWeeklyKwh,
      metrics.previousMonthWeeklyKwh
    );
  }

  function renderTopInsights(metrics) {
    const container = document.getElementById('top-insight-content');
    if (!container) return;

    const top = metrics.topAppliance;
    if (!top) {
      container.innerHTML = `
        <div class="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center">
          <p class="text-sm font-semibold text-[#0F172A]">No Appliances Tracked Yet</p>
          <p class="text-xs text-slate-500 mt-1">Add an appliance like Split AC, Geyser, or Ceiling Fan in the Usage Tracker to see your highest-load breakdown and savings tip.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Highest Consumer</span>
            <h3 class="text-sm font-bold text-[#0F172A] mt-0.5">${escapeHtml(top.name)}</h3>
            <p class="text-xs text-slate-500">${escapeHtml(top.category)} • ${top.watts}W × ${top.quantity} × ${top.hoursPerDay}h/day</p>
          </div>
          <span class="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold shrink-0">${top.sharePercent}%</span>
        </div>

        <div>
          <div class="flex justify-between text-xs mb-1">
            <span class="text-slate-600 font-medium">${top.monthlyKwh.toFixed(1)} kWh/month</span>
            <span class="text-slate-500">${top.dailyKwh.toFixed(2)} kWh/day</span>
          </div>
          <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div class="h-full rounded-full bg-emerald-500" style="width: ${Math.min(100, Math.max(4, top.sharePercent))}%"></div>
          </div>
        </div>
      </div>

      <div class="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2">
        <div class="flex items-center gap-2 text-xs font-bold text-emerald-900">
          <i data-lucide="lightbulb" class="w-4 h-4 text-emerald-600 shrink-0"></i>
          <span>Actionable Saving Tip</span>
        </div>
        <p class="text-xs text-emerald-900/90 leading-relaxed">${escapeHtml(top.tip)}</p>
        <p class="text-[11px] font-semibold text-emerald-700 pt-1">
          Est. 15% trim potential: ~${top.potentialMonthlySavingKwh} kWh (~₹${formatINR(top.potentialMonthlySavingRupees)}/mo)
        </p>
      </div>
    `;
  }

  function renderSlabBreakdown(metrics) {
    const container = document.getElementById('slab-breakdown-container');
    if (!container) return;

    const bill = metrics.estimatedBill;
    if (!bill.slabs.length) {
      container.innerHTML = `
        <div class="col-span-full text-slate-500 py-2">No active consumption logged for slab estimation.</div>
      `;
      return;
    }

    const slabCards = bill.slabs.map((slab) => `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
        <span class="text-[11px] font-semibold text-slate-500 block">${escapeHtml(slab.label)}</span>
        <span class="text-sm font-bold text-[#0F172A] block mt-0.5">${slab.units} kWh × ₹${slab.rate.toFixed(2)}</span>
        <span class="text-xs font-semibold text-emerald-700">₹${formatINR(Math.round(slab.cost))}</span>
      </div>
    `).join('');

    const fixedCard = `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
        <span class="text-[11px] font-semibold text-slate-500 block">Fixed Meter Charge</span>
        <span class="text-sm font-bold text-[#0F172A] block mt-0.5">Monthly Base</span>
        <span class="text-xs font-semibold text-slate-700">₹${bill.fixedCharge}</span>
      </div>
    `;

    container.innerHTML = slabCards + fixedCard;
  }

  // ---- Usage Tracker (View 2) ----

  function populateAppliancePresets() {
    const select = document.getElementById('app-preset');
    if (!select) return;

    SampleData.APPLIANCE_PRESETS.forEach((preset, index) => {
      const opt = document.createElement('option');
      opt.value = String(index);
      opt.textContent = `${preset.name} (${preset.watts}W • ~${preset.defaultHours}h/day)`;
      select.appendChild(opt);
    });
  }

  function bindTrackerEvents() {
    // Entry mode tabs
    document.querySelectorAll('.entry-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchEntryTab(btn.getAttribute('data-entry-tab'));
      });
    });

    // Preset selector auto-fill
    const presetSelect = document.getElementById('app-preset');
    if (presetSelect) {
      presetSelect.addEventListener('change', () => {
        const idx = presetSelect.value;
        if (idx === '') return;
        const preset = SampleData.APPLIANCE_PRESETS[Number(idx)];
        if (!preset) return;
        document.getElementById('app-name').value = preset.name;
        document.getElementById('app-category').value = preset.category;
        document.getElementById('app-watts').value = String(preset.watts);
        document.getElementById('app-hours').value = String(preset.defaultHours);
        if (!document.getElementById('app-qty').value) {
          document.getElementById('app-qty').value = '1';
        }
        updateApplianceFormulaPreview();
      });
    }

    // Live formula preview listeners
    ['app-watts', 'app-qty', 'app-hours'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', updateApplianceFormulaPreview);
    });

    // Appliance submit
    const appForm = document.getElementById('appliance-form');
    if (appForm) {
      appForm.addEventListener('submit', handleApplianceSubmit);
    }

    const appCancelBtn = document.getElementById('app-cancel-edit-btn');
    if (appCancelBtn) {
      appCancelBtn.addEventListener('click', () => {
        resetApplianceForm();
        showToast('Cancelled editing', 'info');
      });
    }

    // Usage log submit & period hint
    const logPeriod = document.getElementById('log-period');
    if (logPeriod) {
      logPeriod.addEventListener('change', updateLogImpactPreview);
    }
    const logForm = document.getElementById('usage-log-form');
    if (logForm) {
      logForm.addEventListener('submit', handleUsageLogSubmit);
    }
    const logCancelBtn = document.getElementById('log-cancel-edit-btn');
    if (logCancelBtn) {
      logCancelBtn.addEventListener('click', () => {
        resetLogForm();
        showToast('Cancelled editing', 'info');
      });
    }

    // History search & filters
    const searchInput = document.getElementById('history-search');
    const typeFilter = document.getElementById('history-filter-type');
    const catFilter = document.getElementById('history-filter-category');

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        appState.searchQuery = searchInput.value.trim().toLowerCase();
        renderHistoryTable();
      });
    }
    if (typeFilter) {
      typeFilter.addEventListener('change', () => {
        appState.filterType = typeFilter.value;
        renderHistoryTable();
      });
    }
    if (catFilter) {
      catFilter.addEventListener('change', () => {
        appState.filterCategory = catFilter.value;
        renderHistoryTable();
      });
    }

    // Table row Edit / Delete delegation
    const tbody = document.getElementById('history-table-body');
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-action="edit"]');
        const deleteBtn = e.target.closest('[data-action="delete"]');

        if (editBtn) {
          handleEditEntry(editBtn.getAttribute('data-id'), editBtn.getAttribute('data-type'));
        } else if (deleteBtn) {
          handleDeleteEntry(deleteBtn.getAttribute('data-id'), deleteBtn.getAttribute('data-type'));
        }
      });
    }

    // Clear All (2-click inline confirmation to avoid native confirm popups)
    const clearBtn = document.getElementById('tracker-clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (!appState.confirmClearPending) {
          appState.confirmClearPending = true;
          clearBtn.innerHTML = '<i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i><span>Confirm Clear?</span>';
          clearBtn.classList.add('text-rose-600', 'border-rose-300', 'bg-rose-50');
          refreshIcons();

          clearTimeout(appState.confirmClearTimer);
          appState.confirmClearTimer = setTimeout(() => resetClearButtonState(), 4000);
          return;
        }

        StorageService.clearAllEntries();
        resetClearButtonState();
        resetApplianceForm();
        resetLogForm();
        refreshAll();
        showToast('Cleared all entries. You can restore demo data anytime.', 'info');
      });
    }
  }

  function resetClearButtonState() {
    appState.confirmClearPending = false;
    const clearBtn = document.getElementById('tracker-clear-btn');
    if (clearBtn) {
      clearBtn.innerHTML = '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span>Clear All</span>';
      clearBtn.classList.remove('text-rose-600', 'border-rose-300', 'bg-rose-50');
      refreshIcons();
    }
  }

  function switchEntryTab(tab) {
    appState.entryTab = tab === 'usage-log' ? 'usage-log' : 'appliance';

    const appForm = document.getElementById('appliance-form');
    const logForm = document.getElementById('usage-log-form');
    const tabAppBtn = document.getElementById('tab-appliance-btn');
    const tabLogBtn = document.getElementById('tab-log-btn');

    const isApp = appState.entryTab === 'appliance';
    if (appForm) appForm.classList.toggle('hidden', !isApp);
    if (logForm) logForm.classList.toggle('hidden', isApp);

    if (tabAppBtn && tabLogBtn) {
      setTabStyles(tabAppBtn, isApp);
      setTabStyles(tabLogBtn, !isApp);
    }
  }

  function setTabStyles(btn, active) {
    btn.classList.toggle('bg-white', active);
    btn.classList.toggle('text-[#0F172A]', active);
    btn.classList.toggle('font-semibold', active);
    btn.classList.toggle('shadow-sm', active);
    btn.classList.toggle('text-slate-600', !active);
    btn.classList.toggle('font-medium', !active);
  }

  function updateApplianceFormulaPreview() {
    const watts = Number(document.getElementById('app-watts').value);
    const qty = Number(document.getElementById('app-qty').value);
    const hours = Number(document.getElementById('app-hours').value);

    const previewFormulaEl = document.getElementById('app-formula-preview');
    const dailyEl = document.getElementById('app-preview-daily');
    const monthlyEl = document.getElementById('app-preview-monthly');

    if (watts > 0 && qty > 0 && hours > 0) {
      const daily = Formulas.calculateApplianceDailyKwh(watts, hours, qty);
      const monthly = Formulas.calculateApplianceMonthlyKwh(watts, hours, qty);
      previewFormulaEl.textContent = `(${watts} W × ${hours} hrs × ${qty}) / 1000 = ${daily.toFixed(2)} kWh/day`;
      dailyEl.textContent = `${daily.toFixed(2)} kWh`;
      monthlyEl.textContent = `${monthly.toFixed(2)} kWh`;
    } else {
      previewFormulaEl.textContent = 'Enter wattage, quantity, and daily hours to preview kWh.';
      dailyEl.textContent = '0.00 kWh';
      monthlyEl.textContent = '0.00 kWh';
    }
  }

  function updateLogImpactPreview() {
    const period = document.getElementById('log-period').value;
    const el = document.getElementById('log-impact-preview');
    if (!el) return;
    el.textContent = period === 'monthly'
      ? 'Monthly logs distribute evenly across Weeks 1–4 in the Dashboard comparison chart.'
      : 'Daily logs add directly to that week\'s chart bar and your current month total.';
  }

  function handleApplianceSubmit(e) {
    e.preventDefault();
    const errorEl = document.getElementById('app-form-error');
    const hideError = () => errorEl.classList.add('hidden');
    const showError = (msg) => {
      errorEl.textContent = msg;
      errorEl.classList.remove('hidden');
    };
    hideError();

    const editId = document.getElementById('app-edit-id').value;
    const name = document.getElementById('app-name').value.trim();
    const category = document.getElementById('app-category').value;
    const watts = Number(document.getElementById('app-watts').value);
    const quantity = Number(document.getElementById('app-qty').value);
    const hoursPerDay = Number(document.getElementById('app-hours').value);
    const notes = document.getElementById('app-notes').value.trim();

    if (!name) {
      showError('Please enter an appliance name (e.g., Split AC 1.5 Ton).');
      return;
    }
    if (!Number.isFinite(watts) || watts <= 0 || watts > 15000) {
      showError('Wattage must be between 1 W and 15,000 W.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      showError('Quantity must be a whole number between 1 and 50.');
      return;
    }
    if (!Number.isFinite(hoursPerDay) || hoursPerDay <= 0 || hoursPerDay > 24) {
      showError('Daily usage hours must be between 0.1 and 24 hours.');
      return;
    }

    const payload = { name, category, watts, quantity, hoursPerDay, notes };
    if (editId) {
      StorageService.updateAppliance(editId, payload);
      showToast(`Updated "${name}" and recalculated Dashboard`);
    } else {
      StorageService.addAppliance(payload);
      showToast(`Added "${name}" to Usage Tracker`);
    }

    resetApplianceForm();
    refreshAll();
  }

  function handleUsageLogSubmit(e) {
    e.preventDefault();
    const errorEl = document.getElementById('log-form-error');
    const hideError = () => errorEl.classList.add('hidden');
    const showError = (msg) => {
      errorEl.textContent = msg;
      errorEl.classList.remove('hidden');
    };
    hideError();

    const editId = document.getElementById('log-edit-id').value;
    const periodType = document.getElementById('log-period').value;
    const date = document.getElementById('log-date').value;
    const label = document.getElementById('log-label').value.trim();
    const kwh = Number(document.getElementById('log-kwh').value);
    const category = document.getElementById('log-category').value;
    const notes = document.getElementById('log-notes').value.trim();

    if (!date) {
      showError('Please select a valid date.');
      return;
    }
    if (!label) {
      showError('Please enter a short description or meter source.');
      return;
    }
    if (!Number.isFinite(kwh) || kwh <= 0 || kwh > 10000) {
      showError('Energy used (kWh) must be greater than 0 and up to 10,000 kWh.');
      return;
    }

    const payload = { periodType, date, label, kwh, category, notes };
    if (editId) {
      StorageService.updateUsageLog(editId, payload);
      showToast(`Updated usage log "${label}"`);
    } else {
      StorageService.addUsageLog(payload);
      showToast(`Logged ${kwh.toFixed(1)} kWh (${periodType}) successfully`);
    }

    resetLogForm();
    refreshAll();
  }

  function handleEditEntry(id, entryType) {
    const state = StorageService.loadState();

    if (entryType === 'appliance') {
      const app = state.appliances.find((a) => a.id === id);
      if (!app) return;

      switchEntryTab('appliance');
      document.getElementById('app-edit-id').value = app.id;
      document.getElementById('app-preset').value = '';
      document.getElementById('app-name').value = app.name;
      document.getElementById('app-category').value = app.category;
      document.getElementById('app-watts').value = String(app.watts);
      document.getElementById('app-qty').value = String(app.quantity);
      document.getElementById('app-hours').value = String(app.hoursPerDay);
      document.getElementById('app-notes').value = app.notes || '';
      document.getElementById('app-form-error').classList.add('hidden');

      document.getElementById('app-submit-btn').innerHTML = '<i data-lucide="check" class="w-4 h-4"></i><span>Save Appliance</span>';
      document.getElementById('app-cancel-edit-btn').classList.remove('hidden');
      document.getElementById('editing-mode-pill').classList.remove('hidden');
      document.getElementById('form-card-heading').textContent = 'Edit Appliance';

      updateApplianceFormulaPreview();
      refreshIcons();
      document.getElementById('appliance-form').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      const log = state.usageLogs.find((l) => l.id === id);
      if (!log) return;

      switchEntryTab('usage-log');
      document.getElementById('log-edit-id').value = log.id;
      document.getElementById('log-period').value = log.periodType;
      document.getElementById('log-date').value = log.date;
      document.getElementById('log-label').value = log.label;
      document.getElementById('log-kwh').value = String(log.kwh);
      document.getElementById('log-category').value = log.category;
      document.getElementById('log-notes').value = log.notes || '';
      document.getElementById('log-form-error').classList.add('hidden');

      document.getElementById('log-submit-btn').innerHTML = '<i data-lucide="check" class="w-4 h-4"></i><span>Save Log</span>';
      document.getElementById('log-cancel-edit-btn').classList.remove('hidden');
      document.getElementById('editing-mode-pill').classList.remove('hidden');
      document.getElementById('form-card-heading').textContent = 'Edit Usage Log';

      updateLogImpactPreview();
      refreshIcons();
      document.getElementById('usage-log-form').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function handleDeleteEntry(id, entryType) {
    if (entryType === 'appliance') {
      if (document.getElementById('app-edit-id').value === id) {
        resetApplianceForm();
      }
      StorageService.deleteAppliance(id);
    } else {
      if (document.getElementById('log-edit-id').value === id) {
        resetLogForm();
      }
      StorageService.deleteUsageLog(id);
    }

    refreshAll();
    showToast('Entry removed and Dashboard recalculated', 'info');
  }

  function resetApplianceForm() {
    const form = document.getElementById('appliance-form');
    if (form) form.reset();
    document.getElementById('app-edit-id').value = '';
    document.getElementById('app-qty').value = '1';
    document.getElementById('app-form-error').classList.add('hidden');
    document.getElementById('app-submit-btn').innerHTML = '<i data-lucide="plus" class="w-4 h-4"></i><span>Add Appliance</span>';
    document.getElementById('app-cancel-edit-btn').classList.add('hidden');
    document.getElementById('editing-mode-pill').classList.add('hidden');
    document.getElementById('form-card-heading').textContent = 'Add Electricity Entry';
    updateApplianceFormulaPreview();
    refreshIcons();
  }

  function resetLogForm() {
    const form = document.getElementById('usage-log-form');
    if (form) form.reset();
    document.getElementById('log-edit-id').value = '';
    setDefaultLogDate();
    document.getElementById('log-form-error').classList.add('hidden');
    document.getElementById('log-submit-btn').innerHTML = '<i data-lucide="save" class="w-4 h-4"></i><span>Save Usage Log</span>';
    document.getElementById('log-cancel-edit-btn').classList.add('hidden');
    document.getElementById('editing-mode-pill').classList.add('hidden');
    document.getElementById('form-card-heading').textContent = 'Add Electricity Entry';
    updateLogImpactPreview();
    refreshIcons();
  }

  function renderTrackerStats() {
    const metrics = StorageService.getDashboardMetrics('combined');
    const elApps = document.getElementById('tracker-stat-appliances');
    const elAppKwh = document.getElementById('tracker-stat-app-kwh');
    const elLogKwh = document.getElementById('tracker-stat-log-kwh');
    const elTotalKwh = document.getElementById('tracker-stat-total-kwh');

    if (elApps) elApps.textContent = String(metrics.appliancesCount);
    if (elAppKwh) elAppKwh.textContent = `${metrics.applianceMonthlyTotal.toFixed(1)} kWh`;
    if (elLogKwh) elLogKwh.textContent = `${metrics.logsMonthlyTotal.toFixed(1)} kWh`;
    if (elTotalKwh) elTotalKwh.textContent = `${metrics.totalMonthlyKwh.toFixed(1)} kWh`;
  }

  function renderHistoryTable() {
    const tbody = document.getElementById('history-table-body');
    const emptyState = document.getElementById('history-empty-state');
    if (!tbody || !emptyState) return;

    const entries = StorageService.getAllUnifiedEntries();

    const filtered = entries.filter((item) => {
      if (appState.filterType === 'appliance' && item.entryType !== 'appliance') return false;
      if (appState.filterType === 'daily' && !(item.entryType === 'usage-log' && item.periodType === 'daily')) return false;
      if (appState.filterType === 'monthly' && !(item.entryType === 'usage-log' && item.periodType === 'monthly')) return false;

      if (appState.filterCategory !== 'all' && item.category !== appState.filterCategory) return false;

      if (appState.searchQuery) {
        const haystack = [
          item.name || item.label || '',
          item.category || '',
          item.notes || '',
          item.date || ''
        ].join(' ').toLowerCase();
        if (!haystack.includes(appState.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    tbody.innerHTML = filtered.map((item) => {
      const isApp = item.entryType === 'appliance';
      const title = isApp ? item.name : item.label;
      const typeBadge = isApp
        ? '<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold">Appliance</span>'
        : item.periodType === 'monthly'
          ? '<span class="px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 text-[11px] font-semibold">Monthly Log</span>'
          : '<span class="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 text-[11px] font-semibold">Daily Log</span>';

      const sampleBadge = item.isSample
        ? '<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-medium">Sample</span>'
        : '';

      const detailsText = isApp
        ? `${item.watts}W × ${item.quantity} qty × ${item.hoursPerDay}h/d`
        : `${escapeHtml(item.date)}`;

      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-4 align-top">
            <div class="font-semibold text-[#0F172A] leading-snug">${escapeHtml(title)}</div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              ${typeBadge}
              <span class="text-[11px] text-slate-500">${escapeHtml(item.category)}</span>
              ${sampleBadge}
            </div>
            ${item.notes ? `<p class="text-[11px] text-slate-400 mt-1 truncate max-w-xs">${escapeHtml(item.notes)}</p>` : ''}
          </td>
          <td class="py-3 px-3 align-top text-xs text-slate-600 whitespace-nowrap">${detailsText}</td>
          <td class="py-3 px-3 align-top text-right font-medium text-slate-700 whitespace-nowrap">${item.dailyKwh.toFixed(2)}</td>
          <td class="py-3 px-3 align-top text-right font-bold text-[#0F172A] whitespace-nowrap">${item.monthlyKwh.toFixed(1)}</td>
          <td class="py-3 px-4 align-top text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-1">
              <button type="button" data-action="edit" data-id="${escapeHtml(item.id)}" data-type="${escapeHtml(item.entryType)}" class="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors" title="Edit entry" aria-label="Edit entry">
                <i data-lucide="pencil" class="w-4 h-4"></i>
              </button>
              <button type="button" data-action="delete" data-id="${escapeHtml(item.id)}" data-type="${escapeHtml(item.entryType)}" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors" title="Delete entry" aria-label="Delete entry">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    refreshIcons();
  }

  function refreshPlaceholderSnippets() {
    const metrics = StorageService.getDashboardMetrics('combined');
    document.querySelectorAll('.placeholder-live-kwh').forEach((el) => {
      el.textContent = `${metrics.totalMonthlyKwh.toFixed(1)} kWh`;
    });
    document.querySelectorAll('.placeholder-live-count').forEach((el) => {
      el.textContent = String(metrics.totalItemsCount);
    });
  }

  function refreshAll() {
    renderDashboard();
    renderTrackerStats();
    renderHistoryTable();
    refreshPlaceholderSnippets();
  }
})();


let energyTrendChartInstance = null;
let applianceShareChartInstance = null;

function bindEnergyAnalyticsEvents() {
  const section = document.getElementById('view-energy-analytics');
  if (!section || section.dataset.eventsBound === 'true') return;
  section.dataset.eventsBound = 'true';

  section.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const label = btn.textContent.trim().toLowerCase();

    if (label === 'daily' || label === 'weekly' || label === 'monthly') {
      section.dataset.range = label;
      renderEnergyAnalytics();
    } else if (label === 'doughnut' || label === 'bar') {
      section.dataset.shareType = label;
      renderEnergyAnalytics();
    }
  });
}

function renderEnergyAnalytics() {
  const section = document.getElementById('view-energy-analytics');
  if (!section) return;

  // Ensure buttons are always wired up
  bindEnergyAnalyticsEvents();

  const range = section.dataset.range || 'daily';
  const shareType = section.dataset.shareType || 'doughnut';
  const baseDaily = 366.1 / 30;
  const factor = range === 'weekly' ? 7 : range === 'monthly' ? 30 : 1;
  const avg = (baseDaily * factor).toFixed(2);
  const spike = (baseDaily * factor * 1.25).toFixed(2);

  // Update Rolling Summary
  const summaryEl = document.getElementById('analytics-rolling-summary');
  if (summaryEl) {
    summaryEl.textContent = `Rolling ${range} avg: ${avg} kWh • Spike alert threshold (>25%): ${spike} kWh`;
  }

  // Highlight active toggle buttons (simple visual feedback)
  section.querySelectorAll('button').forEach((btn) => {
    const text = btn.textContent.trim().toLowerCase();
    const isActive = text === range || text === shareType;
    btn.classList.toggle('bg-white', isActive);
    btn.classList.toggle('shadow-sm', isActive);
    btn.classList.toggle('font-semibold', isActive);
    btn.classList.toggle('text-slate-900', isActive);
  });

  if (typeof Chart === 'undefined') return;
  const canvases = section.querySelectorAll('canvas');

  // 1. Daily / Weekly / Monthly Consumption Trend Chart
  if (canvases[0]) {
    if (energyTrendChartInstance) energyTrendChartInstance.destroy();
    const labels =
      range === 'weekly'
        ? ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4']
        : range === 'monthly'
        ? ['Sep', 'Oct', 'Nov', 'Dec']
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const data =
      range === 'weekly'
        ? [88, 95, 91, 92.1]
        : range === 'monthly'
        ? [340, 390, 355, 366.1]
        : [11.2, 12.8, 10.9, 15.6, 12.1, 13.4, 11.8];

    energyTrendChartInstance = new Chart(canvases[0], {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: `Usage (${range}, kWh)`,
            data,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            fill: true,
            tension: 0.35
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false
      }
    });
  }

  // 2. Appliance Energy Share Chart (Doughnut / Bar)
  if (canvases[1]) {
    if (applianceShareChartInstance) applianceShareChartInstance.destroy();
    applianceShareChartInstance = new Chart(canvases[1], {
      type: shareType,
      data: {
        labels: ['AC', 'Fridge', 'Geyser', 'Washing Machine', 'Lights & Fans', 'Other'],
        datasets: [
          {
            label: 'Monthly Share (kWh)',
            data: [145, 62, 48, 34, 47.6, 29.5],
            backgroundColor: ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#64748b', '#cbd5e1'],
            borderWidth: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom'
          }
        }
      }
    });
  }
}

// ---- Phase 3 Zero-Build Views ----
function getPhase3Container(candidates) {
  for (const selector of candidates) {
    const el = document.querySelector(selector);
    if (el) return el;
  }
  return null;
}

function renderWhatIfSimulator() {
  const section = getPhase3Container([
    '#view-what-if-simulator',
    '[data-view="what-if-simulator"]',
    '#view-simulator',
    '[data-view="simulator"]'
  ]);
  if (!section) return;

  const baseKwh = 366.1;
  const rate = 7.4; // ₹/kWh approximate blend
  section.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div>
        <h2 class="text-lg font-bold text-slate-900">What-If Savings Simulator</h2>
        <p class="text-xs text-slate-500">Adjust AC hours or LED/standby reduction to preview monthly savings.</p>
      </div>
      <div class="grid sm:grid-cols-2 gap-4">
        <label class="block text-sm font-medium text-slate-700">
          AC Daily Reduction (hours): <span id="sim-ac-val" class="font-bold text-emerald-600">2h</span>
          <input id="sim-ac-range" type="range" min="0" max="6" step="1" value="2" class="w-full mt-2">
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Standby &amp; Load Trim (%): <span id="sim-trim-val" class="font-bold text-emerald-600">10%</span>
          <input id="sim-trim-range" type="range" min="0" max="30" step="5" value="10" class="w-full mt-2">
        </label>
      </div>
      <div id="sim-output" class="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-slate-800"></div>
    </div>
  `;

  const acRange = section.querySelector('#sim-ac-range');
  const trimRange = section.querySelector('#sim-trim-range');
  const updateSim = () => {
    const acHours = Number(acRange.value);
    const trimPct = Number(trimRange.value);
    section.querySelector('#sim-ac-val').textContent = `${acHours}h`;
    section.querySelector('#sim-trim-val').textContent = `${trimPct}%`;

    const savedKwh = Math.min(baseKwh * 0.6, acHours * 1.2 * 30 + (baseKwh * trimPct) / 100);
    const newKwh = Math.max(0, baseKwh - savedKwh);
    const savedRs = Math.round(savedKwh * rate);
    section.querySelector('#sim-output').innerHTML = `
      Projected Usage: <strong>${newKwh.toFixed(1)} kWh</strong> (down from ${baseKwh} kWh) •
      Estimated Savings: <strong class="text-emerald-700">₹${savedRs.toLocaleString('en-IN')}/month</strong>
    `;
  };

  acRange.addEventListener('input', updateSim);
  trimRange.addEventListener('input', updateSim);
  updateSim();
}

function renderSmartRecommendations() {
  const section = getPhase3Container([
    '#view-recommendations',
    '[data-view="recommendations"]',
    '#view-smart-recommendations',
    '[data-view="smart-recommendations"]',
    '#view-smart-tips',
    '[data-view="smart-tips"]'
  ]);
  if (!section) return;

  const tips = [
    { title: 'Set AC to 24°C–25°C', impact: 'Save ~₹520/mo', note: 'Every 1°C below 24°C adds roughly 6% compressor load.' },
    { title: 'Schedule Geyser on Timer', impact: 'Save ~₹260/mo', note: 'Heat 15–20 minutes before shower time instead of leaving on standby.' },
    { title: 'Cut Nighttime Phantom Loads', impact: 'Save ~₹140/mo', note: 'Switch off router/TV power strips when away or sleeping.' }
  ];

  section.innerHTML = `
    <div class="grid md:grid-cols-3 gap-4">
      ${tips.map((t) => `
        <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
          <span class="inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">${t.impact}</span>
          <h3 class="text-base font-bold text-slate-900">${t.title}</h3>
          <p class="text-sm text-slate-600">${t.note}</p>
        </div>
      `).join('')}
    </div>
  `;
}

function renderMonthlyReports() {
  const section = getPhase3Container([
    '#view-monthly-reports',
    '[data-view="monthly-reports"]',
    '#view-reports',
    '[data-view="reports"]'
  ]);
  if (!section) return;

  section.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Monthly Energy Report</h2>
          <p class="text-xs text-slate-500">2BHK Urban Apartment (Bengaluru) — Demo Snapshot</p>
        </div>
        <button type="button" onclick="window.print()" class="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800">
          Print / Save PDF
        </button>
      </div>
      <div class="grid sm:grid-cols-3 gap-3 text-sm">
        <div class="rounded-xl bg-slate-50 p-3.5 border border-slate-200">
          <div class="text-slate-500">Total Usage</div>
          <div class="text-xl font-bold text-slate-900">366.1 kWh</div>
        </div>
        <div class="rounded-xl bg-slate-50 p-3.5 border border-slate-200">
          <div class="text-slate-500">Estimated Bill</div>
          <div class="text-xl font-bold text-slate-900">₹2,712</div>
        </div>
        <div class="rounded-xl bg-slate-50 p-3.5 border border-slate-200">
          <div class="text-slate-500">Spike Threshold (&gt;25%)</div>
          <div class="text-xl font-bold text-slate-900">15.25 kWh/day</div>
        </div>
      </div>
    </div>
  `;
}

// Hook Phase 3 views into sidebar clicks without breaking existing navigation
document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav]');
  if (!navBtn) return;
  const target = navBtn.dataset.nav;
  setTimeout(() => {
    if (target.includes('simulator')) renderWhatIfSimulator();
    if (target.includes('recommend') || target.includes('tips')) renderSmartRecommendations();
    if (target.includes('report')) renderMonthlyReports();
  }, 0);
});


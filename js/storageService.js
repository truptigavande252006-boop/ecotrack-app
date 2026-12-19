/**
 * EcoTrack - Modular Data & Storage Service (Cloud-Ready Adapter)
 * ---------------------------------------------------------------------------
 * Phase 1 uses browser `localStorage` pre-populated with realistic Indian
 * household sample data. All methods are cleanly encapsulated so Phase 2/3 can
 * swap the persistence backend to Amazon API Gateway + AWS Lambda + DynamoDB
 * using the endpoints defined in `EcoTrack.AWSConfig`.
 */

window.EcoTrack = window.EcoTrack || {};

(function (ns) {
  'use strict';

  const STORAGE_KEY = 'ecotrack_energy_data_v1';
  const BILL_CONFIG_KEY = 'ecotrack_bill_config_v1';
  const DAYS_IN_STANDARD_MONTH = 30;

  /**
   * Transparent formula:
   *   Daily kWh = (Watts × Hours per Day × Quantity) / 1000
   */
  function calculateApplianceDailyKwh(watts, hoursPerDay, quantity) {
    const w = Number(watts) || 0;
    const h = Number(hoursPerDay) || 0;
    const q = Number(quantity) || 0;
    return roundTo((w * h * q) / 1000, 3);
  }

  /**
   * Transparent formula:
   *   Monthly kWh = Daily kWh × Days per Month (default 30)
   */
  function calculateApplianceMonthlyKwh(watts, hoursPerDay, quantity, daysPerMonth) {
    const days = Number(daysPerMonth) || DAYS_IN_STANDARD_MONTH;
    const daily = calculateApplianceDailyKwh(watts, hoursPerDay, quantity);
    return roundTo(daily * days, 2);
  }

  /**
   * Progressive slab-based Indian domestic electricity bill estimator.
   * Delegates to `calculateDetailedBill` using default TARIFF_CONFIG.
   */
  function calculateEstimatedBill(totalKwh) {
    const config = ns.SampleData.TARIFF_CONFIG;
    return calculateDetailedBill({
      mode: 'telescopic',
      units: totalKwh,
      fixedCharge: config.fixedMonthlyCharge,
      dutyPercent: config.electricityDutyPercent || 0,
      slabRates: config.slabs.map((s) => s.rate)
    });
  }

  /**
   * Transparent Indian Electricity Bill Calculator supporting:
   *  - 'telescopic': 0-100, 101-300, 301-500, 500+ units progressive slabs
   *  - 'flat': uniform ₹/kWh rate
   * Both support fixed meter/demand charges (₹) and electricity duty (%).
   */
  function calculateDetailedBill(options) {
    const opts = options || {};
    const mode = opts.mode === 'flat' ? 'flat' : 'telescopic';
    const kwh = Math.max(0, Number(opts.units) || 0);
    const fixedChargeInput = Math.max(0, Number(opts.fixedCharge) || 0);
    const dutyPercent = Math.max(0, Number(opts.dutyPercent) || 0);

    if (kwh === 0 && fixedChargeInput === 0) {
      return {
        mode,
        units: 0,
        totalRupees: 0,
        energyCharges: 0,
        fixedCharge: 0,
        dutyPercent,
        dutyAmount: 0,
        effectiveRate: 0,
        slabs: []
      };
    }

    let energyCharges = 0;
    const slabDetails = [];

    if (mode === 'flat') {
      const flatRate = Math.max(0, Number(opts.flatRate) || 0);
      energyCharges = roundTo(kwh * flatRate, 2);
      if (kwh > 0) {
        slabDetails.push({
          label: `Flat Rate (${kwh.toFixed(1)} units)`,
          units: roundTo(kwh, 2),
          rate: flatRate,
          cost: energyCharges
        });
      }
    } else {
      const defaultSlabs = ns.SampleData.TARIFF_CONFIG.slabs;
      const customRates = Array.isArray(opts.slabRates) ? opts.slabRates : [];

      for (let i = 0; i < defaultSlabs.length; i++) {
        const slab = defaultSlabs[i];
        const rate = customRates[i] !== undefined ? Math.max(0, Number(customRates[i]) || 0) : slab.rate;
        if (kwh <= slab.min) break;
        const unitsInSlab = Math.min(kwh, slab.max) - slab.min;
        if (unitsInSlab > 0) {
          const cost = roundTo(unitsInSlab * rate, 2);
          energyCharges += cost;
          slabDetails.push({
            label: slab.label,
            units: roundTo(unitsInSlab, 2),
            rate,
            cost
          });
        }
      }
      energyCharges = roundTo(energyCharges, 2);
    }

    const fixedCharge = roundTo(fixedChargeInput, 2);
    const dutyAmount = roundTo((energyCharges * dutyPercent) / 100, 2);
    const exactTotal = energyCharges + fixedCharge + dutyAmount;
    const totalRupees = Math.round(exactTotal);
    const effectiveRate = kwh > 0 ? roundTo(exactTotal / kwh, 2) : 0;

    return {
      mode,
      units: roundTo(kwh, 2),
      totalRupees,
      exactTotal: roundTo(exactTotal, 2),
      energyCharges,
      fixedCharge,
      dutyPercent,
      dutyAmount,
      effectiveRate,
      slabs: slabDetails
    };
  }

  function roundTo(value, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
  }

  function generateId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  const StorageService = {
    /**
     * Loads state from localStorage or seeds realistic Indian sample data.
     * TODO (AWS Cloud Phase): Fetch user records from DynamoDB via API Gateway
     * when `EcoTrack.AWSConfig.apiGateway.enabled` is true.
     */
    loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          const seeded = ns.SampleData.createDefaultSampleState();
          this.saveState(seeded);
          return seeded;
        }
        const parsed = JSON.parse(raw);
        return {
          schemaVersion: 1,
          isSampleData: Boolean(parsed.isSampleData),
          lastUpdated: parsed.lastUpdated || new Date().toISOString(),
          appliances: Array.isArray(parsed.appliances) ? parsed.appliances : [],
          usageLogs: Array.isArray(parsed.usageLogs) ? parsed.usageLogs : [],
          previousMonthWeeklyKwh: Array.isArray(parsed.previousMonthWeeklyKwh) && parsed.previousMonthWeeklyKwh.length === 4
            ? parsed.previousMonthWeeklyKwh
            : [94.0, 99.5, 96.5, 92.0]
        };
      } catch (err) {
        console.warn('[EcoTrack Storage] Corrupted localStorage detected, re-seeding sample data:', err);
        const seeded = ns.SampleData.createDefaultSampleState();
        this.saveState(seeded);
        return seeded;
      }
    },

    saveState(state) {
      const nextState = {
        ...state,
        lastUpdated: new Date().toISOString(),
        isSampleData: this._detectSampleFlag(state)
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      } catch (err) {
        console.error('[EcoTrack Storage] Failed to save to localStorage:', err);
      }
      return nextState;
    },

    _detectSampleFlag(state) {
      const hasSampleApp = (state.appliances || []).some((a) => a.isSample);
      const hasSampleLog = (state.usageLogs || []).some((l) => l.isSample);
      return hasSampleApp || hasSampleLog;
    },

    resetToSampleData() {
      const seeded = ns.SampleData.createDefaultSampleState();
      return this.saveState(seeded);
    },

    clearAllEntries() {
      const current = this.loadState();
      return this.saveState({
        ...current,
        isSampleData: false,
        appliances: [],
        usageLogs: []
      });
    },

    // ---- Appliance CRUD ----

    addAppliance(payload) {
      const state = this.loadState();
      const newAppliance = {
        id: generateId('app'),
        entryType: 'appliance',
        name: String(payload.name).trim(),
        category: String(payload.category || 'Other').trim(),
        watts: Number(payload.watts),
        quantity: Number(payload.quantity),
        hoursPerDay: Number(payload.hoursPerDay),
        daysPerMonth: Number(payload.daysPerMonth) || DAYS_IN_STANDARD_MONTH,
        date: payload.date || new Date().toISOString().slice(0, 10),
        notes: String(payload.notes || '').trim(),
        isSample: false
      };
      state.appliances.unshift(newAppliance);
      return { state: this.saveState(state), item: newAppliance };
    },

    updateAppliance(id, payload) {
      const state = this.loadState();
      const idx = state.appliances.findIndex((a) => a.id === id);
      if (idx === -1) return null;

      const updated = {
        ...state.appliances[idx],
        name: String(payload.name).trim(),
        category: String(payload.category || 'Other').trim(),
        watts: Number(payload.watts),
        quantity: Number(payload.quantity),
        hoursPerDay: Number(payload.hoursPerDay),
        daysPerMonth: Number(payload.daysPerMonth) || DAYS_IN_STANDARD_MONTH,
        date: payload.date || state.appliances[idx].date,
        notes: String(payload.notes || '').trim(),
        isSample: false
      };
      state.appliances[idx] = updated;
      return { state: this.saveState(state), item: updated };
    },

    deleteAppliance(id) {
      const state = this.loadState();
      state.appliances = state.appliances.filter((a) => a.id !== id);
      return this.saveState(state);
    },

    // ---- Usage Log CRUD ----

    addUsageLog(payload) {
      const state = this.loadState();
      const newLog = {
        id: generateId('log'),
        entryType: 'usage-log',
        periodType: payload.periodType === 'monthly' ? 'monthly' : 'daily',
        date: payload.date || new Date().toISOString().slice(0, 10),
        label: String(payload.label).trim(),
        category: String(payload.category || 'Meter Log').trim(),
        kwh: roundTo(Number(payload.kwh), 2),
        notes: String(payload.notes || '').trim(),
        isSample: false
      };
      state.usageLogs.unshift(newLog);
      return { state: this.saveState(state), item: newLog };
    },

    updateUsageLog(id, payload) {
      const state = this.loadState();
      const idx = state.usageLogs.findIndex((l) => l.id === id);
      if (idx === -1) return null;

      const updated = {
        ...state.usageLogs[idx],
        periodType: payload.periodType === 'monthly' ? 'monthly' : 'daily',
        date: payload.date || state.usageLogs[idx].date,
        label: String(payload.label).trim(),
        category: String(payload.category || 'Meter Log').trim(),
        kwh: roundTo(Number(payload.kwh), 2),
        notes: String(payload.notes || '').trim(),
        isSample: false
      };
      state.usageLogs[idx] = updated;
      return { state: this.saveState(state), item: updated };
    },

    deleteUsageLog(id) {
      const state = this.loadState();
      state.usageLogs = state.usageLogs.filter((l) => l.id !== id);
      return this.saveState(state);
    },

    /**
     * Unified list of all tracked entries (appliances + direct usage logs)
     * normalized with `dailyKwh` and `monthlyKwh` for the interactive table.
     */
    getAllUnifiedEntries(stateInput) {
      const state = stateInput || this.loadState();

      const applianceEntries = state.appliances.map((app) => {
        const dailyKwh = calculateApplianceDailyKwh(app.watts, app.hoursPerDay, app.quantity);
        const monthlyKwh = calculateApplianceMonthlyKwh(app.watts, app.hoursPerDay, app.quantity, app.daysPerMonth);
        return {
          ...app,
          entryType: 'appliance',
          dailyKwh,
          monthlyKwh
        };
      });

      const logEntries = state.usageLogs.map((log) => {
        const kwh = Number(log.kwh) || 0;
        const dailyKwh = log.periodType === 'monthly'
          ? roundTo(kwh / DAYS_IN_STANDARD_MONTH, 2)
          : roundTo(kwh, 2);
        const monthlyKwh = roundTo(kwh, 2);
        return {
          ...log,
          entryType: 'usage-log',
          dailyKwh,
          monthlyKwh
        };
      });

      return [...applianceEntries, ...logEntries];
    },

    /**
     * Aggregates KPIs, weekly chart series, and top appliance insight.
     * @param {'combined'|'appliances'|'logs'} basis
     */
    getDashboardMetrics(basis = 'combined') {
      const state = this.loadState();
      const enrichedAppliances = state.appliances.map((app) => ({
        ...app,
        dailyKwh: calculateApplianceDailyKwh(app.watts, app.hoursPerDay, app.quantity),
        monthlyKwh: calculateApplianceMonthlyKwh(app.watts, app.hoursPerDay, app.quantity, app.daysPerMonth)
      }));

      const applianceMonthlyTotal = enrichedAppliances.reduce((sum, a) => sum + a.monthlyKwh, 0);
      const logsMonthlyTotal = state.usageLogs.reduce((sum, l) => sum + (Number(l.kwh) || 0), 0);

      let totalMonthlyKwh = 0;
      if (basis === 'appliances') {
        totalMonthlyKwh = applianceMonthlyTotal;
      } else if (basis === 'logs') {
        totalMonthlyKwh = logsMonthlyTotal;
      } else {
        totalMonthlyKwh = applianceMonthlyTotal + logsMonthlyTotal;
      }
      totalMonthlyKwh = roundTo(totalMonthlyKwh, 1);

      const avgDailyKwh = roundTo(totalMonthlyKwh / DAYS_IN_STANDARD_MONTH, 2);
      const estimatedBill = calculateEstimatedBill(totalMonthlyKwh);

      const previousMonthWeeklyKwh = state.previousMonthWeeklyKwh.map((v) => roundTo(v, 1));
      const previousMonthTotalKwh = roundTo(
        previousMonthWeeklyKwh.reduce((sum, v) => sum + v, 0),
        1
      );

      let momChangePercent = 0;
      if (previousMonthTotalKwh > 0) {
        momChangePercent = roundTo(((totalMonthlyKwh - previousMonthTotalKwh) / previousMonthTotalKwh) * 100, 1);
      }

      // Build current month W1-W4 distribution:
      // Appliances distribute evenly across 4 weeks; dated logs slot into their calendar week.
      const currentMonthWeeklyKwh = [0, 0, 0, 0];
      if (basis !== 'logs') {
        const weeklyApplianceShare = applianceMonthlyTotal / 4;
        for (let i = 0; i < 4; i++) {
          currentMonthWeeklyKwh[i] += weeklyApplianceShare;
        }
      }
      if (basis !== 'appliances') {
        for (const log of state.usageLogs) {
          const val = Number(log.kwh) || 0;
          if (log.periodType === 'monthly') {
            for (let i = 0; i < 4; i++) currentMonthWeeklyKwh[i] += val / 4;
          } else {
            const day = Number((log.date || '').split('-')[2]) || 1;
            const weekIdx = Math.min(3, Math.max(0, Math.floor((day - 1) / 7)));
            currentMonthWeeklyKwh[weekIdx] += val;
          }
        }
      }
      const roundedWeeklyCurrent = currentMonthWeeklyKwh.map((v) => roundTo(v, 1));

      // Highest-consuming appliance & actionable tip
      let topAppliance = null;
      if (enrichedAppliances.length > 0) {
        const sorted = [...enrichedAppliances].sort((a, b) => b.monthlyKwh - a.monthlyKwh);
        const top = sorted[0];
        const shareBase = applianceMonthlyTotal > 0 ? applianceMonthlyTotal : 1;
        const sharePercent = roundTo((top.monthlyKwh / shareBase) * 100, 1);
        const presetMatch = ns.SampleData.APPLIANCE_PRESETS.find((p) =>
          top.name.toLowerCase().includes(p.name.split(' ')[0].toLowerCase()) &&
          p.category === top.category
        ) || ns.SampleData.APPLIANCE_PRESETS.find((p) => p.category === top.category);

        const defaultTip = 'Reduce daily runtime by 30 minutes or shift usage out of peak evening hours to trim ~10–15% off this load.';
        const potentialMonthlySavingKwh = roundTo(top.monthlyKwh * 0.15, 1);
        const potentialMonthlySavingRupees = Math.round(potentialMonthlySavingKwh * 6.5);

        topAppliance = {
          ...top,
          sharePercent,
          tip: presetMatch ? presetMatch.tip : defaultTip,
          potentialMonthlySavingKwh,
          potentialMonthlySavingRupees
        };
      }

      // Secondary quick insight (standby/fan/geyser)
      const geyserOrHeating = enrichedAppliances.find((a) => a.category === 'Heating');
      const totalItemsCount = state.appliances.length + state.usageLogs.length;

      return {
        basis,
        totalMonthlyKwh,
        applianceMonthlyTotal: roundTo(applianceMonthlyTotal, 1),
        logsMonthlyTotal: roundTo(logsMonthlyTotal, 1),
        avgDailyKwh,
        estimatedBill,
        previousMonthTotalKwh,
        momChangePercent,
        currentMonthWeeklyKwh: roundedWeeklyCurrent,
        previousMonthWeeklyKwh,
        topAppliance,
        geyserOrHeating,
        totalItemsCount,
        appliancesCount: state.appliances.length,
        logsCount: state.usageLogs.length,
        hasSampleData: this._detectSampleFlag(state)
      };
    },

    // ---- Bill Estimator Preferences Persistence ----

    getDefaultBillConfig() {
      const t = ns.SampleData.TARIFF_CONFIG;
      return {
        mode: 'telescopic',
        presetId: 'default-india',
        units: null, // null indicates auto-fill from tracked usage on first open
        flatRate: 6.50,
        flatFixedCharge: 100,
        flatDutyPercent: 0,
        slabRates: t.slabs.map((s) => s.rate),
        telescopicFixedCharge: t.fixedMonthlyCharge,
        telescopicDutyPercent: t.electricityDutyPercent
      };
    },

    loadBillConfig() {
      const defaults = this.getDefaultBillConfig();
      try {
        const raw = localStorage.getItem(BILL_CONFIG_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          ...defaults,
          ...parsed,
          slabRates: Array.isArray(parsed.slabRates) && parsed.slabRates.length === 4
            ? parsed.slabRates.map((r) => Number(r))
            : defaults.slabRates
        };
      } catch (err) {
        return defaults;
      }
    },

    saveBillConfig(config) {
      try {
        localStorage.setItem(BILL_CONFIG_KEY, JSON.stringify(config));
      } catch (err) {
        console.warn('[EcoTrack Storage] Could not save bill config:', err);
      }
      return config;
    },

    resetBillConfig() {
      const defaults = this.getDefaultBillConfig();
      return this.saveBillConfig(defaults);
    },

    // ---- Phase 2: Energy Analytics Aggregation ----

    getAnalyticsMetrics(timeframe = 'daily') {
      const state = this.loadState();
      const dash = this.getDashboardMetrics('combined');

      const enrichedAppliances = state.appliances.map((app) => ({
        ...app,
        dailyKwh: calculateApplianceDailyKwh(app.watts, app.hoursPerDay, app.quantity),
        monthlyKwh: calculateApplianceMonthlyKwh(app.watts, app.hoursPerDay, app.quantity, app.daysPerMonth)
      })).sort((a, b) => b.monthlyKwh - a.monthlyKwh);

      const applianceDailyBase = enrichedAppliances.reduce((sum, a) => sum + a.dailyKwh, 0);
      const applianceMonthlyTotal = enrichedAppliances.reduce((sum, a) => sum + a.monthlyKwh, 0);

      const monthlyLogPool = state.usageLogs
        .filter((l) => l.periodType === 'monthly')
        .reduce((sum, l) => sum + (Number(l.kwh) || 0), 0);
      const monthlyLogDailyShare = monthlyLogPool / DAYS_IN_STANDARD_MONTH;

      // Map daily logs by day-of-month (1..31)
      const dailyLogsByDay = {};
      let maxLoggedDay = 0;
      for (const log of state.usageLogs) {
        if (log.periodType !== 'daily') continue;
        const day = Number((log.date || '').split('-')[2]) || 1;
        const clampedDay = Math.min(31, Math.max(1, day));
        if (clampedDay > maxLoggedDay) maxLoggedDay = clampedDay;
        if (!dailyLogsByDay[clampedDay]) dailyLogsByDay[clampedDay] = [];
        dailyLogsByDay[clampedDay].push(log);
      }

      const dayCount = Math.max(DAYS_IN_STANDARD_MONTH, maxLoggedDay);
      const now = new Date();
      const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const curMonthLabel = monthNamesShort[now.getMonth()];

      // Build Daily series (Days 1..30/31)
      const dailyPoints = [];
      const dailyHistSeries = [];
      for (let d = 1; d <= dayCount; d++) {
        const dayLogs = dailyLogsByDay[d] || [];
        const dayLogsSum = dayLogs.reduce((s, l) => s + (Number(l.kwh) || 0), 0);
        const totalForDay = roundTo(applianceDailyBase + monthlyLogDailyShare + dayLogsSum, 2);

        const weekIdx = Math.min(3, Math.floor((d - 1) / 7));
        const histWeekVal = dash.previousMonthWeeklyKwh[weekIdx] || 95;
        const histDayVal = roundTo(histWeekVal / 7.5, 2);

        dailyPoints.push({
          day: d,
          label: `${curMonthLabel} ${d}`,
          totalKwh: totalForDay,
          baseKwh: roundTo(applianceDailyBase + monthlyLogDailyShare, 2),
          loggedExtraKwh: roundTo(dayLogsSum, 2),
          logs: dayLogs
        });
        dailyHistSeries.push(histDayVal);
      }

      // Rolling daily average (over active days when no appliances exist, otherwise full cycle)
      const activeDayValues = applianceDailyBase > 0 || monthlyLogDailyShare > 0
        ? dailyPoints.map((p) => p.totalKwh)
        : dailyPoints.filter((p) => p.totalKwh > 0).map((p) => p.totalKwh);

      const rollingDailyAverage = activeDayValues.length > 0
        ? roundTo(activeDayValues.reduce((s, v) => s + v, 0) / activeDayValues.length, 2)
        : 0;

      // Unusual Usage Detection: > 25% above rolling daily average
      const spikeThreshold = roundTo(rollingDailyAverage * 1.25, 2);
      const unusualUsages = [];
      if (rollingDailyAverage > 0) {
        for (const pt of dailyPoints) {
          if (pt.totalKwh > spikeThreshold) {
            const percentAbove = roundTo(((pt.totalKwh - rollingDailyAverage) / rollingDailyAverage) * 100, 1);
            let reason = `Daily total (${pt.totalKwh.toFixed(1)} kWh) exceeded your ${rollingDailyAverage.toFixed(1)} kWh rolling daily average by ${percentAbove}%.`;
            if (pt.logs.length > 0) {
              const logSummary = pt.logs.map((l) => `"${l.label}" (+${Number(l.kwh).toFixed(1)} kWh)`).join(', ');
              reason = `Spike driven by ${logSummary} on top of your ${pt.baseKwh.toFixed(1)} kWh/day baseline load.`;
            }
            unusualUsages.push({
              label: pt.label,
              date: pt.logs[0] ? pt.logs[0].date : pt.label,
              dayKwh: pt.totalKwh,
              rollingAvg: rollingDailyAverage,
              percentAbove,
              reason
            });
          }
        }
      }

      // Build Timeframe Chart Data
      let trendLabels = [];
      let currentSeries = [];
      let historicalSeries = [];
      let periodComparisonLabel = 'Previous Month Baseline (kWh)';

      if (timeframe === 'weekly') {
        trendLabels = ['Week 1 (1–7)', 'Week 2 (8–14)', 'Week 3 (15–21)', 'Week 4 (22–30)'];
        currentSeries = dash.currentMonthWeeklyKwh;
        historicalSeries = dash.previousMonthWeeklyKwh;
        periodComparisonLabel = 'Previous Month Weekly (kWh)';
      } else if (timeframe === 'monthly') {
        const factors = [0.88, 0.94, 1.06, 1.03, 1.0];
        const prevTotal = dash.previousMonthTotalKwh || 350;
        trendLabels = [];
        currentSeries = [];
        historicalSeries = [];
        for (let offset = 5; offset >= 1; offset--) {
          const mDate = new Date(now.getFullYear(), now.getMonth() - offset, 1);
          trendLabels.push(`${monthNamesShort[mDate.getMonth()]} '${String(mDate.getFullYear()).slice(-2)}`);
          const val = roundTo(prevTotal * factors[5 - offset], 1);
          currentSeries.push(val);
          historicalSeries.push(roundTo(val * 1.06, 1));
        }
        trendLabels.push(`${curMonthLabel} '${String(now.getFullYear()).slice(-2)} (Now)`);
        currentSeries.push(dash.totalMonthlyKwh);
        historicalSeries.push(roundTo(prevTotal * 1.05, 1));
        periodComparisonLabel = 'Seasonal Reference (kWh)';
      } else {
        trendLabels = dailyPoints.map((p) => p.label);
        currentSeries = dailyPoints.map((p) => p.totalKwh);
        historicalSeries = dailyHistSeries;
        periodComparisonLabel = 'Previous Cycle Daily Avg (kWh)';
      }

      // Appliance-wise share breakdown
      const applianceShares = enrichedAppliances.map((app) => ({
        name: app.name,
        category: app.category,
        dailyKwh: app.dailyKwh,
        monthlyKwh: app.monthlyKwh,
        sharePercent: applianceMonthlyTotal > 0 ? roundTo((app.monthlyKwh / applianceMonthlyTotal) * 100, 1) : 0
      }));

      // Peak / Highest Consumption Periods
      let peakPointLabel = 'N/A';
      let peakPointValue = 0;
      currentSeries.forEach((val, idx) => {
        if (val > peakPointValue) {
          peakPointValue = val;
          peakPointLabel = trendLabels[idx];
        }
      });

      const coolingLoad = enrichedAppliances
        .filter((a) => a.category === 'Cooling')
        .reduce((s, a) => s + a.monthlyKwh, 0);
      const heatingLoad = enrichedAppliances
        .filter((a) => a.category === 'Heating')
        .reduce((s, a) => s + a.monthlyKwh, 0);

      let peakWindowTitle = 'Balanced Daily Schedule';
      let peakWindowDesc = 'Add appliances in Usage Tracker to identify peak time-of-day load windows.';
      if (coolingLoad > 0 && coolingLoad >= heatingLoad) {
        peakWindowTitle = 'Afternoon & Late-Evening Cooling Window';
        peakWindowDesc = `Cooling appliances account for ${roundTo(coolingLoad, 1)} kWh/mo (${applianceMonthlyTotal > 0 ? roundTo((coolingLoad / applianceMonthlyTotal) * 100, 1) : 0}% of appliance load), typically peaking between 2 PM – 5 PM and 9 PM – 1 AM.`;
      } else if (heatingLoad > 0) {
        peakWindowTitle = 'Morning Water Heating & Appliance Burst';
        peakWindowDesc = `Heating appliances draw ${roundTo(heatingLoad, 1)} kWh/mo, concentrated in short high-wattage bursts (e.g., 6:30 AM – 9:30 AM geyser/kettle hours).`;
      } else if (enrichedAppliances.length > 0) {
        peakWindowTitle = `${enrichedAppliances[0].category} Load Dominance`;
        peakWindowDesc = `${enrichedAppliances[0].name} leads your appliance schedule at ${enrichedAppliances[0].monthlyKwh.toFixed(1)} kWh/mo.`;
      }

      return {
        timeframe,
        trendLabels,
        currentSeries,
        historicalSeries,
        periodComparisonLabel,
        applianceShares,
        applianceMonthlyTotal: roundTo(applianceMonthlyTotal, 1),
        rollingDailyAverage,
        spikeThreshold,
        peakPeriod: {
          label: peakPointLabel,
          value: roundTo(peakPointValue, 1),
          windowTitle: peakWindowTitle,
          windowDesc: peakWindowDesc
        },
        unusualUsages,
        hasSampleData: dash.hasSampleData
      };
    }
  };

  ns.Formulas = {
    calculateApplianceDailyKwh,
    calculateApplianceMonthlyKwh,
    calculateEstimatedBill,
    calculateDetailedBill,
    DAYS_IN_STANDARD_MONTH
  };
  ns.StorageService = StorageService;
})(window.EcoTrack);

/**
 * EcoTrack - Chart.js Visualization Module
 * ---------------------------------------------------------------------------
 * Renders and updates the interactive Current Month vs. Previous Month
 * electricity consumption comparison chart (Bar & Line modes).
 */

window.EcoTrack = window.EcoTrack || {};

(function (ns) {
  'use strict';

  let comparisonChartInstance = null;
  let analyticsTrendChartInstance = null;
  let analyticsShareChartInstance = null;

  const SHARE_PALETTE = [
    '#10B981', // Emerald
    '#0F172A', // Deep Navy
    '#0EA5E9', // Sky Blue
    '#F59E0B', // Amber
    '#8B5CF6', // Violet
    '#14B8A6', // Teal
    '#64748B', // Slate
    '#EC4899'  // Pink
  ];

  function baseTooltipStyle() {
    return {
      backgroundColor: '#0F172A',
      titleColor: '#F8FAFC',
      bodyColor: '#E2E8F0',
      padding: 10,
      cornerRadius: 10
    };
  }

  /**
   * Renders or updates the monthly comparison chart.
   * @param {string} canvasId
   * @param {'bar'|'line'} chartType
   * @param {number[]} currentWeekly - 4-week array [W1, W2, W3, W4]
   * @param {number[]} previousWeekly - 4-week array [W1, W2, W3, W4]
   */
  function renderMonthlyComparisonChart(canvasId, chartType, currentWeekly, previousWeekly) {
    if (typeof window.Chart === 'undefined') {
      console.warn('[EcoTrack Charts] Chart.js library is not loaded.');
      return;
    }

    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const labels = ['Week 1 (Days 1–7)', 'Week 2 (Days 8–14)', 'Week 3 (Days 15–21)', 'Week 4 (Days 22–30)'];
    const type = chartType === 'line' ? 'line' : 'bar';

    const currentDataset = type === 'bar'
      ? {
          label: 'Current Month (kWh)',
          data: currentWeekly,
          backgroundColor: '#10B981',
          hoverBackgroundColor: '#059669',
          borderRadius: 8,
          borderSkipped: false,
          barPercentage: 0.7,
          categoryPercentage: 0.68
        }
      : {
          label: 'Current Month (kWh)',
          data: currentWeekly,
          borderColor: '#10B981',
          backgroundColor: 'rgba(16, 185, 129, 0.14)',
          borderWidth: 3,
          pointBackgroundColor: '#059669',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 2,
          pointRadius: 5,
          pointHoverRadius: 7,
          fill: true,
          tension: 0.32
        };

    const previousDataset = type === 'bar'
      ? {
          label: 'Previous Month (kWh)',
          data: previousWeekly,
          backgroundColor: '#CBD5E1',
          hoverBackgroundColor: '#94A3B8',
          borderRadius: 8,
          borderSkipped: false,
          barPercentage: 0.7,
          categoryPercentage: 0.68
        }
      : {
          label: 'Previous Month (kWh)',
          data: previousWeekly,
          borderColor: '#64748B',
          backgroundColor: 'rgba(100, 116, 139, 0.06)',
          borderWidth: 2,
          borderDash: [6, 4],
          pointBackgroundColor: '#64748B',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: false,
          tension: 0.32
        };

    if (comparisonChartInstance) {
      comparisonChartInstance.destroy();
      comparisonChartInstance = null;
    }

    comparisonChartInstance = new window.Chart(ctx, {
      type,
      data: {
        labels,
        datasets: [currentDataset, previousDataset]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              boxHeight: 8,
              color: '#334155',
              font: {
                family: 'Inter, system-ui, sans-serif',
                size: 12,
                weight: '600'
              }
            }
          },
          tooltip: {
            backgroundColor: '#0F172A',
            titleColor: '#F8FAFC',
            bodyColor: '#E2E8F0',
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label(context) {
                const value = Number(context.parsed.y || 0).toFixed(1);
                return ` ${context.dataset.label}: ${value} kWh`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: {
              display: false
            },
            ticks: {
              color: '#64748B',
              font: {
                family: 'Inter, system-ui, sans-serif',
                size: 11
              }
            }
          },
          y: {
            beginAtZero: true,
            grid: {
              color: '#F1F5F9'
            },
            ticks: {
              color: '#64748B',
              font: {
                family: 'Inter, system-ui, sans-serif',
                size: 11
              },
              callback(value) {
                return `${value} kWh`;
              }
            }
          }
        }
      }
    });
  }

  /**
   * Renders the Energy Analytics consumption trend chart with historical overlay.
   */
  function renderAnalyticsTrendChart(canvasId, labels, currentSeries, historicalSeries, historicalLabel) {
    if (typeof window.Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (analyticsTrendChartInstance) {
      analyticsTrendChartInstance.destroy();
      analyticsTrendChartInstance = null;
    }

    const showPoints = labels.length <= 15;

    analyticsTrendChartInstance = new window.Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Tracked Usage (kWh)',
            data: currentSeries,
            borderColor: '#10B981',
            backgroundColor: 'rgba(16, 185, 129, 0.14)',
            borderWidth: 2.5,
            pointRadius: showPoints ? 4.5 : 2.5,
            pointHoverRadius: 6,
            pointBackgroundColor: '#059669',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 1.5,
            fill: true,
            tension: 0.28
          },
          {
            label: historicalLabel || 'Historical Baseline (kWh)',
            data: historicalSeries,
            borderColor: '#64748B',
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: showPoints ? 3 : 0,
            pointHoverRadius: 5,
            pointBackgroundColor: '#64748B',
            fill: false,
            tension: 0.28
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              boxHeight: 8,
              color: '#334155',
              font: { family: 'Inter, system-ui, sans-serif', size: 12, weight: '600' }
            }
          },
          tooltip: {
            ...baseTooltipStyle(),
            callbacks: {
              label(context) {
                return ` ${context.dataset.label}: ${Number(context.parsed.y || 0).toFixed(2)} kWh`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: '#64748B',
              maxTicksLimit: 10,
              font: { family: 'Inter, system-ui, sans-serif', size: 11 }
            }
          },
          y: {
            beginAtZero: true,
            grid: { color: '#F1F5F9' },
            ticks: {
              color: '#64748B',
              font: { family: 'Inter, system-ui, sans-serif', size: 11 },
              callback(value) {
                return `${value} kWh`;
              }
            }
          }
        }
      }
    });
  }

  /**
   * Renders the Appliance-Wise Energy Share chart in Doughnut or Bar mode.
   */
  function renderApplianceShareChart(canvasId, chartType, applianceShares) {
    if (typeof window.Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    if (analyticsShareChartInstance) {
      analyticsShareChartInstance.destroy();
      analyticsShareChartInstance = null;
    }

    if (!Array.isArray(applianceShares) || applianceShares.length === 0) {
      return;
    }

    const ctx = canvas.getContext('2d');
    const isBar = chartType === 'bar';
    const labels = applianceShares.map((a) => a.name);
    const values = applianceShares.map((a) => a.monthlyKwh);
    const colors = applianceShares.map((_, idx) => SHARE_PALETTE[idx % SHARE_PALETTE.length]);

    analyticsShareChartInstance = new window.Chart(ctx, {
      type: isBar ? 'bar' : 'doughnut',
      data: {
        labels,
        datasets: [
          {
            label: 'Monthly Usage (kWh)',
            data: values,
            backgroundColor: colors,
            borderColor: isBar ? colors : '#FFFFFF',
            borderWidth: isBar ? 0 : 2,
            borderRadius: isBar ? 6 : 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: isBar ? 'y' : 'x',
        cutout: isBar ? undefined : '62%',
        plugins: {
          legend: {
            display: !isBar,
            position: 'bottom',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              boxHeight: 8,
              padding: 12,
              color: '#334155',
              font: { family: 'Inter, system-ui, sans-serif', size: 11, weight: '500' }
            }
          },
          tooltip: {
            ...baseTooltipStyle(),
            callbacks: {
              label(context) {
                const idx = context.dataIndex;
                const item = applianceShares[idx];
                const kwh = item ? item.monthlyKwh.toFixed(1) : context.parsed;
                const pct = item ? item.sharePercent : 0;
                return ` ${kwh} kWh/mo (${pct}%)`;
              }
            }
          }
        },
        scales: isBar
          ? {
              x: {
                beginAtZero: true,
                grid: { color: '#F1F5F9' },
                ticks: {
                  color: '#64748B',
                  font: { family: 'Inter, system-ui, sans-serif', size: 11 },
                  callback(v) { return `${v} kWh`; }
                }
              },
              y: {
                grid: { display: false },
                ticks: {
                  color: '#334155',
                  font: { family: 'Inter, system-ui, sans-serif', size: 11 }
                }
              }
            }
          : undefined
      }
    });
  }

  ns.Charts = {
    renderMonthlyComparisonChart,
    renderAnalyticsTrendChart,
    renderApplianceShareChart
  };
})(window.EcoTrack);

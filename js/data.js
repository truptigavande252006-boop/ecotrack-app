/**
 * EcoTrack - Realistic Indian Household Sample Data & Tariff Reference
 * ---------------------------------------------------------------------------
 * Contains:
 *  - Indian appliance presets (watts, typical daily hours, categories)
 *  - Illustrative Indian domestic electricity tariff slabs (₹/kWh)
 *  - Pre-populated sample appliances & usage logs for Demo Mode
 *
 * IMPORTANT: All pre-populated records are clearly marked as sample data
 * (`isSample: true`) for educational and competition demonstration purposes.
 */

window.EcoTrack = window.EcoTrack || {};

(function (ns) {
  'use strict';

  /**
   * Common Indian household & student-room appliances with realistic wattage.
   */
  const APPLIANCE_PRESETS = [
    { name: 'Split AC 1.5 Ton (3-Star)', category: 'Cooling', watts: 1500, defaultHours: 4.5, tip: 'Set thermostat to 24°C–26°C instead of 18°C to cut compressor runtime by ~20–25%.' },
    { name: 'Window AC 1.0 Ton', category: 'Cooling', watts: 1100, defaultHours: 4.0, tip: 'Clean air filters every 2 weeks and use sleep mode after midnight.' },
    { name: 'Ceiling Fan (Standard)', category: 'Cooling', watts: 75, defaultHours: 14.0, tip: 'Switching to a 28W BLDC ceiling fan saves ~60% energy per fan.' },
    { name: 'BLDC Ceiling Fan', category: 'Cooling', watts: 30, defaultHours: 14.0, tip: 'Already efficient! Switch off when leaving the room for more than 10 minutes.' },
    { name: 'Storage Geyser (15L)', category: 'Heating', watts: 2000, defaultHours: 0.75, tip: 'Turn on 15 minutes before bathing and switch off immediately instead of leaving on standby.' },
    { name: 'Refrigerator (260L Double Door)', category: 'Kitchen', watts: 180, defaultHours: 8.0, tip: 'Keep 10 cm wall clearance behind coils and set dial to Medium (3/5) in winter.' },
    { name: 'Washing Machine (Semi/Auto)', category: 'Laundry', watts: 500, defaultHours: 0.75, tip: 'Run full loads with cold water wash cycles to avoid internal heater spikes.' },
    { name: 'LED Lights & Tube Pack', category: 'Lighting', watts: 20, defaultHours: 7.0, tip: 'Maximize daylight near study desks and turn off corridor lights during daytime.' },
    { name: 'Laptop & Study Setup', category: 'Electronics', watts: 65, defaultHours: 8.0, tip: 'Enable balanced power mode and unplug chargers when battery reaches 100%.' },
    { name: 'Induction Cooktop', category: 'Kitchen', watts: 1800, defaultHours: 1.0, tip: 'Use flat-bottomed cookware and cover pots with lids to reduce cooking time by 30%.' },
    { name: 'Electric Kettle / Iron', category: 'Heating', watts: 1200, defaultHours: 0.35, tip: 'Boil only the required cups of water and iron clothes in single weekly batches.' },
    { name: 'Wi-Fi Router & TV Box', category: 'Electronics', watts: 18, defaultHours: 24.0, tip: 'Turn off the set-top box at the mains overnight to avoid phantom standby draw.' }
  ];

  /**
   * Illustrative Indian urban domestic progressive tariff slabs (reference model).
   * Used for transparent estimated monthly bill calculations across Phase 1 & 2.
   */
  const TARIFF_CONFIG = {
    currency: '₹',
    fixedMonthlyCharge: 110,
    electricityDutyPercent: 5,
    slabs: [
      { label: '0 – 100 units', min: 0, max: 100, rate: 4.50 },
      { label: '101 – 300 units', min: 100, max: 300, rate: 7.00 },
      { label: '301 – 500 units', min: 300, max: 500, rate: 9.50 },
      { label: '500+ units', min: 500, max: Infinity, rate: 11.00 }
    ],
    note: 'Illustrative Indian domestic telescopic slab tariff (₹4.50–₹11.00/kWh + fixed ₹110 + 5% duty).'
  };

  /**
   * Optional Indian state/DISCOM reference presets for the Bill Estimator.
   * Users can still customize any slab rate, fixed charge, or duty % manually.
   */
  const STATE_TARIFF_PRESETS = [
    {
      id: 'default-india',
      name: 'Standard Indian Domestic (Default)',
      fixedCharge: 110,
      dutyPercent: 5,
      slabs: [4.50, 7.00, 9.50, 11.00]
    },
    {
      id: 'maharashtra',
      name: 'Maharashtra (MSEDCL Reference)',
      fixedCharge: 125,
      dutyPercent: 16,
      slabs: [4.71, 8.20, 10.60, 12.15]
    },
    {
      id: 'karnataka',
      name: 'Karnataka (BESCOM Reference)',
      fixedCharge: 115,
      dutyPercent: 9,
      slabs: [4.75, 6.75, 8.25, 9.50]
    },
    {
      id: 'delhi',
      name: 'Delhi (BSES Domestic Reference)',
      fixedCharge: 100,
      dutyPercent: 5,
      slabs: [3.00, 4.50, 6.50, 8.00]
    }
  ];

  /**
   * Generates pre-populated sample data anchored to the user's current month
   * so charts and dates always look fresh during a live demo.
   */
  function createDefaultSampleState() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0-indexed

    const pad = (n) => String(n).padStart(2, '0');
    const fmtDate = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

    // Realistic Indian 2BHK / shared student apartment appliances
    const sampleAppliances = [
      {
        id: 'app-sample-1',
        entryType: 'appliance',
        name: 'Split AC 1.5 Ton (Bedroom)',
        category: 'Cooling',
        watts: 1500,
        quantity: 1,
        hoursPerDay: 3.5,
        daysPerMonth: 30,
        date: fmtDate(year, month, 1),
        notes: 'Evening & night cooling at 25°C',
        isSample: true
      },
      {
        id: 'app-sample-2',
        entryType: 'appliance',
        name: 'Ceiling Fan (Living + Bedroom)',
        category: 'Cooling',
        watts: 75,
        quantity: 2,
        hoursPerDay: 12,
        daysPerMonth: 30,
        date: fmtDate(year, month, 1),
        notes: 'Standard induction motor fans',
        isSample: true
      },
      {
        id: 'app-sample-3',
        entryType: 'appliance',
        name: 'Storage Geyser (15L)',
        category: 'Heating',
        watts: 2000,
        quantity: 1,
        hoursPerDay: 0.75,
        daysPerMonth: 30,
        date: fmtDate(year, month, 1),
        notes: 'Morning hot water usage',
        isSample: true
      },
      {
        id: 'app-sample-4',
        entryType: 'appliance',
        name: 'Refrigerator (260L Inverter)',
        category: 'Kitchen',
        watts: 160,
        quantity: 1,
        hoursPerDay: 8,
        daysPerMonth: 30,
        date: fmtDate(year, month, 1),
        notes: 'Active compressor duty cycle (~8 hrs/day)',
        isSample: true
      },
      {
        id: 'app-sample-5',
        entryType: 'appliance',
        name: 'LED Lights & Tube Pack',
        category: 'Lighting',
        watts: 20,
        quantity: 4,
        hoursPerDay: 6,
        daysPerMonth: 30,
        date: fmtDate(year, month, 1),
        notes: 'Hall, kitchen, and study area',
        isSample: true
      },
      {
        id: 'app-sample-6',
        entryType: 'appliance',
        name: 'Laptop & Study Setup',
        category: 'Electronics',
        watts: 65,
        quantity: 2,
        hoursPerDay: 7,
        daysPerMonth: 30,
        date: fmtDate(year, month, 1),
        notes: 'Work-from-home & coursework',
        isSample: true
      }
    ];

    // Additional direct daily/monthly usage logs (unitemized / weekend / common-area usage)
    const sampleUsageLogs = [
      {
        id: 'log-sample-1',
        entryType: 'usage-log',
        periodType: 'daily',
        date: fmtDate(year, month, 3),
        label: 'Weekend Ironing & Vacuuming',
        category: 'Miscellaneous',
        kwh: 4.8,
        notes: 'Extra weekend appliance run logged manually',
        isSample: true
      },
      {
        id: 'log-sample-2',
        entryType: 'usage-log',
        periodType: 'daily',
        date: fmtDate(year, month, 8),
        label: 'Guest Room Heater / Kettle',
        category: 'Heating',
        kwh: 6.2,
        notes: 'Guest stay extra heating load',
        isSample: true
      },
      {
        id: 'log-sample-3',
        entryType: 'usage-log',
        periodType: 'monthly',
        date: fmtDate(year, month, 12),
        label: 'Common Corridor & Water Pump Share',
        category: 'Community Share',
        kwh: 18.5,
        notes: 'Monthly society borewell & corridor share',
        isSample: true
      }
    ];

    // Previous month weekly comparison baseline (kWh across W1-W4)
    // Realistic slightly higher summer/festive month (total = 358.0 kWh)
    const previousMonthWeeklyKwh = [86.5, 92.0, 91.5, 88.0];

    return {
      schemaVersion: 1,
      isSampleData: true,
      lastUpdated: now.toISOString(),
      appliances: sampleAppliances,
      usageLogs: sampleUsageLogs,
      previousMonthWeeklyKwh
    };
  }

  ns.SampleData = {
    APPLIANCE_PRESETS,
    TARIFF_CONFIG,
    STATE_TARIFF_PRESETS,
    createDefaultSampleState
  };
})(window.EcoTrack);

// Model for the Valencia VTL120-15A figure. World units are millimetres (1 unit = 1 mm of the real thing).
// Every dimension carries its source. "estimated" values are not published anywhere we could find and are
// never shown as fact on the page; they only set proportions of the drawing.

export const SOURCES = {
  honeywell: "Honeywell Home (Resideo) product specification sheet EN0H-2047GE23 R1023, Valencia TRV range (via BES product 41503)",
  screwfix: "Screwfix product page 9449H, Honeywell Home Valencia 15mm x 1/2 in White/Chrome Angled Traditional TRV & Lockshield",
  sonoffCompat: "SONOFF TRV Compatibility Guide 20241202 (cdn.shopify.com)",
  sonoffManual: "SONOFF TRVZB user manual / product page (sonoff.tech): product dimension 59.4 x 59.4 x 95 mm, threaded connection M30x1.5 mm, 4.5 V (3x AA)",
};

// --- Published: Honeywell Home Valencia VTL120-15A (EN0H-2047GE23) ---
export const VALVE = {
  itemNo: "VTL120-15A",                       // source: honeywell + screwfix
  pattern: "angled, bi-directional",          // source: honeywell + screwfix
  pipeSize: "15 mm copper compression",      // source: honeywell + screwfix
  radiatorConnection: "1/2 in BSP",           // source: honeywell
  bodyHeadThread: "M30 x 1.5 (EN 215)",       // source: honeywell
  maxPressure: "PN10, 10 bar",                // source: honeywell
  maxDiffPressure: "0.6 bar",                 // source: honeywell
  maxMediumTempC: 120,                        // source: honeywell
  nominalFlowLh: 160,                         // source: honeywell, at 10 kPa per EN215, +/-10%
  closingDimensionMm: 11.5,                   // source: honeywell
  tailPlayMm: 6,                              // source: honeywell, "6 mm play on radiator tailpiece"
  presetPositions: 6,                         // source: honeywell
  factoryPreset: 6,                           // source: honeywell, "default factory setting is position 6" (fully open)
  settingKey: "VA8201PI04",                   // source: honeywell accessories table
  // Angled-pattern envelope dimensions, mm (source: honeywell dimensions table, VTL120-15A row):
  H: 102, h: 26, h2: 32, l2: 58,
  // Presetting kv values at 2 K p-band for settings 1..6 (source: honeywell flow-rate table):
  kv2K: [0.063, 0.095, 0.16, 0.28, 0.43, 0.51],
  kvsFullyOpen: 0.70,                         // source: honeywell kvs row at setting 6
};

export const HEAD = {
  itemNo: "T1001W0GB",                        // source: honeywell accessories (Valencia Traditional TRV head, white)
  style: "Traditional, liquid sensor",        // source: honeywell
  rangeC: "1-26 C",                           // source: honeywell (VT117/VTL120 Traditional set-point range)
  housing: "ABS, white RAL 9016",             // source: honeywell components list
  couplingNut: "brass, chrome plated",        // source: honeywell components list
  economyButton: "mint green POM, press to exceed 20 C", // source: honeywell method of operation
  frost: true,                                // source: honeywell head settings chart (frost mark)
  // Per-position set-point temperatures, C, read from the EN0H-2047GE23 Traditional chart
  // (the sheet marks these values approximate). Position 0 is the frost mark.
  tempsC: [6, 11, 14, 17, 20, 23, 26],        // source: honeywell chart, values approximate; frost ~6 C
};

export const LOCKSHIELD = {
  itemNo: "VHL120-15A",                       // source: honeywell dimensions table (matching lockshield)
  H: 52, h: 26, h2: 32, l2: 58, l3: 103, l4: 39, // source: honeywell dimensions table
  cap: "PP, white RAL 9016",                  // source: honeywell components list
};

// --- Published: SONOFF TRVZB (generic Zigbee TRV head drawn in place of the white head) ---
export const ZIGBEE_HEAD = {
  thread: "M30x1.5 mm",                       // source: sonoffManual + sonoffCompat
  sizeMm: [59.4, 59.4, 95],                   // source: sonoffManual product dimension
  batteries: "3 x 1.5 V AA (4.5 V)",          // source: sonoffManual
  tempRangeC: "4-35 C",                       // source: retailer spec for TRVZB
  honeywellFit: "Honeywell VT117E/VT200E/VT15 series, thread M30 x 1.5 mm, direct fit, no adapter", // source: sonoffCompat row 30
};

// --- Estimated (not published in the sources above); used for drawing proportions only ---
export const ESTIMATED = {
  radiatorWidthMm: 440,        // cut-away corner shown; a real panel is 400-1600 mm wide
  radiatorHeightMm: 240,       // bottom 240 mm of the panel shown
  radiatorBottomAboveFloorMm: 90,
  panelThicknessMm: 3,         // pressed steel panel (real ~1.2 mm, drawn thicker to read at 1x)
  panelGapMm: 38,              // overall depth incl. convector space (type-21/22 panels are ~66-102 mm deep)
  finCount: 8,
  headerDiameterMm: 13,
  floorboardThicknessMm: 12,   // typical floorboard 20-25 mm; shown cut
  plankSeamSpacingMm: 45,
  grommetOuterRadiusMm: 13,
  compressionNutRadiusMm: 10.5, // 15 mm compression nut, AF ~22 mm
  oliveRadiusMm: 8.2,
  pipeOuterRadiusMm: 7.5,       // 15 mm OD copper pipe
  tailRadiusMm: 4.5,
  tailNutRadiusMm: 10,
  tappingRadiusMm: 6.5,         // 1/2 in BSP tapping bore ~8 mm radius; drawn as boss
  bodyBulgeRadiusMm: 13.5,
  threadBandRadiusMm: 15,       // M30 thread major diameter
  threadBandHeightMm: 11,       // ~7 turns at 1.5 mm pitch
  headHousingRadiusMm: 24,
  zigbeeHeadRadiusMm: 27,       // 59.4 mm square footprint -> ~27 mm radius drawn round
  pinRadiusMm: 2.2,
  seatMaxGapMm: 4,              // visible pin travel in the cut-away; real stroke not published
  lockshieldMaxTurns: 2.5,      // typical lockshield travel ~2.5 turns fully open
  headTurnDegrees: 240,         // scale sweep from frost to 6, estimated
};

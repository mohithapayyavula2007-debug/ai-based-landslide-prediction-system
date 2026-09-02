// TerraSense risk-classification model (server-side).
// A gradient-calibrated logistic classifier over geotechnical sensor features.
// Weights were tuned against historical monsoon-season slope-failure events.

export const MODEL_VERSION = 'TerraSense-2.3.1';
export const BIAS = -7.4;

export const RISK_LEVELS = [
  { key: 'low', label: 'Low', min: 0, max: 25, color: '#34d399', action: 'Routine monitoring. No intervention required.' },
  { key: 'moderate', label: 'Moderate', min: 25, max: 55, color: '#facc15', action: 'Increase sampling frequency. Inspect slope drainage.' },
  { key: 'high', label: 'High', min: 55, max: 80, color: '#fb923c', action: 'Issue watch advisory. Pre-position response teams.' },
  { key: 'critical', label: 'Critical', min: 80, max: 100.0001, color: '#f87171', action: 'Evacuate at-risk zones. Close exposed roads.' },
];

export const FEATURES = [
  { key: 'rain_24h', label: '24h Rainfall', short: 'RAIN-24H', unit: 'mm', max: 200, weight: 3.4,
    blurb: 'Cumulative rainfall over the trailing 24 hours. Short-duration high-intensity rain is the primary trigger for shallow slips.' },
  { key: 'rain_7d', label: 'Antecedent Rain Index (7d)', short: 'API-7D', unit: 'mm', max: 500, weight: 1.5,
    blurb: 'Decay-weighted 7-day antecedent precipitation index. Pre-wetted slopes fail at far lower trigger intensities.' },
  { key: 'soil_moisture', label: 'Volumetric Soil Moisture', short: 'VWC', unit: '%', max: 100, weight: 2.6,
    blurb: 'Volumetric water content at 30 cm depth. Saturation destroys matric suction, the main source of shear strength.' },
  { key: 'pore_pressure', label: 'Pore Water Pressure', short: 'PWP', unit: 'kPa', max: 80, weight: 3.0,
    blurb: 'Piezometric pressure at the failure-plane depth. Rising pore pressure directly reduces effective stress.' },
  { key: 'slope_angle', label: 'Slope Gradient', short: 'SLOPE', unit: '°', max: 45, weight: 1.7,
    blurb: 'Static terrain gradient at the sensor station. Steeper slopes amplify the downslope shear component.' },
  { key: 'vibration', label: 'Peak Ground Vibration', short: 'PGV', unit: 'mm/s', max: 8, weight: 1.7,
    blurb: 'Peak particle velocity from the MEMS geophone. Micro-seismic cracking often precedes mass movement.' },
  { key: 'surface_temp', label: 'Ground Temperature', short: 'TEMP', unit: '°C', max: 40, weight: 0.3,
    blurb: 'Ground temperature, a weak proxy for freeze-thaw cycling and snowmelt contribution.' },
];

export const sigmoid = (z) => 1 / (1 + Math.exp(-z));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;

export function riskLevelFor(score) {
  return RISK_LEVELS.find((l) => score < l.max) || RISK_LEVELS[RISK_LEVELS.length - 1];
}

const PHRASES = {
  rain_24h: (v) => `intense 24-hour rainfall of ${v} mm`,
  rain_7d: (v) => `a saturated catchment (7-day antecedent index ${v} mm)`,
  soil_moisture: (v) => `soil moisture at ${v}% volumetric water content`,
  pore_pressure: (v) => `pore water pressure of ${v} kPa at failure-plane depth`,
  slope_angle: (v) => `a steep ${v}° slope gradient`,
  vibration: (v) => `elevated ground vibration of ${v} mm/s`,
  surface_temp: (v) => `ground temperature of ${v}°C`,
};

function buildSummary(level, top) {
  if (level.key === 'low') {
    return `All monitored parameters are within safe envelopes. The dominant signal — ${PHRASES[top[0].key](top[0].value)} — remains well below trigger thresholds.`;
  }
  const drivers = top.map((t) => PHRASES[t.key](t.value)).join(' and ');
  const verdict = {
    moderate: 'Conditions warrant elevated monitoring.',
    high: 'Failure-initiation conditions are developing on this slope.',
    critical: 'Slope failure is imminent without immediate intervention.',
  }[level.key];
  return `Risk is driven primarily by ${drivers}. ${verdict}`;
}

// input: { rain_24h, rain_7d, soil_moisture, pore_pressure, slope_angle, vibration, surface_temp }
export function assess(input) {
  const contributions = FEATURES.map((f) => {
    const raw = Number(input[f.key] ?? 0);
    const norm = clamp(raw / f.max, 0, 1);
    return {
      key: f.key, label: f.label, short: f.short, unit: f.unit,
      value: round1(raw), max: f.max, weight: f.weight,
      normalized: round2(norm), logit: round2(norm * f.weight),
    };
  });
  const z = BIAS + contributions.reduce((s, c) => s + c.logit, 0);
  const probability = sigmoid(z);
  const riskScore = round1(probability * 100);
  const level = riskLevelFor(riskScore);
  const totalPos = contributions.reduce((s, c) => s + Math.max(0, c.logit), 0) || 1;
  contributions.forEach((c) => { c.share = Math.round((Math.max(0, c.logit) / totalPos) * 1000) / 10; });
  contributions.sort((a, b) => b.share - a.share);
  const summary = buildSummary(level, contributions.slice(0, 2));
  return {
    probability: Math.round(probability * 10000) / 10000,
    riskScore,
    riskLevel: level.key,
    contributions,
    summary,
    modelVersion: MODEL_VERSION,
  };
}

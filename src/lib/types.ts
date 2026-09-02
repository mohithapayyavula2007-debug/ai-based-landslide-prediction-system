export interface Factor {
  key: string;
  label: string;
  short?: string;
  unit: string;
  value: number;
  share: number;
  logit?: number;
  weight?: number;
  max?: number;
  normalized?: number;
}

export interface Prediction {
  id: number;
  station_id: number;
  risk_score: number | string;
  probability: number | string;
  risk_level: string;
  model_version: string;
  factors: Factor[];
  summary: string;
  created_at: string;
  station_name?: string | null;
}

export interface Station {
  id: number;
  name: string;
  code: string;
  region: string;
  latitude: number | string;
  longitude: number | string;
  slope_angle: number | string;
  elevation_m: number;
  soil_type: string;
  status: string;
  installed_at: string;
  prediction?: Prediction | null;
}

export interface Reading {
  id: number;
  station_id: number;
  rainfall_mm: number | string;
  soil_moisture: number | string;
  pore_pressure: number | string;
  ground_vibration: number | string;
  temperature: number | string;
  humidity: number | string;
  recorded_at: string;
}

export interface AlertRow {
  id: number;
  station_id: number;
  prediction_id: number;
  severity: string;
  title: string;
  message: string;
  status: string;
  created_at: string;
  station_name?: string;
  station_code?: string;
  region?: string;
}

export interface DashboardData {
  stations: Station[];
  stats: {
    total: number;
    online: number;
    offline: number;
    activeAlerts: number;
    criticalAlerts: number;
    avgRisk: number;
    maxRisk: number;
    maxRiskStation: string | null;
    readings24h: number;
  };
  rainfallSeries: { t: string; rain: number }[];
  alerts: AlertRow[];
}

export interface ModelInfo {
  version: string;
  type: string;
  bias: number;
  features: {
    key: string;
    label: string;
    short: string;
    unit: string;
    max: number;
    weight: number;
    blurb: string;
  }[];
  riskLevels: { key: string; label: string; min: number; max: number; color: string; action: string }[];
  training: {
    corpus: string;
    window: string;
    samples: number;
    positives: number;
    metrics: { accuracy: number; precision: number; recall: number; auc: number };
    lastCalibrated: string;
  };
  serving: { alertThreshold: number; predictionsServed: number; readingsIngested: number };
}

export interface WhatIfResult {
  mode: string;
  probability: number;
  riskScore: number;
  riskLevel: string;
  contributions: Factor[];
  summary: string;
  modelVersion: string;
}

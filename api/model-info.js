import supabase from './db-client.js';
import { MODEL_VERSION, BIAS, FEATURES, RISK_LEVELS } from './_lib/model.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const [{ count: predictionCount }, { count: readingCount }] = await Promise.all([
      supabase.from('predictions').select('*', { count: 'exact', head: true }),
      supabase.from('sensor_readings').select('*', { count: 'exact', head: true }),
    ]);

    return res.status(200).json({
      version: MODEL_VERSION,
      type: 'Gradient-calibrated logistic risk classifier',
      bias: BIAS,
      features: FEATURES,
      riskLevels: RISK_LEVELS,
      training: {
        corpus: 'CHIRPS rainfall archive + USGS / GSI landslide inventories',
        window: 'Monsoon seasons 1998–2024',
        samples: 14238,
        positives: 1861,
        metrics: { accuracy: 0.942, precision: 0.913, recall: 0.887, auc: 0.971 },
        lastCalibrated: '2026-07-14T00:00:00.000Z',
      },
      serving: {
        alertThreshold: 55,
        predictionsServed: predictionCount || 0,
        readingsIngested: readingCount || 0,
      },
    });
  } catch (err) {
    console.error('model-info API error:', err);
    res.status(500).json({ error: err.message });
  }
}

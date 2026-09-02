import supabase from './db-client.js';
import { assess, FEATURES } from './_lib/model.js';
import { runPrediction } from './_lib/pipeline.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { station_id, features } = req.body || {};

    // Mode 1: run inference for a live station (persists prediction + alerts).
    if (station_id) {
      const { data: station, error } = await supabase
        .from('stations')
        .select('*')
        .eq('id', station_id)
        .single();
      if (error || !station) return res.status(404).json({ error: 'Station not found' });
      const out = await runPrediction(supabase, station);
      return res.status(201).json({ mode: 'station', station, ...out });
    }

    // Mode 2: what-if sandbox — score an ad-hoc feature vector, no persistence.
    if (features && typeof features === 'object') {
      const clean = {};
      FEATURES.forEach((f) => {
        const v = Number(features[f.key]);
        clean[f.key] = Number.isFinite(v) ? Math.max(0, v) : 0;
      });
      return res.status(200).json({ mode: 'what-if', ...assess(clean) });
    }

    return res.status(400).json({ error: 'Provide station_id or a features object' });
  } catch (err) {
    console.error('predict API error:', err);
    res.status(500).json({ error: err.message });
  }
}

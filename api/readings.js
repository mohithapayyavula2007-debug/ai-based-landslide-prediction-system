import supabase from './db-client.js';
import { runPrediction } from './_lib/pipeline.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const stationId = req.query.station_id;
      const hours = Math.min(192, Number(req.query.hours) || 48);
      let q = supabase
        .from('sensor_readings')
        .select('*')
        .gte('recorded_at', new Date(Date.now() - hours * 3600 * 1000).toISOString())
        .order('recorded_at', { ascending: true })
        .limit(600);
      if (stationId) q = q.eq('station_id', stationId);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.station_id) return res.status(400).json({ error: 'station_id is required' });
      const { data: station, error: se } = await supabase
        .from('stations')
        .select('*')
        .eq('id', b.station_id)
        .single();
      if (se || !station) return res.status(404).json({ error: 'Station not found' });

      const { data: reading, error } = await supabase
        .from('sensor_readings')
        .insert({
          station_id: station.id,
          rainfall_mm: Number(b.rainfall_mm) || 0,
          soil_moisture: Number(b.soil_moisture) || 0,
          pore_pressure: Number(b.pore_pressure) || 0,
          ground_vibration: Number(b.ground_vibration) || 0,
          temperature: Number(b.temperature) || 0,
          humidity: Number(b.humidity) || 0,
          recorded_at: b.recorded_at || new Date().toISOString(),
        })
        .select()
        .single();
      if (error) throw error;

      // Every ingested reading flows through the inference pipeline.
      const out = await runPrediction(supabase, station);
      return res.status(201).json({ reading, prediction: out.prediction, alert: out.alert });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('readings API error:', err);
    res.status(500).json({ error: err.message });
  }
}

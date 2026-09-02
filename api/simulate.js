import supabase from './db-client.js';
import { runPrediction } from './_lib/pipeline.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r1 = (v) => Math.round(v * 10) / 10;
const rand = () => Math.random();

// Generate the next plausible sensor reading for a station using rainfall
// persistence (storms cluster in time) and moisture/pore-pressure coupling.
function nextReading(station, history) {
  const last = history[0] || null;
  const recentRain = history.length
    ? history.reduce((s, r) => s + Number(r.rainfall_mm || 0), 0) / history.length
    : 0;

  let rain;
  if (recentRain >= 4) rain = rand() < 0.9 ? 1.5 + rand() * rand() * 14 : 0;
  else if (recentRain >= 1) rain = rand() < 0.55 ? rand() * 6 : 0;
  else rain = rand() < 0.18 ? rand() * 4 : 0;
  rain = r1(rain);

  const slope = Number(station.slope_angle) || 30;
  const prevMoist = last ? Number(last.soil_moisture) : 30 + slope * 0.4;
  const drainage = 0.4 + slope / 60;
  const moisture = clamp(prevMoist + rain * 0.8 - drainage, 12, 92);

  const prevPore = last ? Number(last.pore_pressure) : moisture * 0.5;
  const pore = clamp(prevPore + (moisture * 0.62 - prevPore) * 0.35 + rain * 0.12, 5, 70);

  let vib = 0.25 + rand() * 0.5;
  if (rain > 6) vib += rand() * 1.4;
  if (moisture > 68) vib += rand() * 0.7;
  vib = clamp(vib, 0.1, 8.5);

  const prevTemp = last ? Number(last.temperature) : 15;
  const temp = clamp(prevTemp + (rand() - 0.52) * 0.7, 2, 32);

  const prevHum = last ? Number(last.humidity) : 65;
  const humidity = clamp(prevHum + (rain > 0.5 ? rain * 0.9 : (60 - prevHum) * 0.18) + rand() * 3, 35, 99);

  return {
    station_id: station.id,
    rainfall_mm: rain,
    soil_moisture: r1(moisture),
    pore_pressure: r1(pore),
    ground_vibration: Math.round(vib * 100) / 100,
    temperature: r1(temp),
    humidity: r1(humidity),
    recorded_at: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { data: stations, error } = await supabase
      .from('stations')
      .select('*')
      .eq('status', 'online');
    if (error) throw error;

    let alertsCreated = 0;
    let readingsCreated = 0;
    const results = [];

    for (const station of stations || []) {
      const { data: hist } = await supabase
        .from('sensor_readings')
        .select('*')
        .eq('station_id', station.id)
        .order('recorded_at', { ascending: false })
        .limit(6);

      const reading = nextReading(station, hist || []);
      const { error: ie } = await supabase.from('sensor_readings').insert(reading);
      if (ie) throw ie;
      readingsCreated += 1;

      const out = await runPrediction(supabase, station);
      if (out.alert) alertsCreated += 1;
      results.push({
        station_id: station.id,
        station_name: station.name,
        risk_score: Number(out.prediction.risk_score),
        risk_level: out.prediction.risk_level,
        alert_created: !!out.alert,
      });
    }

    return res.status(200).json({
      processed: (stations || []).length,
      readingsCreated,
      alertsCreated,
      results,
      simulatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('simulate API error:', err);
    res.status(500).json({ error: err.message });
  }
}

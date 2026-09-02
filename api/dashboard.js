import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const [stationsRes, predsRes, alertsRes, readingsRes] = await Promise.all([
      supabase.from('stations').select('*').order('id', { ascending: true }),
      supabase.from('predictions').select('*').order('created_at', { ascending: false }).limit(400),
      supabase.from('alerts').select('*').order('created_at', { ascending: false }).limit(40),
      supabase
        .from('sensor_readings')
        .select('station_id, rainfall_mm, recorded_at')
        .gte('recorded_at', new Date(Date.now() - 26 * 3600 * 1000).toISOString())
        .order('recorded_at', { ascending: true })
        .limit(4000),
    ]);
    if (stationsRes.error) throw stationsRes.error;
    if (predsRes.error) throw predsRes.error;
    if (alertsRes.error) throw alertsRes.error;
    if (readingsRes.error) throw readingsRes.error;

    const stations = stationsRes.data || [];
    const predictions = predsRes.data || [];
    const alerts = alertsRes.data || [];
    const readings = readingsRes.data || [];

    const latestByStation = {};
    predictions.forEach((p) => {
      if (!latestByStation[p.station_id]) latestByStation[p.station_id] = p;
    });

    const names = {};
    stations.forEach((s) => { names[s.id] = s; });

    const scored = stations
      .map((s) => ({ ...s, prediction: latestByStation[s.id] || null }))
      .sort((a, b) => Number(b.prediction?.risk_score || -1) - Number(a.prediction?.risk_score || -1));

    const activeAlerts = alerts.filter((a) => a.status === 'active');
    const scores = stations
      .map((s) => latestByStation[s.id])
      .filter(Boolean)
      .map((p) => Number(p.risk_score));
    const avgRisk = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
    const maxStation = scored.find((s) => s.prediction);

    // Network-wide rainfall grouped by UTC hour bucket.
    const buckets = {};
    readings.forEach((r) => {
      const b = new Date(r.recorded_at).toISOString().slice(0, 13) + ':00:00.000Z';
      buckets[b] = (buckets[b] || 0) + Number(r.rainfall_mm || 0);
    });
    const rainfallSeries = Object.entries(buckets)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-18)
      .map(([t, rain]) => ({ t, rain: Math.round(rain * 10) / 10 }));

    return res.status(200).json({
      stations: scored,
      stats: {
        total: stations.length,
        online: stations.filter((s) => s.status === 'online').length,
        offline: stations.filter((s) => s.status !== 'online').length,
        activeAlerts: activeAlerts.length,
        criticalAlerts: activeAlerts.filter((a) => a.severity === 'critical').length,
        avgRisk,
        maxRisk: maxStation?.prediction ? Number(maxStation.prediction.risk_score) : 0,
        maxRiskStation: maxStation?.name || null,
        readings24h: readings.length,
      },
      rainfallSeries,
      alerts: alerts.slice(0, 8).map((a) => ({
        ...a,
        station_name: names[a.station_id]?.name || 'Unknown station',
      })),
    });
  } catch (err) {
    console.error('dashboard API error:', err);
    res.status(500).json({ error: err.message });
  }
}

import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const stationId = req.query.station_id;
    let q = supabase
      .from('predictions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(stationId ? 80 : 40);
    if (stationId) q = q.eq('station_id', stationId);
    const { data, error } = await q;
    if (error) throw error;

    const { data: stations } = await supabase.from('stations').select('id, name, code');
    const names = {};
    (stations || []).forEach((s) => { names[s.id] = s; });
    const enriched = (data || []).map((p) => ({
      ...p,
      station_name: names[p.station_id]?.name || null,
      station_code: names[p.station_id]?.code || null,
    }));
    return res.status(200).json(enriched);
  } catch (err) {
    console.error('predictions API error:', err);
    res.status(500).json({ error: err.message });
  }
}

import supabase from './db-client.js';

const STATUS = ['active', 'acknowledged', 'resolved'];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('alerts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(120);
      if (error) throw error;
      const { data: stations } = await supabase.from('stations').select('id, name, code, region');
      const names = {};
      (stations || []).forEach((s) => { names[s.id] = s; });
      const enriched = (data || []).map((a) => ({
        ...a,
        station_name: names[a.station_id]?.name || 'Unknown station',
        station_code: names[a.station_id]?.code || '—',
        region: names[a.station_id]?.region || '',
      }));
      return res.status(200).json(enriched);
    }

    if (req.method === 'PUT') {
      const { id, status } = req.body || {};
      if (!id || !STATUS.includes(status)) {
        return res.status(400).json({ error: 'id and a valid status are required' });
      }
      const { data, error } = await supabase
        .from('alerts')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { error } = await supabase.from('alerts').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('alerts API error:', err);
    res.status(500).json({ error: err.message });
  }
}

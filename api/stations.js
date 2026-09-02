import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { id } = req.query;
      if (id) {
        const { data, error } = await supabase.from('stations').select('*').eq('id', id).single();
        if (error) throw error;
        return res.status(200).json(data);
      }
      const { data, error } = await supabase.from('stations').select('*').order('id', { ascending: true });
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.name || !b.code || !b.region || b.slope_angle === undefined) {
        return res.status(400).json({ error: 'name, code, region and slope_angle are required' });
      }
      const { data, error } = await supabase
        .from('stations')
        .insert({
          name: b.name,
          code: b.code,
          region: b.region,
          latitude: Number(b.latitude) || 0,
          longitude: Number(b.longitude) || 0,
          slope_angle: Number(b.slope_angle),
          elevation_m: Number(b.elevation_m) || 0,
          soil_type: b.soil_type || 'Colluvium',
          status: b.status || 'online',
          installed_at: b.installed_at || new Date().toISOString(),
        })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const b = req.body || {};
      if (!b.id) return res.status(400).json({ error: 'id is required' });
      const patch = {};
      ['name', 'code', 'region', 'soil_type', 'status'].forEach((k) => {
        if (b[k] !== undefined) patch[k] = b[k];
      });
      ['latitude', 'longitude', 'slope_angle', 'elevation_m'].forEach((k) => {
        if (b[k] !== undefined) patch[k] = Number(b[k]);
      });
      const { data, error } = await supabase.from('stations').update(patch).eq('id', b.id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      await supabase.from('alerts').delete().eq('station_id', id);
      await supabase.from('predictions').delete().eq('station_id', id);
      await supabase.from('sensor_readings').delete().eq('station_id', id);
      const { error } = await supabase.from('stations').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('stations API error:', err);
    res.status(500).json({ error: err.message });
  }
}

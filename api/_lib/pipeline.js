import { assess } from './model.js';

const round1 = (v) => Math.round(v * 10) / 10;

// Build the model feature vector for a station from its stored sensor readings.
export async function collectFeatures(supabase, station) {
  const since = new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from('sensor_readings')
    .select('*')
    .eq('station_id', station.id)
    .gte('recorded_at', since)
    .order('recorded_at', { ascending: false })
    .limit(400);
  if (error) throw error;
  const readings = data || [];
  if (!readings.length) throw new Error('No sensor readings available for this station yet');

  const latest = readings[0];
  const tLatest = new Date(latest.recorded_at).getTime();
  const inWindow = (hours) =>
    readings.filter((r) => tLatest - new Date(r.recorded_at).getTime() <= hours * 3600 * 1000);

  const last24 = inWindow(24);
  const rain24 = last24.reduce((s, r) => s + Number(r.rainfall_mm || 0), 0);

  const last7d = inWindow(24 * 7);
  const oldest = new Date(last7d[last7d.length - 1].recorded_at).getTime();
  const observedHours = Math.max(1, (tLatest - oldest) / 3600000);
  let rain7d;
  if (observedHours >= 24 * 6.5) {
    rain7d = last7d.reduce((s, r) => s + Number(r.rainfall_mm || 0), 0);
  } else {
    // Short history: extrapolate an antecedent index from the observed daily
    // rate with an exponential decay (k = 0.72 approximates soil drainage).
    const dailyRate = rain24 * (24 / Math.min(observedHours, 24));
    rain7d = rain24 + dailyRate * 6 * 0.72;
  }

  return {
    rain_24h: round1(rain24),
    rain_7d: round1(rain7d),
    soil_moisture: Number(latest.soil_moisture),
    pore_pressure: Number(latest.pore_pressure),
    slope_angle: Number(station.slope_angle),
    vibration: Number(latest.ground_vibration),
    surface_temp: Number(latest.temperature),
  };
}

// Run the classifier for a station, persist the prediction and raise an alert
// when the assessed risk is HIGH or CRITICAL (deduped against active alerts).
export async function runPrediction(supabase, station) {
  const features = await collectFeatures(supabase, station);
  const result = assess(features);

  const { data: prediction, error } = await supabase
    .from('predictions')
    .insert({
      station_id: station.id,
      risk_score: result.riskScore,
      probability: result.probability,
      risk_level: result.riskLevel,
      model_version: result.modelVersion,
      factors: result.contributions,
      summary: result.summary,
    })
    .select()
    .single();
  if (error) throw error;

  let alert = null;
  if (result.riskScore >= 55) {
    const severity = result.riskScore >= 80 ? 'critical' : 'high';
    const { data: existing } = await supabase
      .from('alerts')
      .select('id, severity')
      .eq('station_id', station.id)
      .eq('status', 'active');
    const alreadyActive = (existing || []).some((a) => a.severity === severity);
    if (!alreadyActive) {
      const { data: a, error: ae } = await supabase
        .from('alerts')
        .insert({
          station_id: station.id,
          prediction_id: prediction.id,
          severity,
          title: `${severity === 'critical' ? 'Critical' : 'High'} landslide risk — ${station.name}`,
          message: result.summary,
          status: 'active',
        })
        .select()
        .single();
      if (!ae) alert = a;
    }
  }
  return { features, prediction, alert, assessment: result };
}

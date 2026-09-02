import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Pencil, Trash2, X, MapPin, ChevronRight, Loader2, RadioTower } from 'lucide-react';
import { api } from '../lib/api';
import type { Station } from '../lib/types';
import { STATUS_COLORS } from '../lib/format';

const SOILS = ['Weathered gneiss', 'Laterite', 'Colluvium', 'Red loam', 'Shale-derived clay', 'Micaceous silt', 'Sandy alluvium', 'Volcanic ash'];

const EMPTY = { name: '', code: '', region: '', latitude: '', longitude: '', slope_angle: '', elevation_m: '', soil_type: 'Colluvium', status: 'online' };

type FormState = typeof EMPTY;

export default function Stations() {
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ open: boolean; editing: Station | null }>({ open: false, editing: null });
  const [form, setForm] = useState<FormState>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setStations(await api<Station[]>('/stations'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setModal({ open: true, editing: null });
    setForm(EMPTY);
    setFieldErrors({});
  };

  const openEdit = (s: Station) => {
    setModal({ open: true, editing: s });
    setForm({
      name: s.name, code: s.code, region: s.region,
      latitude: String(s.latitude), longitude: String(s.longitude),
      slope_angle: String(s.slope_angle), elevation_m: String(s.elevation_m),
      soil_type: s.soil_type, status: s.status,
    });
    setFieldErrors({});
  };

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.code.trim()) errs.code = 'Station code is required';
    if (!form.region.trim()) errs.region = 'Region is required';
    const slope = Number(form.slope_angle);
    if (form.slope_angle === '' || !Number.isFinite(slope) || slope < 0 || slope > 60) errs.slope_angle = 'Slope must be 0\u201360\u00b0';
    const lat = Number(form.latitude);
    if (form.latitude !== '' && (!Number.isFinite(lat) || lat < -90 || lat > 90)) errs.latitude = 'Latitude must be \u00b190';
    const lon = Number(form.longitude);
    if (form.longitude !== '' && (!Number.isFinite(lon) || lon < -180 || lon > 180)) errs.longitude = 'Longitude must be \u00b1180';
    const elev = Number(form.elevation_m);
    if (form.elevation_m !== '' && (!Number.isFinite(elev) || elev < 0 || elev > 9000)) errs.elevation_m = 'Elevation must be 0\u20139000 m';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(), code: form.code.trim(), region: form.region.trim(),
        latitude: form.latitude === '' ? 0 : Number(form.latitude),
        longitude: form.longitude === '' ? 0 : Number(form.longitude),
        slope_angle: Number(form.slope_angle),
        elevation_m: form.elevation_m === '' ? 0 : Number(form.elevation_m),
        soil_type: form.soil_type, status: form.status,
      };
      if (modal.editing) {
        await api('/stations', { method: 'PUT', body: JSON.stringify({ id: modal.editing.id, ...payload }) });
      } else {
        await api('/stations', { method: 'POST', body: JSON.stringify(payload) });
      }
      setModal({ open: false, editing: null });
      await load();
    } catch (err) {
      setFieldErrors({ form: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: Station) => {
    if (!window.confirm(`Decommission ${s.name}? All readings, predictions and alerts for this station will be deleted.`)) return;
    setDeleting(s.id);
    try {
      await api('/stations', { method: 'DELETE', body: JSON.stringify({ id: s.id }) });
      await load();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setDeleting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
      </div>
    );
  }

  const field = (key: keyof FormState, label: string, placeholder: string, type = 'text') => (
    <div>
      <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-faint">{label}</label>
      <input
        type={type}
        value={form[key]}
        onChange={set(key)}
        placeholder={placeholder}
        className={`w-full rounded-xl border bg-abyss/70 px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-emerald-400/50 ${fieldErrors[key] ? 'border-red-400/60' : 'border-line'}`}
      />
      {fieldErrors[key] && <p className="mt-1 text-xs text-red-400">{fieldErrors[key]}</p>}
    </div>
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monitoring Stations</h1>
          <p className="mt-1 text-sm text-mist">IoT telemetry stations deployed across landslide-prone slopes.</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-emerald-950 hover:bg-emerald-300">
          <Plus className="h-4 w-4" /> Add station
        </button>
      </div>

      {error && (
        <div className="panel mb-6 border-red-400/30 p-4 text-sm text-red-300">{error}
          <button onClick={load} className="ml-3 underline">Retry</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stations.map((s, i) => (
          <motion.div
            key={s.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="panel group p-5 transition-colors hover:border-emerald-400/30"
          >
            <div className="flex items-start justify-between">
              <span className="rounded-lg border border-line bg-abyss/60 px-2.5 py-1 font-mono text-[10px] tracking-widest text-cyan-300">{s.code}</span>
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider" style={{ color: STATUS_COLORS[s.status] || '#93aca1' }}>
                <span className={`h-1.5 w-1.5 rounded-full ${s.status === 'online' ? 'animate-pulse' : ''}`} style={{ background: STATUS_COLORS[s.status] || '#93aca1' }} />
                {s.status}
              </span>
            </div>
            <h3 className="mt-3 text-lg font-semibold">{s.name}</h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-faint">
              <MapPin className="h-3 w-3" /> {s.region}
            </p>
            <div className="mt-1 font-mono text-[10px] text-faint">
              {Number(s.latitude).toFixed(3)}\u00b0N \u00b7 {Number(s.longitude).toFixed(3)}\u00b0E
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-line bg-abyss/50 px-2.5 py-1 font-mono text-[10px] text-mist">{Number(s.slope_angle)}\u00b0 slope</span>
              <span className="rounded-full border border-line bg-abyss/50 px-2.5 py-1 font-mono text-[10px] text-mist">{s.elevation_m} m</span>
              <span className="rounded-full border border-line bg-abyss/50 px-2.5 py-1 font-mono text-[10px] text-mist">{s.soil_type}</span>
            </div>
            <div className="mt-5 flex items-center gap-2 border-t border-line pt-4">
              <Link to={`/stations/${s.id}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-400/20">
                Open <ChevronRight className="h-3.5 w-3.5" />
              </Link>
              <button onClick={() => openEdit(s)} className="rounded-lg border border-line p-2 text-mist transition-colors hover:border-cyan-400/40 hover:text-cyan-300" aria-label="Edit">
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => remove(s)} disabled={deleting === s.id} className="rounded-lg border border-line p-2 text-mist transition-colors hover:border-red-400/40 hover:text-red-300 disabled:opacity-40" aria-label="Delete">
                {deleting === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {stations.length === 0 && !error && (
        <div className="panel flex flex-col items-center gap-3 py-16 text-center">
          <RadioTower className="h-8 w-8 text-faint" />
          <p className="text-sm text-mist">No stations yet. Deploy your first monitoring station to begin inference.</p>
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {modal.open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setModal({ open: false, editing: null })}>
            <motion.form
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={submit}
              className="panel max-h-[90vh] w-full max-w-xl overflow-y-auto p-6"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-semibold">{modal.editing ? `Edit ${modal.editing.name}` : 'Deploy new station'}</h2>
                <button type="button" onClick={() => setModal({ open: false, editing: null })} className="rounded-lg border border-line p-1.5 text-mist hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {field('name', 'Station name', 'e.g. Alaknanda Cut')}
                {field('code', 'Station code', 'e.g. STM-07')}
                {field('region', 'Region', 'e.g. Chamoli, Uttarakhand')}
                {field('slope_angle', 'Slope angle (\u00b0)', '0\u201360', 'number')}
                {field('latitude', 'Latitude', 'e.g. 30.7346', 'number')}
                {field('longitude', 'Longitude', 'e.g. 79.0669', 'number')}
                {field('elevation_m', 'Elevation (m)', 'e.g. 2100', 'number')}
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-faint">Soil type</label>
                  <select value={form.soil_type} onChange={set('soil_type')} className="w-full rounded-xl border border-line bg-abyss/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-400/50">
                    {SOILS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-faint">Status</label>
                  <select value={form.status} onChange={set('status')} className="w-full rounded-xl border border-line bg-abyss/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-400/50">
                    <option value="online">online</option>
                    <option value="offline">offline</option>
                    <option value="maintenance">maintenance</option>
                  </select>
                </div>
              </div>
              {fieldErrors.form && <p className="mt-4 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-300">{fieldErrors.form}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" onClick={() => setModal({ open: false, editing: null })} className="rounded-xl border border-line px-4 py-2.5 text-sm text-mist hover:text-white">Cancel</button>
                <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-emerald-950 hover:bg-emerald-300 disabled:opacity-60">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {modal.editing ? 'Save changes' : 'Deploy station'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

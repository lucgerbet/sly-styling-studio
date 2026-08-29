import { useEffect, useState } from 'react';
import { listInterests, updateInterestStatus } from '../api.js';

const STATUSES = ['new', 'contacted', 'closed'];
const STATUS_LABEL = { new: 'New', contacted: 'Contacted', closed: 'Closed' };

function computeStats(interests) {
  const byStatus = { new: 0, contacted: 0, closed: 0 };
  const items = new Map();
  const showrooms = new Map();
  interests.forEach((i) => {
    byStatus[i.status] = (byStatus[i.status] || 0) + 1;
    if (i.item_type !== 'general') {
      const key = `${i.item_type}:${i.item_id}`;
      const entry = items.get(key) || { label: i.item_label, count: 0 };
      entry.count += 1;
      items.set(key, entry);
    }
    const entry = showrooms.get(i.showroom_slug) || { label: i.client_name, count: 0 };
    entry.count += 1;
    showrooms.set(i.showroom_slug, entry);
  });
  const top = (map) => [...map.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  return { total: interests.length, byStatus, topItems: top(items), topShowrooms: top(showrooms) };
}

function StatsPanel({ interests }) {
  if (interests.length === 0) return null;
  const stats = computeStats(interests);

  return (
    <div className="bg-surface border border-line rounded-card p-4 grid sm:grid-cols-3 gap-4">
      <div>
        <p className="text-xs text-ink-secondary uppercase tracking-wide mb-2">Requests</p>
        <p className="text-2xl font-semibold">{stats.total}</p>
        <p className="text-xs text-ink-secondary mt-1">
          {STATUSES.map((s) => `${STATUS_LABEL[s]}: ${stats.byStatus[s] || 0}`).join(' · ')}
        </p>
      </div>
      <div>
        <p className="text-xs text-ink-secondary uppercase tracking-wide mb-2">Most requested items</p>
        {stats.topItems.length === 0 && <p className="text-xs text-ink-secondary">No item-specific requests yet.</p>}
        {stats.topItems.map((it, idx) => (
          <p key={idx} className="text-xs"><span className="font-medium">{it.count}</span> · {it.label}</p>
        ))}
      </div>
      <div>
        <p className="text-xs text-ink-secondary uppercase tracking-wide mb-2">Most engaged clients</p>
        {stats.topShowrooms.map((s, idx) => (
          <p key={idx} className="text-xs"><span className="font-medium">{s.count}</span> · {s.label}</p>
        ))}
      </div>
    </div>
  );
}

export default function Leads() {
  const [interests, setInterests] = useState([]);

  const refresh = () => listInterests().then((r) => setInterests(r.data));
  useEffect(() => { refresh(); }, []);

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Interest requests</h2>
      <StatsPanel interests={interests} />
      {interests.map((i) => (
        <div key={i.id} className="bg-surface border border-line rounded-card p-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{i.client_name} — {i.item_label}</p>
            <p className="text-xs text-ink-secondary">
              {i.name || 'No name'} {i.phone ? `· ${i.phone}` : ''} {i.message ? `· "${i.message}"` : ''}
            </p>
          </div>
          <select
            value={i.status}
            onChange={(e) => updateInterestStatus(i.id, e.target.value).then(refresh)}
            className="text-xs border border-line rounded-card px-2 py-1"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </div>
      ))}
      {interests.length === 0 && <p className="text-sm text-ink-secondary">No requests yet.</p>}
    </div>
  );
}

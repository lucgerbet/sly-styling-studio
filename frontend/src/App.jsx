import { useState } from 'react';
import AdminGate from './pages/AdminGate.jsx';
import Landing from './pages/Landing.jsx';
import CreateRendering from './pages/CreateRendering.jsx';
import Designs from './pages/Designs.jsx';
import Fabrics from './pages/Fabrics.jsx';
import Skus from './pages/Skus.jsx';
import Looks from './pages/Looks.jsx';
import Showrooms from './pages/Showrooms.jsx';
import Leads from './pages/Leads.jsx';
import PublicShowroom from './pages/PublicShowroom.jsx';
import { Lightbox } from './lightbox.jsx';

const TABS = [
  { key: 'home', label: 'Home' },
  { key: 'designs', label: 'Design' },
  { key: 'fabrics', label: 'Fabrics' },
  { key: 'skus', label: 'SKU' },
  { key: 'looks', label: 'Look' },
  { key: 'showrooms', label: 'Showroom' },
  { key: 'leads', label: 'Leads' },
];

function AdminApp() {
  const [tab, setTab] = useState('home');

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold">SLY Atelier — Styling Studio</h1>
          <nav className="flex gap-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-card text-sm ${
                  tab === t.key ? 'bg-accent text-white' : 'text-ink-secondary hover:bg-line'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-8">
        {tab === 'home' && <Landing onStart={() => setTab('wizard')} />}
        {tab === 'wizard' && <CreateRendering onFinish={() => setTab('home')} />}
        {tab === 'designs' && <Designs />}
        {tab === 'fabrics' && <Fabrics />}
        {tab === 'skus' && <Skus />}
        {tab === 'looks' && <Looks />}
        {tab === 'showrooms' && <Showrooms />}
        {tab === 'leads' && <Leads />}
      </main>
      <Lightbox />
    </div>
  );
}

export default function App() {
  const path = window.location.pathname;
  const showroomMatch = path.match(/^\/showroom\/([^/]+)/);

  if (showroomMatch) {
    return (
      <>
        <PublicShowroom slug={showroomMatch[1]} />
        <Lightbox />
      </>
    );
  }

  return (
    <AdminGate>
      <AdminApp />
    </AdminGate>
  );
}

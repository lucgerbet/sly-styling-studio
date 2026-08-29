import { useEffect, useState } from 'react';
import { listSkus, setAdminKey } from '../api.js';

// Checks whether the stored admin key (if any) is accepted by the backend.
// If ADMIN_PASSWORD isn't configured server-side, every request succeeds
// regardless of the key, so this gate simply never blocks in local dev.
export default function AdminGate({ children }) {
  const [status, setStatus] = useState('checking'); // checking | ok | locked
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    listSkus().then(() => setStatus('ok')).catch(() => setStatus('locked'));
  }, []);

  if (status === 'checking') return null;

  if (status === 'locked') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <form
          className="bg-surface border border-line rounded-card p-8 w-full max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            setAdminKey(input);
            listSkus()
              .then(() => setStatus('ok'))
              .catch(() => setError('Incorrect password'));
          }}
        >
          <h2 className="text-base font-semibold mb-4">Team access</h2>
          <input
            type="password"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Password"
            className="w-full border border-line rounded-card px-3 py-2 mb-3"
          />
          {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
          <button type="submit" className="w-full bg-accent text-white rounded-card py-2 text-sm">
            Enter
          </button>
        </form>
      </div>
    );
  }

  return children;
}

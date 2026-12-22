import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { mockSettings, updateMockSettings } from '@/mocks/settings';
import { expireSessions, resetDb } from '@/mocks/db';

/** Mock mode only: simulate offline / latency and reset the fake server's data. */
export function MockPanel() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [, force] = useState(0);
  const toggle = (k: 'offline' | 'latency') => {
    updateMockSettings({ [k]: !mockSettings[k] });
    force((n) => n + 1);
    void qc.invalidateQueries();
  };
  return (
    <div className="als-mock-panel" data-mock-panel>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Mock API {mockSettings.offline ? '· offline' : ''}
      </button>
      {open && (
        <div className="als-mock-body">
          <label>
            <input type="checkbox" checked={mockSettings.offline} onChange={() => toggle('offline')} /> Simulate offline API
          </label>
          <label>
            <input type="checkbox" checked={mockSettings.latency} onChange={() => toggle('latency')} /> 300–800 ms latency
          </label>
          <button
            type="button"
            onClick={() => {
              resetDb();
              qc.clear();
              window.location.reload();
            }}
          >
            Reset mock data
          </button>
          <button type="button" onClick={() => expireSessions()}>
            End my session (next call gets 401)
          </button>
        </div>
      )}
    </div>
  );
}

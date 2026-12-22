import type { ReactNode } from 'react';
import './auth.css';
import '@primary/theme/fonts';

export function AuthShell({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <main className="als-auth" id="main-content">
      <div className="als-auth-card">
        <div className="als-auth-brand">
          <img src="/icons/als-logo-96.png" alt="" />
          <span>ALS · Athena Learning</span>
        </div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        {children}
      </div>
    </main>
  );
}

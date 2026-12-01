import { useState, type FormEvent } from 'react';
import { Layers, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

const DEMO_ACCOUNTS = [
  { email: 'editor@statesync.dev', label: 'Maya Lin (Editor)', role: 'editor' },
  { email: 'viewer@statesync.dev', label: 'Jordan Patel (Viewer)', role: 'viewer' },
  { email: 'admin@statesync.dev', label: 'Elena Rostova (Admin)', role: 'admin' },
];

export function LoginView() {
  const login = useAppStore((s) => s.login);
  const loading = useAppStore((s) => s.loading);
  const error = useAppStore((s) => s.error);

  const [email, setEmail] = useState('editor@statesync.dev');
  const [password, setPassword] = useState('demo1234');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await login(email, password).catch(() => undefined);
  };

  const handleQuickLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('demo1234');
    await login(demoEmail, 'demo1234').catch(() => undefined);
  };

  return (
    <main className="login-shell">
      <section className="card login-card" aria-label="Sign in to StateSync Web">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <Layers size={28} color="#2563eb" />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>StateSync Web</h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Websites That Resume Themselves — Dashboard Builder
            </p>
          </div>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '16px 0' }} />

        {error && (
          <div className="alert-banner alert-danger" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 20 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--text-muted)',
              marginBottom: 8,
            }}
          >
            <ShieldCheck size={15} />
            <span>Quick Demo Accounts (password: demo1234)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="btn"
                style={{ justifyContent: 'space-between' }}
                disabled={loading}
                onClick={() => void handleQuickLogin(acc.email)}
              >
                <span>{acc.label}</span>
                <span className="badge badge-blue">{acc.role}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

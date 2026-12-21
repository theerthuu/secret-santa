'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

type Theme = 'dark' | 'light';

/** Top-right controls on every page: light/dark toggle and the organiser sign-in (person icon). */
export default function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const onAdmin = pathname?.startsWith('/admin');
  const [theme, setTheme] = useState<Theme>('dark');
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  }, []);
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 50);
  }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('ss-theme', next);
    } catch {
      /* ignore */
    }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Could not sign in.');
      setOpen(false);
      setPassword('');
      router.push('/admin');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const btn =
    'grid place-items-center h-10 w-10 rounded-full border border-xgold/60 bg-forest/70 text-xgold backdrop-blur hover:bg-xgold/15 transition-colors';

  return (
    <>
      <div
        className="fixed z-50 flex gap-2"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 10px)', right: 'max(12px, env(safe-area-inset-right, 0px))' }}
      >
        <button type="button" onClick={toggleTheme} className={btn} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
          {theme === 'dark' ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            </svg>
          )}
        </button>

        {onAdmin ? (
          <Link href="/" className={btn} aria-label="Back to the Secret Santa page" title="Back to the draw">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />
            </svg>
          </Link>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className={btn} aria-label="Organiser sign in" title="Organiser sign in">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
            </svg>
          </button>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Organiser sign in" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <form onSubmit={signIn} className="w-full max-w-sm rounded-2xl border border-xgold/60 bg-forest p-5 shadow-2xl space-y-4">
            <div>
              <h2 className="font-display text-2xl text-xgold">Organiser sign in</h2>
              <p className="text-sm text-snow/70 mt-1">Enter your organiser password to manage photos and see the results.</p>
            </div>
            <input
              ref={input}
              id="organiser-password"
              type="password"
              className="input"
              placeholder="Organiser password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            {error && <p className="text-sm text-red-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-snow/30 px-5 py-2.5 text-sm hover:bg-snow/10">Cancel</button>
              <button disabled={busy || !password} className="btn-gold px-6 py-2.5 text-sm">{busy ? 'Signing in…' : 'Sign in'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

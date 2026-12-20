/**
 * Full-screen owner-only login gate.
 * In `owner_only` mode, only allowlisted accounts pass through; in `public` (or unconfigured)
 * mode, children render immediately so guests can start without signing in.
 */
import { Lock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import {
  AUTH_PROVIDER_LABELS,
  canEnterApp,
  type CloudAuthController,
  type CloudAuthProvider,
} from '../cloud';
import * as ui from './styles';

export interface CloudAuthGateProps {
  auth: CloudAuthController;
  appTitle: string;
  subtitle?: string;
  children: ReactNode;
}

export function CloudAuthGate({ auth, appTitle, subtitle, children }: CloudAuthGateProps) {
  const state = useStore(auth.store);
  const [busyProvider, setBusyProvider] = useState<CloudAuthProvider | null>(null);
  const [rechecking, setRechecking] = useState(false);

  if (canEnterApp(state)) {
    return <>{children}</>;
  }

  if (state.status === 'loading') {
    return (
      <div
        data-testid="cloud-auth-loading"
        className="flex h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300"
      >
        Checking access…
      </div>
    );
  }

  const handleSignIn = async (provider: CloudAuthProvider) => {
    setBusyProvider(provider);
    try {
      await auth.signIn(provider, typeof window !== 'undefined' ? window.location.href : undefined);
    } finally {
      setBusyProvider(null);
    }
  };

  if (state.status === 'denied') {
    return (
      <div
        data-testid="cloud-auth-denied"
        className="flex h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950"
      >
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          <div className="mb-3 flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <ShieldAlert size={20} aria-hidden />
            <h1 className="text-base font-semibold">Private access only</h1>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Signed in as{' '}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {state.user?.email ?? 'an account'}
            </span>
            . {appTitle} is currently in invite-only mode and this email is not on the allowlist yet.
          </p>
          {state.error && (
            <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
              {state.error}
            </p>
          )}
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              className={ui.button}
              disabled={rechecking}
              onClick={async () => {
                setRechecking(true);
                try {
                  await auth.refreshAccess();
                } finally {
                  setRechecking(false);
                }
              }}
            >
              <RefreshCw size={13} aria-hidden />
              {rechecking ? 'Checking…' : 'Recheck access'}
            </button>
            <button
              type="button"
              className={ui.primary}
              onClick={() => void auth.signOut()}
            >
              <LogOut size={13} aria-hidden />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="cloud-auth-gate"
      className="flex h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
        <div className="mb-2 flex items-center gap-2">
          <Lock size={18} className="text-indigo-600 dark:text-indigo-400" aria-hidden />
          <h1 className="text-base font-semibold">{appTitle}</h1>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {subtitle ??
            'Sign in with an invited account to access your synced boards, traces, and labs.'}
        </p>

        <div className="mt-4 flex flex-col gap-2">
          {state.enabledProviders.map((provider) => (
            <button
              key={provider}
              type="button"
              data-testid={`auth-provider-${provider}`}
              disabled={busyProvider !== null}
              onClick={() => void handleSignIn(provider)}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>
                {busyProvider === provider
                  ? `Redirecting to ${AUTH_PROVIDER_LABELS[provider]}…`
                  : `Continue with ${AUTH_PROVIDER_LABELS[provider]}`}
              </span>
            </button>
          ))}
        </div>

        {state.error && (
          <p role="alert" className="mt-3 text-xs text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
      </div>
    </div>
  );
}

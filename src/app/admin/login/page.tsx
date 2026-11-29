"use client";

import { useActionState, useState } from "react";
import { signIn, type ActionState } from "@/lib/actions/admin";
import { Logo } from "@/components/site/Logo";

export default function AdminLoginPage() {
  const [state, action, pending] = useActionState<ActionState, FormData>(signIn, null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <form action={action} className="card w-full max-w-sm space-y-4 p-6">
        <Logo />
        <h1 className="text-xl font-semibold">Admin sign in</h1>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className="input" autoComplete="username" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              className="input pr-11"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              aria-controls="password"
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword && <path d="M3 3l18 18" />}
              </svg>
            </button>
          </div>
        </div>
        {state && !state.ok && <p className="text-sm text-red-600" role="alert">{state.message}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full py-2.5">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

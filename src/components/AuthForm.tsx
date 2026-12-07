"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getRepo } from "@/lib/supabase";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const repo = getRepo();
      if (mode === "login") await repo.signIn(email, password);
      else await repo.signUp(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="flex w-80 flex-col gap-4 rounded border border-zinc-800 bg-zinc-900 p-8">
        <h1 className="text-lg font-semibold text-zinc-100">Architectural Visualization Studio</h1>
        <p className="text-xs text-zinc-400">{mode === "login" ? "Log in to your projects" : "Create an account"}</p>
        <input
          className="field"
          type="email"
          placeholder="Email"
          aria-label="Email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="field"
          type="password"
          placeholder="Password"
          aria-label="Password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
        <button className="btn btn-primary h-10" disabled={busy}>
          {mode === "login" ? "Log in" : "Register"}
        </button>
        <button
          type="button"
          className="text-xs text-zinc-400 hover:text-zinc-200"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
        >
          {mode === "login" ? "No account? Register" : "Have an account? Log in"}
        </button>
      </form>
    </main>
  );
}

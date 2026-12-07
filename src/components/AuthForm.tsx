"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getRepo } from "@/lib/supabase";

export function AuthForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const enter = async () => {
    setBusy(true);
    setError("");
    try {
      await getRepo().signInGuest();
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="flex w-80 flex-col gap-4 rounded border border-zinc-800 bg-zinc-900 p-8">
        <h1 className="text-lg font-semibold text-zinc-100">prebuild</h1>
        <p className="text-xs text-zinc-400">Describe, upload or draw a building and edit it in 3D.</p>
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
        <button className="btn btn-primary h-10" disabled={busy} onClick={enter}>
          Continue as guest
        </button>
      </div>
    </main>
  );
}

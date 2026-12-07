"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getRepo, type Project } from "@/lib/supabase";
import { useUser } from "./useUser";

export function Dashboard() {
  const router = useRouter();
  const { user, loading } = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setProjects(await getRepo().listProjects());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load projects");
    }
  }, []);

  useEffect(() => {
    if (user) refresh();
  }, [user, refresh]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const project = await getRepo().createProject(title);
    router.push(`/project/${project.id}`);
  };

  const rename = async (id: string) => {
    if (draft.trim()) await getRepo().renameProject(id, draft.trim());
    setEditing(null);
    refresh();
  };

  if (loading || !user) return <main className="p-8 text-zinc-400">Loading</main>;

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-lg font-semibold text-zinc-100">
            prebuild
          </Link>
          <h1 className="text-lg font-semibold text-zinc-400">Projects</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-zinc-400">{user.email || "guest"}</span>
          <button
            className="btn"
            onClick={async () => {
              await getRepo().signOut();
              router.replace("/login");
            }}
          >
            Log out
          </button>
        </div>
      </header>
      <form onSubmit={create} className="flex gap-2">
        <input
          className="field max-w-xs"
          placeholder="Project title"
          aria-label="Project title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="btn btn-primary">New Design</button>
      </form>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <li key={p.id} className="flex flex-col gap-2 rounded border border-zinc-800 bg-zinc-900 p-4" data-testid="project-card">
            <Link href={`/project/${p.id}`} className="block aspect-video overflow-hidden rounded bg-zinc-800">
              {p.thumbnail && (
                <img src={p.thumbnail} alt="" className="h-full w-full object-contain" />
              )}
            </Link>
            {editing === p.id ? (
              <input
                className="field"
                autoFocus
                value={draft}
                aria-label="Rename project"
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => rename(p.id)}
                onKeyDown={(e) => e.key === "Enter" && rename(p.id)}
              />
            ) : (
              <Link href={`/project/${p.id}`} className="truncate font-medium text-zinc-100">
                {p.title}
              </Link>
            )}
            <span className="text-xs text-zinc-500">{new Date(p.updatedAt).toLocaleString()}</span>
            <div className="flex gap-2">
              <button
                className="btn"
                onClick={() => {
                  setEditing(p.id);
                  setDraft(p.title);
                }}
              >
                Rename
              </button>
              <button
                className="btn"
                onClick={async () => {
                  await getRepo().duplicateProject(p.id);
                  refresh();
                }}
              >
                Duplicate
              </button>
              <button
                className="btn"
                onClick={async () => {
                  if (!window.confirm(`Delete ${p.title}?`)) return;
                  await getRepo().deleteProject(p.id);
                  refresh();
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!projects.length && <p className="text-zinc-500">No projects yet.</p>}
    </main>
  );
}

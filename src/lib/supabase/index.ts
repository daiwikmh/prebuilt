import { localRepo } from "./local";
import { createRemoteRepo } from "./remote";
import type { Repo } from "./types";

let repo: Repo | null = null;

export const getRepo = (): Repo => {
  if (!repo) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    repo = url && key ? createRemoteRepo(url, key) : localRepo;
  }
  return repo;
};

export type { Project, Repo, SceneVersion, User } from "./types";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SceneGraph } from "@/lib/scene/types";
import type { Project, Repo, SceneVersion, User } from "./types";

interface ProjectRow {
  project_id: string;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

interface SceneRow {
  version: number;
  graph_json: SceneGraph;
  thumbnail_url: string | null;
  created_at: string;
}

const toProject = (row: ProjectRow, thumbnail = ""): Project => ({
  id: row.project_id,
  title: row.title,
  description: row.description ?? "",
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  thumbnail,
});

const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

export const createRemoteRepo = (url: string, key: string): Repo => {
  const db: SupabaseClient = createClient(url, key);

  const uid = async () => {
    const { data } = await db.auth.getUser();
    if (!data.user) throw new Error("Not signed in");
    return data.user.id;
  };

  const toUser = (u: { id: string; email?: string | null }): User => ({ id: u.id, email: u.email ?? "" });

  const latest = async (projectId: string) => {
    const { data, error } = await db
      .from("scenes")
      .select("version, graph_json, thumbnail_url, created_at")
      .eq("project_id", projectId)
      .order("version", { ascending: false })
      .limit(1);
    fail(error);
    return ((data ?? [])[0] as SceneRow | undefined) ?? null;
  };

  const repo: Repo = {
    mode: "supabase",

    async getUser() {
      const { data } = await db.auth.getUser();
      return data.user ? toUser(data.user) : null;
    },

    async signUp(email, password) {
      const { data, error } = await db.auth.signUp({ email, password });
      fail(error);
      if (!data.user || !data.session) throw new Error("Check your email to confirm the account");
      return toUser(data.user);
    },

    async signIn(email, password) {
      const { data, error } = await db.auth.signInWithPassword({ email, password });
      fail(error);
      if (!data.user) throw new Error("Sign in failed");
      return toUser(data.user);
    },

    async signOut() {
      await db.auth.signOut();
    },

    async listProjects() {
      const { data, error } = await db.from("projects").select("*").order("updated_at", { ascending: false });
      fail(error);
      const rows = (data ?? []) as ProjectRow[];
      const { data: scenes } = rows.length
        ? await db
            .from("scenes")
            .select("project_id, thumbnail_url, version")
            .in("project_id", rows.map((r) => r.project_id))
            .order("version", { ascending: false })
        : { data: [] };
      const thumbs = new Map<string, string>();
      for (const s of (scenes ?? []) as { project_id: string; thumbnail_url: string | null }[]) {
        if (!thumbs.has(s.project_id)) thumbs.set(s.project_id, s.thumbnail_url ?? "");
      }
      return rows.map((r) => toProject(r, thumbs.get(r.project_id)));
    },

    async getProject(id) {
      const { data, error } = await db.from("projects").select("*").eq("project_id", id).maybeSingle();
      fail(error);
      return data ? toProject(data as ProjectRow) : null;
    },

    async createProject(title) {
      const { data, error } = await db
        .from("projects")
        .insert({ user_id: await uid(), title: title.trim() || "Untitled design" })
        .select()
        .single();
      fail(error);
      return toProject(data as ProjectRow);
    },

    async renameProject(id, title) {
      const { error } = await db
        .from("projects")
        .update({ title, updated_at: new Date().toISOString() })
        .eq("project_id", id);
      fail(error);
    },

    async duplicateProject(id) {
      const source = await repo.getProject(id);
      if (!source) throw new Error("Project not found");
      const copy = await repo.createProject(`${source.title} copy`);
      const scene = await latest(id);
      if (scene) await repo.saveScene(copy.id, scene.graph_json, scene.thumbnail_url ?? "", true);
      return copy;
    },

    async deleteProject(id) {
      const { error } = await db.from("projects").delete().eq("project_id", id);
      fail(error);
    },

    async loadScene(projectId, version) {
      if (version === undefined) return (await latest(projectId))?.graph_json ?? null;
      const { data, error } = await db
        .from("scenes")
        .select("graph_json")
        .eq("project_id", projectId)
        .eq("version", version)
        .maybeSingle();
      fail(error);
      return (data as { graph_json: SceneGraph } | null)?.graph_json ?? null;
    },

    async saveScene(projectId, graph, thumbnail, newVersion) {
      const last = await latest(projectId);
      if (last && !newVersion) {
        const { error } = await db
          .from("scenes")
          .update({ graph_json: graph, thumbnail_url: thumbnail })
          .eq("project_id", projectId)
          .eq("version", last.version);
        fail(error);
      } else {
        const { error } = await db.from("scenes").insert({
          project_id: projectId,
          version: (last?.version ?? 0) + 1,
          graph_json: graph,
          thumbnail_url: thumbnail,
        });
        fail(error);
      }
      await db.from("projects").update({ updated_at: new Date().toISOString() }).eq("project_id", projectId);
    },

    async listVersions(projectId) {
      const { data, error } = await db
        .from("scenes")
        .select("version, graph_json, created_at")
        .eq("project_id", projectId)
        .order("version", { ascending: false });
      fail(error);
      return ((data ?? []) as SceneRow[]).map<SceneVersion>((r) => ({
        version: r.version,
        createdAt: r.created_at,
        graph: r.graph_json,
      }));
    },
  };
  return repo;
};

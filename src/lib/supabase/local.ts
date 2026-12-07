import type { SceneGraph } from "@/lib/scene/types";
import type { Project, Repo, SceneVersion, User } from "./types";

interface StoredUser extends User {
  salt: string;
  hash: string;
}

interface StoredProject extends Project {
  userId: string;
}

const MAX_VERSIONS = 20;
const read = <T,>(key: string, fallback: T): T => {
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : fallback;
};
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));
const sceneKey = (id: string) => `avs:scene:${id}`;

const digest = async (salt: string, password: string) => {
  const bytes = new TextEncoder().encode(salt + password);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
};

const sessionUser = (): User | null => read<User | null>("avs:session", null);

const requireUser = () => {
  const user = sessionUser();
  if (!user) throw new Error("Not signed in");
  return user;
};

const allProjects = () => read<StoredProject[]>("avs:projects", []);

const strip = ({ userId: _userId, ...project }: StoredProject): Project => project;

export const localRepo: Repo = {
  mode: "local",

  async getUser() {
    return sessionUser();
  },

  async signUp(email, password) {
    const users = read<StoredUser[]>("avs:users", []);
    const key = email.trim().toLowerCase();
    if (users.some((u) => u.email === key)) throw new Error("Email already registered");
    const salt = crypto.randomUUID();
    const user: StoredUser = { id: crypto.randomUUID(), email: key, salt, hash: await digest(salt, password) };
    write("avs:users", [...users, user]);
    const session = { id: user.id, email: user.email };
    write("avs:session", session);
    return session;
  },

  async signIn(email, password) {
    const key = email.trim().toLowerCase();
    const user = read<StoredUser[]>("avs:users", []).find((u) => u.email === key);
    if (!user) return this.signUp(email, password);
    if (user.hash !== (await digest(user.salt, password))) {
      throw new Error("Invalid email or password");
    }
    const session = { id: user.id, email: user.email };
    write("avs:session", session);
    return session;
  },

  async signOut() {
    localStorage.removeItem("avs:session");
  },

  async listProjects() {
    const user = requireUser();
    return allProjects()
      .filter((p) => p.userId === user.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(strip);
  },

  async getProject(id) {
    const found = allProjects().find((p) => p.id === id);
    return found ? strip(found) : null;
  },

  async createProject(title) {
    const user = requireUser();
    const now = new Date().toISOString();
    const project: StoredProject = {
      id: crypto.randomUUID(),
      userId: user.id,
      title: title.trim() || "Untitled design",
      description: "",
      createdAt: now,
      updatedAt: now,
      thumbnail: "",
    };
    write("avs:projects", [...allProjects(), project]);
    return strip(project);
  },

  async renameProject(id, title) {
    write(
      "avs:projects",
      allProjects().map((p) => (p.id === id ? { ...p, title, updatedAt: new Date().toISOString() } : p)),
    );
  },

  async duplicateProject(id) {
    const source = allProjects().find((p) => p.id === id);
    if (!source) throw new Error("Project not found");
    const copy = await this.createProject(`${source.title} copy`);
    const graph = await this.loadScene(id);
    if (graph) await this.saveScene(copy.id, graph, source.thumbnail, true);
    return (await this.getProject(copy.id)) ?? copy;
  },

  async deleteProject(id) {
    write("avs:projects", allProjects().filter((p) => p.id !== id));
    localStorage.removeItem(sceneKey(id));
  },

  async loadScene(projectId, version) {
    const versions = read<SceneVersion[]>(sceneKey(projectId), []);
    const found = version === undefined ? versions[versions.length - 1] : versions.find((v) => v.version === version);
    return found?.graph ?? null;
  },

  async saveScene(projectId, graph: SceneGraph, thumbnail, newVersion) {
    const now = new Date().toISOString();
    const persist = (keep: number) => {
      const versions = read<SceneVersion[]>(sceneKey(projectId), []);
      const last = versions[versions.length - 1];
      const next =
        last && !newVersion
          ? [...versions.slice(0, -1), { ...last, graph, createdAt: last.createdAt }]
          : [...versions, { version: (last?.version ?? 0) + 1, createdAt: now, graph }];
      write(sceneKey(projectId), next.slice(-keep));
    };
    try {
      persist(MAX_VERSIONS);
    } catch {
      persist(1);
    }
    write(
      "avs:projects",
      allProjects().map((p) => (p.id === projectId ? { ...p, thumbnail, updatedAt: now } : p)),
    );
  },

  async listVersions(projectId) {
    return read<SceneVersion[]>(sceneKey(projectId), []).slice().reverse();
  },
};

import type { SceneGraph } from "@/lib/scene/types";

export interface User {
  id: string;
  email: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  thumbnail: string;
}

export interface SceneVersion {
  version: number;
  createdAt: string;
  graph: SceneGraph;
}

export interface Repo {
  mode: "local" | "supabase";
  getUser(): Promise<User | null>;
  signUp(email: string, password: string): Promise<User>;
  signIn(email: string, password: string): Promise<User>;
  signOut(): Promise<void>;
  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | null>;
  createProject(title: string): Promise<Project>;
  renameProject(id: string, title: string): Promise<void>;
  duplicateProject(id: string): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  loadScene(projectId: string, version?: number): Promise<SceneGraph | null>;
  saveScene(projectId: string, graph: SceneGraph, thumbnail: string, newVersion: boolean): Promise<void>;
  listVersions(projectId: string): Promise<SceneVersion[]>;
}

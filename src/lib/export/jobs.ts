import { createClient } from "@supabase/supabase-js";
import type { ExportFormat } from "./index";

export async function recordExportJob(args: {
  authorization: string | null;
  sceneId: string | undefined;
  format: ExportFormat;
  bytes: Uint8Array;
  mime: string;
}): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !args.authorization || !args.sceneId) return;
  const client = createClient(url, key, {
    global: { headers: { Authorization: args.authorization } },
    auth: { persistSession: false },
  });
  const { data: user } = await client.auth.getUser(args.authorization.replace(/^Bearer /i, ""));
  if (!user.user) return;
  const path = `${user.user.id}/${args.sceneId}/${crypto.randomUUID()}.${args.format}`;
  const upload = await client.storage.from("exports").upload(path, args.bytes, { contentType: args.mime });
  await client.from("export_jobs").insert({
    scene_id: args.sceneId,
    format: args.format,
    status: upload.error ? "failed" : "done",
    file_url: upload.error ? null : path,
  });
}

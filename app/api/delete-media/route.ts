import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return new Response(null, { status: 401 });
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { global: { headers: { authorization: `Bearer ${token}` } } }
  );
  const { data } = await supabase.auth.getUser(token);
  if (!data.user) return new Response(null, { status: 401 });

  const { data: status } = await supabase.rpc("my_status");
  if (!status || status.blocked) return new Response(null, { status: 403 });

  const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "") ?? "";
  const cloud = clean(process.env.CLOUDINARY_CLOUD_NAME);
  const key = clean(process.env.CLOUDINARY_API_KEY);
  const secret = clean(process.env.CLOUDINARY_API_SECRET);

  // Only files in the caller's own folder can be removed.
  const { url } = await req.json().catch(() => ({ url: "" }));
  const match = String(url).match(
    new RegExp(`^https://res\\.cloudinary\\.com/${cloud}/(image|video)/upload/.*?(circle/${data.user.id}/[A-Za-z0-9_-]+)\\.\\w+$`)
  );
  if (!match) return new Response(null, { status: 400 });
  const [, type, publicId] = match;

  // Keep the file while a post or profile photo still uses it.
  const [messages, posts, avatars] = await Promise.all([
    supabase.from("messages").select("id", { count: "exact", head: true }).like("media_url", `%${publicId}.%`),
    supabase.from("posts").select("id", { count: "exact", head: true }).like("image_url", `%${publicId}.%`),
    supabase.from("profiles").select("id", { count: "exact", head: true }).like("avatar_url", `%${publicId}.%`),
  ]);
  if ([messages, posts, avatars].some((r) => r.error || r.count)) return new Response(null, { status: 409 });

  const params = { invalidate: "true", public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
  const signature = createHash("sha1")
    .update(Object.entries(params).map(([k, v]) => `${k}=${v}`).join("&") + secret)
    .digest("hex");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${type}/destroy`, {
    method: "POST",
    body: new URLSearchParams({ ...params, api_key: key, signature }),
  });
  return new Response(null, { status: res.ok ? 204 : 502 });
}

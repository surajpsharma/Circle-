import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return Response.json({ error: "Please log in." }, { status: 401 });

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: "Please log in." }, { status: 401 });

  const asUser = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { global: { headers: { authorization: `Bearer ${token}` } } });
  const { data: status } = await asUser.rpc("my_status");
  if (!status || status.blocked) return Response.json({ error: "Your account cannot upload right now." }, { status: 403 });

  // Pasted values often carry stray spaces or quotes, which break the signature.
  const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "");
  const CLOUDINARY_CLOUD_NAME = clean(process.env.CLOUDINARY_CLOUD_NAME);
  const CLOUDINARY_API_KEY = clean(process.env.CLOUDINARY_API_KEY);
  const CLOUDINARY_API_SECRET = clean(process.env.CLOUDINARY_API_SECRET);
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return Response.json({ error: "Uploads are not set up yet." }, { status: 503 });
  }

  const { kind } = await req.json().catch(() => ({ kind: "image" }));
  // Cloudinary stores audio as its "video" type.
  const type = kind === "video" || kind === "audio" ? "video" : "image";

  const params: Record<string, string> = {
    allowed_formats: kind === "audio" ? "webm,mp4,m4a,ogg,mp3" : type === "video" ? "mp4,mov,webm" : "jpg,jpeg,png,webp",
    folder: `circle/${data.user.id}`,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const signature = createHash("sha1").update(toSign + CLOUDINARY_API_SECRET).digest("hex");

  return Response.json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${type}/upload`,
    fields: { ...params, api_key: CLOUDINARY_API_KEY, signature },
  });
}

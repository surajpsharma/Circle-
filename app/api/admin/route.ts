import { createClient } from "@supabase/supabase-js";

/** Deletes an account or a post, then its files. The database decides who is an admin. */
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return Response.json({ error: "Please log in." }, { status: 401 });
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { global: { headers: { authorization: `Bearer ${token}` } } });

  const { action, id } = await req.json().catch(() => ({}));
  if (!/^[0-9a-f-]{36}$/.test(String(id)) || !["delete_user", "delete_post"].includes(action)) {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  const { data, error } = await supabase.rpc(action === "delete_user" ? "admin_delete_user" : "admin_delete_post", { target: id });
  if (error) return Response.json({ error: error.message }, { status: error.code === "42501" ? 403 : 400 });

  const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "") ?? "";
  const cloud = clean(process.env.CLOUDINARY_CLOUD_NAME);
  const auth = "Basic " + Buffer.from(`${clean(process.env.CLOUDINARY_API_KEY)}:${clean(process.env.CLOUDINARY_API_SECRET)}`).toString("base64");
  const erase = async (type: string, query: string) => {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/${type}/upload?invalidate=true&${query}`,
      { method: "DELETE", headers: { authorization: auth } });
    if (!res.ok) throw new Error();
  };

  try {
    if (action === "delete_user") {
      await Promise.all(["image", "video"].map((type) => erase(type, `prefix=circle/${id}/`)));
    } else {
      const match = String(data ?? "").match(/\/(image|video)\/upload\/.*?(circle\/[0-9a-f-]+\/[A-Za-z0-9_-]+)\.\w+$/);
      if (match) await erase(match[1], `public_ids[]=${encodeURIComponent(match[2])}`);
    }
  } catch {
    return Response.json({ warning: "Removed from Circle, but its files are still in Cloudinary. Delete them there." });
  }
  return Response.json({});
}

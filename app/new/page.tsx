"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

export default function NewPost() {
  const router = useRouter();
  const userId = useUserId();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("photo") as File;
    if (file.size > 10 * 1024 * 1024) return setMsg("Photo must be under 10 MB.");
    setBusy(true);
    setMsg("");
    try {
      const { data: { session } } = await supabase().auth.getSession();
      const signed = await fetch("/api/upload-signature", {
        method: "POST",
        headers: { authorization: `Bearer ${session?.access_token}` },
      });
      const sig = await signed.json();
      if (!signed.ok) throw new Error(sig.error);

      const body = new FormData();
      Object.entries(sig.fields as Record<string, string>).forEach(([k, v]) => body.append(k, v));
      body.append("file", file);
      const uploaded = await fetch(sig.uploadUrl, { method: "POST", body });
      const image = await uploaded.json();
      if (!uploaded.ok) throw new Error(image.error?.message ?? "Upload failed.");

      const { error } = await supabase()
        .from("posts")
        .insert({ image_url: image.secure_url, caption: String(form.get("caption")) });
      if (error) throw new Error(error.message);
      router.push("/feed");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  if (!userId) return <p>Loading…</p>;

  return (
    <>
      <h1>New post</h1>
      <form onSubmit={onSubmit}>
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
        <textarea name="caption" placeholder="Caption" rows={3} maxLength={2200} />
        <button disabled={busy}>{busy ? "Posting…" : "Post"}</button>
      </form>
      <p className="msg">{msg}</p>
    </>
  );
}

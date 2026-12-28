"use client";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadMedia } from "@/lib/media";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

export default function NewPost() {
  const router = useRouter();
  const userId = useUserId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    setFile(next);
    setPreview(next ? URL.createObjectURL(next) : "");
    setMsg("");
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const caption = String(new FormData(e.currentTarget).get("caption"));
    if (!file) return setMsg("Choose a photo or video first.");
    setBusy(true);
    setMsg("");
    setProgress(0);
    try {
      const { url, isVideo } = await uploadMedia(file, setProgress);
      const { error } = await supabase().from("posts")
        .insert({ image_url: url, media_type: isVideo ? "video" : "image", caption });
      if (error) throw new Error(error.message);
      router.push(isVideo ? "/reels" : "/feed");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  if (!userId) return <div className="skeleton" />;

  return (
    <>
      <h1>Share</h1>
      <form onSubmit={onSubmit}>
        <label className="drop">
          {!preview && <span>＋<br />Choose a photo or video</span>}
          {preview && (file!.type.startsWith("video/")
            ? <video src={preview} muted autoPlay loop playsInline />
            : <img src={preview} alt="Preview" />)}
          <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" onChange={pick} disabled={busy} hidden />
        </label>
        <textarea name="caption" placeholder="Caption" rows={3} maxLength={2200} />
        <button disabled={busy || !file}>{busy ? "Sharing…" : "Share"}</button>
      </form>
      {busy && <p><progress max={100} value={progress} /> {progress}%</p>}
      <p className="msg">{msg}</p>
    </>
  );
}

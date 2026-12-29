"use client";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { localInput, openDate } from "@/lib/capsule";
import { CIRCLES } from "@/lib/circles";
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
  const [capsule, setCapsule] = useState(false);
  const [opensAt, setOpensAt] = useState("");
  const [audience, setAudience] = useState("all");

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
    // Checked before uploading, so a bad date does not waste an upload.
    const opens = capsule ? new Date(opensAt) : null;
    if (opens) {
      const wait = opens.getTime() - Date.now();
      if (!(wait > 60_000)) return setMsg("Pick a time in the future for your capsule.");
      if (wait > 365 * 86_400_000) return setMsg("A capsule can stay closed for up to one year.");
    }
    setBusy(true);
    setMsg("");
    setProgress(0);
    try {
      const { url, isVideo } = await uploadMedia(file, setProgress);
      const { error } = await supabase().from("posts")
        .insert({ image_url: url, media_type: isVideo ? "video" : "image", caption, audience, ...(opens && { opens_at: opens.toISOString() }) });
      if (error) throw new Error(error.message);
      router.push(isVideo && !opens ? "/reels" : "/feed");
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
        <div className="muted">Who can see this?</div>
        <div className="pick">
          {[{ id: "all", icon: "🌍", label: "Everyone" }, ...CIRCLES].map((c) => (
            <button type="button" key={c.id} className={audience === c.id ? "" : "ghost"} aria-pressed={audience === c.id} disabled={busy} onClick={() => setAudience(c.id)}>
              {c.icon} {c.label}
            </button>
          ))}
        </div>
        <label className="switch">
          <input type="checkbox" checked={capsule} disabled={busy} onChange={(e) => {
            setCapsule(e.target.checked);
            if (!opensAt) setOpensAt(localInput(new Date(Date.now() + 86_400_000)));
          }} />
          <span>⏳ Time Capsule<small className="muted">Stays locked until the time you pick</small></span>
        </label>
        {capsule && (
          <>
            <input type="datetime-local" value={opensAt} min={localInput(new Date())} onChange={(e) => setOpensAt(e.target.value)} required />
            {opensAt && <p className="muted">Opens {openDate(opensAt)}</p>}
          </>
        )}
        <button disabled={busy || !file}>{busy ? "Sharing…" : capsule ? "Seal capsule" : "Share"}</button>
      </form>
      {busy && <p><progress max={100} value={progress} /> {progress}%</p>}
      <p className="msg">{msg}</p>
    </>
  );
}

"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

/** Turns the browser's bare "Failed to fetch" into a message that names the step. */
async function request(step: string, url: string, init: RequestInit) {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error(`Network error while ${step}. Check your internet and try again.`);
  }
}

/** XMLHttpRequest, because fetch cannot report upload progress. */
function upload(url: string, body: FormData, onProgress: (percent: number) => void) {
  return new Promise<{ secure_url: string; bytes: number }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new Error("Network error while uploading to Cloudinary. Check your internet and try again."));
    xhr.onload = () => {
      const data = JSON.parse(xhr.responseText || "{}");
      if (xhr.status < 300) resolve(data);
      else reject(new Error(data.error?.message ?? "Upload failed."));
    };
    xhr.send(body);
  });
}

export default function NewPost() {
  const router = useRouter();
  const userId = useUserId();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("media") as File;
    const isVideo = file.type.startsWith("video/");
    const limit = isVideo ? 100 : 10;
    if (file.size > limit * 1024 * 1024) return setMsg(`${isVideo ? "Video" : "Photo"} must be under ${limit} MB.`);
    setBusy(true);
    setMsg("");
    setProgress(0);
    try {
      // Read the file first: Android cloud-backed files can fail halfway through an upload.
      const media = await file.arrayBuffer().then(
        (data) => new Blob([data], { type: file.type }),
        () => { throw new Error("Could not read this file. Save it to your phone and pick it again."); }
      );
      const { data: { session } } = await supabase().auth.getSession();
      const signed = await request("preparing the upload", "/api/upload-signature", {
        method: "POST",
        headers: { authorization: `Bearer ${session?.access_token}`, "content-type": "application/json" },
        body: JSON.stringify({ kind: isVideo ? "video" : "image" }),
      });
      const sig = await signed.json();
      if (!signed.ok) throw new Error(sig.error);

      const body = new FormData();
      Object.entries(sig.fields as Record<string, string>).forEach(([k, v]) => body.append(k, v));
      body.append("file", media, file.name);
      const uploaded = await upload(sig.uploadUrl, body, setProgress);
      // Small videos are converted to a format every phone can play (free plan converts up to 40 MB).
      const url = isVideo && uploaded.bytes <= 40 * 1024 * 1024
        ? uploaded.secure_url.replace("/upload/", "/upload/q_auto,vc_h264,w_720,c_limit/").replace(/\.(mov|webm)$/i, ".mp4")
        : uploaded.secure_url;

      const { error } = await supabase()
        .from("posts")
        .insert({ image_url: url, media_type: isVideo ? "video" : "image", caption: String(form.get("caption")) });
      if (error) throw new Error(error.message);
      router.push(isVideo ? "/reels" : "/feed");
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
        <input name="media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" required />
        <textarea name="caption" placeholder="Caption" rows={3} maxLength={2200} />
        <button disabled={busy}>{busy ? "Posting…" : "Post"}</button>
      </form>
      {busy && <p><progress max={100} value={progress} /> {progress}%</p>}
      <p className="msg">{msg}</p>
    </>
  );
}

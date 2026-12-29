import { supabase } from "./supabase";

/** Resized, auto-format photo. */
export const photo = (url: string, width = 800) => url.replace("/upload/", `/upload/f_auto,q_auto,w_${width},c_limit/`);
export const avatarSrc = (url: string) => url.replace("/upload/", "/upload/c_fill,g_face,w_200,h_200,f_auto,q_auto/");

/** First frame of a video. Any video transformation in the URL is replaced, as it breaks the image. */
export const posterOf = (url: string, width = 720) =>
  url
    .replace(/\/upload\/(?:[^/]+\/)*?(v\d+\/)/, `/upload/so_0,w_${width},c_limit,q_auto/$1`)
    .replace(/\.(mp4|webm|mov)$/i, ".jpg");

async function authHeaders() {
  const { data } = await supabase().auth.getSession();
  return { authorization: `Bearer ${data.session?.access_token}`, "content-type": "application/json" };
}

/** Uploads straight to Cloudinary with a signature from our server. */
export async function uploadMedia(file: File, onProgress: (percent: number) => void = () => {}) {
  const isVideo = file.type.startsWith("video/");
  const isAudio = file.type.startsWith("audio/");
  const limit = isVideo ? 100 : 10;
  if (file.size > limit * 1024 * 1024) throw new Error(`${isVideo ? "Video" : isAudio ? "Audio" : "Photo"} must be under ${limit} MB.`);

  // Read the file first: Android cloud-backed files can fail halfway through an upload.
  const blob = await file.arrayBuffer().then(
    (data) => new Blob([data], { type: file.type }),
    () => { throw new Error("Could not read this file. Save it to your phone and pick it again."); }
  );
  const signed = await fetch("/api/upload-signature", {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ kind: isVideo ? "video" : isAudio ? "audio" : "image" }),
  }).catch(() => { throw new Error("Network error while preparing the upload. Try again."); });
  const sig = await signed.json();
  if (!signed.ok) throw new Error(sig.error);

  const body = new FormData();
  Object.entries(sig.fields as Record<string, string>).forEach(([k, v]) => body.append(k, v));
  body.append("file", blob, file.name);

  // XMLHttpRequest, because fetch cannot report upload progress.
  const result = await new Promise<{ secure_url: string; bytes: number }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", sig.uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new Error("Network error while uploading. Check your internet and try again."));
    xhr.onload = () => {
      const data = JSON.parse(xhr.responseText || "{}");
      if (xhr.status < 300) resolve(data);
      else reject(new Error(data.error?.message ?? "Upload failed."));
    };
    xhr.send(body);
  });

  // Small videos are converted to a format every phone can play.
  const url = isVideo && result.bytes <= 40 * 1024 * 1024
    ? result.secure_url.replace("/upload/", "/upload/q_auto,vc_h264,w_720,c_limit/").replace(/\.(mov|webm)$/i, ".mp4")
    : result.secure_url;
  return { url, isVideo, isAudio };
}

/** Removes my own file from Cloudinary after its post is deleted. */
export async function deleteMedia(url: string) {
  await fetch("/api/delete-media", { method: "POST", headers: await authHeaders(), body: JSON.stringify({ url }) }).catch(() => {});
}

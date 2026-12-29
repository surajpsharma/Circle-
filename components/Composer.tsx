"use client";
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { EMOJIS, MediaType } from "@/lib/chatMedia";
import { uploadMedia } from "@/lib/media";

/** Text, emoji, photo or video, and voice message. */
export default function Composer({ onText, onMedia, onType }: { onText: (body: string) => void; onMedia: (url: string, type: MediaType) => void; onType: () => void }) {
  const [draft, setDraft] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [seconds, setSeconds] = useState<number | null>(null); // recording time
  const recorder = useRef<MediaRecorder | null>(null);
  const keep = useRef(false);

  useEffect(() => {
    if (seconds === null) return;
    if (seconds >= 120) { finish(true); return; }
    const timer = setTimeout(() => setSeconds(seconds + 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  // Leaving the chat stops the microphone without sending.
  useEffect(() => () => { keep.current = false; if (recorder.current?.state === "recording") recorder.current.stop(); }, []);

  function write(value: string) {
    setDraft(value);
    onType();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    setEmoji(false);
    onText(body);
  }

  async function upload(file: File) {
    setMsg("");
    setBusy("Sending… 0%");
    try {
      const { url, isVideo, isAudio } = await uploadMedia(file, (p) => setBusy(`Sending… ${p}%`));
      onMedia(url, isAudio ? "audio" : isVideo ? "video" : "image");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not send.");
    }
    setBusy("");
  }

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) upload(file);
  }

  async function record() {
    setMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const parts: Blob[] = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = (rec.mimeType || "audio/webm").split(";")[0];
        if (keep.current) upload(new File(parts, `voice.${type.split("/")[1]}`, { type }));
      };
      recorder.current = rec;
      rec.start();
      setSeconds(0);
    } catch {
      setMsg("Allow the microphone to record a voice message.");
    }
  }

  function finish(send: boolean) {
    keep.current = send;
    if (recorder.current?.state === "recording") recorder.current.stop();
    setSeconds(null);
  }

  return (
    <div className="composer">
      {busy && <p className="muted">{busy}</p>}
      <p className="msg">{msg}</p>
      {emoji && <div className="emoji-grid">{EMOJIS.map((x) => <button type="button" key={x} onClick={() => write(draft + x)}>{x}</button>)}</div>}
      {seconds !== null ? (
        <div className="row recording">
          <button type="button" className="ghost" onClick={() => finish(false)}>✕ Cancel</button>
          <span className="grow">🔴 Recording {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
          <button type="button" aria-label="Send voice message" onClick={() => finish(true)}>➤</button>
        </div>
      ) : (
        <form className="row" onSubmit={submit}>
          <button type="button" className="icon" aria-label="Emoji" onClick={() => setEmoji(!emoji)}>😊</button>
          <label className="icon" aria-label="Photo or video">
            📎
            <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" onChange={pick} disabled={!!busy} hidden />
          </label>
          <input value={draft} onChange={(e) => write(e.target.value)} onFocus={() => setEmoji(false)} placeholder="Message" maxLength={2000} autoComplete="off" />
          {draft.trim()
            ? <button aria-label="Send">➤</button>
            : <button type="button" aria-label="Record voice message" onClick={record} disabled={!!busy}>🎤</button>}
        </form>
      )}
    </div>
  );
}

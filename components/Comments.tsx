"use client";
import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Post } from "@/lib/posts";

export default function Comments({ post, onChange, preview = 0 }: { post: Post; onChange: () => Promise<void>; preview?: number }) {
  const [msg, setMsg] = useState("");
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const sorted = [...post.comments].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const shown = !preview || all ? sorted : sorted.slice(-preview);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (!body || busy) return;
    setBusy(true);
    const { error } = await supabase().from("comments").insert({ post_id: post.id, body });
    setBusy(false);
    if (error) return setMsg(error.message);
    setMsg("");
    form.reset();
    await onChange();
  }

  return (
    <>
      {shown.length < sorted.length && (
        <button className="link" onClick={() => setAll(true)}>View all {sorted.length} replies</button>
      )}
      {shown.map((c) => (
        <p key={c.id} className="comment"><strong>@{c.author.username}</strong> {c.body}</p>
      ))}
      <form className="row" onSubmit={add}>
        <input name="body" placeholder="Say something…" maxLength={500} autoComplete="off" />
        <button disabled={busy}>➤</button>
      </form>
      <p className="msg">{msg}</p>
    </>
  );
}

"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Post } from "@/lib/posts";

export default function Comments({ post, userId, onChange, preview = 0 }: { post: Post; userId: string; onChange: () => Promise<void>; preview?: number }) {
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

  async function remove(id: string) {
    if (!confirm("Delete your reply?")) return;
    const { error } = await supabase().from("comments").delete().eq("id", id);
    if (error) return setMsg(error.message);
    await onChange();
  }

  return (
    <>
      {shown.length < sorted.length && (
        <button className="link" onClick={() => setAll(true)}>View all {sorted.length} replies</button>
      )}
      {shown.map((c) => (
        <p key={c.id} className="comment">
          <Link href={`/u/${c.author.username}`}><strong>@{c.author.username}</strong></Link> {c.body}
          {c.user_id === userId && <button className="link x" onClick={() => remove(c.id)} aria-label="Delete reply">✕</button>}
        </p>
      ))}
      <form className="row" onSubmit={add}>
        <input name="body" placeholder="Say something…" maxLength={500} autoComplete="off" />
        <button disabled={busy}>➤</button>
      </form>
      <p className="msg">{msg}</p>
    </>
  );
}

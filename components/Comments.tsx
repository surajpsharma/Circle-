"use client";
import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Post } from "@/lib/posts";

export default function Comments({ post, onChange }: { post: Post; onChange: () => Promise<void> }) {
  const [msg, setMsg] = useState("");

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (!body) return;
    const { error } = await supabase().from("comments").insert({ post_id: post.id, body });
    if (error) return setMsg(error.message);
    setMsg("");
    form.reset();
    await onChange();
  }

  return (
    <>
      {[...post.comments].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((c) => (
        <p key={c.id} className="comment"><strong>@{c.author.username}</strong> {c.body}</p>
      ))}
      <form className="row" onSubmit={add}>
        <input name="body" placeholder="Add a comment" maxLength={500} />
        <button>Send</button>
      </form>
      {msg && <p className="msg">{msg}</p>}
    </>
  );
}

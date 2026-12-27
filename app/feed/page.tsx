"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Post = {
  id: string;
  author_id: string;
  image_url: string;
  caption: string;
  author: { username: string };
  likes: { user_id: string }[];
  comments: { id: string; body: string; created_at: string; author: { username: string } }[];
};

export default function Feed() {
  const userId = useUserId();
  const [tab, setTab] = useState<"all" | "following">("all");
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    let query = supabase()
      .from("posts")
      .select(
        "id, author_id, image_url, caption, author:profiles!posts_author_id_fkey(username), likes(user_id), comments(id, body, created_at, author:profiles!comments_user_id_fkey(username))"
      )
      .order("created_at", { ascending: false })
      .limit(30);

    if (tab === "following") {
      const { data } = await supabase().from("follows").select("following_id").eq("follower_id", userId);
      query = query.in("author_id", [userId, ...(data ?? []).map((f) => f.following_id)]);
    }

    const { data, error } = await query;
    if (error) setMsg(error.message);
    else setPosts(data as unknown as Post[]);
  }, [userId, tab]);

  useEffect(() => { load(); }, [load]);

  async function run(action: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await action;
    setMsg(error?.message ?? "");
    await load();
  }

  function toggleLike(post: Post) {
    const liked = post.likes.some((l) => l.user_id === userId);
    run(
      liked
        ? supabase().from("likes").delete().eq("post_id", post.id).eq("user_id", userId!)
        : supabase().from("likes").insert({ post_id: post.id })
    );
  }

  async function addComment(e: FormEvent<HTMLFormElement>, postId: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (!body) return;
    await run(supabase().from("comments").insert({ post_id: postId, body }));
    form.reset();
  }

  return (
    <>
      <div className="tabs">
        <button className={tab === "all" ? "" : "ghost"} onClick={() => setTab("all")}>Everyone</button>
        <button className={tab === "following" ? "" : "ghost"} onClick={() => setTab("following")}>Following</button>
      </div>
      <p className="msg">{msg}</p>
      {!posts && <p>Loading…</p>}
      {posts?.map((post) => (
        <article key={post.id}>
          <strong>@{post.author.username}</strong>
          <img src={post.image_url.replace("/upload/", "/upload/f_auto,q_auto,w_800,c_limit/")} alt={post.caption || "Post"} />
          <div className="actions">
            <button className="ghost" onClick={() => toggleLike(post)}>
              {post.likes.some((l) => l.user_id === userId) ? "♥" : "♡"} {post.likes.length}
            </button>
            {post.author_id === userId && (
              <button className="ghost" onClick={() => confirm("Delete this post?") && run(supabase().from("posts").delete().eq("id", post.id))}>
                Delete
              </button>
            )}
          </div>
          {post.caption && <p>{post.caption}</p>}
          {[...post.comments].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((c) => (
            <p key={c.id} className="comment"><strong>@{c.author.username}</strong> {c.body}</p>
          ))}
          <form className="row" onSubmit={(e) => addComment(e, post.id)}>
            <input name="body" placeholder="Add a comment" maxLength={500} />
            <button>Send</button>
          </form>
        </article>
      ))}
      {posts && <p className="end">You're all caught up ✓</p>}
    </>
  );
}

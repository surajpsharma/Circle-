"use client";
import { useCallback, useEffect, useState } from "react";
import Comments from "@/components/Comments";
import Avatar from "@/components/Avatar";
import { ago, Post, POST_SELECT, posterOf, withSpark } from "@/lib/posts";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

export default function Feed() {
  const userId = useUserId();
  const [tab, setTab] = useState<"all" | "following">("all");
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    let query = supabase()
      .from("posts")
      .select(POST_SELECT)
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

  async function toggleLike(post: Post) {
    const liked = post.likes.some((l) => l.user_id === userId);
    setPosts((list) => list && withSpark(list, post.id, userId!));
    const { error } = liked
      ? await supabase().from("likes").delete().eq("post_id", post.id).eq("user_id", userId!)
      : await supabase().from("likes").insert({ post_id: post.id });
    if (error) { setMsg(error.message); await load(); }
  }

  return (
    <>
      <div className="tabs">
        <button className={tab === "all" ? "" : "ghost"} onClick={() => setTab("all")}>Everyone</button>
        <button className={tab === "following" ? "" : "ghost"} onClick={() => setTab("following")}>My people</button>
      </div>
      <p className="msg">{msg}</p>
      {!posts && <><div className="skeleton" /><div className="skeleton" /></>}
      {posts?.map((post) => (
        <article key={post.id}>
          <div className="who">
            <Avatar name={post.author.username} />
            <div className="grow"><strong>@{post.author.username}</strong><div className="muted">{ago(post.created_at)}</div></div>
          </div>
          {post.media_type === "video" ? (
            <video src={post.image_url} poster={posterOf(post.image_url)} controls playsInline preload="none" />
          ) : (
            <img src={post.image_url.replace("/upload/", "/upload/f_auto,q_auto,w_800,c_limit/")} alt={post.caption || "Post"} />
          )}
          <div className="actions">
            <button className={post.likes.some((l) => l.user_id === userId) ? "ghost on" : "ghost"} onClick={() => toggleLike(post)}>
              ✦ {post.likes.length} {post.likes.length === 1 ? "spark" : "sparks"}
            </button>
            {post.author_id === userId && (
              <button className="ghost" onClick={() => confirm("Delete this post?") && run(supabase().from("posts").delete().eq("id", post.id))}>
                Delete
              </button>
            )}
          </div>
          {post.caption && <p>{post.caption}</p>}
          <Comments post={post} onChange={load} preview={2} />
        </article>
      ))}
      {posts && <p className="end">You're all caught up ✓</p>}
    </>
  );
}

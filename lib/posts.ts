import { useCallback, useEffect, useState } from "react";
import { deleteMedia } from "./media";
import { supabase } from "./supabase";

type Author = { username: string; avatar_url: string | null };

export type Post = {
  id: string;
  author_id: string;
  image_url: string; // media URL: photo or video
  media_type: "image" | "video";
  caption: string;
  created_at: string;
  opens_at: string | null; // Time Capsule
  published_at: string;
  audience: "all" | "friends" | "family" | "college";
  author: Author;
  likes: { user_id: string }[];
  saves: { user_id: string }[]; // only ever my own
  comments: { id: string; user_id: string; body: string; created_at: string; author: { username: string } }[];
};

export const POST_SELECT =
  "id, author_id, image_url, media_type, caption, created_at, opens_at, published_at, audience, author:profiles!posts_author_id_fkey(username, avatar_url), likes(user_id), saves(user_id), comments(id, user_id, body, created_at, author:profiles!comments_user_id_fkey(username))";

export function ago(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
}

/** One post's actions, shared by the feed card, the post page and Loops. */
export function usePost(initial: Post, userId: string) {
  const [post, setPost] = useState(initial);
  const [msg, setMsg] = useState("");
  const [gone, setGone] = useState(false);
  useEffect(() => setPost(initial), [initial]);

  const reload = useCallback(async () => {
    const { data } = await supabase().from("posts").select(POST_SELECT).eq("id", initial.id).single();
    if (data) setPost(data as unknown as Post);
  }, [initial.id]);

  async function toggle(table: "likes" | "saves", force?: boolean) {
    const on = post[table].some((r) => r.user_id === userId);
    if (force === on) return;
    setPost((p) => ({ ...p, [table]: on ? p[table].filter((r) => r.user_id !== userId) : [...p[table], { user_id: userId }] }));
    const { error } = on
      ? await supabase().from(table).delete().eq("post_id", post.id).eq("user_id", userId)
      : await supabase().from(table).insert({ post_id: post.id });
    if (error) { setMsg(error.message); await reload(); }
  }

  async function remove() {
    if (!confirm("Delete this post?")) return;
    const { error } = await supabase().from("posts").delete().eq("id", post.id);
    if (error) return setMsg(error.message);
    setGone(true);
    deleteMedia(post.image_url);
  }

  async function share() {
    const url = `${location.origin}/p/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ url, title: "Circle" });
      else { await navigator.clipboard.writeText(url); setMsg("Link copied"); }
    } catch { /* the share sheet was closed */ }
  }

  return {
    post, msg, gone, reload, remove, share, toggle,
    sparked: post.likes.some((r) => r.user_id === userId),
    saved: post.saves.some((r) => r.user_id === userId),
  };
}

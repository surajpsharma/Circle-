"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PostCard from "@/components/PostCard";
import { Post, POST_SELECT } from "@/lib/posts";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

const PAGE = 10;

export default function Feed() {
  const userId = useUserId();
  const [tab, setTab] = useState<"all" | "following">("all");
  const [limit, setLimit] = useState(PAGE);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    (async () => {
      let query = supabase().from("posts").select(POST_SELECT).order("created_at", { ascending: false }).limit(limit);
      if (tab === "following") {
        const { data } = await supabase().from("follows").select("following_id").eq("follower_id", userId);
        query = query.in("author_id", [userId, ...(data ?? []).map((f) => f.following_id)]);
      }
      const { data, error } = await query;
      if (stale) return;
      if (error) setMsg(error.message);
      else setPosts(data as unknown as Post[]);
    })();
    return () => { stale = true; };
  }, [userId, tab, limit]);

  function choose(next: "all" | "following") {
    if (next === tab) return;
    setPosts(null);
    setLimit(PAGE);
    setTab(next);
  }

  return (
    <>
      <div className="tabs">
        <button className={tab === "all" ? "" : "ghost"} onClick={() => choose("all")}>Everyone</button>
        <button className={tab === "following" ? "" : "ghost"} onClick={() => choose("following")}>My people</button>
      </div>
      <p className="msg">{msg}</p>
      {!posts && <><div className="skeleton" /><div className="skeleton" /></>}
      {userId && posts?.map((p) => <PostCard key={p.id} initial={p} userId={userId} />)}
      {posts && !posts.length && <p className="end">Nothing here yet. <Link href="/people">Find people</Link> or <Link href="/new">share something</Link>.</p>}
      {posts && posts.length >= limit && <button className="ghost wide-btn" onClick={() => setLimit(limit + PAGE)}>Show older</button>}
      {posts && posts.length > 0 && posts.length < limit && <p className="end">You're all caught up ✓</p>}
    </>
  );
}

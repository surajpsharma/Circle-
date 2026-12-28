"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Comments from "@/components/Comments";
import Avatar from "@/components/Avatar";
import { Post, POST_SELECT, posterOf, withSpark } from "@/lib/posts";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

export default function Reels() {
  const userId = useUserId();
  const [reels, setReels] = useState<Post[] | null>(null);
  const [muted, setMuted] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const list = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase()
      .from("posts")
      .select(POST_SELECT)
      .eq("media_type", "video")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) setMsg(error.message);
    else setReels(data as unknown as Post[]);
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  // Play only the reel on screen.
  const count = reels?.length ?? 0;
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        const video = entry.target as HTMLVideoElement;
        if (entry.intersectionRatio >= 0.6) video.play().catch(() => {});
        else video.pause();
      }),
      { threshold: [0, 0.6] }
    );
    list.current?.querySelectorAll("video").forEach((v) => observer.observe(v));
    return () => observer.disconnect();
  }, [count]);

  async function toggleLike(post: Post) {
    const liked = post.likes.some((l) => l.user_id === userId);
    setReels((list) => list && withSpark(list, post.id, userId!));
    const { error } = liked
      ? await supabase().from("likes").delete().eq("post_id", post.id).eq("user_id", userId!)
      : await supabase().from("likes").insert({ post_id: post.id });
    if (error) { setMsg(error.message); await load(); }
  }

  if (!reels) return msg ? <p className="msg">{msg}</p> : <div className="skeleton" />;
  if (!reels.length) return <p>No loops yet. <Link href="/new">Upload the first one</Link>.</p>;

  return (
    <div className="reels" ref={list}>
      {reels.map((reel) => (
        <section key={reel.id} className="reel">
          <video
            src={reel.image_url}
            poster={posterOf(reel.image_url)}
            muted={muted}
            loop
            playsInline
            preload="none"
            onClick={() => setMuted(!muted)}
          />
          <div className="who">
            <Avatar name={reel.author.username} size={36} />
            <strong className="grow clip">@{reel.author.username}</strong>
            <button className="ghost" onClick={() => setMuted(!muted)}>{muted ? "🔇" : "🔊"}</button>
            <button className={reel.likes.some((l) => l.user_id === userId) ? "ghost on" : "ghost"} onClick={() => toggleLike(reel)}>
              ✦ {reel.likes.length}
            </button>
            <button className="ghost" onClick={() => setOpen(open === reel.id ? null : reel.id)}>
              💬 {reel.comments.length}
            </button>
          </div>
          {reel.caption && <p className="comment">{reel.caption}</p>}
          {msg && <p className="msg">{msg}</p>}
          {open === reel.id && (
            <div className="reel-comments"><Comments post={reel} onChange={load} /></div>
          )}
        </section>
      ))}
      <p className="end">You're all caught up ✓</p>
    </div>
  );
}

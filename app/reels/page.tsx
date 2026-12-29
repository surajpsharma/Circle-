"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Loop from "@/components/Loop";
import { Post, POST_SELECT } from "@/lib/posts";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

export default function Loops() {
  const userId = useUserId();
  const [loops, setLoops] = useState<Post[] | null>(null);
  const [muted, setMuted] = useState(true);
  const [msg, setMsg] = useState("");
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId) return;
    supabase().from("posts").select(POST_SELECT).eq("media_type", "video")
      .order("published_at", { ascending: false }).limit(20)
      .then(({ data, error }) => {
        if (error) setMsg(error.message);
        else setLoops(data as unknown as Post[]);
      });
  }, [userId]);

  // Play only the loop on screen.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        const video = entry.target.querySelector("video");
        if (entry.intersectionRatio >= 0.6) video?.play().catch(() => {});
        else video?.pause();
      }),
      { threshold: [0, 0.6] }
    );
    list.current?.querySelectorAll(".loop").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loops]);

  if (!loops || !userId) return msg ? <p className="msg">{msg}</p> : <div className="skeleton" />;
  if (!loops.length) return <p>No loops yet. <Link href="/new">Share the first one</Link>.</p>;

  return (
    <div className="loops" ref={list}>
      {loops.map((p) => <Loop key={p.id} initial={p} userId={userId} muted={muted} onMute={() => setMuted(!muted)} />)}
      <section className="loop end-card"><p>You're all caught up ✓</p><Link href="/feed">Back to Orbit</Link></section>
    </div>
  );
}

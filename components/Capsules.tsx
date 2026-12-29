"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import { openDate, timeLeft } from "@/lib/capsule";
import { supabase } from "@/lib/supabase";

type Capsule = { post_id: string; opens_at: string; author: { username: string; avatar_url: string | null } };

const SELECT = "post_id, opens_at, author:profiles(username, avatar_url)";

/** Other people's locked capsules: all of them, or just one (for a shared link). */
export default function Capsules({ userId, postId, onOpen, empty = null }: { userId: string; postId?: string; onOpen: () => void; empty?: React.ReactNode }) {
  const [list, setList] = useState<Capsule[] | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    let query = supabase().from("capsules").select(SELECT)
      .gt("opens_at", new Date().toISOString()).neq("author_id", userId).order("opens_at").limit(10);
    if (postId) query = query.eq("post_id", postId);
    const { data } = await query;
    setList((data ?? []) as unknown as Capsule[]);
  }, [userId, postId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // When a countdown ends, drop it from the strip and let the page fetch the post.
  const due = !!list?.some((c) => new Date(c.opens_at).getTime() <= now);
  useEffect(() => {
    if (due) load().then(onOpen);
  }, [due, load, onOpen]);

  if (!list) return null;
  if (!list.length) return <>{empty}</>;

  return (
    <div className="capsules">
      {list.map((c) => (
        <Link key={c.post_id} href={`/p/${c.post_id}`} className="capsule">
          <Avatar name={c.author.username} url={c.author.avatar_url} />
          <strong>@{c.author.username}</strong>
          <b>⏳ {timeLeft(c.opens_at, now)}</b>
          <span className="muted">{openDate(c.opens_at)}</span>
        </Link>
      ))}
    </div>
  );
}

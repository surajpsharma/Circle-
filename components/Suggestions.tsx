"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import { supabase } from "@/lib/supabase";

type Person = { id: string; username: string; avatar_url: string | null };

/** In the feed: a few people you do not follow yet. */
export default function Suggestions({ userId }: { userId: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [followed, setFollowed] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const [list, mine] = await Promise.all([
        supabase().from("profiles").select("id, username, avatar_url").neq("id", userId)
          .order("created_at", { ascending: false }).limit(50),
        supabase().from("follows").select("following_id").eq("follower_id", userId),
      ]);
      const known = new Set((mine.data ?? []).map((f) => f.following_id));
      setPeople((list.data ?? []).filter((p) => !known.has(p.id)).slice(0, 8));
    })();
  }, [userId]);

  async function follow(id: string) {
    const { error } = await supabase().from("follows").insert({ following_id: id });
    if (!error) setFollowed((list) => [...list, id]);
  }

  if (!people.length) return null;
  return (
    <section className="suggest">
      <strong>Suggested for you</strong>
      <div>
        {people.map((p) => (
          <div key={p.id} className="suggest-card">
            <Link href={`/u/${p.username}`}><Avatar name={p.username} url={p.avatar_url} size={56} /></Link>
            <Link href={`/u/${p.username}`} className="name">@{p.username}</Link>
            <button className={followed.includes(p.id) ? "ghost" : ""} disabled={followed.includes(p.id)} onClick={() => follow(p.id)}>
              {followed.includes(p.id) ? "Following" : "Follow"}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

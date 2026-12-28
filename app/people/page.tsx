"use client";
import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Person = { id: string; username: string; full_name: string };

export default function People() {
  const userId = useUserId();
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    const term = search.toLowerCase().replace(/[^a-z0-9_]/g, "");
    const [list, mine] = await Promise.all([
      supabase().from("profiles").select("id, username, full_name")
        .neq("id", userId).ilike("username", `%${term}%`).order("username").limit(30),
      supabase().from("follows").select("following_id").eq("follower_id", userId),
    ]);
    setMsg(list.error?.message ?? mine.error?.message ?? "");
    setPeople(list.data ?? []);
    setFollowing(new Set((mine.data ?? []).map((f) => f.following_id)));
  }, [userId, search]);

  useEffect(() => { load(); }, [load]);

  async function toggle(id: string) {
    const { error } = following.has(id)
      ? await supabase().from("follows").delete().eq("follower_id", userId!).eq("following_id", id)
      : await supabase().from("follows").insert({ following_id: id });
    if (error) setMsg(error.message);
    await load();
  }

  return (
    <>
      <h1>People</h1>
      <input className="search" placeholder="Search username" value={search} onChange={(e) => setSearch(e.target.value)} />
      <p className="msg">{msg}</p>
      {people.map((p) => (
        <div key={p.id} className="person">
          <Avatar name={p.username} />
          <div className="grow"><strong>@{p.username}</strong><div className="muted clip">{p.full_name}</div></div>
          <button className={following.has(p.id) ? "ghost" : ""} onClick={() => toggle(p.id)}>
            {following.has(p.id) ? "Following" : "Follow"}
          </button>
        </div>
      ))}
      {!people.length && <p>No one found yet.</p>}
    </>
  );
}

"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { MIN_SEARCH, searchTerm, startsWith } from "@/lib/search";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Person = { id: string; username: string; full_name: string; avatar_url: string | null };

export default function People() {
  const userId = useUserId();
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const [searched, setSearched] = useState("");
  const term = searchTerm(search);

  const load = useCallback(async () => {
    if (!userId) return;
    if (term.length < MIN_SEARCH) { setPeople([]); setSearched(""); return; }
    const [list, mine] = await Promise.all([
      supabase().from("profiles").select("id, username, full_name, avatar_url")
        .neq("id", userId).ilike("username", startsWith(term)).order("username").limit(30),
      supabase().from("follows").select("following_id").eq("follower_id", userId),
    ]);
    setMsg(list.error?.message ?? mine.error?.message ?? "");
    setPeople(list.data ?? []);
    setSearched(term);
    setFollowing(new Set((mine.data ?? []).map((f) => f.following_id)));
  }, [userId, term]);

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
      <h1>Search</h1>
      <input className="search" placeholder="Search username" value={search} onChange={(e) => setSearch(e.target.value)} />
      <p className="msg">{msg}</p>
      {term.length < MIN_SEARCH && <p className="end">Type a username to find someone.</p>}
      {term.length >= MIN_SEARCH && people.map((p) => (
        <div key={p.id} className="person">
          <Link href={`/u/${p.username}`}><Avatar name={p.username} url={p.avatar_url} /></Link>
          <Link href={`/u/${p.username}`} className="grow"><strong className="name">@{p.username}</strong><span className="muted clip">{p.full_name}</span></Link>
          <button className={following.has(p.id) ? "ghost" : ""} onClick={() => toggle(p.id)}>
            {following.has(p.id) ? "Following" : "Follow"}
          </button>
        </div>
      ))}
      {term.length >= MIN_SEARCH && searched === term && !people.length && <p className="end">No one found.</p>}
    </>
  );
}

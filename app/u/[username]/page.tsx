"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import CircleButtons from "@/components/CircleButtons";
import { report } from "@/lib/report";
import { photo, posterOf } from "@/lib/media";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Profile = { id: string; username: string; full_name: string; bio: string; link: string; avatar_url: string | null };
type Tile = { id: string; image_url: string; media_type: "image" | "video" };
type Person = { id: string; username: string; avatar_url: string | null };
type Tab = "posts" | "loops" | "kept";

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const userId = useUserId();
  const [profile, setProfile] = useState<Profile | null | undefined>();
  const [counts, setCounts] = useState({ posts: 0, followers: 0, following: 0 });
  const [following, setFollowing] = useState(false);
  const [tab, setTab] = useState<Tab>("posts");
  const [tiles, setTiles] = useState<Tile[] | null>(null);
  const [people, setPeople] = useState<{ title: string; list: Person[] } | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase().from("profiles")
      .select("id, username, full_name, bio, link, avatar_url").eq("username", username).maybeSingle();
    setProfile(data);
    if (!data) return;
    const count = (table: "posts" | "follows", column: string) =>
      supabase().from(table).select("*", { count: "exact", head: true }).eq(column, data.id);
    const [posts, followers, follows, mine] = await Promise.all([
      count("posts", "author_id"),
      count("follows", "following_id"),
      count("follows", "follower_id"),
      supabase().from("follows").select("following_id").eq("follower_id", userId).eq("following_id", data.id),
    ]);
    setCounts({ posts: posts.count ?? 0, followers: followers.count ?? 0, following: follows.count ?? 0 });
    setFollowing(!!mine.data?.length);
  }, [userId, username]);

  useEffect(() => { load(); }, [load]);

  const profileId = profile?.id;
  useEffect(() => {
    if (!profileId) return;
    let stale = false;
    setTiles(null);
    (async () => {
      let rows: Tile[] = [];
      if (tab === "kept") {
        const { data } = await supabase().from("saves")
          .select("post:posts(id, image_url, media_type)").order("created_at", { ascending: false }).limit(60);
        rows = ((data ?? []) as unknown as { post: Tile }[]).map((s) => s.post);
      } else {
        let query = supabase().from("posts").select("id, image_url, media_type")
          .eq("author_id", profileId).order("published_at", { ascending: false }).limit(60);
        if (tab === "loops") query = query.eq("media_type", "video");
        rows = (await query).data ?? [];
      }
      if (!stale) setTiles(rows);
    })();
    return () => { stale = true; };
  }, [profileId, tab]);

  async function follow() {
    const { error } = following
      ? await supabase().from("follows").delete().eq("follower_id", userId!).eq("following_id", profile!.id)
      : await supabase().from("follows").insert({ following_id: profile!.id });
    if (error) setMsg(error.message);
    await load();
  }

  async function message() {
    const { data, error } = await supabase().rpc("start_direct", { other: profile!.id });
    if (error) setMsg(error.message);
    else router.push(`/chat/${data}`);
  }

  async function showPeople(kind: "followers" | "following") {
    const [match, pick] = kind === "followers" ? ["following_id", "follower_id"] : ["follower_id", "following_id"];
    const { data } = await supabase().from("follows").select(pick).eq(match, profile!.id).limit(100);
    const ids = ((data ?? []) as unknown as Record<string, string>[]).map((r) => r[pick]);
    const { data: list } = await supabase().from("profiles").select("id, username, avatar_url").in("id", ids);
    setPeople({ title: kind === "followers" ? "In their orbit" : "Their people", list: list ?? [] });
  }

  async function logout() {
    await supabase().auth.signOut();
    router.push("/login");
  }

  if (profile === null) return <p>No one called @{username} here.</p>;
  if (!profile || !userId) return <div className="skeleton" />;
  const mine = profile.id === userId;

  return (
    <>
      <div className="hero card">
        <Avatar name={profile.username} url={profile.avatar_url} size={96} />
        <h1>{profile.full_name || profile.username}</h1>
        <div className="muted">@{profile.username}</div>
        {profile.bio && <p className="bio">{profile.bio}</p>}
        {profile.link && <a href={profile.link} target="_blank" rel="noopener noreferrer nofollow" className="clip">{profile.link.replace("https://", "")}</a>}
        <div className="stats">
          <div><b>{counts.posts}</b><span>posts</span></div>
          <button onClick={() => showPeople("followers")}><b>{counts.followers}</b><span>followers</span></button>
          <button onClick={() => showPeople("following")}><b>{counts.following}</b><span>following</span></button>
        </div>
        <div className="actions">
          {mine ? (
            <>
              <Link href="/profile" className="chip">Edit profile</Link>
              <Link href="/circles" className="chip">My Circles</Link>
              <button className="ghost" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <button className={following ? "ghost" : ""} onClick={follow}>{following ? "Following" : "Follow"}</button>
              <button className="ghost" onClick={message}>Message</button>
              <button className="ghost" onClick={async () => setMsg(await report(profile.id))}>Report</button>
            </>
          )}
        </div>
        <p className="msg">{msg}</p>
        {!mine && <CircleButtons key={profile.id} memberId={profile.id} />}
      </div>

      {people && (
        <div className="card">
          <div className="who"><strong className="grow">{people.title}</strong><button className="link" onClick={() => setPeople(null)}>Close</button></div>
          {!people.list.length && <p className="muted">No one yet.</p>}
          {people.list.map((p) => (
            <Link key={p.id} href={`/u/${p.username}`} className="person" onClick={() => setPeople(null)}>
              <Avatar name={p.username} url={p.avatar_url} /><strong>@{p.username}</strong>
            </Link>
          ))}
        </div>
      )}

      <div className="tabs">
        {(mine ? ["posts", "loops", "kept"] as Tab[] : ["posts", "loops"] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? "" : "ghost"} onClick={() => setTab(t)}>
            {t === "posts" ? "Posts" : t === "loops" ? "Loops" : "Kept"}
          </button>
        ))}
      </div>
      {!tiles && <div className="skeleton" />}
      {tiles && !tiles.length && <p className="end">Nothing here yet.</p>}
      <div className="grid">
        {tiles?.map((t) => (
          <Link key={t.id} href={`/p/${t.id}`}>
            <img src={t.media_type === "video" ? posterOf(t.image_url, 300) : photo(t.image_url, 300)} alt="" loading="lazy" />
            {t.media_type === "video" && <span>▶</span>}
          </Link>
        ))}
      </div>
    </>
  );
}

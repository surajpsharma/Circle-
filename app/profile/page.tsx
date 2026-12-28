"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import { supabase } from "@/lib/supabase";

type Profile = { id: string; username: string; full_name: string; bio: string };

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase().auth.getSession();
      if (!session) return router.replace("/login");
      const { data, error } = await supabase()
        .from("profiles")
        .select("id, username, full_name, bio")
        .eq("id", session.user.id)
        .single();
      if (error) setMsg(error.message);
      else setProfile(data);
    })();
  }, [router]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await supabase()
      .from("profiles")
      .update({ full_name: String(f.get("full_name")), bio: String(f.get("bio")) })
      .eq("id", profile!.id);
    setMsg(error ? error.message : "Saved");
  }

  async function logout() {
    await supabase().auth.signOut();
    router.push("/login");
  }

  if (!profile) return <p>{msg || "Loading…"}</p>;

  return (
    <>
      <div className="who"><Avatar name={profile.username} size={64} /><h1>@{profile.username}</h1></div>
      <form onSubmit={save}>
        <input name="full_name" placeholder="Full name" maxLength={60} defaultValue={profile.full_name} />
        <textarea name="bio" placeholder="Bio" maxLength={160} rows={3} defaultValue={profile.bio} />
        <button>Save</button>
      </form>
      <p className="msg">{msg}</p>
      <p />
      <button className="ghost" onClick={logout}>Log out</button>
    </>
  );
}

"use client";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { deleteMedia, uploadMedia } from "@/lib/media";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Profile = { username: string; full_name: string; bio: string; link: string; avatar_url: string | null };

export default function EditProfile() {
  const userId = useUserId();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    supabase().from("profiles").select("username, full_name, bio, link, avatar_url").eq("id", userId).single()
      .then(({ data, error }) => (error ? setMsg(error.message) : setProfile(data)));
  }, [userId]);

  async function changePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg("Uploading photo…");
    try {
      const { url } = await uploadMedia(file);
      const { error } = await supabase().from("profiles").update({ avatar_url: url }).eq("id", userId!);
      if (error) throw new Error(error.message);
      const old = profile!.avatar_url;
      if (old) deleteMedia(old);
      setProfile({ ...profile!, avatar_url: url });
      setMsg("Photo updated");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not upload.");
    }
    setBusy(false);
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    let link = String(f.get("link")).trim().replace(/^http:\/\//, "https://");
    if (link && !link.startsWith("https://")) link = `https://${link}`;
    const { error } = await supabase().from("profiles")
      .update({ full_name: String(f.get("full_name")), bio: String(f.get("bio")), link })
      .eq("id", userId!);
    setMsg(error ? error.message : "Saved ✓");
  }

  if (!profile) return msg ? <p className="msg">{msg}</p> : <div className="skeleton" />;

  return (
    <>
      <h1>Edit profile</h1>
      <div className="who">
        <Avatar name={profile.username} url={profile.avatar_url} size={80} />
        <label className="chip">
          Change photo
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={changePhoto} disabled={busy} hidden />
        </label>
      </div>
      <p />
      <form onSubmit={save}>
        <input name="full_name" placeholder="Full name" maxLength={60} defaultValue={profile.full_name} />
        <textarea name="bio" placeholder="Bio" maxLength={160} rows={3} defaultValue={profile.bio} />
        <input name="link" placeholder="Your link" maxLength={90} defaultValue={profile.link} />
        <button>Save</button>
      </form>
      <p className="msg">{msg}</p>
      <p><Link href={`/u/${profile.username}`}>← View my profile</Link></p>
    </>
  );
}

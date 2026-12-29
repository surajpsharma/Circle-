"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { CIRCLES } from "@/lib/circles";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Row = { kind: string; member_id: string; member: { username: string; avatar_url: string | null } };

export default function Circles() {
  const userId = useUserId();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!userId) return;
    supabase().from("circle_members").select("kind, member_id, member:profiles!circle_members_member_id_fkey(username, avatar_url)")
      .order("created_at").then(({ data, error }) => {
        if (error) setMsg(error.message);
        setRows((data ?? []) as unknown as Row[]);
      });
  }, [userId]);

  async function remove(row: Row) {
    const { error } = await supabase().from("circle_members").delete().eq("member_id", row.member_id).eq("kind", row.kind);
    if (error) return setMsg(error.message);
    setRows((list) => list!.filter((r) => r !== row));
  }

  if (!rows) return <div className="skeleton" />;

  return (
    <>
      <h1>My Circles</h1>
      <p className="muted">Only you can see these lists. To add someone, open their profile. <Link href="/people">Find people</Link></p>
      <p className="msg">{msg}</p>
      {CIRCLES.map((c) => {
        const members = rows.filter((r) => r.kind === c.id);
        return (
          <div key={c.id} className="card">
            <strong>{c.icon} {c.label} · {members.length}</strong>
            {!members.length && <p className="muted">No one yet.</p>}
            {members.map((r) => (
              <div key={r.member_id} className="person">
                <Avatar name={r.member.username} url={r.member.avatar_url} />
                <Link href={`/u/${r.member.username}`} className="grow"><strong>@{r.member.username}</strong></Link>
                <button className="link" onClick={() => remove(r)}>Remove</button>
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { ago } from "@/lib/posts";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Item = { kind: "spark" | "comment" | "follow"; actor: string; actor_avatar: string | null; post_id: string | null; detail: string | null; created_at: string };

export default function Activity() {
  const userId = useUserId();
  const [items, setItems] = useState<Item[] | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!userId) return;
    supabase().rpc("activity").then(({ data, error }) => {
      if (error) setMsg(error.message);
      setItems((data ?? []) as Item[]);
    });
  }, [userId]);

  return (
    <>
      <h1>Pulse</h1>
      <p className="msg">{msg}</p>
      {!items && <><div className="skeleton small" /><div className="skeleton small" /></>}
      {items && !items.length && <p className="end">Nothing new yet.</p>}
      {items?.map((i, n) => (
        <Link key={n} href={i.post_id ? `/p/${i.post_id}` : `/u/${i.actor}`} className="person">
          <Avatar name={i.actor} url={i.actor_avatar} />
          <div className="grow">
            <strong>@{i.actor}</strong>{" "}
            {i.kind === "spark" ? "sparked your post ✦" : i.kind === "follow" ? "started following you" : `replied: ${i.detail}`}
            <div className="muted">{ago(i.created_at)}</div>
          </div>
        </Link>
      ))}
    </>
  );
}

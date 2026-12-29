"use client";
import { useEffect, useState } from "react";
import { CIRCLES } from "@/lib/circles";
import { supabase } from "@/lib/supabase";

/** On someone's profile: put them in (or take them out of) your circles. */
export default function CircleButtons({ memberId }: { memberId: string }) {
  const [mine, setMine] = useState<string[] | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    supabase().from("circle_members").select("kind").eq("member_id", memberId)
      .then(({ data }) => setMine((data ?? []).map((r) => r.kind)));
  }, [memberId]);

  async function toggle(kind: string) {
    const on = mine!.includes(kind);
    const { error } = on
      ? await supabase().from("circle_members").delete().eq("member_id", memberId).eq("kind", kind)
      : await supabase().from("circle_members").insert({ member_id: memberId, kind });
    if (error) return setMsg(error.message);
    setMsg("");
    setMine(on ? mine!.filter((k) => k !== kind) : [...mine!, kind]);
  }

  if (!mine) return null;
  return (
    <>
      <div className="muted">Add to your circles</div>
      <div className="pick">
        {CIRCLES.map((c) => (
          <button key={c.id} className={mine.includes(c.id) ? "" : "ghost"} aria-pressed={mine.includes(c.id)} onClick={() => toggle(c.id)}>
            {c.icon} {c.label}{mine.includes(c.id) && " ✓"}
          </button>
        ))}
      </div>
      <p className="msg">{msg}</p>
    </>
  );
}

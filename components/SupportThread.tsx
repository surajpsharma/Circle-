"use client";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ago } from "@/lib/posts";
import { supabase } from "@/lib/supabase";

type Message = { id: string; from_admin: boolean; body: string; created_at: string };

/** The support chat, seen by the person (asAdmin false) or by the admin. */
export default function SupportThread({ userId, asAdmin = false }: { userId: string; asAdmin?: boolean }) {
  const [list, setList] = useState<Message[] | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase().from("support_messages").select("id, from_admin, body, created_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(100);
    if (error) setMsg(error.message);
    setList((data ?? []).reverse());
  }, [userId]);

  useEffect(() => {
    load();
    const channel = supabase().channel(`support-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `user_id=eq.${userId}` }, () => load())
      .subscribe();
    return () => { supabase().removeChannel(channel); };
  }, [userId, load]);

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [list]);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (!body || busy) return;
    setBusy(true);
    const { error } = await supabase().from("support_messages").insert({ user_id: userId, from_admin: asAdmin, body });
    setBusy(false);
    if (error) return setMsg(error.message);
    setMsg("");
    form.reset();
    await load();
  }

  return (
    <>
      <div className="thread">
        {list && !list.length && <p className="muted">{asAdmin ? "No messages." : "Write your problem here. The admin will reply in this chat."}</p>}
        {list?.map((m) => (
          <div key={m.id} className={m.from_admin === asAdmin ? "sbubble mine-s" : "sbubble theirs-s"}>
            {m.body}
            <small>{m.from_admin && !asAdmin ? "Support · " : ""}{ago(m.created_at)}</small>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="row" onSubmit={send}>
        <input name="body" placeholder="Message" maxLength={2000} autoComplete="off" />
        <button disabled={busy}>➤</button>
      </form>
      <p className="msg">{msg}</p>
    </>
  );
}

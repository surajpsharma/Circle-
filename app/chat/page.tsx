"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Conversation, CONVERSATION_SELECT, titleOf } from "@/lib/chat";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Person = { id: string; username: string };

export default function Chats() {
  const router = useRouter();
  const userId = useUserId();
  const [chats, setChats] = useState<Conversation[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Person[]>([]);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase().from("conversations")
      .select(CONVERSATION_SELECT).order("last_message_at", { ascending: false }).limit(50);
    if (error) setMsg(error.message);
    else setChats(data as unknown as Conversation[]);
  }, [userId]);

  useEffect(() => {
    load();
    // Refresh the list when a message arrives in any of my chats.
    const channel = supabase().channel("chat-list")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => load())
      .subscribe();
    return () => { supabase().removeChannel(channel); };
  }, [load]);

  useEffect(() => {
    if (!userId || !picking) return;
    const term = search.toLowerCase().replace(/[^a-z0-9_]/g, "");
    supabase().from("profiles").select("id, username").neq("id", userId)
      .ilike("username", `%${term}%`).order("username").limit(20)
      .then(({ data }) => setPeople(data ?? []));
  }, [userId, picking, search]);

  async function open(rpc: "start_direct" | "create_group", args: object) {
    const { data, error } = await supabase().rpc(rpc, args);
    if (error) setMsg(error.message);
    else router.push(`/chat/${data}`);
  }

  function toggle(p: Person) {
    setPicked((list) => list.some((x) => x.id === p.id) ? list.filter((x) => x.id !== p.id) : [...list, p]);
  }

  function createGroup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name")).trim();
    if (name) open("create_group", { group_name: name, member_ids: picked.map((p) => p.id) });
  }

  return (
    <>
      <h1>Chats</h1>
      <button onClick={() => setPicking(!picking)}>{picking ? "Close" : "New chat or group"}</button>
      <p className="msg">{msg}</p>

      {picking && (
        <>
          <p>Tap <strong>Message</strong> for one person, or <strong>Add</strong> people to make a group.</p>
          <input className="search" placeholder="Search username" value={search} onChange={(e) => setSearch(e.target.value)} />
          {people.map((p) => (
            <div key={p.id} className="person">
              <strong>@{p.username}</strong>
              <div className="actions">
                <button className="ghost" onClick={() => toggle(p)}>{picked.some((x) => x.id === p.id) ? "Added ✓" : "Add"}</button>
                <button onClick={() => open("start_direct", { other: p.id })}>Message</button>
              </div>
            </div>
          ))}
          {picked.length > 0 && (
            <form onSubmit={createGroup}>
              <p>Group with {picked.map((p) => `@${p.username}`).join(", ")}</p>
              <input name="name" placeholder="Group name" maxLength={50} required />
              <button>Create group</button>
            </form>
          )}
        </>
      )}

      {!chats && <p>Loading…</p>}
      {chats && !chats.length && <p>No chats yet.</p>}
      {chats && userId && chats.map((c) => (
        <Link key={c.id} href={`/chat/${c.id}`} className="person chat-item">
          <strong>{titleOf(c, userId)}</strong>
          {c.is_group && <span>{c.conversation_members.length} members</span>}
        </Link>
      ))}
    </>
  );
}

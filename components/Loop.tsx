"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import Comments from "./Comments";
import { audienceTag } from "@/lib/circles";
import { report } from "@/lib/report";
import { posterOf } from "@/lib/media";
import { Post, usePost } from "@/lib/posts";

export default function Loop({ initial, userId, muted, onMute }: { initial: Post; userId: string; muted: boolean; onMute: () => void }) {
  const { post, msg, gone, reload, share, toggle, sparked, saved } = usePost(initial, userId);
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const [note, setNote] = useState("");
  if (gone) return null;
  const poster = posterOf(post.image_url);

  return (
    <section className="loop">
      {wide && <div className="loop-back" style={{ backgroundImage: `url("${poster}")` }} />}
      <video
        ref={video}
        className={wide ? "wide" : ""}
        src={post.image_url}
        poster={poster}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => setWide(e.currentTarget.videoWidth > e.currentTarget.videoHeight * 1.05)}
        onClick={() => { const v = video.current!; if (v.paused) v.play(); else v.pause(); }}
      />
      <div className="rail">
        <Link href={`/u/${post.author.username}`}><Avatar name={post.author.username} url={post.author.avatar_url} size={46} /></Link>
        <button className={sparked ? "on" : ""} onClick={() => toggle("likes")}><b>✦</b>{post.likes.length}</button>
        <button onClick={() => setOpen(true)}><b>❝</b>{post.comments.length}</button>
        <button className={saved ? "on" : ""} onClick={() => toggle("saves")}><b>⚑</b>{saved ? "Kept" : "Keep"}</button>
        <button onClick={share}><b>↗</b>Share</button>
        {post.author_id !== userId && <button onClick={async () => setNote(await report(post.author_id, post.id))}><b>⚠</b>Report</button>}
        <button onClick={onMute}><b>{muted ? "🔇" : "🔊"}</b>Sound</button>
      </div>
      <div className="loop-text">
        <Link href={`/u/${post.author.username}`}>@{post.author.username}</Link>
        {post.audience !== "all" && <span> · {audienceTag(post.audience)}</span>}
        {post.caption && <p>{post.caption}</p>}
        {(note || msg) && <p>{note || msg}</p>}
      </div>
      {open && (
        <div className="sheet">
          <div className="who"><strong className="grow">Replies</strong><button className="link" onClick={() => setOpen(false)}>Close</button></div>
          <Comments post={post} userId={userId} onChange={reload} />
        </div>
      )}
    </section>
  );
}

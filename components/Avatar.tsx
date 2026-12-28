import { avatarSrc } from "@/lib/media";

/** A coloured ring unique to each username: Circle's signature mark. */
export default function Avatar({ name, url, size = 40, online = false }: { name: string; url?: string | null; size?: number; online?: boolean }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      className={online ? "avatar online" : "avatar"}
      style={{ width: size, height: size, fontSize: size * 0.42, ["--hue" as string]: hue }}
      aria-hidden
    >
      {url ? <img src={avatarSrc(url)} alt="" /> : <span>{name.replace("@", "").charAt(0).toUpperCase()}</span>}
    </span>
  );
}

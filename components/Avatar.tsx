/** A coloured ring unique to each username: Circle's signature mark. */
export default function Avatar({ name, size = 40, online = false }: { name: string; size?: number; online?: boolean }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      className={online ? "avatar online" : "avatar"}
      style={{ width: size, height: size, fontSize: size * 0.42, ["--hue" as string]: hue }}
      aria-hidden
    >
      <span>{name.replace("@", "").charAt(0).toUpperCase()}</span>
    </span>
  );
}

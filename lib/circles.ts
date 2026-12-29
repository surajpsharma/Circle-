export const CIRCLES = [
  { id: "friends", label: "Friends", icon: "🤝" },
  { id: "family", label: "Family", icon: "🏠" },
  { id: "college", label: "College", icon: "🎓" },
] as const;

export const audienceTag = (audience: string) => {
  const c = CIRCLES.find((c) => c.id === audience);
  return c ? `${c.icon} ${c.label}` : "";
};

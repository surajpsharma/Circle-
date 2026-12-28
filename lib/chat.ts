export type Conversation = {
  id: string;
  is_group: boolean;
  name: string | null;
  conversation_members: {
    user_id: string;
    last_delivered_at: string | null;
    last_read_at: string | null;
    profile: { username: string; avatar_url: string | null };
  }[];
};

export const CONVERSATION_SELECT =
  "id, is_group, name, conversation_members(user_id, last_delivered_at, last_read_at, profile:profiles!conversation_members_user_id_fkey(username, avatar_url))";

export const avatarOf = (c: Conversation, userId: string) =>
  c.is_group ? null : c.conversation_members.find((m) => m.user_id !== userId)?.profile.avatar_url;

export function titleOf(c: Conversation, userId: string) {
  if (c.is_group) return c.name ?? "Group";
  const other = c.conversation_members.find((m) => m.user_id !== userId);
  return other ? `@${other.profile.username}` : "Chat";
}

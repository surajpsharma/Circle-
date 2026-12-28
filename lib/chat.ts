export type Conversation = {
  id: string;
  is_group: boolean;
  name: string | null;
  conversation_members: { user_id: string; profile: { username: string } }[];
};

export const CONVERSATION_SELECT =
  "id, is_group, name, conversation_members(user_id, profile:profiles!conversation_members_user_id_fkey(username))";

export function titleOf(c: Conversation, userId: string) {
  if (c.is_group) return c.name ?? "Group";
  const other = c.conversation_members.find((m) => m.user_id !== userId);
  return other ? `@${other.profile.username}` : "Chat";
}

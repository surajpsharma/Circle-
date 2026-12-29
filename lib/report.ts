import { supabase } from "./supabase";

/** Sends a report to the admin and returns a line to show the person. */
export async function report(targetUser: string, postId: string | null = null) {
  const reason = prompt("What is wrong? The admin will review it.")?.trim();
  if (!reason) return "";
  if (reason.length < 3) return "Please write a little more.";
  const { error } = await supabase().from("reports").insert({ target_user: targetUser, post_id: postId, reason: reason.slice(0, 500) });
  return error ? error.message : "Report sent. Thank you.";
}

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./supabase";

/** Returns the signed-in user's id, or sends visitors to the login page. */
export function useUserId() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => {
      if (data.session) setUserId(data.session.user.id);
      else router.replace("/login");
    });
  }, [router]);

  return userId;
}

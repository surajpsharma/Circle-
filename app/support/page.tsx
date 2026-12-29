"use client";
import SupportThread from "@/components/SupportThread";
import { useUserId } from "@/lib/useUserId";

export default function Support() {
  const userId = useUserId();
  if (!userId) return <div className="skeleton" />;
  return (
    <>
      <h1>🛟 Support</h1>
      <SupportThread userId={userId} />
    </>
  );
}

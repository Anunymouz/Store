import { connection } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { countUnreadNotifications } from "@/lib/notifications/service";

/** Unread notification count badge; renders nothing for signed-out users or a zero count. Wrap in <Suspense fallback={null}>. */
export async function UnreadCount({ className = "" }: { className?: string }) {
  await connection();
  const user = await currentUser();
  if (!user) return null;
  const count = await countUnreadNotifications(user.id);
  if (count === 0) return null;
  return (
    <span
      data-testid="unread-count"
      aria-label={`${count} unread`}
      className={`ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-amber px-1.5 text-xs font-bold text-ink ${className}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

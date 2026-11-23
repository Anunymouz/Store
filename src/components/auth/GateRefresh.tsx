"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

/**
 * Lives in the 401 placeholder under the auth card. Next keeps a 401 fallback on screen until the path
 * changes, so once the card has signed the user in and closed on this same path (no `?auth=` left), the
 * page is loaded again to show what it guards. The server only renders the placeholder while `?auth=` is
 * in the URL, so this cannot loop.
 */
export function GateRefresh() {
  const cardOpen = useSearchParams().has("auth");
  useEffect(() => {
    if (!cardOpen) window.location.reload();
  }, [cardOpen]);
  return null;
}

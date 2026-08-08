"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Re-fetches the server components of the current route on an interval, so the
 * live board stays current without a manual reload. Pauses while the tab is in
 * the background — agents leave this page open all day on their phones.
 */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      setUpdatedAt(new Date());
    }, seconds * 1000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
        setUpdatedAt(new Date());
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, seconds]);

  return (
    <p className="text-xs text-slate-400">
      {updatedAt
        ? `Updated ${updatedAt.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        : `Refreshes every ${seconds}s`}
    </p>
  );
}

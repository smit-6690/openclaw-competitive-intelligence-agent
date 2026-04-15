"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

interface AutoRefreshProps {
  status: string;
}

const ACTIVE_STATUSES = new Set(["PENDING", "RUNNING", "NEEDS_REVIEW"]);

export function AutoRefresh({ status }: AutoRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    if (!ACTIVE_STATUSES.has(status)) {
      return;
    }

    const timer = window.setInterval(() => {
      router.refresh();
    }, 5000);

    return () => window.clearInterval(timer);
  }, [router, status]);

  if (!ACTIVE_STATUSES.has(status)) {
    return null;
  }

  return <p className="muted">Auto-refreshing every 5 seconds while this run is active.</p>;
}

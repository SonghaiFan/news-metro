"use client";

import {
  useEffect,
  useRef,
  type RefObject,
} from "react";
import type { MapAgentActivity } from "@/features/map-agent/types.ts";

/** Keeps the newest agent activity visible as streaming events arrive. */
export function useAgentActivityAutoScroll(
  activities: readonly MapAgentActivity[] | undefined,
): RefObject<HTMLOListElement | null> {
  const activityListRef = useRef<HTMLOListElement | null>(null);

  useEffect(() => {
    const activityList = activityListRef.current;
    if (!activityList || !activities?.length) return;

    activityList.scrollTop = activityList.scrollHeight;
  }, [activities]);

  return activityListRef;
}

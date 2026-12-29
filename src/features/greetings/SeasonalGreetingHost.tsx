import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GREETINGS_ACTIVE_QUERY_KEY, getActiveSeasonalGreeting } from "./greetingsApi";
import { isGreetingInWindow, type SeasonalGreeting } from "./types";

const LazySeasonalGreetingModal = React.lazy(() =>
  import("./SeasonalGreetingModal").then((mod) => ({
    default: mod.SeasonalGreetingModal,
  })),
);

function getSeenStorageKey(greeting: SeasonalGreeting): string {
  return `unb_greeting_seen:${greeting.campaign_key}:v${greeting.display_version}`;
}

function hasSeenGreeting(storageKey: string): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

function markGreetingSeen(storageKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, "1");
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function SeasonalGreetingHost() {
  const isClient = typeof window !== "undefined";
  const [readyToShow, setReadyToShow] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const { data: activeGreeting } = useQuery<SeasonalGreeting | null>({
    queryKey: GREETINGS_ACTIVE_QUERY_KEY,
    queryFn: async () => {
      const res = await getActiveSeasonalGreeting();
      if (!res.success) return null;
      return res.data;
    },
    enabled: isClient,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const storageKey = activeGreeting ? getSeenStorageKey(activeGreeting) : null;
  const isEligible =
    isClient &&
    activeGreeting !== null &&
    activeGreeting !== undefined &&
    storageKey !== null &&
    isGreetingInWindow(activeGreeting) &&
    dismissedKey !== storageKey &&
    !hasSeenGreeting(storageKey);

  useEffect(() => {
    if (!isEligible) {
      setReadyToShow(false);
      return;
    }

    const timerId = window.setTimeout(() => {
      setReadyToShow(true);
    }, 350);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [isEligible, storageKey]);

  const handleDismiss = useCallback(() => {
    if (!storageKey) return;
    markGreetingSeen(storageKey);
    setDismissedKey(storageKey);
    setReadyToShow(false);
  }, [storageKey]);

  if (!isEligible || !readyToShow || !activeGreeting) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazySeasonalGreetingModal greeting={activeGreeting} onDismiss={handleDismiss} />
    </Suspense>
  );
}

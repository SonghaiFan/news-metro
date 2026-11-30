"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { loadRouteFinders } from "@/features/routes/services/routeCapabilities.ts";
import type { RouteFinder, RouteRequest } from "@/features/routes/types.ts";

interface RouteFinderController {
  availableFinders: RouteFinder[];
  selectedFinderId: string;
  selectedFinder: RouteFinder | undefined;
  errorMessage: string | null;
  isUnavailable: boolean;
  selectFinder: (event: ChangeEvent<HTMLSelectElement>) => void;
  retry: () => void;
  findRoute: () => void;
}

export function useRouteFinder(onFindRoute: (request: RouteRequest) => void): RouteFinderController {
  const [availableFinders, setAvailableFinders] = useState<RouteFinder[]>([]);
  const [selectedFinderId, setSelectedFinderId] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setErrorMessage(null);
    loadRouteFinders(controller.signal).then(finders => {
      if (controller.signal.aborted) return;
      setAvailableFinders(finders);
      setSelectedFinderId(current => finders.some(finder => finder.id === current)
        ? current : (finders.find(finder => finder.default) ?? finders[0])!.id);
    }).catch(error => {
      if (!controller.signal.aborted) setErrorMessage(error instanceof Error ? error.message : "Could not load path finders.");
    });
    return () => controller.abort();
  }, [retryVersion]);
  const selectedFinder = availableFinders.find(finder => finder.id === selectedFinderId);
  return {
    availableFinders, selectedFinderId, selectedFinder, errorMessage,
    isUnavailable: !selectedFinder || errorMessage !== null,
    selectFinder: event => setSelectedFinderId(event.target.value),
    retry: () => setRetryVersion(version => version + 1),
    findRoute: () => {
      if (selectedFinder && !errorMessage) onFindRoute({
        direction: "ascending", maxStops: 0, ...selectedFinder.defaults, kind: selectedFinder.id,
      });
    },
  };
}

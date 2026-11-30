"use client";

import dynamic from "next/dynamic";
import type { DemoEdition } from "@/features/demo/services/demoEdition";

interface NewsStationMapProps {
  initialEdition?: DemoEdition;
}

const NewsStationMap = dynamic<NewsStationMapProps>(() => import("@/client/app/App.jsx"), {
  ssr: false,
});

export default function NewsStationMapPage({ initialEdition }: NewsStationMapProps) {
  return <NewsStationMap initialEdition={initialEdition} />;
}

import NewsStationMap from "@/app/news-station-map";
import { prepareDemoEdition } from "@/features/demo/services/demoEdition";

export const metadata = {
  title: "Demo | News Metro",
  description: "Explore a fixed demo edition without running a news search.",
};

export default async function DemoPage() {
  return <NewsStationMap initialEdition={await prepareDemoEdition()} />;
}

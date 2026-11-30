import { notFound } from "next/navigation";
import { MapAgentDebugViewer } from "./MapAgentDebugViewer";

export const dynamic = "force-dynamic";

export default function DebugPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <MapAgentDebugViewer />;
}

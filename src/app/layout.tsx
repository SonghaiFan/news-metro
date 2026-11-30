import type { ReactNode } from "react";
// tailwind.css imports the legacy sheets into their cascade layer, so this is
// the only stylesheet the app loads and the ordering lives in one place.
import "@/client/styles/tailwind.css";

export const metadata = {
  title: "News Metro",
  description: "Turn news coverage into an explorable and editable metro map.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html className="bg-paper" lang="en">
      <body className="m-0 min-h-dvh min-w-80 overflow-x-hidden bg-paper text-ink">{children}</body>
    </html>
  );
}

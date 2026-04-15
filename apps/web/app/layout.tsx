import type { Metadata } from "next";
import { ReactNode } from "react";
import "./styles.css";

export const metadata: Metadata = {
  title: "OpenClaw Competitive Intelligence Agent",
  description: "Production-style MVP dashboard"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main className="app-shell">{children}</main>
      </body>
    </html>
  );
}

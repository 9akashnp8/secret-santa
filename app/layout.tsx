import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Our Secret Santa draw.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#b3261e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

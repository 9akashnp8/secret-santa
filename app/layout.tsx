import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Marcellus_SC } from "next/font/google";
import "./globals.css";

const ui = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
  variable: "--font-ui",
});

const engrave = Marcellus_SC({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-engrave",
});

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Our Secret Santa draw.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#9e1b32",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${ui.variable} ${engrave.variable}`}>
      <body>{children}</body>
    </html>
  );
}

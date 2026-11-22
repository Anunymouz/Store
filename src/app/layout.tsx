import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { Splash } from "@/components/Splash";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: "Needam",
  description: "Say what you need. Sellers come to you.",
  icons: { apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#0B7A6F",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} h-full antialiased`}>
      <body className="min-h-full font-sans font-medium">
        <AppShell>{children}</AppShell>
        <Splash />
      </body>
    </html>
  );
}

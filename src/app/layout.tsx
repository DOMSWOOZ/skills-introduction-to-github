import type { Metadata } from "next";
import "./globals.css";
import { RealmProvider } from "@/components/RealmProvider";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  metadataBase: new URL("https://chibizonerealm.com"),
  title: "CHiBi ZONE REALM — Atlas, Archive & Rewards",
  description:
    "CHiBi ZONE Bedrock Survival Realm companion: World Atlas & Nether coordinates, Realm Archive memories, Daily Check-In Loot Reel, and Real-World Marketplace.",
  icons: {
    icon: "/assets/favicon.png",
    apple: "/assets/apple-touch-icon.png",
  },
  openGraph: {
    title: "CHiBi ZONE REALM",
    description:
      "Check in daily, share builds, and redeem Emeralds for real Minecraft prizes.",
    url: "https://chibizonerealm.com",
    siteName: "CHiBi ZONE REALM",
    type: "website",
    images: [
      {
        url: "/assets/og-chibizone-realm.png",
        width: 1200,
        height: 630,
        alt: "CHiBi ZONE REALM",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CHiBi ZONE REALM",
    description:
      "Check in daily, share builds, and redeem Emeralds for real Minecraft prizes.",
    images: ["/assets/og-chibizone-realm.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-[#6BC349]/30 selection:text-[#F3F4F6]">
        <RealmProvider>
          <AppShell>{children}</AppShell>
        </RealmProvider>
      </body>
    </html>
  );
}

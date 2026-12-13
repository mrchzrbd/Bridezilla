import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { Shell } from "@/components/Shell";
import { GIFT } from "@/config/gift";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
const names = GIFT.travellers.map((t) => t.name).join(" & ");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: `Honeymoon HQ · ${names}`, template: "%s · Honeymoon HQ" },
  description: "Our honeymoon, from first ideas to every booked detail.",
  openGraph: {
    title: `Honeymoon HQ · ${names}`,
    description: "A little gift: our honeymoon headquarters.",
    images: [{ url: "/og.png", width: 1200, height: 630 }],
    type: "website",
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
  // a private gift: keep it out of search engines
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#faf7f2", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}

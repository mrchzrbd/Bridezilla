import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { PlayerProvider } from "@/lib/player";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: { default: "Wedding music", template: "%s · Wedding music" },
  description: "Our wedding playlists, moment by moment.",
  icons: { icon: "/icon.svg" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#faf7f2", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <PlayerProvider>
            <Shell>{children}</Shell>
          </PlayerProvider>
        </StoreProvider>
      </body>
    </html>
  );
}

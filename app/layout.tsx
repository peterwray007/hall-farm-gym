import type { Metadata } from "next";
import "./globals.css";
import SiteAnalytics from "./site-analytics";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.hallfarmgym.com"),
  title: "Hall Farm Gym | Private gym in Stapleford",
  description: "Private gym hire, personal training and small groups with WrayFitness in Stapleford, Lincolnshire.",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        {children}
        <SiteAnalytics />
        <footer className="sitefooter">The Hall Farm Gym · Operated by Peter Wray trading as WrayFitness</footer>
      </body>
    </html>
  );
}

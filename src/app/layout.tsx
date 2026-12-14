import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Salon Booking",
  description: "Add, see, move and cancel salon appointments.",
  // iPhone: full screen and the right name when added from Safari's Share menu.
  appleWebApp: { capable: true, title: "Salon Booking", statusBarStyle: "default" },
};

// viewportFit "cover" lets the bottom menu sit above the iPhone home bar (safe area).
export const viewport: Viewport = { themeColor: "#6b2d5c", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <BottomNav />
      </body>
    </html>
  );
}

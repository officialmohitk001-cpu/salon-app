import type { MetadataRoute } from "next";

// Tells phones how to install the app on the home screen: name, icon, full screen, open at the bookings list.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Salon Booking",
    short_name: "Salon Booking",
    description: "Add, see, move and cancel salon appointments.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#6b2d5c",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

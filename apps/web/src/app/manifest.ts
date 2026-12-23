import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SpeakGround",
    short_name: "SpeakGround",
    description: "A private home for the SpeakGround English meetup.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4faff",
    theme_color: "#9ed4f8",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

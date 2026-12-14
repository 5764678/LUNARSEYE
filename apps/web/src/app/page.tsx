import { preload } from "react-dom";

import { Overview } from "@/features/overview/overview";

export default function Page() {
  // Start the 1.7 MB Moon texture with the document instead of after the canvas mounts, so
  // the Moon is the first thing drawn. Only here: the other four routes never draw the globe.
  // `build-web-texture` writes this file name; the address is the one the globe loads, and
  // `crossOrigin` matches the texture loader's, so the browser reuses the preload.
  preload("/textures/moon/moon-color.jpg", { as: "image", fetchPriority: "high", crossOrigin: "anonymous" });
  return <Overview />;
}

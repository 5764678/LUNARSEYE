import { Overview } from "@/features/overview/overview";

export default function Page() {
  // The Moon texture is preloaded by <Overview> itself (a client component), not here: a hint
  // made in a server component travels in the route's data, and Next hands that data to every
  // page that prefetches this route, so the other four pages would also download 1.7 MB.
  return <Overview />;
}

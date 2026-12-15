"use client";

import { Suspense, useState } from "react";
import { useStore } from "@/lib/store";
import { Skeleton } from "@/components/ui";
import { Workspace } from "./Workspace";
import { Landing } from "./Landing";

/**
 * Explore: one workspace with every filter inline, the results and a live map side by side,
 * then ideas for when they don't know where to start.
 */
export default function DiscoverPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70svh] w-full" />}>
      <Explore />
    </Suspense>
  );
}

function Explore() {
  const { s } = useStore();
  const [month, setMonth] = useState(s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7);
  return (
    <div className="space-y-12">
      <Workspace onMonth={setMonth} />
      <Landing month={month} />
    </div>
  );
}

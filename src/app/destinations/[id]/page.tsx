import { notFound } from "next/navigation";
import { ALL, BY_ID } from "@/data/destinations";
import { DestinationGuide } from "./DestinationGuide";

export function generateStaticParams() {
  return ALL.map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const d = BY_ID[(await params).id];
  return d ? { title: d.name, description: d.tagline } : {};
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const d = BY_ID[(await params).id];
  if (!d) notFound();
  return <DestinationGuide id={d.id} />;
}

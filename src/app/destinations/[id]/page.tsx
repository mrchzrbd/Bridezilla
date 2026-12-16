import { notFound } from "next/navigation";
import { ALL, BY_ID } from "@/data/destinations";
import { DestinationGuide } from "./DestinationGuide";

export function generateStaticParams() {
  return ALL.map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (id.startsWith("t-")) return { title: "Our trip" };
  const d = BY_ID[id];
  return d ? { title: d.name, description: d.tagline } : {};
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  // trips the couple built live in their shared space: the page finds them on the client
  if (id.startsWith("t-")) return <DestinationGuide id={id} />;
  const d = BY_ID[id];
  if (!d) notFound();
  return <DestinationGuide id={d.id} />;
}

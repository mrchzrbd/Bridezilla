import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DESTINATIONS, byId } from "@/data/destinations";
import { Guide } from "./Guide";

export function generateStaticParams() {
  return DESTINATIONS.map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const d = byId((await params).id);
  return d ? { title: d.name, description: d.tagline } : {};
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!byId(id)) notFound();
  return <Guide id={id} />;
}

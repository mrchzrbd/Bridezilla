import { notFound } from "next/navigation";
import { GUIDES, GUIDE_BY_ID } from "@/data/guides";
import { GuideArticle } from "./GuideArticle";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const g = GUIDE_BY_ID[(await params).id];
  return g ? { title: g.title.en } : {};
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const g = GUIDE_BY_ID[(await params).id];
  if (!g) notFound();
  return <GuideArticle id={g.id} />;
}

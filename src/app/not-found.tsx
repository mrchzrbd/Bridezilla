import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-20 text-center">
      <p className="eyebrow mb-3">404</p>
      <h1 className="display text-[36px]">Lost on honeymoon? · Perdus en lune de miel ?</h1>
      <Link href="/" className="btn btn-primary mt-8">Home · Accueil</Link>
    </div>
  );
}

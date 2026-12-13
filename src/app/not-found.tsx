import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-lg p-10 text-center">
      <h1 className="script text-5xl text-terra-500">Lost on honeymoon?</h1>
      <p className="mt-3 text-muted">This page wandered off. Happens to the best of us.</p>
      <Link href="/" className="btn btn-primary mt-6">Back home</Link>
    </div>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card text-center py-16">
      <p className="text-6xl mb-4">🛡️</p>
      <h1 className="text-2xl font-extrabold">Page not found</h1>
      <p className="text-slate-400 mt-2">That route isn&apos;t part of ARMOUR.</p>
      <Link href="/" className="btn-primary inline-flex mt-5">
        Back to dashboard
      </Link>
    </div>
  );
}

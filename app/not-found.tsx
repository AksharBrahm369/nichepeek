import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-24">
      <h1 className="text-[2.4rem]">This page doesn't exist</h1>
      <p className="mt-3 text-ink-2">The link may be old or mistyped.</p>
      <Link href="/" className="btn btn-primary mt-6">
        Go to the home page
      </Link>
    </div>
  );
}

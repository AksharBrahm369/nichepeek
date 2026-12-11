import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-24 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link href="/" className="mt-6 inline-block text-accent hover:underline">
        Back to NichePeek
      </Link>
    </div>
  );
}

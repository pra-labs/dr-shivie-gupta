import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <section className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32 text-center">
      <p className="text-sm font-semibold tracking-widest uppercase text-muted">404</p>
      <h1 className="mt-3 text-4xl sm:text-5xl text-heading">Page not found</h1>
      <p className="mt-4 text-muted">
        The page you are looking for does not exist or has moved. You can head back home, see
        services and fees, or request a session.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary rounded-full px-6 py-3 text-sm font-semibold">
          Home
        </Link>
        <Link href="/services" className="rounded-full px-6 py-3 text-sm font-semibold text-heading underline underline-offset-4">
          Services
        </Link>
        <Link href="/connect" className="rounded-full px-6 py-3 text-sm font-semibold text-heading underline underline-offset-4">
          Connect
        </Link>
      </div>
    </section>
  );
}

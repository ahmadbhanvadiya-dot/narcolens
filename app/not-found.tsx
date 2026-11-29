import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-lg border border-line bg-white p-8 text-center shadow-card">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-surface-2 text-muted">
          <Compass size={20} />
        </span>

        <p className="mt-5 font-mono text-xs font-medium text-primary">
          Error 404
        </p>

        <h1 className="mt-1 text-xl font-semibold tracking-tight text-ink">
          Page not found
        </h1>

        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
          The page you&apos;re looking for doesn&apos;t exist or may have been
          moved to another location.
        </p>

        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-[13px] font-medium text-white transition-colors hover:bg-primary-hover"
          >
            <ArrowLeft size={14} />
            Return to dashboard
          </Link>
          <Link
            href="/test-records"
            className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-[13px] font-medium text-ink transition-colors hover:bg-surface-2"
          >
            Browse records
          </Link>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="container-editorial py-24">
      <div className="max-w-lg border border-line bg-cloud p-8 sm:p-10">
        <p className="text-xs uppercase tracking-[0.14em] text-mushroom">404</p>
        <h1 className="mt-2 font-heading text-2xl font-medium text-navy">Page not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The page or product you requested is unavailable or no longer active.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/shop">
            <Button size="sm">Browse collection</Button>
          </Link>
          <Link href="/">
            <Button size="sm" variant="secondary">
              Back home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

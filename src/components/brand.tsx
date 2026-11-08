import Link from "next/link";
import { site } from "@/config";
import { cn } from "@/lib/cn";

/** Two overlapping rounded squares: the logo mark. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <rect x="3" y="3" width="17" height="17" rx="5" className="fill-primary" />
      <rect x="12" y="12" width="17" height="17" rx="5" className="fill-accent" opacity="0.9" />
      <path d="M17 12h3v3a5 5 0 0 1-5 5h-3v-3a5 5 0 0 1 5-5Z" className="fill-foreground" opacity="0.85" />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2 rounded-lg", className)}>
      <BrandMark />
      <span className="font-display text-xl font-semibold">{site.name}</span>
    </Link>
  );
}

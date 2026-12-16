import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M19 33.5l9 9L46 23" fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary-foreground" />
      <circle cx="47" cy="46" r="5" className="fill-highlight" />
    </svg>
  );
}

export function Brand({ className, tag }: { className?: string; tag?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="font-display text-lg font-bold tracking-tight">ExamDesk</span>
      {tag ? (
        <span className="rounded-full bg-sidebar-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-accent-foreground">
          {tag}
        </span>
      ) : null}
    </span>
  );
}

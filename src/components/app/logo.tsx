import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-6", className)} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-secondary" />
      <path d="M7 21a9 9 0 0 1 18 0" fill="none" strokeWidth="2.6" strokeLinecap="round" className="stroke-primary" />
      <path d="M11.5 21a4.5 4.5 0 0 1 9 0" fill="none" strokeWidth="2.6" strokeLinecap="round" className="stroke-primary/55" />
      <path d="M6 24.5h20" strokeWidth="2.6" strokeLinecap="round" className="stroke-foreground" />
    </svg>
  );
}

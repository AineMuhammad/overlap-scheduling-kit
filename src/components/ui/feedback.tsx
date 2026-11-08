import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AlertIcon, CheckIcon } from "../icons";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-surface-muted", className)} />;
}

const tones = {
  info: "border-primary/20 bg-primary-soft text-foreground",
  success: "border-success/25 bg-success-soft text-foreground",
  warning: "border-warning/25 bg-warning-soft text-foreground",
  error: "border-danger/25 bg-danger-soft text-foreground",
};

const toneIcon = {
  info: <AlertIcon className="size-4 text-primary" />,
  success: <CheckIcon className="size-4 text-success" />,
  warning: <AlertIcon className="size-4 text-warning" />,
  error: <AlertIcon className="size-4 text-danger" />,
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: keyof typeof tones;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm", tones[tone], className)}
    >
      <span className="mt-0.5 shrink-0">{toneIcon[tone]}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-muted">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, children, className }: { icon: ReactNode; title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-xl border border-dashed border-border-strong px-6 py-8 text-center", className)}>
      <span className="grid size-10 place-items-center rounded-full bg-primary-soft text-primary">{icon}</span>
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-xs text-sm text-muted text-balance">{children}</div>}
    </div>
  );
}

export function Card({ className, children, ...props }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("rounded-card border border-border bg-surface shadow-card", className)} {...props}>
      {children}
    </section>
  );
}

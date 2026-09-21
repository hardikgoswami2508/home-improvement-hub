import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  to,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  to?: string;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const toneRing = {
    default: "bg-primary/10 text-primary",
    success: "bg-success/12 text-success",
    warning: "bg-warning/25 text-warning-foreground",
    danger: "bg-destructive/12 text-destructive",
  }[tone];

  const body = (
    <div className="panel flex items-start justify-between gap-3 p-4 transition hover:shadow-pop">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
        {hint ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {Icon ? (
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", toneRing)}>
          <Icon className="size-4.5" />
        </span>
      ) : null}
    </div>
  );

  if (to) return <Link to={to}>{body}</Link>;
  return body;
}

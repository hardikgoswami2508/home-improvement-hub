import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type KanbanItem = { id: string; status: string };

export function Kanban<T extends KanbanItem>({
  columns,
  items,
  renderCard,
  onMove,
  footer,
}: {
  columns: readonly string[];
  items: T[];
  renderCard: (item: T) => ReactNode;
  onMove: (id: string, status: string) => void;
  footer?: (status: string, count: number) => ReactNode;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  return (
    <div className="scroll-x -mx-4 px-4 pb-3">
      <div className="flex min-w-max gap-4">
        {columns.map((col) => {
          const colItems = items.filter((i) => i.status === col);
          return (
            <div
              key={col}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(col);
              }}
              onDragLeave={() => setOver((c) => (c === col ? null : c))}
              onDrop={() => {
                if (dragging) onMove(dragging, col);
                setDragging(null);
                setOver(null);
              }}
              className={cn(
                "flex w-[19rem] shrink-0 flex-col rounded-xl border bg-surface/70 p-3 transition-colors",
                over === col ? "border-primary bg-primary/5" : "border-border",
              )}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-sm font-semibold">{col}</h3>
                <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                  {colItems.length}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2">
                {colItems.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragging(item.id)}
                    onDragEnd={() => setDragging(null)}
                    className={cn(
                      "cursor-grab rounded-lg border border-border bg-card p-3 shadow-sm transition active:cursor-grabbing",
                      dragging === item.id && "opacity-50",
                    )}
                  >
                    {renderCard(item)}
                  </div>
                ))}
                {colItems.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                    Drag cards here
                  </p>
                ) : null}
              </div>

              {footer ? <div className="mt-3">{footer(col, colItems.length)}</div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

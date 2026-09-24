import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FilterBar, ALL } from "@/components/FilterBar";
import { FormDialog, type Field } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useFollowUps, useQuotes, useSave } from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { FOLLOW_UP_STATUSES, FOLLOW_UP_TYPES } from "@/lib/constants";
import { addDaysISO, formatDate, gbp, isOverdue, isToday } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/follow-ups")({
  head: () => ({
    meta: [
      { title: "Follow-ups — Hartley CRM" },
      { name: "description", content: "Never lose a lead: reminders for calls, emails and quote chases." },
      { property: "og:title", content: "Follow-ups — Hartley CRM" },
      { property: "og:description", content: "Overdue and upcoming reminders in one list." },
    ],
  }),
  component: FollowUpsPage,
});

function FollowUpsPage() {
  const { data: followUps = [], isLoading } = useFollowUps();
  const { data: quotes = [] } = useQuotes();
  const customers = useCustomerLookup();
  const staff = useStaffLookup();
  const save = useSave("follow_ups");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [assigned, setAssigned] = useState(ALL);

  const fields: Field[] = [
    { name: "customer_id", label: "Customer", type: "select", required: true, options: customers.options, full: true },
    { name: "due_date", label: "Follow-up date", type: "date", required: true },
    { name: "follow_up_type", label: "Type", type: "select", required: true, options: FOLLOW_UP_TYPES.map((t) => ({ value: t, label: t })) },
    { name: "assigned_to", label: "Assigned staff", type: "select", options: staff.options },
    {
      name: "quote_id",
      label: "Related quote",
      type: "select",
      options: quotes.map((q: any) => ({ value: q.id, label: `${q.quote_number} · ${gbp(q.total)}` })),
    },
    { name: "status", label: "Status", type: "select", required: true, options: FOLLOW_UP_STATUSES.map((s) => ({ value: s, label: s })) },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return followUps.filter((f: any) => {
      const c = customers.get(f.customer_id);
      const hay = `${f.follow_up_type} ${f.notes ?? ""} ${c ? `${c.first_name} ${c.last_name}` : ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (status !== ALL && f.status !== status) return false;
      if (type !== ALL && f.follow_up_type !== type) return false;
      if (assigned !== ALL && f.assigned_to !== assigned) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followUps, search, status, type, assigned, customers.customers]);

  const overdue = rows.filter((f: any) => f.status === "Pending" && isOverdue(f.due_date));
  const dueToday = rows.filter((f: any) => f.status === "Pending" && isToday(f.due_date));
  const rest = rows.filter((f: any) => !overdue.includes(f) && !dueToday.includes(f));

  const complete = async (f: any) => {
    await save.mutateAsync({ id: f.id, status: "Completed" });
    toast.success("Follow-up marked complete");
  };

  const Section = ({ title, items, tone }: { title: string; items: any[]; tone?: "danger" | "warning" }) =>
    items.length === 0 ? null : (
      <section className="mb-6">
        <h2
          className={cn(
            "mb-2 text-sm font-bold",
            tone === "danger" && "text-destructive",
            tone === "warning" && "text-warning-foreground",
          )}
        >
          {title} ({items.length})
        </h2>
        <div className="panel scroll-x">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Due</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Type</TableHead>
                <TableHead className="hidden lg:table-cell">Quote</TableHead>
                <TableHead className="hidden lg:table-cell">Notes</TableHead>
                <TableHead className="hidden xl:table-cell">Owner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((f: any) => {
                const quote = quotes.find((q: any) => q.id === f.quote_id);
                return (
                  <TableRow key={f.id}>
                    <TableCell
                      className={cn(
                        "whitespace-nowrap text-sm font-semibold",
                        f.status === "Pending" && isOverdue(f.due_date) && "text-destructive",
                      )}
                    >
                      {formatDate(f.due_date)}
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/customers/$customerId"
                        params={{ customerId: f.customer_id }}
                        className="font-semibold hover:underline"
                      >
                        {customers.name(f.customer_id)}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-sm md:table-cell">{f.follow_up_type}</TableCell>
                    <TableCell className="hidden text-sm lg:table-cell">
                      {quote ? (
                        <Link to="/quotes/$quoteId" params={{ quoteId: quote.id }} className="hover:underline">
                          {quote.quote_number}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="hidden max-w-56 truncate text-sm text-muted-foreground lg:table-cell">
                      {f.notes ?? "—"}
                    </TableCell>
                    <TableCell className="hidden text-sm xl:table-cell">{staff.name(f.assigned_to)}</TableCell>
                    <TableCell>
                      <StatusBadge status={f.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {f.status === "Pending" ? (
                        <Button size="sm" variant="ghost" onClick={() => complete(f)}>
                          <Check className="mr-1 size-4" /> Done
                        </Button>
                      ) : null}
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(f); setOpen(true); }}>
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>
    );

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Follow-ups"
        description="Chase the quotes and calls that win the work."
        actions={
          <Button onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus className="mr-1.5 size-4" /> New follow-up
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search follow-ups…"
        filters={[
          { label: "Status", value: status, onChange: setStatus, options: FOLLOW_UP_STATUSES },
          { label: "Type", value: type, onChange: setType, options: FOLLOW_UP_TYPES },
          { label: "Staff", value: assigned, onChange: setAssigned, options: staff.options },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No follow-ups"
          description="Schedule a reminder so a quote never goes cold."
          action={<Button onClick={() => setOpen(true)}>Add a follow-up</Button>}
        />
      ) : (
        <>
          <Section title="Overdue" items={overdue} tone="danger" />
          <Section title="Due today" items={dueToday} tone="warning" />
          <Section title="Everything else" items={rest} />
        </>
      )}

      <FormDialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setEditing(null);
        }}
        title={editing ? "Edit follow-up" : "New follow-up"}
        fields={fields}
        initial={editing ?? { due_date: addDaysISO(3), follow_up_type: "Phone Call", status: "Pending" }}
        submitLabel={editing ? "Save changes" : "Schedule follow-up"}
        saving={save.isPending}
        onSubmit={async (values) => {
          try {
            await save.mutateAsync(editing ? { ...values, id: editing.id } : values);
            toast.success(editing ? "Follow-up updated" : "Follow-up scheduled");
            setOpen(false);
            setEditing(null);
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not save follow-up");
          }
        }}
      />
    </div>
  );
}

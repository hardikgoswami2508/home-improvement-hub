import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { LayoutList, Plus, Trello } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FilterBar, ALL } from "@/components/FilterBar";
import { FormDialog, type Field } from "@/components/FormDialog";
import { Kanban } from "@/components/Kanban";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { logActivity, useJobItems, useJobs, useQuotes, useSave } from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { JOB_STATUSES } from "@/lib/constants";
import { formatDate, gbp, todayISO } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/jobs")({
  head: () => ({
    meta: [
      { title: "Jobs — Hartley CRM" },
      { name: "description", content: "Track installations from accepted quote through to sign-off." },
      { property: "og:title", content: "Jobs — Hartley CRM" },
      { property: "og:description", content: "A simple board for every installation in progress." },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  const { data: jobs = [], isLoading } = useJobs();
  const { data: jobItems = [] } = useJobItems();
  const { data: quotes = [] } = useQuotes();
  const customers = useCustomerLookup();
  const staff = useStaffLookup();
  const save = useSave("jobs");

  const [view, setView] = useState("board");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [installer, setInstaller] = useState(ALL);

  const fields: Field[] = [
    { name: "customer_id", label: "Customer", type: "select", required: true, options: customers.options, full: true },
    {
      name: "quote_id",
      label: "Related quote",
      type: "select",
      options: quotes.map((q: any) => ({ value: q.id, label: `${q.quote_number} · ${gbp(q.total)}` })),
    },
    { name: "install_date", label: "Installation date", type: "date" },
    { name: "installer_id", label: "Assigned installer", type: "select", options: staff.options },
    { name: "status", label: "Status", type: "select", required: true, options: JOB_STATUSES.map((s) => ({ value: s, label: s })) },
    { name: "total_value", label: "Total value (£)", type: "number", step: "0.01" },
    { name: "property_address", label: "Property address", full: true },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j: any) => {
      const c = customers.get(j.customer_id);
      const hay = `${j.job_number} ${j.property_address ?? ""} ${c ? `${c.first_name} ${c.last_name} ${c.postcode ?? ""}` : ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (status !== ALL && j.status !== status) return false;
      if (installer !== ALL && j.installer_id !== installer) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, search, status, installer, customers.customers]);

  const move = async (id: string, next: string) => {
    const job = jobs.find((j: any) => j.id === id);
    if (!job || job.status === next) return;
    await save.mutateAsync({
      id,
      status: next,
      completed_at: next === "Completed" ? todayISO() : null,
    });
    await logActivity({
      customer_id: job.customer_id,
      entity_type: "job",
      entity_id: id,
      action: "Job status changed",
      detail: `${job.status} → ${next}`,
    });
    toast.success(`Moved to ${next}`);
  };

  return (
    <div className="mx-auto max-w-[100rem]">
      <PageHeader
        title="Jobs"
        description="Installations from order to sign-off."
        actions={
          <>
            <Tabs value={view} onValueChange={setView}>
              <TabsList>
                <TabsTrigger value="board">
                  <Trello className="mr-1.5 size-4" /> Board
                </TabsTrigger>
                <TabsTrigger value="list">
                  <LayoutList className="mr-1.5 size-4" /> List
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Button onClick={() => { setEditing(null); setOpen(true); }}>
              <Plus className="mr-1.5 size-4" /> New job
            </Button>
          </>
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search by job number, customer or address…"
        filters={[
          { label: "Status", value: status, onChange: setStatus, options: JOB_STATUSES },
          { label: "Installer", value: installer, onChange: setInstaller, options: staff.options },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No jobs yet"
          description="Accept a quote and convert it into a job, or add one manually."
          action={<Button onClick={() => setOpen(true)}>Add a job</Button>}
        />
      ) : view === "board" ? (
        <Kanban
          columns={JOB_STATUSES}
          items={rows as any}
          onMove={move}
          renderCard={(j: any) => (
            <button className="w-full text-left" onClick={() => { setEditing(j); setOpen(true); }}>
              <p className="font-semibold">{j.job_number}</p>
              <p className="text-sm">{customers.name(j.customer_id)}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{j.property_address ?? "—"}</p>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-primary">{gbp(j.total_value)}</span>
                <span className="text-muted-foreground">
                  {j.install_date ? formatDate(j.install_date) : "Unscheduled"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {jobItems.filter((i: any) => i.job_id === j.id).length} product line(s) ·{" "}
                {staff.name(j.installer_id)}
              </p>
            </button>
          )}
        />
      ) : (
        <div className="panel scroll-x">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden lg:table-cell">Address</TableHead>
                <TableHead className="hidden md:table-cell">Install date</TableHead>
                <TableHead className="hidden xl:table-cell">Installer</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((j: any) => (
                <TableRow key={j.id}>
                  <TableCell className="font-semibold">{j.job_number}</TableCell>
                  <TableCell>
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: j.customer_id }}
                      className="text-sm hover:underline"
                    >
                      {customers.name(j.customer_id)}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden max-w-56 truncate text-sm lg:table-cell">
                    {j.property_address ?? "—"}
                  </TableCell>
                  <TableCell className="hidden text-sm md:table-cell">
                    {j.install_date ? formatDate(j.install_date) : "—"}
                  </TableCell>
                  <TableCell className="hidden text-sm xl:table-cell">{staff.name(j.installer_id)}</TableCell>
                  <TableCell className="font-bold">{gbp(j.total_value)}</TableCell>
                  <TableCell>
                    <StatusBadge status={j.status} />
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => { setEditing(j); setOpen(true); }}>
                      Open
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <FormDialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setEditing(null);
        }}
        title={editing ? `Job ${editing.job_number}` : "New job"}
        description={
          editing
            ? `${jobItems.filter((i: any) => i.job_id === editing.id).length} product line(s) on this job.`
            : "Create an installation job."
        }
        fields={fields}
        initial={editing ?? { status: "Awaiting Scheduling", total_value: 0 }}
        submitLabel={editing ? "Save changes" : "Create job"}
        saving={save.isPending}
        onSubmit={async (values) => {
          try {
            const saved = await save.mutateAsync(editing ? { ...values, id: editing.id } : values);
            await logActivity({
              customer_id: saved.customer_id,
              entity_type: "job",
              entity_id: saved.id,
              action: editing ? "Job updated" : "Job created",
              detail: `${saved.job_number} · ${saved.status}`,
            });
            toast.success(editing ? "Job updated" : "Job created");
            setOpen(false);
            setEditing(null);
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not save job");
          }
        }}
      />
    </div>
  );
}

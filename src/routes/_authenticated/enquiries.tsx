import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { LayoutList, Plus, Trello } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FilterBar, ALL } from "@/components/FilterBar";
import { FormDialog, type Field, type FormValues } from "@/components/FormDialog";
import { Kanban } from "@/components/Kanban";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { logActivity, useEnquiries, useSave } from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { ENQUIRY_STATUSES, LEAD_SOURCES } from "@/lib/constants";
import { formatDate, gbp, isOverdue, todayISO } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/enquiries")({
  head: () => ({
    meta: [
      { title: "Enquiries — Hartley CRM" },
      { name: "description", content: "Track every lead from first contact through survey, quote and decision." },
      { property: "og:title", content: "Enquiries — Hartley CRM" },
      { property: "og:description", content: "A simple pipeline board for every glazing lead." },
    ],
  }),
  component: EnquiriesPage,
});

function EnquiriesPage() {
  const { data: enquiries = [], isLoading } = useEnquiries();
  const customers = useCustomerLookup();
  const staff = useStaffLookup();
  const save = useSave("enquiries");

  const [view, setView] = useState("board");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [source, setSource] = useState(ALL);
  const [assigned, setAssigned] = useState(ALL);

  const fields: Field[] = [
    {
      name: "customer_id",
      label: "Customer",
      type: "select",
      required: true,
      options: customers.options,
      full: true,
    },
    { name: "received_at", label: "Date received", type: "date", required: true },
    {
      name: "source",
      label: "Enquiry source",
      type: "select",
      options: LEAD_SOURCES.map((s) => ({ value: s, label: s })),
    },
    { name: "product_required", label: "Product / service required" },
    { name: "estimated_value", label: "Estimated value (£)", type: "number", step: "0.01" },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: ENQUIRY_STATUSES.map((s) => ({ value: s, label: s })),
    },
    { name: "assigned_to", label: "Assigned staff", type: "select", options: staff.options },
    { name: "next_follow_up", label: "Next follow-up date", type: "date" },
    { name: "description", label: "Description", type: "textarea" },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e: any) => {
      const c = customers.get(e.customer_id);
      const hay = `${e.ref} ${e.product_required ?? ""} ${e.description ?? ""} ${c ? `${c.first_name} ${c.last_name} ${c.postcode ?? ""}` : ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (status !== ALL && e.status !== status) return false;
      if (source !== ALL && e.source !== source) return false;
      if (assigned !== ALL && e.assigned_to !== assigned) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enquiries, search, status, source, assigned, customers.customers]);

  const submit = async (values: FormValues) => {
    try {
      const saved = await save.mutateAsync(editing ? { ...values, id: editing.id } : values);
      await logActivity({
        customer_id: saved.customer_id,
        entity_type: "enquiry",
        entity_id: saved.id,
        action: editing ? "Enquiry updated" : "Enquiry received",
        detail: `${saved.ref} · ${saved.status}`,
      });
      toast.success(editing ? "Enquiry updated" : "Enquiry created");
      setOpen(false);
      setEditing(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save enquiry");
    }
  };

  const move = async (id: string, next: string) => {
    const item = enquiries.find((e: any) => e.id === id);
    if (!item || item.status === next) return;
    try {
      await save.mutateAsync({ id, status: next });
      await logActivity({
        customer_id: item.customer_id,
        entity_type: "enquiry",
        entity_id: id,
        action: "Enquiry stage changed",
        detail: `${item.status} → ${next}`,
      });
      toast.success(`Moved to ${next}`);
    } catch {
      toast.error("Could not move that enquiry");
    }
  };

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };

  return (
    <div className="mx-auto max-w-[100rem]">
      <PageHeader
        title="Enquiries"
        description="Drag a card to move a lead through the pipeline."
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
            <Button onClick={openNew}>
              <Plus className="mr-1.5 size-4" /> New enquiry
            </Button>
          </>
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search enquiries by customer, product or reference…"
        filters={[
          { label: "Status", value: status, onChange: setStatus, options: ENQUIRY_STATUSES },
          { label: "Source", value: source, onChange: setSource, options: LEAD_SOURCES },
          { label: "Staff", value: assigned, onChange: setAssigned, options: staff.options },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No enquiries yet"
          description="Log your first enquiry to start the pipeline."
          action={<Button onClick={openNew}>Add an enquiry</Button>}
        />
      ) : view === "board" ? (
        <Kanban
          columns={ENQUIRY_STATUSES}
          items={rows as any}
          onMove={move}
          renderCard={(e: any) => (
            <button className="w-full text-left" onClick={() => { setEditing(e); setOpen(true); }}>
              <p className="font-semibold">{customers.name(e.customer_id)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{e.product_required ?? "General enquiry"}</p>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-primary">{gbp(e.estimated_value)}</span>
                <span className="text-muted-foreground">{e.source ?? "—"}</span>
              </div>
              {e.next_follow_up ? (
                <p
                  className={
                    isOverdue(e.next_follow_up) && !["Won", "Lost"].includes(e.status)
                      ? "mt-2 text-xs font-semibold text-destructive"
                      : "mt-2 text-xs text-muted-foreground"
                  }
                >
                  Follow up {formatDate(e.next_follow_up)}
                </p>
              ) : null}
            </button>
          )}
        />
      ) : (
        <div className="panel scroll-x">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ref</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Product</TableHead>
                <TableHead className="hidden lg:table-cell">Received</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Follow-up</TableHead>
                <TableHead className="hidden xl:table-cell">Owner</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e: any) => (
                <TableRow key={e.id}>
                  <TableCell className="font-mono text-xs">{e.ref}</TableCell>
                  <TableCell>
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: e.customer_id }}
                      className="font-semibold hover:underline"
                    >
                      {customers.name(e.customer_id)}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden text-sm md:table-cell">{e.product_required ?? "—"}</TableCell>
                  <TableCell className="hidden text-sm lg:table-cell">{formatDate(e.received_at)}</TableCell>
                  <TableCell className="text-sm font-semibold">{gbp(e.estimated_value)}</TableCell>
                  <TableCell>
                    <StatusBadge status={e.status} />
                  </TableCell>
                  <TableCell className="hidden text-sm lg:table-cell">
                    <span className={isOverdue(e.next_follow_up) ? "font-semibold text-destructive" : ""}>
                      {e.next_follow_up ? formatDate(e.next_follow_up) : "—"}
                    </span>
                  </TableCell>
                  <TableCell className="hidden text-sm xl:table-cell">{staff.name(e.assigned_to)}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditing(e);
                        setOpen(true);
                      }}
                    >
                      Edit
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
        title={editing ? `Edit enquiry ${editing.ref}` : "New enquiry"}
        description="Capture the lead and who is looking after it."
        fields={fields}
        initial={
          editing ?? {
            status: "New",
            received_at: todayISO(),
            estimated_value: 0,
          }
        }
        submitLabel={editing ? "Save changes" : "Create enquiry"}
        saving={save.isPending}
        onSubmit={submit}
      />
    </div>
  );
}

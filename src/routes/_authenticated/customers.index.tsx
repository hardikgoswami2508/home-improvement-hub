import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FilterBar, ALL } from "@/components/FilterBar";
import { FormDialog, type Field, type FormValues } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSave } from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { CUSTOMER_STATUSES, LEAD_SOURCES, PROPERTY_TYPES } from "@/lib/constants";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/customers/")({
  head: () => ({
    meta: [
      { title: "Customers — Hartley CRM" },
      { name: "description", content: "Your full customer database with contact details, property information and status." },
      { property: "og:title", content: "Customers — Hartley CRM" },
      { property: "og:description", content: "Every customer, contact detail and property in one list." },
    ],
  }),
  component: CustomersPage,
});

export function customerFields(staffOptions: { value: string; label: string }[]): Field[] {
  return [
    { name: "first_name", label: "First name", required: true },
    { name: "last_name", label: "Last name", required: true },
    { name: "company_name", label: "Company (optional)" },
    { name: "email", label: "Email", type: "email" },
    { name: "phone", label: "Phone", type: "tel" },
    { name: "mobile", label: "Mobile", type: "tel" },
    { name: "address", label: "Address", full: true },
    { name: "postcode", label: "Postcode" },
    {
      name: "property_type",
      label: "Property type",
      type: "select",
      options: PROPERTY_TYPES.map((p) => ({ value: p, label: p })),
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: CUSTOMER_STATUSES.map((s) => ({ value: s, label: s })),
    },
    {
      name: "lead_source",
      label: "Lead source",
      type: "select",
      options: LEAD_SOURCES.map((s) => ({ value: s, label: s })),
    },
    { name: "assigned_to", label: "Assigned staff", type: "select", options: staffOptions },
    { name: "notes", label: "Notes", type: "textarea" },
  ];
}

function CustomersPage() {
  const { customers, isLoading } = useCustomerLookup();
  const staff = useStaffLookup();
  const save = useSave("customers");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [source, setSource] = useState(ALL);
  const [assigned, setAssigned] = useState(ALL);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c: any) => {
      const hay = `${c.first_name} ${c.last_name} ${c.company_name ?? ""} ${c.email ?? ""} ${c.phone ?? ""} ${c.mobile ?? ""} ${c.address ?? ""} ${c.postcode ?? ""} ${c.ref}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (status !== ALL && c.status !== status) return false;
      if (source !== ALL && c.lead_source !== source) return false;
      if (assigned !== ALL && c.assigned_to !== assigned) return false;
      return true;
    });
  }, [customers, search, status, source, assigned]);

  const submit = async (values: FormValues) => {
    try {
      await save.mutateAsync(values);
      toast.success("Customer added");
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save customer");
    }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Customers"
        description={`${customers.length} people and businesses on your books.`}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="mr-1.5 size-4" /> New customer
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search name, phone, email, address or postcode…"
        filters={[
          { label: "Status", value: status, onChange: setStatus, options: CUSTOMER_STATUSES },
          { label: "Lead source", value: source, onChange: setSource, options: LEAD_SOURCES },
          { label: "Staff", value: assigned, onChange: setAssigned, options: staff.options },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No customers found"
          description="Try clearing your filters, or add your first customer."
          action={<Button onClick={() => setOpen(true)}>Add a customer</Button>}
        />
      ) : (
        <div className="panel scroll-x">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Contact</TableHead>
                <TableHead className="hidden lg:table-cell">Address</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Source</TableHead>
                <TableHead className="hidden xl:table-cell">Assigned</TableHead>
                <TableHead className="hidden xl:table-cell">Added</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c: any) => (
                <TableRow key={c.id} className="cursor-pointer">
                  <TableCell>
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: c.id }}
                      className="font-semibold hover:text-primary hover:underline"
                    >
                      {c.first_name} {c.last_name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {c.company_name ? `${c.company_name} · ` : ""}
                      {c.ref}
                    </p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <p className="text-sm">{c.mobile ?? c.phone ?? "—"}</p>
                    <p className="truncate text-xs text-muted-foreground">{c.email ?? ""}</p>
                  </TableCell>
                  <TableCell className="hidden max-w-56 truncate lg:table-cell">
                    <span className="text-sm">{c.address ?? "—"}</span>
                    <p className="text-xs text-muted-foreground">{c.postcode}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={c.status} />
                  </TableCell>
                  <TableCell className="hidden text-sm lg:table-cell">{c.lead_source ?? "—"}</TableCell>
                  <TableCell className="hidden text-sm xl:table-cell">
                    {staff.name(c.assigned_to)}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground xl:table-cell">
                    {formatDate(c.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="New customer"
        description="Add someone to your customer database."
        fields={customerFields(staff.options)}
        initial={{ status: "New" }}
        submitLabel="Add customer"
        saving={save.isPending}
        onSubmit={submit}
      />
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FilterBar, ALL } from "@/components/FilterBar";
import { FormDialog, type Field } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { logActivity, useQuotes, useSave } from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { QUOTE_STATUSES } from "@/lib/constants";
import { addDaysISO, formatDate, gbp, todayISO } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/quotes/")({
  head: () => ({
    meta: [
      { title: "Quotes — Hartley CRM" },
      { name: "description", content: "Create, send and track professional double glazing quotations." },
      { property: "og:title", content: "Quotes — Hartley CRM" },
      { property: "og:description", content: "Every quotation, its value and where it stands." },
    ],
  }),
  component: QuotesPage,
});

function QuotesPage() {
  const { data: quotes = [], isLoading } = useQuotes();
  const customers = useCustomerLookup();
  const staff = useStaffLookup();
  const save = useSave("quotes");
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [seller, setSeller] = useState(ALL);

  const fields: Field[] = [
    { name: "customer_id", label: "Customer", type: "select", required: true, options: customers.options, full: true },
    { name: "quote_date", label: "Quote date", type: "date", required: true },
    { name: "valid_until", label: "Valid until", type: "date" },
    { name: "salesperson_id", label: "Salesperson", type: "select", options: staff.options },
    { name: "property_address", label: "Property address", full: true },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((row: any) => {
      const c = customers.get(row.customer_id);
      const hay = `${row.quote_number} ${row.property_address ?? ""} ${c ? `${c.first_name} ${c.last_name} ${c.postcode ?? ""}` : ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (status !== ALL && row.status !== status) return false;
      if (seller !== ALL && row.salesperson_id !== seller) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes, search, status, seller, customers.customers]);

  const totalValue = rows.reduce((s: number, q: any) => s + Number(q.total ?? 0), 0);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Quotes"
        description={`${rows.length} quotes · ${gbp(totalValue)} total value`}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="mr-1.5 size-4" /> New quote
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search by quote number, customer or address…"
        filters={[
          { label: "Status", value: status, onChange: setStatus, options: QUOTE_STATUSES },
          { label: "Salesperson", value: seller, onChange: setSeller, options: staff.options },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No quotes yet"
          description="Create a quote and add the windows, doors or conservatory you priced up."
          action={<Button onClick={() => setOpen(true)}>Create a quote</Button>}
        />
      ) : (
        <div className="panel scroll-x">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quote</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden lg:table-cell">Date</TableHead>
                <TableHead className="hidden lg:table-cell">Valid until</TableHead>
                <TableHead className="hidden xl:table-cell">Salesperson</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((q: any) => (
                <TableRow key={q.id}>
                  <TableCell>
                    <Link
                      to="/quotes/$quoteId"
                      params={{ quoteId: q.id }}
                      className="font-semibold hover:text-primary hover:underline"
                    >
                      {q.quote_number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: q.customer_id }}
                      className="text-sm hover:underline"
                    >
                      {customers.name(q.customer_id)}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden text-sm lg:table-cell">{formatDate(q.quote_date)}</TableCell>
                  <TableCell className="hidden text-sm lg:table-cell">{formatDate(q.valid_until)}</TableCell>
                  <TableCell className="hidden text-sm xl:table-cell">
                    {staff.name(q.salesperson_id)}
                  </TableCell>
                  <TableCell className="font-bold">{gbp(q.total)}</TableCell>
                  <TableCell>
                    <StatusBadge status={q.status} />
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
        title="New quote"
        description="Start a draft, then add your line items."
        fields={fields}
        initial={{
          quote_date: todayISO(),
          valid_until: addDaysISO(30),
        }}
        submitLabel="Create draft"
        saving={save.isPending}
        onSubmit={async (values) => {
          try {
            const quote = await save.mutateAsync({
              ...values,
              status: "Draft",
              terms:
                "Payment terms: 30% deposit on order, balance on completion. All installations carry a 10-year insurance-backed guarantee.",
            });
            await logActivity({
              customer_id: quote.customer_id,
              entity_type: "quote",
              entity_id: quote.id,
              action: "Quote created",
              detail: quote.quote_number,
            });
            toast.success(`${quote.quote_number} created`);
            setOpen(false);
            navigate({ to: "/quotes/$quoteId", params: { quoteId: quote.id } });
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not create the quote");
          }
        }}
      />
    </div>
  );
}

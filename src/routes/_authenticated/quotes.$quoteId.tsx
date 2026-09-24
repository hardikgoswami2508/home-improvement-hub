import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Briefcase, CalendarClock, Check, Plus, Printer, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormDialog, type Field } from "@/components/FormDialog";
import {
  logActivity,
  useProducts,
  useQuoteItems,
  useRecord,
  useRemove,
  useSave,
  useSettings,
} from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { addDaysISO, formatDate, gbp, todayISO } from "@/lib/format";
import { FOLLOW_UP_TYPES } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/quotes/$quoteId")({
  head: () => ({
    meta: [
      { title: "Quote — Hartley CRM" },
      { name: "description", content: "Build, price and send a professional double glazing quotation." },
      { property: "og:title", content: "Quote — Hartley CRM" },
      { property: "og:description", content: "Line items, VAT and totals calculated automatically." },
    ],
  }),
  component: QuoteDetail,
});

function QuoteDetail() {
  const { quoteId } = Route.useParams();
  const navigate = useNavigate();
  const customers = useCustomerLookup();
  const staff = useStaffLookup();

  const { data: quote, isLoading } = useRecord("quotes", quoteId);
  const { data: allItems = [] } = useQuoteItems();
  const { data: products = [] } = useProducts();
  const { data: settings = [] } = useSettings();

  const saveQuote = useSave("quotes");
  const saveItem = useSave("quote_items");
  const removeItem = useRemove("quote_items");
  const saveJob = useSave("jobs");
  const saveJobItem = useSave("job_items");
  const saveFollowUp = useSave("follow_ups");

  const items = useMemo(
    () => allItems.filter((i: any) => i.quote_id === quoteId),
    [allItems, quoteId],
  );

  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState(0);
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [discount, setDiscount] = useState(0);
  const [followOpen, setFollowOpen] = useState(false);

  const q = quote as any;

  useEffect(() => {
    if (q) {
      setNotes(q.notes ?? "");
      setTerms(q.terms ?? "");
      setDiscount(Number(q.discount ?? 0));
    }
  }, [q]);

  const subtotal = items.reduce((s: number, i: any) => s + Number(i.line_total ?? 0), 0);
  const vatRate = Number(q?.vat_rate ?? 20);
  const vatAmount = ((subtotal - discount) * vatRate) / 100;
  const total = subtotal - discount + vatAmount;

  const persistTotals = async (extra: Record<string, unknown> = {}) => {
    await saveQuote.mutateAsync({
      id: quoteId,
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      vat_amount: Number(vatAmount.toFixed(2)),
      total: Number(total.toFixed(2)),
      ...extra,
    });
  };

  if (isLoading) return <Skeleton className="h-96 rounded-xl" />;
  if (!q)
    return (
      <EmptyState
        title="Quote not found"
        description="It may have been deleted."
        action={<Button onClick={() => navigate({ to: "/quotes" })}>Back to quotes</Button>}
      />
    );

  const customer = customers.get(q.customer_id);
  const company = (settings[0] ?? {}) as any;

  const addItem = async () => {
    const product = products.find((p: any) => p.id === productId);
    if (!product) {
      toast.error("Choose a product first");
      return;
    }
    const unit = price || Number(product.base_price);
    await saveItem.mutateAsync({
      quote_id: quoteId,
      product_id: product.id,
      description: product.name,
      quantity: qty,
      unit_price: unit,
      line_total: Number((unit * qty).toFixed(2)),
      position: items.length + 1,
    });
    setProductId("");
    setQty(1);
    setPrice(0);
    toast.success("Line added");
  };

  const setStatus = async (status: string) => {
    await persistTotals({ status });
    await logActivity({
      customer_id: q.customer_id,
      entity_type: "quote",
      entity_id: quoteId,
      action: `Quote ${status.toLowerCase()}`,
      detail: q.quote_number,
    });
    toast.success(`Quote marked ${status}`);
  };

  const convertToJob = async () => {
    try {
      const job = await saveJob.mutateAsync({
        customer_id: q.customer_id,
        quote_id: quoteId,
        property_address: q.property_address,
        status: "Awaiting Scheduling",
        total_value: Number(total.toFixed(2)),
        installer_id: q.salesperson_id,
      });
      for (const i of items) {
        await saveJobItem.mutateAsync({
          job_id: job.id,
          product_id: i.product_id,
          description: i.description,
          quantity: i.quantity,
          unit_price: i.unit_price,
        });
      }
      await logActivity({
        customer_id: q.customer_id,
        entity_type: "job",
        entity_id: job.id,
        action: "Job created from quote",
        detail: `${job.job_number} from ${q.quote_number}`,
      });
      toast.success(`${job.job_number} created`);
      navigate({ to: "/jobs" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the job");
    }
  };

  const followFields: Field[] = [
    { name: "due_date", label: "Follow-up date", type: "date", required: true },
    {
      name: "follow_up_type",
      label: "Type",
      type: "select",
      required: true,
      options: FOLLOW_UP_TYPES.map((t) => ({ value: t, label: t })),
    },
    { name: "assigned_to", label: "Assigned staff", type: "select", options: staff.options },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        to="/quotes"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
      >
        <ArrowLeft className="size-4" /> All quotes
      </Link>

      <div className="print:hidden">
        <PageHeader
          title={q.quote_number}
          description={`${customers.name(q.customer_id)} · ${formatDate(q.quote_date)}`}
          actions={
            <>
              <StatusBadge status={q.status} className="mr-1 self-center" />
              <Button size="sm" variant="outline" onClick={() => persistTotals().then(() => toast.success("Draft saved"))}>
                Save draft
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="mr-1.5 size-4" /> PDF / print
              </Button>
              <Button size="sm" variant="outline" onClick={() => setStatus("Sent")}>
                <Send className="mr-1.5 size-4" /> Send quote
              </Button>
              <Button size="sm" variant="outline" onClick={() => setFollowOpen(true)}>
                <CalendarClock className="mr-1.5 size-4" /> Follow-up
              </Button>
              <Button size="sm" onClick={() => setStatus("Accepted")}>
                <Check className="mr-1.5 size-4" /> Accepted
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setStatus("Rejected")}>
                <X className="mr-1.5 size-4" /> Rejected
              </Button>
              {q.status === "Accepted" ? (
                <Button size="sm" onClick={convertToJob} disabled={saveJob.isPending}>
                  <Briefcase className="mr-1.5 size-4" /> Convert to job
                </Button>
              ) : null}
            </>
          }
        />
      </div>

      <div className="panel p-6 sm:p-8">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-6 border-b pb-6">
          <div>
            <p className="text-lg font-bold">{company.company_name ?? "Hartley & Sons Glazing"}</p>
            <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
              {company.address}
              {company.phone ? `\n${company.phone}` : ""}
              {company.email ? `\n${company.email}` : ""}
              {company.vat_number ? `\nVAT ${company.vat_number}` : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold">Quotation</p>
            <p className="text-sm text-muted-foreground">{q.quote_number}</p>
            <p className="mt-2 text-sm">Date: {formatDate(q.quote_date)}</p>
            <p className="text-sm">Valid until: {formatDate(q.valid_until)}</p>
          </div>
        </header>

        <div className="mb-8 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quote for</p>
            <p className="mt-1 font-semibold">{customers.name(q.customer_id)}</p>
            <p className="text-sm text-muted-foreground">
              {customer?.company_name ? `${customer.company_name}\n` : ""}
              {customer?.email} {customer?.mobile ? `· ${customer.mobile}` : ""}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Property address
            </p>
            <p className="mt-1 text-sm">{q.property_address ?? "—"}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Salesperson: {staff.name(q.salesperson_id)}
            </p>
          </div>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="pb-2">Description</th>
              <th className="pb-2 text-right">Qty</th>
              <th className="pb-2 text-right">Unit price</th>
              <th className="pb-2 text-right">Total</th>
              <th className="print:hidden" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-muted-foreground">
                  No line items yet.
                </td>
              </tr>
            ) : (
              items.map((i: any) => (
                <tr key={i.id} className="border-b last:border-0">
                  <td className="py-2.5">{i.description}</td>
                  <td className="py-2.5 text-right">{Number(i.quantity)}</td>
                  <td className="py-2.5 text-right">{gbp(i.unit_price)}</td>
                  <td className="py-2.5 text-right font-semibold">{gbp(i.line_total)}</td>
                  <td className="py-2.5 text-right print:hidden">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await removeItem.mutateAsync(i.id);
                        toast.success("Line removed");
                      }}
                      aria-label="Remove line"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div className="mt-6 flex flex-col items-end gap-1 text-sm">
          <Row label="Subtotal" value={gbp(subtotal)} />
          <Row label="Discount" value={`- ${gbp(discount)}`} />
          <Row label={`VAT (${vatRate}%)`} value={gbp(vatAmount)} />
          <div className="mt-2 flex w-56 justify-between border-t pt-2 text-base font-bold">
            <span>Total</span>
            <span>{gbp(total)}</span>
          </div>
        </div>

        {terms ? (
          <div className="mt-8 border-t pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Terms &amp; conditions
            </p>
            <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{terms}</p>
          </div>
        ) : null}
      </div>

      <section className="panel mt-6 p-5 print:hidden">
        <h2 className="mb-3 text-base font-bold">Add a line item</h2>
        <div className="grid gap-3 sm:grid-cols-[2fr_repeat(2,1fr)_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label>Product or service</Label>
            <Select
              value={productId}
              onValueChange={(v) => {
                setProductId(v);
                const p = products.find((x: any) => x.id === v);
                if (p) setPrice(Number(p.base_price));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                {products
                  .filter((p: any) => p.is_active)
                  .map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} — {gbp(p.base_price)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qty">Quantity</Label>
            <Input id="qty" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="price">Unit price (£)</Label>
            <Input id="price" type="number" step="0.01" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
          </div>
          <Button onClick={addItem} disabled={saveItem.isPending}>
            <Plus className="mr-1.5 size-4" /> Add
          </Button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="disc">Discount (£)</Label>
            <Input id="disc" type="number" step="0.01" value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qnotes">Notes</Label>
            <Textarea id="qnotes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="qterms">Terms &amp; conditions</Label>
            <Textarea id="qterms" rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} />
          </div>
        </div>

        <Button
          className="mt-4"
          onClick={async () => {
            await persistTotals({ notes, terms });
            toast.success("Quote saved");
          }}
          disabled={saveQuote.isPending}
        >
          Save quote
        </Button>
      </section>

      <FormDialog
        open={followOpen}
        onOpenChange={setFollowOpen}
        title="Schedule follow-up"
        description={`Chase ${customers.name(q.customer_id)} about ${q.quote_number}.`}
        fields={followFields}
        initial={{
          due_date: addDaysISO(5),
          follow_up_type: "Quote Follow-up",
          assigned_to: q.salesperson_id,
        }}
        saving={saveFollowUp.isPending}
        onSubmit={async (values) => {
          await saveFollowUp.mutateAsync({
            ...values,
            customer_id: q.customer_id,
            quote_id: quoteId,
            status: "Pending",
          });
          toast.success("Follow-up scheduled");
          setFollowOpen(false);
        }}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex w-56 justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _todayISO = todayISO;

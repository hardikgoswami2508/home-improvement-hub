import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  CalendarPlus,
  FilePlus2,
  Mail,
  MapPin,
  NotebookPen,
  Phone,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FormDialog, type Field, type FormValues } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  logActivity,
  useActivity,
  useAppointments,
  useEnquiries,
  useFollowUps,
  useJobs,
  useNotes,
  useQuotes,
  useRecord,
  useSave,
} from "@/lib/api";
import { useStaffLookup } from "@/lib/lookups";
import { useAuth } from "@/hooks/useAuth";
import { customerFields } from "./customers.index";
import { addDaysISO, formatDate, formatDateTime, formatTime, gbp, todayISO } from "@/lib/format";
import { APPOINTMENT_TYPES, FOLLOW_UP_TYPES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/customers/$customerId")({
  head: () => ({
    meta: [
      { title: "Customer profile — Hartley CRM" },
      { name: "description", content: "Full customer history: enquiries, appointments, quotes, follow-ups and installations." },
      { property: "og:title", content: "Customer profile — Hartley CRM" },
      { property: "og:description", content: "Everything you know about this customer, in one timeline." },
    ],
  }),
  component: CustomerDetail,
});

const WORKFLOW = [
  "New",
  "Contacted",
  "Appointment Booked",
  "Survey Completed",
  "Quote Sent",
  "Won",
] as const;

function CustomerDetail() {
  const { customerId } = Route.useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const staff = useStaffLookup();

  const { data: customer, isLoading } = useRecord("customers", customerId);
  const { data: enquiries = [] } = useEnquiries();
  const { data: appointments = [] } = useAppointments();
  const { data: quotes = [] } = useQuotes();
  const { data: jobs = [] } = useJobs();
  const { data: followUps = [] } = useFollowUps();
  const { data: notes = [] } = useNotes();
  const { data: activity = [] } = useActivity();

  const saveCustomer = useSave("customers");
  const saveNote = useSave("notes");
  const saveAppointment = useSave("appointments");
  const saveFollowUp = useSave("follow_ups");
  const saveQuote = useSave("quotes");

  const [editOpen, setEditOpen] = useState(false);
  const [apptOpen, setApptOpen] = useState(false);
  const [followOpen, setFollowOpen] = useState(false);
  const [noteText, setNoteText] = useState("");

  const mine = <T extends { customer_id: string }>(rows: T[]) =>
    rows.filter((r) => r.customer_id === customerId);

  const custEnquiries = mine(enquiries as any);
  const custAppointments = mine(appointments as any);
  const custQuotes = mine(quotes as any);
  const custJobs = mine(jobs as any);
  const custFollowUps = mine(followUps as any);
  const custNotes = mine(notes as any);

  const timeline = useMemo(() => {
    const items: { id: string; at: string; title: string; detail: string; kind: string }[] = [];
    custEnquiries.forEach((e: any) =>
      items.push({ id: `e${e.id}`, at: e.created_at, title: `Enquiry ${e.ref}`, detail: `${e.product_required ?? "General"} · ${e.status}`, kind: "Enquiry" }),
    );
    custAppointments.forEach((a: any) =>
      items.push({ id: `a${a.id}`, at: `${a.appt_date}T${a.start_time}`, title: a.appt_type, detail: `${formatDate(a.appt_date)} at ${formatTime(a.start_time)} · ${a.status}`, kind: "Appointment" }),
    );
    custQuotes.forEach((q: any) =>
      items.push({ id: `q${q.id}`, at: q.created_at, title: `Quote ${q.quote_number}`, detail: `${gbp(q.total)} · ${q.status}`, kind: "Quote" }),
    );
    custFollowUps.forEach((f: any) =>
      items.push({ id: `f${f.id}`, at: f.created_at, title: `Follow-up · ${f.follow_up_type}`, detail: `Due ${formatDate(f.due_date)} · ${f.status}`, kind: "Follow-up" }),
    );
    custJobs.forEach((j: any) =>
      items.push({ id: `j${j.id}`, at: j.created_at, title: `Job ${j.job_number}`, detail: `${gbp(j.total_value)} · ${j.status}`, kind: "Job" }),
    );
    custNotes.forEach((n: any) =>
      items.push({ id: `n${n.id}`, at: n.created_at, title: "Note", detail: n.body, kind: "Note" }),
    );
    (activity as any[])
      .filter((a) => a.customer_id === customerId)
      .forEach((a) => items.push({ id: `l${a.id}`, at: a.created_at, title: a.action, detail: a.detail ?? "", kind: "Activity" }));
    return items.sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [custEnquiries, custAppointments, custQuotes, custFollowUps, custJobs, custNotes, activity, customerId]);

  if (isLoading) return <Skeleton className="h-96 rounded-xl" />;
  if (!customer)
    return (
      <EmptyState
        title="Customer not found"
        description="This record may have been deleted."
        action={<Button onClick={() => navigate({ to: "/customers" })}>Back to customers</Button>}
      />
    );

  const c = customer as any;
  const fullName = `${c.first_name} ${c.last_name}`;
  const stageIndex = WORKFLOW.indexOf(
    (custEnquiries[0] as any)?.status as (typeof WORKFLOW)[number],
  );

  const addNote = async () => {
    if (!noteText.trim()) return;
    await saveNote.mutateAsync({
      customer_id: customerId,
      entity_type: "customer",
      body: noteText.trim(),
      author_id: profile?.id ?? null,
    });
    setNoteText("");
    toast.success("Note added");
  };

  const createQuote = async () => {
    try {
      const quote = await saveQuote.mutateAsync({
        customer_id: customerId,
        quote_date: todayISO(),
        valid_until: addDaysISO(30),
        salesperson_id: c.assigned_to ?? profile?.id ?? null,
        property_address: [c.address, c.postcode].filter(Boolean).join(", "),
        status: "Draft",
        terms:
          "Payment terms: 30% deposit on order, balance on completion. All installations carry a 10-year insurance-backed guarantee.",
      });
      await logActivity({
        customer_id: customerId,
        entity_type: "quote",
        entity_id: quote.id,
        action: "Quote created",
        detail: quote.quote_number,
      });
      toast.success(`${quote.quote_number} created`);
      navigate({ to: "/quotes/$quoteId", params: { quoteId: quote.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the quote");
    }
  };

  const apptFields: Field[] = [
    { name: "appt_date", label: "Date", type: "date", required: true },
    {
      name: "appt_type",
      label: "Type",
      type: "select",
      required: true,
      options: APPOINTMENT_TYPES.map((t) => ({ value: t, label: t })),
    },
    { name: "start_time", label: "Start time", type: "time", required: true },
    { name: "end_time", label: "End time", type: "time", required: true },
    { name: "assigned_to", label: "Assigned staff", type: "select", options: staff.options },
    { name: "address", label: "Address", full: true },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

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
    {
      name: "quote_id",
      label: "Related quote",
      type: "select",
      options: custQuotes.map((q: any) => ({ value: q.id, label: `${q.quote_number} · ${gbp(q.total)}` })),
    },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        to="/customers"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All customers
      </Link>

      <PageHeader
        title={fullName}
        description={`${c.ref}${c.company_name ? ` · ${c.company_name}` : ""}`}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href={`tel:${c.mobile ?? c.phone ?? ""}`}>
                <Phone className="mr-1.5 size-4" /> Call
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`mailto:${c.email ?? ""}`}>
                <Mail className="mr-1.5 size-4" /> Email
              </a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setApptOpen(true)}>
              <CalendarPlus className="mr-1.5 size-4" /> Appointment
            </Button>
            <Button variant="outline" size="sm" onClick={() => setFollowOpen(true)}>
              <NotebookPen className="mr-1.5 size-4" /> Follow-up
            </Button>
            <Button size="sm" onClick={createQuote} disabled={saveQuote.isPending}>
              <FilePlus2 className="mr-1.5 size-4" /> Create quote
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-1.5 size-4" /> Edit
            </Button>
          </>
        }
      />

      <div className="panel mb-6 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Workflow progress
        </p>
        <div className="flex flex-wrap gap-2">
          {WORKFLOW.map((step, i) => (
            <span
              key={step}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold",
                stageIndex >= i
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground",
              )}
            >
              {i + 1}. {step}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <aside className="space-y-4">
          <section className="panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Overview</h2>
              <StatusBadge status={c.status} />
            </div>
            <dl className="space-y-2.5 text-sm">
              <Detail label="Phone" value={c.phone} />
              <Detail label="Mobile" value={c.mobile} />
              <Detail label="Email" value={c.email} />
              <Detail label="Property" value={c.property_type} />
              <Detail label="Lead source" value={c.lead_source} />
              <Detail label="Assigned to" value={staff.name(c.assigned_to)} />
              <Detail label="Customer since" value={formatDate(c.created_at)} />
            </dl>
            {c.address ? (
              <p className="mt-4 flex items-start gap-2 rounded-lg bg-surface p-3 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  {c.address}
                  <br />
                  <span className="font-semibold">{c.postcode}</span>
                </span>
              </p>
            ) : null}
            {c.notes ? (
              <p className="mt-3 text-sm text-muted-foreground">{c.notes}</p>
            ) : null}
          </section>

          <section className="panel p-5">
            <h2 className="mb-3 text-sm font-bold">Add a note</h2>
            <Textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="What did you discuss?"
            />
            <Button className="mt-2 w-full" size="sm" onClick={addNote} disabled={saveNote.isPending}>
              Save note
            </Button>
          </section>
        </aside>

        <div>
          <Tabs defaultValue="timeline">
            <TabsList className="mb-4">
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="quotes">Quotes ({custQuotes.length})</TabsTrigger>
              <TabsTrigger value="appointments">Appointments ({custAppointments.length})</TabsTrigger>
              <TabsTrigger value="jobs">Jobs ({custJobs.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="timeline">
              {timeline.length === 0 ? (
                <EmptyState title="Nothing logged yet" description="Activity will appear here as you work." />
              ) : (
                <ol className="panel divide-y p-0">
                  {timeline.map((t) => (
                    <li key={t.id} className="flex gap-3 p-4">
                      <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <p className="font-semibold">{t.title}</p>
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {t.kind}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">{t.detail}</p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDateTime(t.at)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </TabsContent>

            <TabsContent value="quotes">
              {custQuotes.length === 0 ? (
                <EmptyState title="No quotes yet" description="Create a quote to get started." />
              ) : (
                <ul className="panel divide-y p-0">
                  {custQuotes.map((q: any) => (
                    <li key={q.id} className="flex items-center justify-between gap-3 p-4">
                      <div>
                        <Link
                          to="/quotes/$quoteId"
                          params={{ quoteId: q.id }}
                          className="font-semibold hover:underline"
                        >
                          {q.quote_number}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(q.quote_date)} · valid until {formatDate(q.valid_until)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{gbp(q.total)}</p>
                        <StatusBadge status={q.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="appointments">
              {custAppointments.length === 0 ? (
                <EmptyState title="No appointments" description="Book a survey or site visit." />
              ) : (
                <ul className="panel divide-y p-0">
                  {custAppointments.map((a: any) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 p-4">
                      <div>
                        <p className="font-semibold">{a.appt_type}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(a.appt_date)} · {formatTime(a.start_time)}–{formatTime(a.end_time)} ·{" "}
                          {staff.name(a.assigned_to)}
                        </p>
                      </div>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="jobs">
              {custJobs.length === 0 ? (
                <EmptyState title="No jobs yet" description="Accepted quotes can be turned into jobs." />
              ) : (
                <ul className="panel divide-y p-0">
                  {custJobs.map((j: any) => (
                    <li key={j.id} className="flex items-center justify-between gap-3 p-4">
                      <div>
                        <p className="flex items-center gap-2 font-semibold">
                          <Briefcase className="size-4 text-muted-foreground" /> {j.job_number}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Install {j.install_date ? formatDate(j.install_date) : "not scheduled"} ·{" "}
                          {staff.name(j.installer_id)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{gbp(j.total_value)}</p>
                        <StatusBadge status={j.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <FormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit customer"
        fields={customerFields(staff.options)}
        initial={c}
        saving={saveCustomer.isPending}
        onSubmit={async (values: FormValues) => {
          await saveCustomer.mutateAsync({ ...values, id: customerId });
          toast.success("Customer updated");
          setEditOpen(false);
        }}
      />

      <FormDialog
        open={apptOpen}
        onOpenChange={setApptOpen}
        title="New appointment"
        description={`Book time with ${fullName}.`}
        fields={apptFields}
        initial={{
          appt_date: todayISO(),
          start_time: "09:00",
          end_time: "10:00",
          appt_type: "Site Visit",
          assigned_to: c.assigned_to,
          address: [c.address, c.postcode].filter(Boolean).join(", "),
        }}
        saving={saveAppointment.isPending}
        onSubmit={async (values) => {
          await saveAppointment.mutateAsync({ ...values, customer_id: customerId, status: "Scheduled" });
          await logActivity({
            customer_id: customerId,
            entity_type: "appointment",
            action: "Appointment booked",
            detail: `${values["appt_type"]} on ${formatDate(String(values["appt_date"]))}`,
          });
          toast.success("Appointment booked");
          setApptOpen(false);
        }}
      />

      <FormDialog
        open={followOpen}
        onOpenChange={setFollowOpen}
        title="Schedule follow-up"
        description={`Set a reminder to chase ${fullName}.`}
        fields={followFields}
        initial={{
          due_date: addDaysISO(3),
          follow_up_type: "Phone Call",
          assigned_to: c.assigned_to,
        }}
        saving={saveFollowUp.isPending}
        onSubmit={async (values) => {
          await saveFollowUp.mutateAsync({ ...values, customer_id: customerId, status: "Pending" });
          toast.success("Follow-up scheduled");
          setFollowOpen(false);
        }}
      />
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="max-w-[60%] truncate text-right font-medium">{value || "—"}</dd>
    </div>
  );
}

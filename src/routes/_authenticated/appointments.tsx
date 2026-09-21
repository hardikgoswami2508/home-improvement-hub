import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, LayoutList, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FilterBar, ALL } from "@/components/FilterBar";
import { FormDialog, type Field } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { logActivity, useAppointments, useSave } from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { APPOINTMENT_STATUSES, APPOINTMENT_TYPES } from "@/lib/constants";
import { formatDate, formatTime, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/appointments")({
  head: () => ({
    meta: [
      { title: "Appointments — Hartley CRM" },
      { name: "description", content: "Calendar and list of surveys, site visits, measurements and installations." },
      { property: "og:title", content: "Appointments — Hartley CRM" },
      { property: "og:description", content: "Every survey, site visit and installation in one diary." },
    ],
  }),
  component: AppointmentsPage,
});

function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const days: (string | null)[] = Array.from({ length: offset }, () => null);
  const total = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= total; d += 1) {
    days.push(
      `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    );
  }
  while (days.length % 7 !== 0) days.push(null);
  return days;
}

function AppointmentsPage() {
  const { data: appointments = [], isLoading } = useAppointments();
  const customers = useCustomerLookup();
  const staff = useStaffLookup();
  const save = useSave("appointments");

  const [view, setView] = useState("calendar");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [assigned, setAssigned] = useState(ALL);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const fields: Field[] = [
    { name: "customer_id", label: "Customer", type: "select", required: true, options: customers.options, full: true },
    { name: "appt_date", label: "Date", type: "date", required: true },
    { name: "appt_type", label: "Type", type: "select", required: true, options: APPOINTMENT_TYPES.map((t) => ({ value: t, label: t })) },
    { name: "start_time", label: "Start time", type: "time", required: true },
    { name: "end_time", label: "End time", type: "time", required: true },
    { name: "assigned_to", label: "Assigned staff", type: "select", options: staff.options },
    { name: "status", label: "Status", type: "select", required: true, options: APPOINTMENT_STATUSES.map((s) => ({ value: s, label: s })) },
    { name: "address", label: "Address", full: true },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a: any) => {
      const c = customers.get(a.customer_id);
      const hay = `${a.appt_type} ${a.address ?? ""} ${c ? `${c.first_name} ${c.last_name} ${c.postcode ?? ""}` : ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (status !== ALL && a.status !== status) return false;
      if (type !== ALL && a.appt_type !== type) return false;
      if (assigned !== ALL && a.assigned_to !== assigned) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointments, search, status, type, assigned, customers.customers]);

  const byDate = useMemo(() => {
    const m = new Map<string, any[]>();
    rows.forEach((a: any) => {
      const list = m.get(a.appt_date) ?? [];
      list.push(a);
      m.set(a.appt_date, list);
    });
    return m;
  }, [rows]);

  const days = monthGrid(cursor.year, cursor.month);
  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  const shift = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Appointments"
        description="Surveys, site visits, measurements and installations."
        actions={
          <>
            <Tabs value={view} onValueChange={setView}>
              <TabsList>
                <TabsTrigger value="calendar">
                  <CalendarDays className="mr-1.5 size-4" /> Calendar
                </TabsTrigger>
                <TabsTrigger value="list">
                  <LayoutList className="mr-1.5 size-4" /> List
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Button onClick={openNew}>
              <Plus className="mr-1.5 size-4" /> New appointment
            </Button>
          </>
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search by customer, type or address…"
        filters={[
          { label: "Status", value: status, onChange: setStatus, options: APPOINTMENT_STATUSES },
          { label: "Type", value: type, onChange: setType, options: APPOINTMENT_TYPES },
          { label: "Staff", value: assigned, onChange: setAssigned, options: staff.options },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : view === "calendar" ? (
        <div className="panel p-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">{monthLabel}</h2>
            <div className="flex gap-1">
              <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Previous month">
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const d = new Date();
                  setCursor({ year: d.getFullYear(), month: d.getMonth() });
                }}
              >
                Today
              </Button>
              <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Next month">
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day, i) => (
              <div
                key={i}
                className={cn(
                  "min-h-24 rounded-lg border p-1.5 text-left",
                  day ? "border-border" : "border-transparent",
                  day === todayISO() && "border-primary bg-primary/5",
                )}
              >
                {day ? (
                  <>
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">
                      {Number(day.slice(-2))}
                    </p>
                    <div className="space-y-1">
                      {(byDate.get(day) ?? []).map((a: any) => (
                        <button
                          key={a.id}
                          onClick={() => {
                            setEditing(a);
                            setOpen(true);
                          }}
                          className="block w-full truncate rounded bg-primary/10 px-1.5 py-1 text-left text-[11px] font-medium text-primary hover:bg-primary/20"
                        >
                          {formatTime(a.start_time)} {customers.name(a.customer_id)}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Book a survey or site visit to fill your diary."
          action={<Button onClick={openNew}>New appointment</Button>}
        />
      ) : (
        <div className="panel scroll-x">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Type</TableHead>
                <TableHead className="hidden lg:table-cell">Address</TableHead>
                <TableHead className="hidden lg:table-cell">Staff</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a: any) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap text-sm">{formatDate(a.appt_date)}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatTime(a.start_time)}–{formatTime(a.end_time)}
                  </TableCell>
                  <TableCell>
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: a.customer_id }}
                      className="font-semibold hover:underline"
                    >
                      {customers.name(a.customer_id)}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden text-sm md:table-cell">{a.appt_type}</TableCell>
                  <TableCell className="hidden max-w-56 truncate text-sm lg:table-cell">
                    {a.address ?? "—"}
                  </TableCell>
                  <TableCell className="hidden text-sm lg:table-cell">{staff.name(a.assigned_to)}</TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => { setEditing(a); setOpen(true); }}>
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
        title={editing ? "Edit appointment" : "New appointment"}
        fields={fields}
        initial={
          editing ?? {
            appt_date: todayISO(),
            start_time: "09:00",
            end_time: "10:00",
            appt_type: "Site Visit",
            status: "Scheduled",
          }
        }
        submitLabel={editing ? "Save changes" : "Book appointment"}
        saving={save.isPending}
        onSubmit={async (values) => {
          try {
            const saved = await save.mutateAsync(editing ? { ...values, id: editing.id } : values);
            await logActivity({
              customer_id: saved.customer_id,
              entity_type: "appointment",
              entity_id: saved.id,
              action: editing ? "Appointment updated" : "Appointment booked",
              detail: `${saved.appt_type} on ${formatDate(saved.appt_date)}`,
            });
            toast.success(editing ? "Appointment updated" : "Appointment booked");
            setOpen(false);
            setEditing(null);
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not save appointment");
          }
        }}
      />
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  FileText,
  Inbox,
  PhoneCall,
  Plus,
  PoundSterling,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppointments, useEnquiries, useFollowUps, useJobs, useQuotes } from "@/lib/api";
import { useCustomerLookup, useStaffLookup } from "@/lib/lookups";
import { formatDate, formatTime, gbp, isOverdue, isToday, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Hartley CRM" },
      {
        name: "description",
        content: "Today's appointments, follow-ups, quotes and active installations at a glance.",
      },
      { property: "og:title", content: "Dashboard — Hartley CRM" },
      { property: "og:description", content: "Your day, your pipeline and your jobs at a glance." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const { data: enquiries = [], isLoading: le } = useEnquiries();
  const { data: appointments = [], isLoading: la } = useAppointments();
  const { data: quotes = [], isLoading: lq } = useQuotes();
  const { data: jobs = [], isLoading: lj } = useJobs();
  const { data: followUps = [], isLoading: lf } = useFollowUps();
  const customers = useCustomerLookup();
  const staff = useStaffLookup();

  const loading = le || la || lq || lj || lf;
  const today = todayISO();

  const newEnquiries = enquiries.filter((e: any) => e.status === "New");
  const needFollowUp = enquiries.filter((e: any) => e.status === "Follow-up");
  const upcoming = appointments.filter(
    (a: any) => a.appt_date >= today && !["Cancelled", "Completed"].includes(a.status),
  );
  const awaiting = quotes.filter((q: any) =>
    ["Sent", "Viewed", "Follow-up Required"].includes(q.status),
  );
  const accepted = quotes.filter((q: any) => q.status === "Accepted");
  const lost = quotes.filter((q: any) => q.status === "Rejected" || q.status === "Expired");
  const activeJobs = jobs.filter((j: any) => !["Completed", "Cancelled"].includes(j.status));
  const doneJobs = jobs.filter((j: any) => j.status === "Completed");
  const totalQuoted = quotes.reduce((s: number, q: any) => s + Number(q.total ?? 0), 0);
  const decided = accepted.length + lost.length;
  const conversion = decided ? Math.round((accepted.length / decided) * 100) : 0;

  const todaysAppointments = appointments.filter((a: any) => a.appt_date === today);
  const todaysFollowUps = followUps.filter(
    (f: any) => f.status === "Pending" && (isToday(f.due_date) || isOverdue(f.due_date)),
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Dashboard"
        description="Where everything stands today."
        actions={
          <>
            <Button size="sm" onClick={() => navigate({ to: "/enquiries" })}>
              <Plus className="mr-1.5 size-4" /> New enquiry
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate({ to: "/customers" })}>
              <Plus className="mr-1.5 size-4" /> New customer
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate({ to: "/appointments" })}>
              <Plus className="mr-1.5 size-4" /> New appointment
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate({ to: "/quotes" })}>
              <Plus className="mr-1.5 size-4" /> New quote
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate({ to: "/jobs" })}>
              <Plus className="mr-1.5 size-4" /> New job
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="New enquiries" value={newEnquiries.length} icon={Inbox} to="/enquiries" />
        <StatCard
          label="Need follow-up"
          value={needFollowUp.length}
          icon={PhoneCall}
          tone="warning"
          to="/follow-ups"
        />
        <StatCard
          label="Upcoming appointments"
          value={upcoming.length}
          icon={CalendarDays}
          to="/appointments"
        />
        <StatCard
          label="Quotes awaiting reply"
          value={awaiting.length}
          hint={gbp(awaiting.reduce((s: number, q: any) => s + Number(q.total), 0))}
          icon={FileText}
          tone="warning"
          to="/quotes"
        />
        <StatCard
          label="Quotes accepted"
          value={accepted.length}
          hint={gbp(accepted.reduce((s: number, q: any) => s + Number(q.total), 0))}
          icon={CheckCircle2}
          tone="success"
          to="/quotes"
        />
        <StatCard label="Quotes lost" value={lost.length} icon={XCircle} tone="danger" to="/quotes" />
        <StatCard label="Active jobs" value={activeJobs.length} icon={Briefcase} to="/jobs" />
        <StatCard
          label="Jobs completed"
          value={doneJobs.length}
          icon={CheckCircle2}
          tone="success"
          to="/jobs"
        />
        <StatCard label="Total quote value" value={gbp(totalQuoted)} icon={PoundSterling} />
        <StatCard
          label="Conversion rate"
          value={`${conversion}%`}
          hint={`${accepted.length} of ${decided} decided`}
          icon={TrendingUp}
          tone={conversion >= 50 ? "success" : "default"}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">Today's appointments</h2>
            <Link to="/appointments" className="text-sm font-medium text-primary hover:underline">
              View calendar
            </Link>
          </div>
          {todaysAppointments.length === 0 ? (
            <EmptyState title="Nothing booked today" description="Your diary is clear." />
          ) : (
            <ul className="space-y-2">
              {todaysAppointments.map((a: any) => (
                <li key={a.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
                  <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-bold text-primary">
                    {formatTime(a.start_time)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: a.customer_id }}
                      className="font-semibold hover:underline"
                    >
                      {customers.name(a.customer_id)}
                    </Link>
                    <p className="truncate text-sm text-muted-foreground">
                      {a.appt_type} · {staff.name(a.assigned_to)}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">Follow-ups due</h2>
            <Link to="/follow-ups" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {todaysFollowUps.length === 0 ? (
            <EmptyState title="No follow-ups due" description="Nothing overdue or due today." />
          ) : (
            <ul className="space-y-2">
              {todaysFollowUps.map((f: any) => (
                <li
                  key={f.id}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-3",
                    isOverdue(f.due_date) ? "border-destructive/40 bg-destructive/5" : "border-border",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: f.customer_id }}
                      className="font-semibold hover:underline"
                    >
                      {customers.name(f.customer_id)}
                    </Link>
                    <p className="truncate text-sm text-muted-foreground">
                      {f.follow_up_type} · {f.notes ?? "No notes"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-xs font-bold",
                      isOverdue(f.due_date) ? "text-destructive" : "text-warning-foreground",
                    )}
                  >
                    {isOverdue(f.due_date) ? `Overdue · ${formatDate(f.due_date)}` : "Due today"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

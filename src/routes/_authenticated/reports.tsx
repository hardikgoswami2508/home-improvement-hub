import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useEnquiries, useJobs, useProfiles, useQuotes } from "@/lib/api";
import { gbp, addDaysISO, todayISO } from "@/lib/format";
import { FileText, PoundSterling, Percent, Hammer } from "lucide-react";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "Reports — Hartley CRM" },
      { name: "description", content: "Enquiry sources, quote conversion, revenue and salesperson performance." },
      { property: "og:title", content: "Reports — Hartley CRM" },
      { property: "og:description", content: "See how enquiries, quotes and jobs are performing." },
    ],
  }),
  component: ReportsPage,
});

const COLORS = ["var(--primary)", "var(--success)", "var(--warning)", "var(--info)", "var(--destructive)", "var(--muted-foreground)", "var(--accent-foreground)", "var(--ring)"];

const inRange = (d: string | null | undefined, from: string, to: string) => {
  if (!d) return false;
  const x = d.slice(0, 10);
  return (!from || x >= from) && (!to || x <= to);
};

const countBy = (rows: any[], key: string) => {
  const m: Record<string, number> = {};
  rows.forEach((r) => {
    const k = r[key] ?? "Unknown";
    m[k] = (m[k] ?? 0) + 1;
  });
  return Object.entries(m).map(([name, value]) => ({ name, value }));
};

function ReportsPage() {
  const [from, setFrom] = useState(addDaysISO(-365));
  const [to, setTo] = useState(todayISO());
  const { data: enquiries = [] } = useEnquiries();
  const { data: quotes = [] } = useQuotes();
  const { data: jobs = [] } = useJobs();
  const { data: profiles = [] } = useProfiles();

  const r = useMemo(() => {
    const e = enquiries.filter((x: any) => inRange(x.received_at, from, to));
    const q = quotes.filter((x: any) => inRange(x.quote_date, from, to));
    const j = jobs.filter((x: any) => inRange(x.created_at, from, to));
    const sent = q.filter((x: any) => x.status !== "Draft");
    const accepted = q.filter((x: any) => x.status === "Accepted");
    const rejected = q.filter((x: any) => x.status === "Rejected");
    const decided = accepted.length + rejected.length;
    const months: Record<string, number> = {};
    j.filter((x: any) => x.status === "Completed").forEach((x: any) => {
      const k = (x.completed_at ?? x.install_date ?? x.created_at).slice(0, 7);
      months[k] = (months[k] ?? 0) + Number(x.total_value ?? 0);
    });
    const people = profiles.map((p: any) => {
      const mine = q.filter((x: any) => x.salesperson_id === p.id);
      const won = mine.filter((x: any) => x.status === "Accepted");
      return {
        name: p.full_name,
        quotes: mine.length,
        won: won.length,
        value: won.reduce((s: number, x: any) => s + Number(x.total ?? 0), 0),
      };
    });
    return {
      bySource: countBy(e, "source"),
      byStatus: countBy(e, "status"),
      quoteBars: [
        { name: "Sent", value: sent.length },
        { name: "Accepted", value: accepted.length },
        { name: "Rejected", value: rejected.length },
      ],
      conversion: decided ? Math.round((accepted.length / decided) * 100) : 0,
      quoted: q.reduce((s: number, x: any) => s + Number(x.total ?? 0), 0),
      acceptedValue: accepted.reduce((s: number, x: any) => s + Number(x.total ?? 0), 0),
      completed: j.filter((x: any) => x.status === "Completed").length,
      revenue: Object.entries(months).sort().map(([name, value]) => ({ name, value })),
      people,
    };
  }, [enquiries, quotes, jobs, profiles, from, to]);

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="How the business is doing over the chosen dates." />
      <div className="panel flex flex-wrap items-end gap-4 p-4">
        <div className="space-y-1.5"><Label htmlFor="from">From</Label><Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="to">To</Label><Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total quoted" value={gbp(r.quoted)} icon={FileText} />
        <StatCard label="Total accepted" value={gbp(r.acceptedValue)} icon={PoundSterling} tone="success" />
        <StatCard label="Conversion rate" value={`${r.conversion}%`} icon={Percent} tone="default" />
        <StatCard label="Jobs completed" value={r.completed} icon={Hammer} tone="default" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart title="Enquiries by source">
          <PieChart>
            <Pie data={r.bySource} dataKey="value" nameKey="name" outerRadius={90} label>
              {r.bySource.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip />
          </PieChart>
        </Chart>
        <Chart title="Enquiries by status"><Bars data={r.byStatus} /></Chart>
        <Chart title="Quotes sent, accepted and rejected"><Bars data={r.quoteBars} /></Chart>
        <Chart title="Revenue by month (completed jobs)"><Bars data={r.revenue} money /></Chart>
      </div>
      <div className="panel overflow-hidden">
        <h2 className="border-b p-4 font-semibold">Salesperson performance</h2>
        <div className="scroll-x">
          <Table>
            <TableHeader><TableRow><TableHead>Salesperson</TableHead><TableHead>Quotes</TableHead><TableHead>Won</TableHead><TableHead>Win rate</TableHead><TableHead className="text-right">Won value</TableHead></TableRow></TableHeader>
            <TableBody>
              {r.people.map((p: any) => (
                <TableRow key={p.name}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.quotes}</TableCell>
                  <TableCell>{p.won}</TableCell>
                  <TableCell>{p.quotes ? Math.round((p.won / p.quotes) * 100) : 0}%</TableCell>
                  <TableCell className="text-right">{gbp(p.value)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

function Chart({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <div className="panel p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <div className="h-64"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </div>
  );
}

function Bars({ data, money }: { data: { name: string; value: number }[]; money?: boolean }) {
  return (
    <BarChart data={data}>
      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
      <XAxis dataKey="name" fontSize={12} />
      <YAxis fontSize={12} allowDecimals={false} />
      <Tooltip formatter={(v: number) => (money ? gbp(v) : v)} />
      <Bar dataKey="value" fill="var(--primary)" radius={[6, 6, 0, 0]} />
    </BarChart>
  );
}

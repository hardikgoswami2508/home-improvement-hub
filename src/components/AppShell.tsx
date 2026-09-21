import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Briefcase,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PhoneCall,
  Search,
  Settings,
  User,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useAppointments, useCustomers, useEnquiries, useFollowUps, useJobs, useQuotes } from "@/lib/api";
import { formatDate, isOverdue, isToday, relativeDay, todayISO } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/enquiries", label: "Enquiries", icon: Inbox },
  { to: "/appointments", label: "Appointments", icon: CalendarDays },
  { to: "/quotes", label: "Quotes", icon: FileText },
  { to: "/follow-ups", label: "Follow-ups", icon: PhoneCall },
  { to: "/jobs", label: "Jobs", icon: Briefcase },
  { to: "/products", label: "Products", icon: Package },
  { to: "/reports", label: "Reports", icon: ChartNoAxesColumn },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-1 px-2">
      {NAV.map((item) => {
        const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            title={item.label}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <item.icon className="size-4.5 shrink-0" />
            {!collapsed ? <span className="truncate">{item.label}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5 px-4 py-5", collapsed && "justify-center px-0")}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">
        H
      </span>
      {!collapsed ? (
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-sidebar-accent-foreground">Hartley CRM</p>
          <p className="truncate text-xs text-sidebar-foreground/70">Glazing & home improvement</p>
        </div>
      ) : null}
    </div>
  );
}

function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data: customers = [] } = useCustomers();
  const { data: quotes = [] } = useQuotes();
  const { data: jobs = [] } = useJobs();

  const go = (to: string) => {
    setOpen(false);
    navigate({ to });
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm text-muted-foreground transition hover:border-primary/40"
      >
        <Search className="size-4" />
        <span className="truncate">Search customers, quotes, jobs…</span>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search by name, phone, email, postcode, quote or job number…" />
        <CommandList>
          <CommandEmpty>No matches found.</CommandEmpty>
          <CommandGroup heading="Customers">
            {customers.slice(0, 200).map((c) => (
              <CommandItem
                key={c.id}
                value={`${c.first_name} ${c.last_name} ${c.company_name ?? ""} ${c.phone ?? ""} ${c.mobile ?? ""} ${c.email ?? ""} ${c.address ?? ""} ${c.postcode ?? ""} ${c.ref}`}
                onSelect={() => go(`/customers/${c.id}`)}
              >
                <Users className="mr-2 size-4" />
                <span>
                  {c.first_name} {c.last_name}
                </span>
                <span className="ml-2 text-xs text-muted-foreground">{c.postcode}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Quotes">
            {quotes.map((q) => (
              <CommandItem key={q.id} value={q.quote_number} onSelect={() => go(`/quotes/${q.id}`)}>
                <FileText className="mr-2 size-4" />
                {q.quote_number}
                <span className="ml-2 text-xs text-muted-foreground">{q.status}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Jobs">
            {jobs.map((j) => (
              <CommandItem key={j.id} value={j.job_number} onSelect={() => go(`/jobs`)}>
                <Briefcase className="mr-2 size-4" />
                {j.job_number}
                <span className="ml-2 text-xs text-muted-foreground">{j.status}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}

function Notifications() {
  const { data: followUps = [] } = useFollowUps();
  const { data: appointments = [] } = useAppointments();
  const { data: quotes = [] } = useQuotes();
  const { data: enquiries = [] } = useEnquiries();
  const { data: jobs = [] } = useJobs();
  const { data: customers = [] } = useCustomers();

  const nameOf = (id: string) => {
    const c = customers.find((x) => x.id === id);
    return c ? `${c.first_name} ${c.last_name}` : "Customer";
  };

  const items = useMemo(() => {
    const list: { id: string; title: string; detail: string; tone: "danger" | "warning" | "info" }[] = [];
    followUps
      .filter((f) => f.status === "Pending" && isOverdue(f.due_date))
      .forEach((f) =>
        list.push({
          id: `fo-${f.id}`,
          title: `Overdue follow-up · ${nameOf(f.customer_id)}`,
          detail: `${f.follow_up_type} was due ${formatDate(f.due_date)}`,
          tone: "danger",
        }),
      );
    followUps
      .filter((f) => f.status === "Pending" && isToday(f.due_date))
      .forEach((f) =>
        list.push({
          id: `ft-${f.id}`,
          title: `Follow-up due today · ${nameOf(f.customer_id)}`,
          detail: f.follow_up_type,
          tone: "warning",
        }),
      );
    appointments
      .filter((a) => a.appt_date >= todayISO() && !["Cancelled", "Completed"].includes(a.status))
      .slice(0, 5)
      .forEach((a) =>
        list.push({
          id: `ap-${a.id}`,
          title: `${a.appt_type} · ${nameOf(a.customer_id)}`,
          detail: `${relativeDay(a.appt_date)} at ${a.start_time?.slice(0, 5)}`,
          tone: "info",
        }),
      );
    quotes
      .filter((q) => ["Sent", "Viewed", "Follow-up Required"].includes(q.status))
      .slice(0, 5)
      .forEach((q) =>
        list.push({
          id: `qu-${q.id}`,
          title: `${q.quote_number} awaiting response`,
          detail: `${nameOf(q.customer_id)} · sent ${formatDate(q.quote_date)}`,
          tone: "warning",
        }),
      );
    jobs
      .filter((j) => j.install_date && j.install_date >= todayISO() && j.status !== "Completed")
      .slice(0, 5)
      .forEach((j) =>
        list.push({
          id: `jo-${j.id}`,
          title: `Installation ${relativeDay(j.install_date)}`,
          detail: `${j.job_number} · ${nameOf(j.customer_id)}`,
          tone: "info",
        }),
      );
    enquiries
      .filter((e) => e.status === "New")
      .slice(0, 5)
      .forEach((e) =>
        list.push({
          id: `en-${e.id}`,
          title: `New enquiry · ${nameOf(e.customer_id)}`,
          detail: `${e.product_required ?? "General"} · ${formatDate(e.received_at)}`,
          tone: "info",
        }),
      );
    return list;
  }, [followUps, appointments, quotes, jobs, enquiries, customers]);

  const urgent = items.filter((i) => i.tone === "danger").length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="size-5" />
          {items.length ? (
            <span
              className={cn(
                "absolute right-1 top-1 grid size-4 place-items-center rounded-full text-[10px] font-bold text-primary-foreground",
                urgent ? "bg-destructive" : "bg-primary",
              )}
            >
              {items.length > 9 ? "9+" : items.length}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 p-0">
        <div className="border-b px-4 py-3">
          <p className="text-sm font-semibold">Notification centre</p>
          <p className="text-xs text-muted-foreground">Everything that needs attention</p>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You are all caught up.</p>
          ) : (
            items.map((i) => (
              <div key={i.id} className="flex gap-3 border-b px-4 py-3 last:border-0">
                <span
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    i.tone === "danger" && "bg-destructive",
                    i.tone === "warning" && "bg-warning",
                    i.tone === "info" && "bg-info",
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-snug">{i.title}</p>
                  <p className="text-xs text-muted-foreground">{i.detail}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { profile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col bg-sidebar transition-[width] duration-200 lg:flex",
          collapsed ? "w-[4.5rem]" : "w-64",
        )}
      >
        <Brand collapsed={collapsed} />
        <div className="flex-1 overflow-y-auto pb-4">
          <NavList collapsed={collapsed} />
        </div>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="m-2 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent"
        >
          <ChevronLeft className={cn("size-4 transition-transform", collapsed && "rotate-180")} />
          {!collapsed ? "Collapse menu" : null}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 border-0 bg-sidebar p-0">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Brand />
              <NavList onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            <GlobalSearch />
          </div>

          <Notifications />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2">
                <span className="grid size-8 place-items-center rounded-full bg-primary/12 text-xs font-bold text-primary">
                  {(profile?.full_name ?? "U").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-sm font-semibold leading-tight">
                    {profile?.full_name ?? "Account"}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {isAdmin ? "Admin" : "Staff"}
                  </span>
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="truncate">{profile?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate({ to: "/profile" })}>
                <User className="mr-2 size-4" /> My profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
                <Settings className="mr-2 size-4" /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={signOut}>
                <LogOut className="mr-2 size-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

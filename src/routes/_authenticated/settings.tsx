import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import { useProfiles, useRoles, useSave, useSettings } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Hartley CRM" },
      { name: "description", content: "Company details, quote terms and team members." },
      { property: "og:title", content: "Settings — Hartley CRM" },
      { property: "og:description", content: "Configure your company and team." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { isAdmin, user } = useAuth();
  const { data: settings = [] } = useSettings();
  const { data: profiles = [] } = useProfiles();
  const { data: roles = [] } = useRoles();
  const saveSettings = useSave("company_settings");
  const saveProfile = useSave("profiles");
  const qc = useQueryClient();
  const [form, setForm] = useState<any>({});

  useEffect(() => {
    if (settings[0]) setForm(settings[0]);
  }, [settings]);

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" />
        <div className="panel p-6 text-muted-foreground">Only admins can change company settings. Ask an admin if something needs updating.</div>
      </div>
    );
  }

  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const submit = async () => {
    try {
      const { updated_at, ...rest } = form;
      await saveSettings.mutateAsync({ ...rest, vat_rate: Number(rest.vat_rate ?? 20) });
      toast.success("Company settings saved");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const roleOf = (uid: string | null) => (roles.some((r: any) => r.user_id === uid && r.role === "admin") ? "admin" : "staff");
  const setRole = async (uid: string, role: string) => {
    const { error: d } = await supabase.from("user_roles").delete().eq("user_id", uid);
    if (d) { toast.error(d.message); return; }
    const { error } = await supabase.from("user_roles").insert({ user_id: uid, role: role as "admin" | "staff" });
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries();
    toast.success("Role updated");
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Settings" description="Company details used on quotes, and your team." />
      <div className="panel grid gap-4 p-5 sm:grid-cols-2">
        {([
          ["company_name", "Company name"],
          ["phone", "Phone"],
          ["email", "Email"],
          ["vat_number", "VAT number"],
          ["vat_rate", "Default VAT rate (%)"],
        ] as const).map(([k, l]) => (
          <div key={k} className="space-y-1.5">
            <Label htmlFor={k}>{l}</Label>
            <Input id={k} type={k === "vat_rate" ? "number" : "text"} value={form[k] ?? ""} onChange={(e) => set(k, e.target.value)} />
          </div>
        ))}
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="address">Address</Label><Textarea id="address" rows={2} value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="terms">Default quote terms & conditions</Label><Textarea id="terms" rows={5} value={form.default_terms ?? ""} onChange={(e) => set("default_terms", e.target.value)} /></div>
        <div><Button onClick={submit} disabled={saveSettings.isPending}>Save settings</Button></div>
      </div>

      <div className="panel overflow-hidden">
        <div className="border-b p-4">
          <h2 className="font-semibold">Team members</h2>
          <p className="text-sm text-muted-foreground">New people join by signing up on the login page. Set their role and whether they're active here.</p>
        </div>
        <div className="scroll-x">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Active</TableHead></TableRow></TableHeader>
            <TableBody>
              {profiles.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.full_name}</TableCell>
                  <TableCell>{p.email}</TableCell>
                  <TableCell>
                    {p.user_id ? (
                      <Select value={roleOf(p.user_id)} onValueChange={(v) => setRole(p.user_id, v)} disabled={p.user_id === user?.id}>
                        <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="admin">Admin</SelectItem><SelectItem value="staff">Staff</SelectItem></SelectContent>
                      </Select>
                    ) : (
                      <span className="text-sm text-muted-foreground">No login</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={p.is_active}
                      disabled={p.user_id === user?.id}
                      onCheckedChange={async (v) => {
                        try {
                          await saveProfile.mutateAsync({ id: p.id, is_active: v });
                          toast.success(v ? "Marked active" : "Marked inactive");
                        } catch (e: any) {
                          toast.error(e.message);
                        }
                      }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

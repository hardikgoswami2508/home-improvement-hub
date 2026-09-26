import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "My profile — Hartley CRM" },
      { name: "description", content: "Update your name, phone number and password." },
      { property: "og:title", content: "My profile — Hartley CRM" },
      { property: "og:description", content: "Manage your Hartley CRM account." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { profile, user, isAdmin, refreshProfile } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(profile?.full_name ?? "");
    setPhone(profile?.phone ?? "");
  }, [profile]);

  const saveProfile = async () => {
    if (!profile || !name.trim()) { toast.error("Please enter your name"); return; }
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ full_name: name.trim(), phone: phone || null }).eq("id", profile.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await refreshProfile();
    toast.success("Profile saved");
  };

  const changePw = async () => {
    if (pw.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setPw("");
    toast.success("Password updated");
  };

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="My profile" description={`${user?.email ?? ""} · ${isAdmin ? "Admin" : "Staff"}`} />
      <div className="panel space-y-4 p-5">
        <div className="space-y-1.5"><Label htmlFor="n">Full name</Label><Input id="n" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="p">Phone</Label><Input id="p" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <Button onClick={saveProfile} disabled={busy}>Save profile</Button>
      </div>
      <div className="panel space-y-4 p-5">
        <h2 className="font-semibold">Change password</h2>
        <div className="space-y-1.5"><Label htmlFor="pw">New password</Label><Input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <Button variant="outline" onClick={changePw} disabled={busy}>Update password</Button>
      </div>
    </div>
  );
}

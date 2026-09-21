import { useMemo } from "react";
import { useCustomers, useProfiles, type Row } from "@/lib/api";

export function useCustomerLookup() {
  const { data: customers = [], isLoading } = useCustomers();
  const map = useMemo(() => {
    const m = new Map<string, Row>();
    customers.forEach((c: Row) => m.set(c.id, c));
    return m;
  }, [customers]);

  return {
    customers,
    isLoading,
    get: (id?: string | null) => (id ? map.get(id) : undefined),
    name: (id?: string | null) => {
      const c = id ? map.get(id) : undefined;
      return c ? `${c.first_name} ${c.last_name}` : "—";
    },
    options: customers.map((c: Row) => ({
      value: c.id,
      label: `${c.first_name} ${c.last_name}${c.postcode ? ` · ${c.postcode}` : ""}`,
    })),
  };
}

export function useStaffLookup() {
  const { data: profiles = [] } = useProfiles();
  const map = useMemo(() => {
    const m = new Map<string, Row>();
    profiles.forEach((p: Row) => m.set(p.id, p));
    return m;
  }, [profiles]);

  return {
    profiles,
    name: (id?: string | null) => (id ? (map.get(id)?.full_name ?? "—") : "Unassigned"),
    options: profiles.map((p: Row) => ({ value: p.id, label: p.full_name })),
  };
}

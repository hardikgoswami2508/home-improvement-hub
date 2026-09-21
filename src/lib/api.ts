import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type Row = any;

const client = supabase as any;

async function selectAll(table: string, order?: { column: string; ascending?: boolean }) {
  let q = client.from(table).select("*");
  if (order) q = q.order(order.column, { ascending: order.ascending ?? false });
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Row[];
}

export function useTable(table: string, order?: { column: string; ascending?: boolean }) {
  return useQuery({
    queryKey: [table],
    queryFn: () => selectAll(table, order),
    staleTime: 15_000,
  });
}

export const useCustomers = () => useTable("customers", { column: "created_at" });
export const useEnquiries = () => useTable("enquiries", { column: "received_at" });
export const useAppointments = () => useTable("appointments", { column: "appt_date", ascending: true });
export const useQuotes = () => useTable("quotes", { column: "quote_date" });
export const useFollowUps = () => useTable("follow_ups", { column: "due_date", ascending: true });
export const useJobs = () => useTable("jobs", { column: "created_at" });
export const useProducts = () => useTable("products", { column: "name", ascending: true });
export const useProfiles = () => useTable("profiles", { column: "full_name", ascending: true });
export const useQuoteItems = () => useTable("quote_items", { column: "position", ascending: true });
export const useJobItems = () => useTable("job_items", { column: "created_at", ascending: true });
export const useNotes = () => useTable("notes", { column: "created_at" });
export const useActivity = () => useTable("activity_logs", { column: "created_at" });
export const useSettings = () => useTable("company_settings", { column: "id", ascending: true });
export const useRoles = () => useTable("user_roles", { column: "created_at", ascending: true });

export function useRecord(table: string, id?: string) {
  return useQuery({
    queryKey: [table, id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await client.from(table).select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Row | null;
    },
  });
}

function invalidate(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries();
}

export function useSave(table: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Row) => {
      const { id, ...rest } = values;
      if (id) {
        const { data, error } = await client.from(table).update(rest).eq("id", id).select().single();
        if (error) throw error;
        return data as Row;
      }
      const { data, error } = await client.from(table).insert(rest).select().single();
      if (error) throw error;
      return data as Row;
    },
    onSuccess: () => invalidate(qc),
  });
}

export function useRemove(table: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from(table).delete().eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => invalidate(qc),
  });
}

export async function logActivity(entry: {
  customer_id?: string | null;
  entity_type: string;
  entity_id?: string | null;
  action: string;
  detail?: string | null;
  actor_id?: string | null;
}) {
  await client.from("activity_logs").insert(entry);
}

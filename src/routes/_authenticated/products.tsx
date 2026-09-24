import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { FilterBar, ALL } from "@/components/FilterBar";
import { FormDialog, type Field } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useProducts, useSave } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { PRODUCT_CATEGORIES } from "@/lib/constants";
import { gbp } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/products")({
  head: () => ({
    meta: [
      { title: "Products — Hartley CRM" },
      { name: "description", content: "Your catalogue of windows, doors, conservatories and repair services." },
      { property: "og:title", content: "Products — Hartley CRM" },
      { property: "og:description", content: "Prices for every product and service you offer." },
    ],
  }),
  component: ProductsPage,
});

function ProductsPage() {
  const { data: products = [], isLoading } = useProducts();
  const { isAdmin } = useAuth();
  const save = useSave("products");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(ALL);

  const fields: Field[] = [
    { name: "name", label: "Name", required: true, full: true },
    { name: "category", label: "Category", type: "select", options: PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c })) },
    { name: "base_price", label: "Base price (£)", type: "number", step: "0.01", required: true },
    { name: "description", label: "Description", type: "textarea" },
    { name: "is_active", label: "Status", type: "select", required: true, options: [
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ] },
  ];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p: any) => {
      if (q && !`${p.name} ${p.description ?? ""}`.toLowerCase().includes(q)) return false;
      if (category !== ALL && p.category !== category) return false;
      return true;
    });
  }, [products, search, category]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Products & services"
        description={
          isAdmin
            ? "Keep your price list up to date."
            : "Your price list. Ask an admin to make changes."
        }
        actions={
          isAdmin ? (
            <Button onClick={() => { setEditing(null); setOpen(true); }}>
              <Plus className="mr-1.5 size-4" /> New product
            </Button>
          ) : null
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search the catalogue…"
        filters={[{ label: "Category", value: category, onChange: setCategory, options: PRODUCT_CATEGORIES }]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing in the catalogue" description="Add the products you sell." />
      ) : (
        <div className="panel scroll-x">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead className="hidden lg:table-cell">Description</TableHead>
                <TableHead>Base price</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin ? <TableHead /> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell className="font-semibold">{p.name}</TableCell>
                  <TableCell className="hidden text-sm md:table-cell">{p.category ?? "—"}</TableCell>
                  <TableCell className="hidden max-w-80 truncate text-sm text-muted-foreground lg:table-cell">
                    {p.description ?? "—"}
                  </TableCell>
                  <TableCell className="font-semibold">{gbp(p.base_price)}</TableCell>
                  <TableCell className="text-sm">{p.is_active ? "Active" : "Inactive"}</TableCell>
                  {isAdmin ? (
                    <TableCell>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditing({ ...p, is_active: String(p.is_active) });
                          setOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                    </TableCell>
                  ) : null}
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
        title={editing ? "Edit product" : "New product"}
        fields={fields}
        initial={editing ?? { is_active: "true", base_price: 0 }}
        submitLabel={editing ? "Save changes" : "Add product"}
        saving={save.isPending}
        onSubmit={async (values) => {
          try {
            await save.mutateAsync({
              ...values,
              is_active: values["is_active"] === "true",
              ...(editing ? { id: editing.id } : {}),
            });
            toast.success(editing ? "Product updated" : "Product added");
            setOpen(false);
            setEditing(null);
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not save product");
          }
        }}
      />
    </div>
  );
}

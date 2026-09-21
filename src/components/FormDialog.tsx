import { useEffect, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "date" | "time" | "select" | "email" | "tel";
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  full?: boolean;
  step?: string;
};

export type FormValues = Record<string, string | number | null | undefined>;

const NONE = "__none__";

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  initial,
  submitLabel = "Save",
  saving,
  onSubmit,
  extra,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: Field[];
  initial?: FormValues;
  submitLabel?: string;
  saving?: boolean;
  onSubmit: (values: FormValues) => void | Promise<void>;
  extra?: ReactNode;
}) {
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setValues(initial ?? {});
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (name: string, value: string | number | null) =>
    setValues((v) => ({ ...v, [name]: value }));

  const submit = async () => {
    const next: Record<string, string> = {};
    for (const f of fields) {
      const val = values[f.name];
      if (f.required && (val === undefined || val === null || `${val}`.trim() === "")) {
        next[f.name] = "This field is required";
      }
      if (f.type === "email" && val && !/^\S+@\S+\.\S+$/.test(`${val}`)) {
        next[f.name] = "Enter a valid email address";
      }
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    const cleaned: FormValues = {};
    for (const [k, v] of Object.entries(values)) {
      cleaned[k] = v === "" ? null : v;
    }
    await onSubmit(cleaned);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.map((f) => {
            const raw = values[f.name];
            const value = raw === null || raw === undefined ? "" : `${raw}`;
            return (
              <div
                key={f.name}
                className={cn("space-y-1.5", (f.full || f.type === "textarea") && "sm:col-span-2")}
              >
                <Label htmlFor={f.name}>
                  {f.label}
                  {f.required ? <span className="text-destructive"> *</span> : null}
                </Label>

                {f.type === "textarea" ? (
                  <Textarea
                    id={f.name}
                    value={value}
                    rows={3}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.name, e.target.value)}
                  />
                ) : f.type === "select" ? (
                  <Select
                    value={value === "" ? NONE : value}
                    onValueChange={(v) => set(f.name, v === NONE ? null : v)}
                  >
                    <SelectTrigger id={f.name}>
                      <SelectValue placeholder={f.placeholder ?? "Select…"} />
                    </SelectTrigger>
                    <SelectContent>
                      {!f.required ? <SelectItem value={NONE}>Not set</SelectItem> : null}
                      {(f.options ?? []).map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id={f.name}
                    type={f.type ?? "text"}
                    step={f.step}
                    value={value}
                    placeholder={f.placeholder}
                    onChange={(e) =>
                      set(f.name, f.type === "number" ? e.target.valueAsNumber || 0 : e.target.value)
                    }
                  />
                )}

                {errors[f.name] ? (
                  <p className="text-xs font-medium text-destructive">{errors[f.name]}</p>
                ) : null}
              </div>
            );
          })}
        </div>

        {extra}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? "Saving…" : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

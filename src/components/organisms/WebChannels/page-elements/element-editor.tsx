"use client";

import { useId, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { LibraryError } from "@/hooks/use-web-content-library";

export type EditState = { pending: boolean; error?: LibraryError; onClose: () => void };

export function FieldError({ id, children }: { id?: string; children?: string }) {
  return children ? <p id={id} role="alert" className="text-xs text-destructive">{children}</p> : null;
}

export function TextField({
  label, value, onChange, error, multiline, readOnly, placeholder, type = "text", hint,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  error?: string;
  multiline?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  type?: "text" | "email" | "tel";
  hint?: string;
}) {
  const id = useId();
  const props = {
    id, value, readOnly, placeholder,
    "aria-invalid": !!error,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {multiline
        ? <Textarea {...props} onChange={(event) => onChange?.(event.target.value)} />
        : <Input {...props} type={type} onChange={(event) => onChange?.(event.target.value)} />}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

export function ElementEditor({
  title, summary, children, preview, pending, error, onClose, onSave, onEscapeKeyDown,
}: EditState & {
  title: string;
  summary: string;
  children: ReactNode;
  preview?: ReactNode;
  onSave: () => void;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
}) {
  const formId = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending) onSave();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent
        className={`max-h-[calc(100dvh-2rem)] overflow-y-auto ${preview ? "sm:max-w-5xl" : "sm:max-w-lg"}`}
        showCloseButton={!pending}
        onEscapeKeyDown={onEscapeKeyDown}
      >
        <DialogHeader>
          <DialogTitle className="font-medium">{title}</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
        </DialogHeader>
        <div className={preview ? "grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : undefined}>
          <form id={formId} onSubmit={submit} noValidate aria-busy={pending}>
            <fieldset disabled={pending} className="min-w-0 space-y-4">
              {children}
            </fieldset>
          </form>
          {preview}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" form={formId} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {pending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

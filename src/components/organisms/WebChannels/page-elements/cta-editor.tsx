"use client";

import { useId, useState } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WebCta, WebElementDrafts } from "@/types/web-content-library";
import { ElementEditor, TextField, type EditState } from "./element-editor";

const TYPES = { call: "Call", email: "Email", link: "Link" } as const;
const DESTINATIONS = {
  call: { label: "Phone number", placeholder: "+1 415 555 0123", error: "Enter a valid phone number." },
  email: { label: "Email address", placeholder: "hello@example.com", error: "Enter a valid email address." },
  link: { label: "Link destination", placeholder: "https://example.com, /contact, or #contact", error: "Use an HTTPS URL, a site-relative path, or a page anchor." },
} as const;

function validDestination(type: WebCta["type"], value: string) {
  if (type === "call") {
    const digits = value.replace(/[^\d]/g, "").length;
    return /^\+?[\d(). -]+$/.test(value) && digits >= 7 && digits <= 15;
  }
  if (type === "email") return /^[^@\s?#<>]+@[^@\s?#<>]+\.[^@\s?#<>]+$/.test(value);
  if (!value || /[\s\\\u0000-\u001f\u007f]/.test(value)) return false;
  if (value.startsWith("#")) return value.length > 1;
  if (value.startsWith("/")) return !value.startsWith("//");
  if (!/^https:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function CtaEditor({
  item, ctas, onSubmit, ...state
}: EditState & {
  item?: WebCta;
  ctas: WebCta[];
  onSubmit: (draft: WebElementDrafts["ctas"]) => void;
}) {
  const typeId = useId();
  const [submitted, setSubmitted] = useState(false);
  const [draft, setDraft] = useState<WebElementDrafts["ctas"]>(() => ({
    buttonText: item?.buttonText ?? "",
    description: item?.description ?? "",
    type: item?.type ?? "link",
    destination: item?.destination ?? "",
  }));
  const buttonText = draft.buttonText.trim();
  const description = draft.description.trim();
  const destination = draft.destination.trim();
  const { type } = draft;
  const details = DESTINATIONS[type];
  const duplicate = ctas.some((cta) => cta.id !== item?.id && cta.description.trim().toLowerCase() === description.toLowerCase());
  const clientErrors = {
    buttonText: !buttonText ? "Enter button text." : undefined,
    description: !description ? "Enter a description." : duplicate ? "Use a different description for each CTA." : undefined,
    destination: !validDestination(type, destination) ? details.error : undefined,
  };
  const serverField = state.error?.field === "url" ? "destination" : state.error?.field;
  function errorFor(field: keyof typeof clientErrors) {
    return (submitted && clientErrors[field]) || (serverField === field ? state.error?.message : undefined);
  }
  return (
    <ElementEditor
      {...state}
      error={serverField && Object.hasOwn(clientErrors, serverField) ? undefined : state.error}
      title={item ? "Edit CTA" : "Add CTA"}
      summary="Create a call-to-action button you can reuse on website pages."
      onSave={() => {
        setSubmitted(true);
        if (Object.values(clientErrors).some(Boolean)) return;
        onSubmit({ buttonText, description, type, destination });
      }}
    >
      <TextField label="Button text" value={draft.buttonText} error={errorFor("buttonText")}
        onChange={(buttonText) => setDraft((current) => ({ ...current, buttonText }))} />
      <TextField label="Description" value={draft.description} error={errorFor("description")} multiline
        hint="Describe when to use this button so it’s easy to distinguish from similar CTAs."
        onChange={(description) => setDraft((current) => ({ ...current, description }))} />
      <div className="space-y-2">
        <Label htmlFor={typeId}>Type</Label>
        <Select disabled={state.pending} value={type} onValueChange={(value: WebCta["type"]) => {
          setDraft((current) => ({ ...current, type: value, destination: "" }));
        }}>
          <SelectTrigger id={typeId} className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(TYPES).map(([value, name]) => <SelectItem key={value} value={value}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <TextField key={type} label={details.label} value={draft.destination} placeholder={details.placeholder}
        type={type === "link" ? "text" : type === "call" ? "tel" : "email"}
        error={errorFor("destination")}
        onChange={(destination) => setDraft((current) => ({ ...current, destination }))} />
    </ElementEditor>
  );
}

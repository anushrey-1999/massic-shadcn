"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { WebFormDefinition, WebFormFieldType, WebMapLocation } from "@/types/web-content-library";
import { isChoiceField, optionsFor, validAnswers, type FormAnswers } from "./form-fields";

const INPUT_TYPES: Partial<Record<WebFormFieldType, string>> = {
  email: "email",
  phone: "tel",
  number: "number",
  date: "date",
};

export type FormPreviewProgress = "numbers" | "tabs" | "bar" | "survey";
export type FormPreviewStep = { heading?: string; text?: string; fieldIds: string[] };

export function EmbedPreview({ url, title, compact }: { url: string; title: string; compact?: boolean }) {
  return (
    <iframe src={url} title={title} loading="lazy"
      className={cn("w-full rounded-lg border", compact ? "h-56" : "h-80")}
      sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" />
  );
}

/** Local demonstration only. This never sends or stores visitor data. */
export function FormPreview({
  form, heading, text, steps, progress = "numbers", staticView = false,
}: {
  form: WebFormDefinition;
  heading?: string;
  text?: string;
  steps?: FormPreviewStep[];
  progress?: FormPreviewProgress;
  staticView?: boolean;
}) {
  const instance = useId();
  const [values, setValues] = useState<FormAnswers>({});
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const answers = validAnswers(form.fields, values);
  const total = steps?.length ?? 0;
  const active = Math.min(stepIndex, Math.max(0, total - 1));
  const step = steps?.[active];
  const visible = step && !staticView ? form.fields.filter((field) => step.fieldIds.includes(field.id)) : form.fields;
  const last = active === total - 1 || total === 0;
  const Container = staticView ? "div" : "form";

  function answer(id: string, value: string | string[]) {
    setValues(validAnswers(form.fields, { ...answers, [id]: value }));
    setErrors({});
  }

  if (!form.fields.length) return <p className="text-sm text-muted-foreground">Add a field to preview the form.</p>;

  if (submitted) {
    return (
      <div className="space-y-3">
        <p role="status">{form.thankYouMessage || "Thank you!"}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => { setSubmitted(false); setStepIndex(0); }}>Reset preview</Button>
      </div>
    );
  }

  return (
    <Container
      className="space-y-4"
      autoComplete={staticView ? undefined : "off"}
      onSubmit={staticView ? undefined : (event) => {
        event.preventDefault();
        event.stopPropagation();
        const missing: Record<string, string> = Object.create(null);
        for (const field of visible) {
          if (!field.required || !isChoiceField(field.type)) continue;
          if (field.linked && !optionsFor(field, answers).length) continue;
          if (!answers[field.id]?.length) missing[field.id] = "Choose an answer.";
        }
        setErrors(missing);
        if (Object.keys(missing).length) return;
        if (!last) {
          setStepIndex(active + 1);
          return;
        }
        setValues({});
        setSubmitted(true);
      }}
    >
      {heading && <h3 className="font-medium">{heading}</h3>}
      {text && <p className="text-sm text-muted-foreground">{text}</p>}
      {total > 1 && !staticView && (
        <div className="space-y-2" aria-label="Form progress">
          <p role="status" className="text-xs text-muted-foreground">Step {active + 1} of {total}</p>
          {progress === "bar" ? (
            <progress aria-label="Form progress" max={total} value={active + 1} className="h-2 w-full accent-primary" />
          ) : (
            <ol className={cn("flex flex-wrap items-center gap-2", progress === "tabs" && "rounded-lg bg-foreground p-2 text-background")}>
              {steps?.map((item, index) => (
                <li key={index} aria-current={index === active ? "step" : undefined} className={cn(
                  "rounded-md border px-2 py-1 text-xs",
                  progress === "survey" && "size-2 rounded-full p-0",
                  index === active && (progress === "tabs" ? "bg-background text-foreground" : "bg-primary text-primary-foreground"),
                )}>
                  {progress === "survey" ? <span className="sr-only">Step {index + 1}</span> : progress === "tabs" ? item.heading || index + 1 : index + 1}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {!staticView && step?.heading && <h4 className="font-medium">{step.heading}</h4>}
      {!staticView && step?.text && <p className="text-sm text-muted-foreground">{step.text}</p>}
      {visible.map((field, index) => {
        const id = `${instance}-${index}`;
        const label = `${field.label || `Field ${index + 1}`}${field.required ? " *" : ""}`;
        const options = optionsFor(field, answers);
        const active = !field.linked || options.length > 0;
        const selected = answers[field.id];
        const value = typeof selected === "string" ? selected : "";
        const checked = Array.isArray(selected) ? selected : [];
        const error = errors[field.id];
        const hint = !active
          ? `Choose an answer for ${form.fields.find((item) => item.id === field.linked?.fieldId)?.label || "the linked field"} first.`
          : undefined;
        const feedback = error || hint;
        const feedbackId = feedback ? `${id}-feedback` : undefined;
        if (field.type === "checkbox") {
          return (
            <Label key={field.id} className="gap-2">
              <input type="checkbox" className="accent-primary" checked={value === "checked"} required={field.required}
                onChange={(event) => answer(field.id, event.target.checked ? "checked" : "")} />
              {label}
            </Label>
          );
        }
        if (field.type === "multiple_choice" || field.type === "buttons" || field.type === "checkboxes") {
          return (
            <fieldset key={field.id} disabled={!active} className="min-w-0 space-y-2" aria-describedby={feedbackId}>
              <legend className="mb-2 text-sm font-medium">{label}</legend>
              {field.type !== "checkboxes" ? (
                <RadioGroup
                  disabled={!active}
                  aria-label={label}
                  aria-required={field.required}
                  value={value}
                  onValueChange={(next) => answer(field.id, next)}
                  className={cn(field.type === "buttons" && "flex flex-wrap gap-2")}
                >
                  {options.map((option, i) => (
                    <Label key={option.id} className={cn("gap-2 font-normal", field.type === "buttons" && "rounded-lg border px-3 py-2 has-[[data-state=checked]]:border-ring")}>
                      <RadioGroupItem value={option.id} />{option.label || `Option ${i + 1}`}
                    </Label>
                  ))}
                </RadioGroup>
              ) : options.map((option, i) => (
                <Label key={option.id} className="gap-2 font-normal">
                  <Checkbox
                    checked={checked.includes(option.id)}
                    onCheckedChange={(enabled) => answer(field.id, enabled === true
                      ? [...checked, option.id] : checked.filter((item) => item !== option.id))}
                  />
                  {option.label || `Option ${i + 1}`}
                </Label>
              ))}
              {feedback && <p id={feedbackId} role={error ? "alert" : undefined} className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{feedback}</p>}
            </fieldset>
          );
        }
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            {field.type === "dropdown" ? (
              <select
                id={id}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:outline-ring disabled:opacity-50"
                required={field.required && active}
                disabled={!active}
                aria-describedby={feedbackId}
                value={value}
                onChange={(event) => answer(field.id, event.target.value)}
              >
                <option value="">Select an option</option>
                {options.map((option, i) => <option key={option.id} value={option.id}>{option.label || `Option ${i + 1}`}</option>)}
              </select>
            ) : field.type === "long_text" ? (
              <Textarea id={id} required={field.required} value={value} onChange={(event) => answer(field.id, event.target.value)} />
            ) : (
              <Input id={id} type={INPUT_TYPES[field.type] ?? "text"} step={field.type === "number" ? "any" : undefined} required={field.required} value={value} onChange={(event) => answer(field.id, event.target.value)} />
            )}
            {feedback && <p id={feedbackId} role={error ? "alert" : undefined} className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{feedback}</p>}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        {!staticView && active > 0 && <Button type="button" variant="outline" onClick={() => { setErrors({}); setStepIndex(active - 1); }}>Back</Button>}
        <Button type={staticView ? "button" : "submit"}>{last || staticView ? form.buttonText || "Submit" : "Next"}</Button>
      </div>
    </Container>
  );
}

export function MapPreview({
  location, purpose, embedUrl, compact,
}: {
  location: WebMapLocation;
  purpose: "verify-selection" | "page";
  embedUrl?: string;
  compact?: boolean;
}) {
  const address = location.address.trim();
  const name = location.name?.trim();
  const id = location.googlePlaceId?.trim();
  const placeId = id && /^[A-Za-z0-9_-]+$/.test(id) ? id : undefined;
  const key = purpose === "verify-selection" ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim() : undefined;
  if (!address && !embedUrl) return null;

  const src = embedUrl ?? (key && placeId
    ? `https://www.google.com/maps/embed/v1/place?${new URLSearchParams({
        key,
        q: `place_id:${placeId}`,
      })}`
    : `https://maps.google.com/maps?${new URLSearchParams({
        // Match the keyless map and viewport used by @massic/sections.
        q: placeId && name ? `${name}, ${address}` : address,
        t: "m",
        z: "15",
        output: "embed",
        iwloc: "near",
      })}`);

  return (
    <iframe
      src={src}
      title={name || address ? `Map of ${name || address}` : "Map preview"}
      className={cn("w-full rounded-lg border", compact ? "h-52" : "h-56")}
      loading="lazy"
      sandbox="allow-scripts allow-same-origin"
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

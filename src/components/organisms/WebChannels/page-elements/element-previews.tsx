"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import type { WebFormDefinition, WebFormFieldType, WebMapLocation } from "@/types/web-content-library";
import { isChoiceField, optionsFor, validAnswers, type FormAnswers } from "./form-fields";

const INPUT_TYPES: Partial<Record<WebFormFieldType, string>> = {
  email: "email",
  phone: "tel",
  number: "number",
  date: "date",
};

/** Local demonstration only. This never sends or stores visitor data. */
export function FormPreview({ form }: { form: WebFormDefinition }) {
  const instance = useId();
  const [values, setValues] = useState<FormAnswers>({});
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const answers = validAnswers(form.fields, values);

  function answer(id: string, value: string | string[]) {
    setValues(validAnswers(form.fields, { ...answers, [id]: value }));
    setErrors({});
  }

  if (!form.fields.length) return <p className="text-sm text-muted-foreground">Add a field to preview the form.</p>;

  if (submitted) {
    return (
      <div className="space-y-3">
        <p role="status">{form.thankYouMessage || "Thank you!"}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => setSubmitted(false)}>Reset preview</Button>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const missing: Record<string, string> = Object.create(null);
        for (const field of form.fields) {
          if (!field.required || !isChoiceField(field.type)) continue;
          if (field.linked && !optionsFor(field, answers).length) continue;
          if (!answers[field.id]?.length) missing[field.id] = "Choose an answer.";
        }
        setErrors(missing);
        if (Object.keys(missing).length) return;
        setValues({});
        setSubmitted(true);
      }}
    >
      {form.fields.map((field, index) => {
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
        if (field.type === "multiple_choice" || field.type === "checkboxes") {
          return (
            <fieldset key={field.id} disabled={!active} className="min-w-0 space-y-2" aria-describedby={feedbackId}>
              <legend className="mb-2 text-sm font-medium">{label}</legend>
              {field.type === "multiple_choice" ? (
                <RadioGroup
                  disabled={!active}
                  aria-label={label}
                  aria-required={field.required}
                  value={value}
                  onValueChange={(next) => answer(field.id, next)}
                >
                  {options.map((option, i) => (
                    <Label key={option.id} className="gap-2 font-normal">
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
      <Button type="submit">{form.buttonText || "Submit"}</Button>
    </form>
  );
}

export function MapPreview({
  location, purpose,
}: {
  location: WebMapLocation;
  purpose: "verify-selection" | "page";
}) {
  const address = location.address.trim();
  const name = location.name?.trim();
  const id = location.googlePlaceId?.trim();
  const placeId = id && /^[A-Za-z0-9_-]+$/.test(id) ? id : undefined;
  const key = purpose === "verify-selection" ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim() : undefined;
  if (!address) return null;

  const src = key && placeId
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
      })}`;

  return (
    <iframe
      src={src}
      title={`Map of ${name || address}`}
      className="h-56 w-full rounded-lg border"
      loading="lazy"
      sandbox="allow-scripts allow-same-origin"
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

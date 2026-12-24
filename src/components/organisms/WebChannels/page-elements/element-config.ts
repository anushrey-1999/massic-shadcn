import type { WebsiteElement } from "@/types/website-elements";
import type { WebFormField, WebFormFieldType, WebFormOption } from "@/types/web-content-library";
import { FORM_FIELD_LABELS, possibleAnswers } from "./form-fields";

type Config = Record<string, unknown>;

export type FormStepDraft = {
  id: string;
  heading: string;
  text: string;
  fields: WebFormField[];
  source?: Config;
};

const FIELD_KINDS = {
  short_text: "text", long_text: "textarea", email: "email", phone: "phone",
  number: "number", date: "date", dropdown: "select", multiple_choice: "radio",
  checkboxes: "choices", checkbox: "checkbox", buttons: "buttons",
} as const satisfies Record<WebFormFieldType, string>;

const formTypes = new Map<string, WebFormFieldType>(
  (Object.keys(FIELD_KINDS) as WebFormFieldType[]).map((type) => [FIELD_KINDS[type], type]),
);

export function configRecord(value: unknown): Config | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Config : undefined;
}

export function configText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function elementNameError(name: string, names: readonly string[], existing: boolean) {
  if (existing) return undefined;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
    return "Use lowercase words separated by single hyphens, such as contact-us.";
  }
  if (names.includes(name)) return "This name is already in use.";
}

export function availableElementName(label: string, names: readonly string[], fallback: string) {
  const base = label.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || fallback;
  const existing = new Set(names);
  let name = base;
  for (let suffix = 2; existing.has(name); suffix++) name = `${base}-${suffix}`;
  return name;
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return /^https?:\/\/[^\s]+$/i.test(value) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isGoogleMapUrl(value: string) {
  if (!isHttpUrl(value)) return false;
  const url = new URL(value);
  return url.origin === "https://www.google.com" && /^\/maps\/embed\/?$/.test(url.pathname) &&
    !url.searchParams.has("key");
}

export function isHttpsEmbedUrl(value: string) {
  return /^https:\/\//i.test(value) && isHttpUrl(value);
}

function readOptions(raw: unknown, ids: unknown): WebFormOption[] {
  return Array.isArray(raw)
    ? raw.flatMap((label, index) => typeof label === "string"
      ? [{ label, id: (Array.isArray(ids) && configText(ids[index])) || String(index) }]
      : [])
    : [];
}

function readFields(raw: unknown): WebFormField[] | undefined {
  if (!Array.isArray(raw)) return;
  const fields: WebFormField[] = [];
  for (const value of raw) {
    const row = configRecord(value);
    const id = configText(row?.id);
    const type = formTypes.get(configText(row?.kind));
    if (!row || !id || !type) return;
    const field: WebFormField = { id, type, label: configText(row.label), required: row.required === true };
    const linked = configRecord(row.linked);
    const fieldId = configText(linked?.fieldId);
    const optionsByAnswer = configRecord(linked?.optionsByAnswer);
    if (fieldId && optionsByAnswer) {
      field.linked = {
        fieldId,
        optionsByAnswer: Object.fromEntries(Object.entries(optionsByAnswer).map(([answer, choices]) => [
          answer,
          Array.isArray(choices) ? choices.flatMap((choice) => {
            const option = configRecord(choice);
            return typeof option?.id === "string" && typeof option.label === "string"
              ? [{ ...option, id: option.id, label: option.label }]
              : [];
          }) : [],
        ])),
      };
    } else if (Array.isArray(row.options)) {
      field.options = readOptions(row.options, row.optionIds);
    }
    fields.push(field);
  }
  return fields;
}

export function readFormFields(config: Config | null): { fields: WebFormField[]; steps?: FormStepDraft[] } | undefined {
  if (config?.kind !== "form") return;
  if (Array.isArray(config.steps)) {
    const steps: FormStepDraft[] = [];
    for (const [index, raw] of config.steps.entries()) {
      const step = configRecord(raw);
      const fields = readFields(step?.fields);
      if (!step || !fields) return;
      steps.push({ id: String(index), fields, heading: configText(step.heading), text: configText(step.text), source: step });
    }
    const ids = steps.flatMap((step) => step.fields.map((field) => field.id));
    if (steps.length && new Set(ids).size === ids.length) return { fields: [], steps };
    return;
  }
  const fields = readFields(config.fields);
  if (fields && new Set(fields.map((field) => field.id)).size === fields.length) return { fields };
}

function rawFields(config: Config): unknown[] {
  const fields = Array.isArray(config.fields) ? config.fields : [];
  return fields.concat(Array.isArray(config.steps) ? config.steps.flatMap((raw) => {
    const step = configRecord(raw);
    return Array.isArray(step?.fields) ? step.fields : [];
  }) : []);
}

export function formSubmitPathError(value: string) {
  const path = value.trim();
  return path && (path.length > 255 || !/^\/api\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?$/.test(path))
    ? "Enter a site API path like /api/leads."
    : undefined;
}

export function formElement(
  original: WebsiteElement | undefined,
  draft: {
    name: string; heading: string; text: string; buttonText: string;
    thankYouMessage: string; submitPath: string; fields: WebFormField[]; steps?: FormStepDraft[];
  },
): WebsiteElement {
  const config: Config = { ...original?.config };
  const originalFields = new Map(rawFields(config).map(configRecord).filter((row) => row !== undefined).map((row) => [row.id, row]));
  const encode = (field: WebFormField): Config => {
    const source = originalFields.get(field.id);
    const row = {
      ...source, id: field.id, kind: FIELD_KINDS[field.type], label: field.label.trim(), required: field.required,
    } as Config;
    delete row.options;
    delete row.optionIds;
    delete row.linked;
    if (field.linked) {
      const optionsByAnswer = Object.fromEntries(Object.entries(field.linked.optionsByAnswer).map(([answer, choices]) => [
        answer, choices.map((choice) => ({ ...choice, label: choice.label.trim() })),
      ]));
      row.linked = { ...configRecord(source?.linked), fieldId: field.linked.fieldId, optionsByAnswer };
      // Lab consumes plain options; Massic uses the branch-specific choices above.
      row.options = [...new Set(Object.values(optionsByAnswer).flat().map((choice) => choice.label))];
    } else if (field.options) {
      row.options = field.options.map((option) => option.label.trim());
      row.optionIds = field.options.map((option) => option.id);
    }
    return row;
  };
  Object.assign(config, {
    kind: "form", heading: draft.heading.trim(), text: draft.text.trim(),
    submit_label: draft.buttonText.trim(), thankYouMessage: draft.thankYouMessage.trim(),
  });
  const path = draft.submitPath.trim();
  if (path) config.submit_path = path;
  else delete config.submit_path;
  delete config.fields;
  delete config.steps;
  if (draft.steps) {
    config.steps = draft.steps.map((step) => ({
      ...step.source, heading: step.heading.trim(), text: step.text.trim(), fields: step.fields.map(encode),
    }));
  } else {
    config.fields = draft.fields.map(encode);
  }
  const name = draft.name.trim();
  const allFields = draft.steps?.flatMap((step) => step.fields) ?? draft.fields;
  const labels = new Map(allFields.map(({ id, label }) => [id, label.trim()]));
  const describe = (fields: WebFormField[]) => fields.map((field) => {
    const choices = possibleAnswers(field).length;
    const parent = field.linked && labels.get(field.linked.fieldId);
    return `${field.label.trim()} (${FORM_FIELD_LABELS[field.type].toLowerCase()}${field.required ? ", required" : ""}${choices ? `, ${choices} choices` : ""}${parent ? `, depends on ${parent}` : ""})`;
  }).join("; ");
  const structure = draft.steps?.length
    ? `${draft.steps.length}-step form. ${draft.steps.map((step) => `${step.heading.trim()}: ${describe(step.fields)}`).join(". ")}.`
    : `Fields: ${describe(draft.fields)}.`;
  const description = [`${draft.heading.trim() || name.replaceAll("-", " ")} — ${draft.buttonText.trim()}.`, draft.text.trim(), structure]
    .filter(Boolean).join(" ");
  return { name, type: "form", description, config };
}

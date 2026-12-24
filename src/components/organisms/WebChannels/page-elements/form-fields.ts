import type { WebFormField, WebFormFieldType, WebFormOption } from "@/types/web-content-library";

export const FORM_FIELD_LABELS: Record<WebFormFieldType, string> = {
  short_text: "Short text",
  long_text: "Long text",
  email: "Email",
  phone: "Phone",
  number: "Number",
  dropdown: "Dropdown",
  multiple_choice: "Multiple choice",
  checkboxes: "Checkboxes",
  date: "Date",
  checkbox: "Single checkbox",
  buttons: "Buttons, one choice",
};

export function isChoiceField(type: WebFormFieldType) {
  return type === "dropdown" || type === "multiple_choice" || type === "checkboxes" || type === "buttons";
}

export function linkParents(fields: WebFormField[], index: number) {
  return fields.slice(0, index).filter(({ type }) => type === "dropdown" || type === "multiple_choice" || type === "buttons");
}

export function possibleAnswers(field: WebFormField): WebFormOption[] {
  const options = field.linked ? Object.values(field.linked.optionsByAnswer).flat() : field.options ?? [];
  return [...new Map(options.map((option) => [option.id, option])).values()];
}

export function reconcileLinkedFields(fields: WebFormField[]) {
  const updated: WebFormField[] = [];
  for (const field of fields) {
    if (!field.linked) {
      updated.push(field);
      continue;
    }
    const parent = linkParents(updated, updated.length).find(({ id }) => id === field.linked?.fieldId);
    if (!parent || !isChoiceField(field.type)) {
      updated.push({ ...field, linked: undefined });
      continue;
    }
    const available = new Set(possibleAnswers(parent).map(({ id }) => id));
    const optionsByAnswer = Object.fromEntries(
      Object.entries(field.linked.optionsByAnswer).filter(([id]) => available.has(id)),
    );
    updated.push({ ...field, linked: { ...field.linked, optionsByAnswer } });
  }
  return updated;
}

export function losesLinkedChoices(before: WebFormField[], after: WebFormField[]) {
  return after.some((field) => {
    const previous = before.find(({ id }) => id === field.id)?.linked;
    if (!previous) return false;
    const linked = field.linked;
    return !linked || previous.fieldId !== linked.fieldId ||
      Object.entries(previous.optionsByAnswer).some(([id, options]) =>
        options.length && !Object.hasOwn(linked.optionsByAnswer, id));
  });
}

export type FormAnswers = Record<string, string | string[]>;

export function optionsFor(field: WebFormField, answers: FormAnswers): WebFormOption[] {
  if (!field.linked) return field.options ?? [];
  const answer = answers[field.linked.fieldId];
  return typeof answer === "string" && Object.hasOwn(field.linked.optionsByAnswer, answer)
    ? field.linked.optionsByAnswer[answer] ?? []
    : [];
}

export function validAnswers(fields: WebFormField[], answers: FormAnswers): FormAnswers {
  const next: FormAnswers = Object.create(null);
  for (const field of fields) {
    const answer = answers[field.id];
    if (answer === undefined) continue;
    if (!isChoiceField(field.type)) {
      if (typeof answer === "string") next[field.id] = answer;
      continue;
    }

    const allowed = new Set(optionsFor(field, next).map(({ id }) => id));
    if (field.type === "checkboxes") {
      const selected = Array.isArray(answer) ? answer.filter((id) => allowed.has(id)) : [];
      if (selected.length) next[field.id] = selected;
    } else if (typeof answer === "string" && allowed.has(answer)) {
      next[field.id] = answer;
    }
  }
  return next;
}

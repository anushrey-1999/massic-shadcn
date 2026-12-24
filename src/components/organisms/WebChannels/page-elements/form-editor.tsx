"use client";

import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WebFormField, WebFormFieldType, WebFormOption } from "@/types/web-content-library";
import type { WebsiteElement } from "@/types/website-elements";
import { ElementEditor, FieldError, TextField, type EditState } from "./element-editor";
import { configText, elementNameError, formElement, formSubmitPathError, readFormFields, type FormStepDraft } from "./element-config";
import { FormPreview } from "./element-previews";
import { FORM_FIELD_LABELS, isChoiceField, linkParents, losesLinkedChoices, possibleAnswers, reconcileLinkedFields } from "./form-fields";
import { SortableRows } from "./sortable-rows";

const MAX_OPTIONS = 20;
const MAX_FIELDS = 20;
const MAX_LABEL_LENGTH = 120;

function optionError(options: WebFormOption[]) {
  if (!options.length) return "Add at least one option.";
  if (options.some(({ label }) => !label.trim())) return "Enter a label for each option.";
  if (new Set(options.map(({ label }) => label.trim().toLowerCase())).size !== options.length) {
    return "Use a different label for each option.";
  }
}

function move<T>(items: T[], from: number, to: number) {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function ChoiceOptions({
  label, options, validate, onChange, disabled, onSortingChange,
}: {
  label: string;
  options: WebFormOption[];
  validate: boolean;
  onChange: (options: WebFormOption[]) => void;
  disabled: boolean;
  onSortingChange: (sorting: boolean) => void;
}) {
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const focusOnMount = useRef<string>(undefined);
  const [pasteError, setPasteError] = useState<string>();

  function addOption() {
    if (options.length >= MAX_OPTIONS) return;
    const id = crypto.randomUUID();
    focusOnMount.current = id;
    setPasteError(undefined);
    onChange([...options, { id, label: "" }]);
  }

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <SortableRows rows={options} name={(option, index) => option.label || `option ${index + 1}`}
        disabled={disabled} className="space-y-1" rowClassName="flex items-center gap-1 rounded-md"
        onSortingChange={onSortingChange}
        onMove={(from, to) => onChange(move(options, from, to))}>
        {(option, index, handle) => <>
          {handle}
          <Input
            ref={(node) => {
              if (!node) {
                inputs.current.delete(option.id);
                return;
              }
              inputs.current.set(option.id, node);
              if (focusOnMount.current === option.id) {
                focusOnMount.current = undefined;
                node.focus();
              }
            }}
            aria-label={`${label}, option ${index + 1}`}
            placeholder={`Option ${index + 1}`}
            value={option.label}
            maxLength={MAX_LABEL_LENGTH}
            onChange={(event) => {
              setPasteError(undefined);
              onChange(options.map((row) => row.id === option.id ? { ...row, label: event.target.value } : row));
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              const next = options[index + 1];
              if (next) inputs.current.get(next.id)?.focus();
              else if (option.label.trim()) addOption();
            }}
            onPaste={(event) => {
              const text = event.clipboardData.getData("text/plain");
              if (!/[\r\n]/.test(text)) return;
              const labels = text.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);
              if (labels.length < 2) return;
              event.preventDefault();
              if (options.length + labels.length - 1 > MAX_OPTIONS || labels.some((value) => value.length > MAX_LABEL_LENGTH)) {
                setPasteError(`Paste up to ${MAX_OPTIONS - options.length + 1} choices here, with ${MAX_LABEL_LENGTH} characters per choice.`);
                return;
              }
              const next = labels.slice(1).map((label) => ({ id: crypto.randomUUID(), label }));
              focusOnMount.current = next.at(-1)?.id;
              setPasteError(undefined);
              onChange([...options.slice(0, index), { ...option, label: labels[0] }, ...next, ...options.slice(index + 1)]);
            }}
          />
          <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove option ${index + 1} from ${label}`}
            disabled={disabled} onClick={() => {
              setPasteError(undefined);
              const neighbor = options[index + 1] ?? options[index - 1];
              if (neighbor) inputs.current.get(neighbor.id)?.focus();
              onChange(options.filter(({ id }) => id !== option.id));
            }}>
            <Trash2 className="size-4" />
          </Button>
        </>}
      </SortableRows>
      <FieldError>{pasteError ?? (validate ? optionError(options) : undefined)}</FieldError>
      <Button type="button" size="sm" variant="ghost" disabled={disabled || options.length >= MAX_OPTIONS} onClick={addOption}>
        <Plus className="size-4" /> Add option
      </Button>
    </fieldset>
  );
}

function FieldChoices({
  field, parents, validate, onChange, disabled, onSortingChange,
}: {
  field: WebFormField;
  parents: WebFormField[];
  validate: boolean;
  onChange: (patch: Partial<WebFormField>) => void;
  disabled: boolean;
  onSortingChange: (sorting: boolean) => void;
}) {
  const selectId = useId();
  const linked = field.linked;
  const parent = parents.find(({ id }) => id === linked?.fieldId);
  const answers = parent ? possibleAnswers(parent) : [];
  const dependencySelector = parents.length > 0 && (
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={selectId} className="text-xs text-muted-foreground">Options depend on</Label>
        <Select disabled={disabled} value={linked?.fieldId ?? "unlinked"} onValueChange={(fieldId) => {
          if (fieldId === "unlinked") onChange({ linked: undefined, options: [] });
          else onChange({ linked: { fieldId, optionsByAnswer: {} }, options: undefined });
        }}>
          <SelectTrigger id={selectId} size="sm" className="max-w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="unlinked">No other field</SelectItem>
            {parents.map(({ label, id }) => (
              <SelectItem key={id} value={id}>{label || "Untitled field"}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
  );
  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      {linked && dependencySelector}
      {linked ? (
        answers.length ? answers.map((answer, index) => (
          <ChoiceOptions
            key={answer.id}
            label={`When the answer is “${answer.label || `Option ${index + 1}`}”`}
            options={Object.hasOwn(linked.optionsByAnswer, answer.id) ? linked.optionsByAnswer[answer.id] : []}
            validate={validate}
            disabled={disabled}
            onSortingChange={onSortingChange}
            onChange={(options) => onChange({ linked: {
              ...linked,
              optionsByAnswer: { ...linked.optionsByAnswer, [answer.id]: options },
            } })}
          />
        )) : <p className="text-sm text-muted-foreground">Add options to the earlier field first.</p>
      ) : (
        <ChoiceOptions label="Options" options={field.options ?? []} validate={validate} disabled={disabled}
          onSortingChange={onSortingChange}
          onChange={(options) => onChange({ options })} />
      )}
      {!linked && dependencySelector}
    </div>
  );
}

export function FormEditor({
  item, names, onSubmit, ...state
}: EditState & {
  item?: WebsiteElement;
  names: string[];
  onSubmit: (element: WebsiteElement) => void;
}) {
  const listId = useId();
  const [read] = useState(() => item && readFormFields(item.config));
  const unsupported = Boolean(item?.config && Object.keys(item.config).length && !read);
  const [draft, setDraft] = useState(() => ({
    name: item?.name ?? "",
    heading: configText(item?.config?.heading),
    text: configText(item?.config?.text),
    buttonText: configText(item?.config?.submit_label) || "Submit",
    thankYouMessage: configText(item?.config?.thankYouMessage) || "Thanks for getting in touch.",
    submitPath: configText(item?.config?.submit_path),
    fields: read?.fields ?? [],
    steps: read?.steps,
  }));
  const [selectedStep, setSelectedStep] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [validating, setValidating] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const newFieldId = useRef<string>(undefined);
  const sorting = useRef(false);
  const [confirm, setConfirm] = useState<{ next: typeof draft; announcement?: string }>();
  const activeStep = draft.steps?.find((step) => step.id === selectedStep) ?? draft.steps?.[0];
  const fields = activeStep?.fields ?? draft.fields;
  const allFields = draft.steps?.flatMap((step) => step.fields) ?? draft.fields;
  const headerErrors = {
    name: elementNameError(draft.name.trim(), names, Boolean(item)),
    buttonText: !draft.buttonText.trim() ? "Enter button text." : undefined,
    thankYouMessage: !draft.thankYouMessage.trim() ? "Enter a thank-you message." : undefined,
    submitPath: formSubmitPathError(draft.submitPath),
  };
  const parentsFor = (id: string) => linkParents(allFields, allFields.findIndex((field) => field.id === id));
  const fieldErrors = new Map(allFields.map((field): [string, string | undefined] => {
    if (!isChoiceField(field.type)) return [field.id, undefined];
    if (!field.linked) return [field.id, optionError(field.options ?? [])];
    const parent = parentsFor(field.id).find(({ id }) => id === field.linked?.fieldId);
    const answers = parent ? possibleAnswers(parent) : [];
    if (!answers.length || !answers.every(({ id }) => Object.hasOwn(field.linked!.optionsByAnswer, id)
      && !optionError(field.linked!.optionsByAnswer[id]))) {
      return [field.id, "Add valid options for every answer to the linked field."];
    }
    return [field.id, undefined];
  }));
  const selected = fields.some(({ id }) => id === selectedId) ? selectedId : undefined;

  function applyDraft(next: typeof draft, message?: string) {
    setDraft(next);
    if (message) setAnnouncement(message);
  }

  function changeDraft(next: typeof draft, message?: string) {
    const clean = reconcileLinkedFields(next.steps?.flatMap((step) => step.fields) ?? next.fields);
    const byId = new Map(clean.map((field) => [field.id, field]));
    const reconciled = next.steps ? {
      ...next,
      steps: next.steps.map((step) => ({ ...step, fields: step.fields.map((field) => byId.get(field.id) ?? field) })),
    } : { ...next, fields: clean };
    if (losesLinkedChoices(allFields, clean)) {
      setConfirm({ next: reconciled, announcement: message });
    } else {
      applyDraft(reconciled, message);
    }
  }

  function changeFields(next: WebFormField[], message?: string) {
    changeDraft(activeStep
      ? { ...draft, steps: draft.steps?.map((step) => step.id === activeStep.id ? { ...step, fields: next } : step) }
      : { ...draft, fields: next }, message);
  }

  function changeStep(patch: Partial<FormStepDraft>) {
    setDraft((current) => ({ ...current, steps: current.steps?.map((step) =>
      step.id === activeStep?.id ? { ...step, ...patch } : step,
    ) }));
  }

  function addStep() {
    const id = crypto.randomUUID();
    const step = { id, heading: "", text: "", fields: draft.steps ? [] : draft.fields };
    applyDraft({ ...draft, fields: [], steps: [...(draft.steps ?? []), step] }, "Step added.");
    setSelectedStep(id);
  }

  function moveFieldToStep(field: WebFormField, stepId: string) {
    changeDraft({
      ...draft, steps: draft.steps?.map((step) => ({
        ...step,
        fields: step.id === stepId ? [...step.fields, field] : step.fields.filter(({ id }) => id !== field.id),
      })),
    }, "Field moved to another step.");
  }

  function changeField(id: string, patch: Partial<WebFormField>) {
    changeFields(fields.map((field) => field.id === id ? { ...field, ...patch } : field));
  }

  function moveField(from: number, to: number) {
    if (state.pending || from < 0 || from === to || to < 0 || to >= fields.length) return;
    changeFields(move(fields, from, to), `${fields[from].label || "Field"} moved to position ${to + 1}.`);
  }

  function onSortingChange(active: boolean) {
    sorting.current = active;
  }

  function save() {
    setValidating(true);
    const invalidField = allFields.find((field) => !field.label.trim() || fieldErrors.get(field.id));
    const invalidStep = draft.steps?.find((step) => !step.heading.trim() || step.fields.some(({ id }) => id === invalidField?.id));
    if (invalidStep) setSelectedStep(invalidStep.id);
    if (invalidField) setSelectedId(invalidField.id);
    if (unsupported || !allFields.length || invalidField || invalidStep || Object.values(headerErrors).some(Boolean)) return;
    onSubmit(formElement(item, draft));
  }

  function errorFor(name: keyof typeof headerErrors) {
    return (validating && headerErrors[name]) || undefined;
  }

  return (
    <>
      <ElementEditor
        {...state}
        blockedReason={state.blockedReason ?? (unsupported ? "This form uses a configuration this editor can’t open." : undefined)}
        title={item ? "Edit form" : "Add form"}
        summary="Build a form to reuse on your website."
        onEscapeKeyDown={(event) => {
          // Radix handles Escape before the sortable sensor gets it.
          if (sorting.current) event.preventDefault();
        }}
        onSave={save}
        preview={(
          <section className="min-w-0 space-y-3 rounded-lg border bg-background p-4" aria-label="Form preview">
            <div className="space-y-1">
              <h3 className="text-sm font-medium">Form preview</h3>
              <p className="text-xs text-muted-foreground">Try the fields and confirmation message. No responses are sent.</p>
            </div>
            <FormPreview form={{ ...draft, fields: allFields }} heading={draft.heading} text={draft.text}
              steps={draft.steps?.map((step) => ({
                heading: step.heading, text: step.text, fieldIds: step.fields.map(({ id }) => id),
              }))} />
          </section>
        )}
      >
        <TextField label="Form name" value={draft.name} required={!item} readOnly={Boolean(item)} hint={item ? "Saved names don’t change because pages use them as references." : "Use a name like contact-us."} onChange={(name) => setDraft((current) => ({ ...current, name }))} error={errorFor("name")} />
        <TextField label="Heading" value={draft.heading} onChange={(heading) => setDraft((current) => ({ ...current, heading }))} />
        <TextField label="Intro text" value={draft.text} onChange={(text) => setDraft((current) => ({ ...current, text }))} multiline />
        <TextField label="Button text" value={draft.buttonText} required onChange={(buttonText) => setDraft((current) => ({ ...current, buttonText }))} error={errorFor("buttonText")} />
        <TextField label="Thank-you message" value={draft.thankYouMessage} required onChange={(thankYouMessage) => setDraft((current) => ({ ...current, thankYouMessage }))} error={errorFor("thankYouMessage")} multiline />
        <TextField label="Submission path" value={draft.submitPath} placeholder="/api/leads"
          hint="Leave blank to use the website’s default."
          onChange={(submitPath) => setDraft((current) => ({ ...current, submitPath }))} error={errorFor("submitPath")} />
        <section className="space-y-2" aria-label="Form steps">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Steps</h3>
            <div className="flex flex-wrap gap-2">
              {draft.steps && <Button type="button" size="sm" variant="ghost" onClick={() =>
                changeDraft({ ...draft, fields: allFields, steps: undefined }, "Steps combined into one form.")
              }>Use one page</Button>}
              <Button type="button" size="sm" variant="outline" onClick={addStep}>
                <Plus className="size-4" /> {draft.steps ? "Add step" : "Use steps"}
              </Button>
            </div>
          </div>
          {draft.steps && activeStep && <>
            <SortableRows rows={draft.steps} name={(step, index) => step.heading || `step ${index + 1}`}
              disabled={state.pending} className="space-y-1" rowClassName="flex items-center gap-1 rounded-md"
              onSortingChange={onSortingChange}
              onMove={(from, to) => {
                if (draft.steps) changeDraft({ ...draft, steps: move(draft.steps, from, to) }, "Step moved.");
              }}>
              {(step, index, handle) => <>
                {handle}
                <Button type="button" size="sm" className="min-w-0 flex-1 justify-start" variant={step.id === activeStep.id ? "secondary" : "ghost"}
                  aria-pressed={step.id === activeStep.id} onClick={() => setSelectedStep(step.id)}>
                  <span className="truncate">{step.heading || `Step ${index + 1}`}</span>
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove step ${index + 1}`}
                  title={step.fields.length ? "Move or remove this step’s fields first" : "Remove step"}
                  disabled={Boolean(step.fields.length) || draft.steps?.length === 1}
                  onClick={() => changeDraft({ ...draft, steps: draft.steps?.filter(({ id }) => id !== step.id) })}>
                  <Trash2 className="size-4" />
                </Button>
              </>}
            </SortableRows>
            <TextField label="Step heading" value={activeStep.heading} required onChange={(heading) => changeStep({ heading })}
              error={validating && !activeStep.heading.trim() ? "Enter a step heading." : undefined} />
            <TextField label="Step text" value={activeStep.text} onChange={(text) => changeStep({ text })} multiline />
          </>}
        </section>
        <section className="space-y-2" aria-labelledby={`${listId}-fields`}>
          <div className="flex items-center justify-between gap-2">
            <h3 id={`${listId}-fields`} className="text-sm font-medium">Fields</h3>
            <Button type="button" size="sm" variant="outline" disabled={state.pending || allFields.length >= MAX_FIELDS} onClick={() => {
              const id = crypto.randomUUID();
              newFieldId.current = id;
              changeFields([...fields, { id, label: "", type: "short_text", required: false }], "Field added.");
              setSelectedId(id);
            }}>
              <Plus className="size-4" /> Add field
            </Button>
          </div>
          <p role="status" className="sr-only">{announcement}</p>
          {!fields.length && <p className="rounded-lg border p-3 text-sm text-muted-foreground">No fields yet.</p>}
          <FieldError>{validating && !allFields.length ? "Add at least one field." : undefined}</FieldError>
          <SortableRows rows={fields} name={(field, index) => field.label || `field ${index + 1}`}
            onMove={moveField} onSortingChange={onSortingChange} disabled={state.pending} className="space-y-2"
            rowClassName="space-y-2 rounded-lg border bg-background p-3">
            {(field, index, handle) => {
              const name = field.label || `Field ${index + 1}`;
              const expanded = selected === field.id;
              const panelId = `${listId}-${field.id}-options`;
              const typeLabelId = `${panelId}-type`;
              const labelError = validating && !field.label.trim() ? "Enter a field label." : undefined;
              return (
                <>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
                    {handle}
                    <Input
                      ref={(node) => {
                        if (node && newFieldId.current === field.id) {
                          newFieldId.current = undefined;
                          node.focus();
                        }
                      }}
                      aria-label={`Field ${index + 1} label`}
                      aria-invalid={!!labelError}
                      placeholder="Field label"
                      maxLength={MAX_LABEL_LENGTH}
                      value={field.label}
                      onChange={(event) => changeField(field.id, { label: event.target.value })}
                    />
                    <span id={typeLabelId} className="sr-only">Type for {name}</span>
                    <Select
                      disabled={state.pending}
                      value={field.type}
                      onValueChange={(type: WebFormFieldType) => {
                        const keep = isChoiceField(type);
                        changeField(field.id, { type, options: keep ? field.options : undefined, linked: keep ? field.linked : undefined });
                        setSelectedId(field.id);
                      }}
                    >
                      <SelectTrigger aria-labelledby={typeLabelId} className="col-start-2 w-full sm:col-start-auto"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(FORM_FIELD_LABELS).map(([value, name]) => <SelectItem key={value} value={value}>{name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <FieldError>{labelError}</FieldError>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label className="gap-2">
                      <Checkbox aria-label={`Require ${name}`} checked={field.required} onCheckedChange={(checked) => changeField(field.id, { required: checked === true })} />
                      Required
                    </Label>
                    <div className="flex items-center gap-1">
                      {(draft.steps?.length ?? 0) > 1 && <Select value={activeStep?.id} onValueChange={(stepId) => moveFieldToStep(field, stepId)}>
                        <SelectTrigger size="sm" aria-label={`Step for ${name}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {draft.steps?.map((step, index) => <SelectItem key={step.id} value={step.id}>{step.heading || `Step ${index + 1}`}</SelectItem>)}
                        </SelectContent>
                      </Select>}
                      {isChoiceField(field.type) && (
                        <Button type="button" variant="ghost" size="sm" aria-expanded={expanded} aria-controls={panelId}
                          onClick={() => setSelectedId(expanded ? "" : field.id)}>
                          Options <ChevronDown className={`size-4 ${expanded ? "rotate-180" : ""}`} />
                        </Button>
                      )}
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Move ${name} up`}
                        disabled={state.pending || index === 0} onClick={() => moveField(index, index - 1)}><ArrowUp className="size-4" /></Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Move ${name} down`}
                        disabled={state.pending || index === fields.length - 1} onClick={() => moveField(index, index + 1)}><ArrowDown className="size-4" /></Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${name}`}
                        onClick={() => changeFields(fields.filter(({ id }) => id !== field.id), `${name} removed.`)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <FieldError>{validating && !expanded ? fieldErrors.get(field.id) : undefined}</FieldError>
                  {isChoiceField(field.type) && (
                    <div id={panelId} hidden={!expanded}>
                      {expanded && <FieldChoices field={field} parents={parentsFor(field.id)} validate={validating} disabled={state.pending}
                        onSortingChange={onSortingChange}
                        onChange={(patch) => changeField(field.id, patch)} />}
                    </div>
                  )}
                </>
              );
            }}
          </SortableRows>
        </section>
      </ElementEditor>
      <AlertDialog open={!!confirm} onOpenChange={(open) => { if (!open) setConfirm(undefined); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change linked fields?</AlertDialogTitle>
            <AlertDialogDescription>
              This change removes a link or its configured options. Review the affected fields before saving the form.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (confirm) applyDraft(confirm.next, confirm.announcement); }}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

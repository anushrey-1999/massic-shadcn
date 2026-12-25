"use client";

import { useState } from "react";
import type { WebsiteElement } from "@/types/website-elements";
import { configText, elementNameError, isHttpsEmbedUrl } from "./element-config";
import { ElementEditor, TextField, type EditState } from "./element-editor";
import { EmbedPreview } from "./element-previews";

export function EmbedEditor({
  item, names, onSubmit, ...state
}: EditState & {
  item?: WebsiteElement;
  names: string[];
  onSubmit: (element: WebsiteElement) => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [title, setTitle] = useState(configText(item?.config?.title));
  const [url, setUrl] = useState(configText(item?.config?.url));
  const [submitted, setSubmitted] = useState(false);
  const nameError = elementNameError(name.trim(), names, Boolean(item));
  const validUrl = isHttpsEmbedUrl(url.trim());

  return (
    <ElementEditor
      {...state}
      title={item ? "Edit embed" : "Add embed"}
      summary="Add an embeddable URL to reuse across your website."
      onSave={() => {
        setSubmitted(true);
        if (nameError || !validUrl) return;
        onSubmit({
          name: name.trim(), type: "embed", description: description.trim(),
          config: { ...item?.config, kind: "embed", title: title.trim(), url: url.trim() },
        });
      }}
      preview={
        <section className="min-w-0 space-y-3 rounded-lg border p-4" aria-label="Embed preview">
          <h3 className="text-sm font-medium">Embed preview</h3>
          {validUrl ? <EmbedPreview compact url={url.trim()} title={title.trim() || "Embed preview"} />
            : <p className="text-sm text-muted-foreground">Add a valid URL to preview the embed.</p>}
        </section>
      }
    >
      <TextField label="Embed name" value={name} onChange={setName} required={!item} readOnly={Boolean(item)}
        hint={item ? "Saved names don’t change because pages use them as references." : "Use a name like booking-calendar."}
        error={submitted ? nameError : undefined} />
      <TextField label="Description" value={description} onChange={setDescription} multiline />
      <TextField label="Title" value={title} onChange={setTitle} />
      <TextField label="Embed URL" value={url} onChange={setUrl} required type="url" placeholder="https://"
        hint="Use the embed URL supplied by the provider, not an HTML snippet."
        error={submitted && !validUrl ? "Enter a valid HTTPS URL." : undefined} />
    </ElementEditor>
  );
}

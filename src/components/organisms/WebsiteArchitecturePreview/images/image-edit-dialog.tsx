"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import axios from "axios";
import { CircleAlert, CircleCheck, ImageIcon, Link2, Loader2, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { uploadCmsImage } from "@/hooks/use-cms-featured-image";
import {
  ARCHITECTURE_ALT_MAX_LENGTH,
  ARCHITECTURE_IMAGE_TYPES,
  imageFileError,
  imageUrlError,
  sectionImageRemovable,
  sectionLabelOf,
  type ArchitectureImageSlot,
} from "@/lib/website-architecture-images";
import { cn } from "@/lib/utils";
import type { ImageDraft } from "./architecture-images-context";

export type ImageEditMode = "save" | "stage";
type Source = "upload" | "link";

interface UploadState {
  fileName: string;
  progress: number;
  url: string | null;
  error: string | null;
}

/** Page images live under their page in the Massic CDN, apart from v1 content IDs. */
function cdnContentId(pageId: string) {
  return `web-v2-${pageId}`;
}

function uploadError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message: unknown = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "The upload didn’t finish. Try again.";
}

export function ImageEditDialog({
  slot, mode, draft, businessId, pageId, saving, onStage, onSave, onRemove, onClose,
}: {
  slot: ArchitectureImageSlot;
  mode: ImageEditMode;
  draft?: ImageDraft;
  businessId: string;
  pageId: string;
  saving: boolean;
  onStage: (draft: ImageDraft) => void;
  onSave: (draft: ImageDraft) => Promise<boolean>;
  onRemove?: () => Promise<boolean>;
  onClose: () => void;
}) {
  const video = slot.kind === "video";
  const asset = slot.asset;
  const current = asset && !asset.placeholder && asset.url.trim() ? asset : null;
  const setDraft = draft && draft.kind !== "remove" ? draft : undefined;
  const canRemove = Boolean(asset && onRemove && sectionImageRemovable(slot.registryId, slot.path));
  const [source, setSource] = useState<Source>(video || setDraft ? "link" : "upload");
  const [link, setLink] = useState(setDraft?.url ?? current?.url ?? "");
  const [linkTouched, setLinkTouched] = useState(false);
  const [alt, setAlt] = useState(setDraft?.alt ?? current?.alt ?? "");
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<{ url: string; status: "loading" | "loaded" | "failed" }>({ url: "", status: "loading" });
  const [submitting, setSubmitting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const uploading = Boolean(upload && !upload.url && !upload.error);
  const busy = uploading || submitting || removing || saving;
  const url = (source === "upload" ? upload?.url ?? "" : link).trim();
  const linkError = source === "link" ? imageUrlError(link) : null;
  const valid = Boolean(url) && !imageUrlError(url);
  const unchanged = Boolean(current && url === current.url && alt.trim() === current.alt.trim());
  const previewUrl = valid ? url : current?.url ?? "";
  if (preview.url !== previewUrl) setPreview({ url: previewUrl, status: "loading" });
  const previewStatus = preview.url === previewUrl ? preview.status : "loading";
  const checkingLink = !video && source === "link" && valid && url !== current?.url;
  const canSubmit = !busy && valid && !unchanged && (!checkingLink || previewStatus === "loaded");
  const updatePreview = (status: "loaded" | "failed") => {
    setPreview((previous) => previous.url === previewUrl ? { url: previewUrl, status } : previous);
  };
  const noun = video ? "video" : "image";
  const label = slot.asset?.need || (current ? `Replace ${noun}` : `Add ${video ? "a video" : "an image"}`);

  const startUpload = async (file: File) => {
    const fileError = imageFileError(file);
    if (fileError) {
      setUpload({ fileName: file.name, progress: 0, url: null, error: fileError });
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setUpload({ fileName: file.name, progress: 0, url: null, error: null });
    try {
      const uploaded = await uploadCmsImage({
        businessId,
        contentId: cdnContentId(pageId),
        file,
        altText: alt.trim(),
        signal: controller.signal,
        onProgress: (progress) => setUpload((value) => value && abort.current === controller ? { ...value, progress } : value),
      });
      if (abort.current !== controller) return;
      setUpload({ fileName: file.name, progress: 100, url: uploaded.cdnUrl, error: null });
    } catch (error) {
      if (controller.signal.aborted) return;
      setUpload({ fileName: file.name, progress: 0, url: null, error: uploadError(error) });
    }
  };

  const cancelUpload = () => {
    abort.current?.abort();
    abort.current = null;
    setUpload(null);
  };

  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file && !busy) void startUpload(file);
  };

  const submit = async () => {
    if (!canSubmit) return;
    const next: ImageDraft = { kind: "set", slot, url, alt: alt.trim() };
    if (mode === "stage") {
      onStage(next);
      onClose();
      return;
    }
    setSubmitting(true);
    const saved = await onSave(next);
    setSubmitting(false);
    if (saved) onClose();
  };

  const handleRemove = async () => {
    if (!canRemove || !onRemove || busy) return;
    setRemoving(true);
    const removed = await onRemove();
    setRemoving(false);
    if (removed) onClose();
  };

  const error = draft?.error;
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent
        showCloseButton={!busy}
        className="sm:max-w-[480px]"
        onInteractOutside={(event) => { if (busy) event.preventDefault(); }}
        onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
        onPaste={(event) => {
          if (video || busy || source !== "upload") return;
          const file = [...event.clipboardData.files].find((item) => item.type.startsWith("image/"));
          if (!file) return;
          event.preventDefault();
          void startUpload(file);
        }}
      >
        <DialogHeader>
          <DialogTitle className="pr-6 text-base font-medium leading-snug">{label}</DialogTitle>
          <DialogDescription className="text-xs">
            {sectionLabelOf(slot.registryId)} · {video ? "Paste a link to the video." : "Upload a file or paste a link."}
          </DialogDescription>
        </DialogHeader>

        <form
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className={cn(
            "relative flex h-44 items-center justify-center overflow-hidden rounded-lg",
            video && previewUrl && previewStatus !== "failed" ? "bg-black" : "bg-general-secondary",
          )}>
            {previewUrl && previewStatus !== "failed" ? (
              video ? (
                <video key={previewUrl} src={previewUrl} controls preload="metadata" className="h-full w-full object-contain"
                  onError={() => updatePreview("failed")} />
              ) : (
                <>
                  {/* A blurred copy fills the frame so the whole image shows without bars or cropping. */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- previews any host the owner links */}
                  <img src={previewUrl} alt="" aria-hidden referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
                  {/* eslint-disable-next-line @next/next/no-img-element -- previews any host the owner links */}
                  <img key={previewUrl} src={previewUrl} alt="" referrerPolicy="no-referrer" className="relative h-full w-full object-contain"
                    onLoad={() => updatePreview("loaded")} onError={() => updatePreview("failed")} />
                </>
              )
            ) : (
              <div className="flex flex-col items-center gap-2 px-6 text-center text-general-muted-foreground">
                <ImageIcon aria-hidden className="size-6" strokeWidth={1.5} />
                {previewUrl ? (
                  <p id="architecture-image-preview-error" role="alert" className="text-xs">
                    {checkingLink ? "This link doesn’t load as an image. Try a direct image URL." : "This link doesn’t load as a preview."}
                  </p>
                ) : <p className="text-xs">No image yet</p>}
              </div>
            )}
            {checkingLink && previewStatus === "loading" && (
              <p role="status" className="absolute text-xs text-general-muted-foreground">Loading image preview…</p>
            )}
          </div>

          <Tabs value={source} onValueChange={(next) => !busy && setSource(next as Source)} className="gap-3">
            {!video && (
              <TabsList className="h-9 w-full rounded-lg">
                <TabsTrigger value="upload" disabled={busy} className="h-7 rounded-md text-xs"><Upload aria-hidden />Upload</TabsTrigger>
                <TabsTrigger value="link" disabled={busy} className="h-7 rounded-md text-xs"><Link2 aria-hidden />Link</TabsTrigger>
              </TabsList>
            )}
            {!video && (
              <TabsContent value="upload" className="space-y-2">
                <input
                  ref={fileInput}
                  type="file"
                  accept={ARCHITECTURE_IMAGE_TYPES.join(",")}
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void startUpload(file);
                  }}
                />
                {upload && !upload.error ? (
                  <div className="space-y-2 rounded-lg border border-general-border bg-background p-3">
                    <div className="flex items-center gap-2">
                      {upload.url
                        ? <CircleCheck aria-hidden className="size-4 shrink-0 text-emerald-600" />
                        : <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-general-muted-foreground" />}
                      <p className="min-w-0 flex-1 truncate text-sm">{upload.fileName}</p>
                      {upload.url ? (
                        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>
                          Replace file
                        </Button>
                      ) : (
                        <Button type="button" variant="ghost" size="icon-sm" aria-label="Cancel upload" onClick={cancelUpload}>
                          <X aria-hidden />
                        </Button>
                      )}
                    </div>
                    {upload.url ? (
                      <p className="text-xs text-general-muted-foreground">Uploaded to the Massic CDN.</p>
                    ) : (
                      <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={upload.progress}
                        className="h-1.5 overflow-hidden rounded-full bg-general-secondary">
                        <div className="h-full rounded-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                          style={{ width: `${Math.max(4, upload.progress)}%` }} />
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInput.current?.click()}
                    onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                    className={cn(
                      "group/drop flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60",
                      // Children ignore the pointer so dragging across them doesn't fire dragleave and flicker the state.
                      "[&>*]:pointer-events-none",
                      dragging
                        ? "border-primary bg-primary/5"
                        : "border-general-border-three bg-background hover:border-general-muted-foreground hover:bg-general-secondary",
                    )}
                  >
                    <Upload aria-hidden strokeWidth={1.5} className={cn("size-4 transition-transform motion-reduce:transition-none",
                      dragging ? "-translate-y-0.5 text-primary" : "text-general-muted-foreground group-hover/drop:-translate-y-0.5")} />
                    <span className="text-sm font-medium">{dragging ? "Drop to upload" : "Drop an image, paste one, or browse"}</span>
                    <span className="text-xs text-general-muted-foreground">JPG, PNG or WebP, up to 10 MB</span>
                  </button>
                )}
                {upload?.error && (
                  <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
                    <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                    {upload.error}
                  </p>
                )}
              </TabsContent>
            )}
            <TabsContent value="link" className="space-y-1.5">
              <Label htmlFor="architecture-image-url" className="text-xs text-general-muted-foreground">
                {video ? "Video URL" : "Image URL"}
              </Label>
              <Input
                id="architecture-image-url"
                autoFocus={source === "link" && !link}
                inputMode="url"
                autoComplete="off"
                placeholder="https://"
                value={link}
                disabled={busy}
                aria-invalid={Boolean(linkTouched && linkError) || (checkingLink && previewStatus === "failed")}
                aria-describedby={checkingLink && previewStatus === "failed" ? "architecture-image-preview-error" : undefined}
                onBlur={() => setLinkTouched(true)}
                onChange={(event) => setLink(event.target.value)}
              />
              {linkTouched && linkError && <p role="alert" className="text-xs text-destructive">{linkError}</p>}
            </TabsContent>
          </Tabs>

          <div className="space-y-1.5">
            <Label htmlFor="architecture-image-alt" className="text-xs text-general-muted-foreground">Alt text</Label>
            <Input
              id="architecture-image-alt"
              value={alt}
              maxLength={ARCHITECTURE_ALT_MAX_LENGTH}
              disabled={busy}
              placeholder={slot.asset?.need || "Describe the image"}
              onChange={(event) => setAlt(event.target.value)}
            />
            <p className="text-xs text-general-muted-foreground">Describes the image for screen readers and search.</p>
          </div>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
              <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:justify-between sm:gap-2">
            <div>
              {canRemove && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => void handleRemove()}
                >
                  {removing ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Trash2 aria-hidden className="size-4" />}
                  {removing ? "Removing…" : `Remove ${noun}`}
                </Button>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={!canSubmit}>
                {(submitting || saving) && !removing && <Loader2 aria-hidden className="size-4 animate-spin" />}
                {(submitting || saving) && !removing ? "Saving…" : mode === "stage" ? `Use this ${noun}` : unchanged ? "No changes" : `Save ${noun}`}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

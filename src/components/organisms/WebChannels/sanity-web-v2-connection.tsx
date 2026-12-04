"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CircleAlert, CircleCheck, CircleX, Loader2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateSanityConnection, type SanityConnection } from "@/hooks/use-sanity-connector";
import { useWebV2Readiness, webV2ErrorMessage, type WebV2ReadinessCheck } from "@/hooks/use-sanity-web-v2";
import { cn } from "@/lib/utils";
import { SiteFavicon } from "./platform-icon";

const checkLabels: Record<WebV2ReadinessCheck["id"], string> = {
  connection: "Sanity connection",
  site: "Website",
  catalog: "Massic sections",
  dataset: "Dataset",
  schema: "Studio schema",
  write: "API token",
  studio: "Studio URL",
};

function withScheme(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function urlProblem(value: string) {
  const url = withScheme(value);
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? null : "Use an HTTPS address.";
  } catch {
    return "Enter a full address such as https://www.example.com.";
  }
}

function Status({ icon, tone, children }: { icon: "pending" | "ready" | "attention" | "off"; tone?: string; children: string }) {
  const Icon = icon === "pending" ? Loader2 : icon === "ready" ? CircleCheck : CircleAlert;
  return (
    <p role="status" className={cn("flex items-center gap-1.5 text-xs", tone ?? "text-general-muted-foreground")}>
      <Icon className={cn("size-3.5 shrink-0", icon === "pending" && "animate-spin")} />
      {children}
    </p>
  );
}

function Detail({ label, value, mono, muted }: { label: string; value: string; mono?: boolean; muted?: boolean }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-xs text-general-muted-foreground">{label}</dt>
      <dd className={cn("truncate text-sm", mono && "font-mono text-xs leading-5", muted ? "text-general-muted-foreground" : "text-general-foreground")}
        title={value}>
        {value}
      </dd>
    </div>
  );
}

/**
 * The connected Sanity project for Web V2: what it is connected to, whether pages can publish, and an editor for its
 * website URL, Studio URL and token. The server checks the site and Sanity on its own, so only problems show here.
 */
export function SanityWebV2Connection({ businessId, connection, siteUrl, siteLabel }: {
  businessId: string;
  connection: SanityConnection;
  siteUrl: string;
  siteLabel: string;
}) {
  const destination = { businessId, connectionId: connection.connectionId };
  const readiness = useWebV2Readiness(destination);
  const update = useUpdateSanityConnection(businessId);
  const [editing, setEditing] = useState(false);
  const [website, setWebsite] = useState("");
  const [studio, setStudio] = useState("");
  const [token, setToken] = useState("");

  const data = readiness.data;
  const projectId = String(connection.metadata?.projectId ?? "");
  const dataset = String(connection.metadata?.dataset ?? "");
  const studioUrl = data?.studioUrl ?? (connection.metadata?.studioUrl as string | undefined) ?? "";
  const issues = (data?.checks ?? []).filter((check) => check.status !== "pass");
  const saving = update.isPending;
  const unchanged = withScheme(website) === siteUrl && withScheme(studio) === studioUrl && !token.trim();
  const websiteError = urlProblem(website);
  const studioError = urlProblem(studio);
  const canSave = !saving && !unchanged && Boolean(website.trim()) && !websiteError && !studioError;

  const openEditor = (open: boolean) => {
    if (saving) return;
    if (open) {
      setWebsite(siteUrl);
      setStudio(studioUrl);
      setToken("");
    }
    setEditing(open);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    update.mutate(
      {
        connectionId: connection.connectionId,
        previewBaseUrl: withScheme(website),
        studioUrl: withScheme(studio) || null,
        ...(token.trim() ? { token: token.trim() } : {}),
      },
      { onSuccess: () => setEditing(false) },
    );
  };

  let status: ReactNode;
  if (readiness.isPending) status = <Status icon="pending">Checking your site and Sanity…</Status>;
  else if (readiness.isError) {
    status = (
      <span className="flex flex-wrap items-center gap-x-2 text-xs text-general-muted-foreground">
        <Status icon="attention">{webV2ErrorMessage(readiness.error, "Massic couldn’t check this connection.")}</Status>
        <button type="button" className="cursor-pointer font-medium text-general-foreground underline underline-offset-4 disabled:opacity-50"
          disabled={readiness.isFetching} onClick={() => void readiness.refetch()}>
          {readiness.isFetching ? "Trying…" : "Try again"}
        </button>
      </span>
    );
  } else if (!data?.enabled) status = <Status icon="off">Web V2 publishing is off for this business</Status>;
  else if (data.ready) status = <Status icon="ready" tone="text-emerald-700">Ready to publish pages</Status>;
  else status = <Status icon="attention" tone="text-amber-700">Needs attention before pages can publish</Status>;

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-general-border">
        <div className="flex items-center gap-3 rounded-t-lg bg-general-primary-foreground/50 px-3 py-2.5">
          <SiteFavicon siteUrl={siteUrl} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="truncate text-sm font-medium text-general-foreground">{siteLabel || "Sanity project"}</p>
            {status}
          </div>
          <Button size="sm" variant="outline" onClick={() => openEditor(true)}>
            <Pencil className="mr-1.5 size-4" />
            Edit
          </Button>
        </div>
        <dl className="grid gap-x-4 gap-y-3 border-t border-general-border px-3 py-3 sm:grid-cols-2">
          <Detail label="Website" value={siteUrl || "Not set"} muted={!siteUrl} />
          <Detail label="Studio" value={studioUrl || "Not added"} muted={!studioUrl} />
          <Detail label="Project ID" value={projectId || "—"} mono />
          <Detail label="Dataset" value={dataset || "—"} mono />
          <Detail label="API token" value={connection.metadata?.hasToken ? "Saved, encrypted" : "Missing"} muted={!connection.metadata?.hasToken} />
        </dl>
      </div>

      {data?.enabled && issues.length > 0 && (
        <ul className="divide-y divide-general-border rounded-lg border border-general-border">
          {issues.map((item) => (
            <li key={item.id} className="flex items-start gap-2.5 px-3 py-2.5">
              {item.status === "fail"
                ? <CircleX className="mt-0.5 size-4 shrink-0 text-destructive" />
                : <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />}
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm text-general-foreground">{checkLabels[item.id] ?? item.id}</p>
                <p className={cn("text-xs wrap-break-word", item.status === "fail" ? "text-destructive" : "text-general-muted-foreground")}>
                  {item.message}
                </p>
                {item.fix && (
                  <p className="text-xs wrap-break-word text-general-muted-foreground">
                    <span className="font-medium text-general-foreground">Fix: </span>{item.fix}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing} onOpenChange={openEditor}>
        <DialogContent className="sm:max-w-lg" showCloseButton={!saving}>
          <form onSubmit={save} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Edit Sanity connection</DialogTitle>
              <DialogDescription>
                Project <span className="font-mono">{projectId}</span> · dataset <span className="font-mono">{dataset}</span>.
                To use another project or dataset, disconnect and connect again.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="sanity-edit-website">Website URL</Label>
              <Input id="sanity-edit-website" type="url" inputMode="url" required maxLength={500} placeholder="https://www.example.com"
                value={website} disabled={saving} onChange={(event) => setWebsite(event.target.value)}
                aria-invalid={Boolean(websiteError)} aria-describedby={websiteError ? "sanity-edit-website-error" : undefined} />
              {websiteError && <p id="sanity-edit-website-error" className="text-xs text-destructive">{websiteError}</p>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sanity-edit-studio">Studio URL <span className="font-normal text-general-muted-foreground">(optional)</span></Label>
              <Input id="sanity-edit-studio" type="url" inputMode="url" maxLength={500} placeholder="https://example.sanity.studio"
                value={studio} disabled={saving} onChange={(event) => setStudio(event.target.value)}
                aria-invalid={Boolean(studioError)} aria-describedby="sanity-edit-studio-hint" />
              <p id="sanity-edit-studio-hint" className={cn("text-xs", studioError ? "text-destructive" : "text-general-muted-foreground")}>
                {studioError ?? "Editors open saved drafts here."}
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sanity-edit-token">API token</Label>
              <Input id="sanity-edit-token" type="password" autoComplete="off" maxLength={4096} placeholder="Leave blank to keep the current token"
                value={token} disabled={saving} onChange={(event) => setToken(event.target.value)} />
              <p className="text-xs text-general-muted-foreground">A new token is checked before it replaces the current one. Use an Editor token for this dataset.</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={() => openEditor(false)}>Cancel</Button>
              <Button type="submit" disabled={!canSave}>
                {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                {saving ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

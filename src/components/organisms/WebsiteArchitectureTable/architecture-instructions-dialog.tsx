"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { MassicAmoebaLoader } from "@/components/ui/massic-amoeba-loader";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ARCHITECTURE_INSTRUCTIONS_LIMIT, architectureRequestError } from "@/hooks/use-website-architecture-content";
import type { ArchitectureContentArtifact, ArchitectureContentMode } from "@/types/website-architecture-content-types";

export function ArchitectureInstructionsDialog({
  title,
  target,
  action,
  mode,
  query,
  starting,
  opening,
  startError,
  lastFailureMessage = "The last request failed.",
  submit,
  restoreFocus,
}: {
  title: string;
  target: string;
  action: string;
  mode?: ArchitectureContentMode;
  query?: UseQueryResult<ArchitectureContentArtifact | null, Error>;
  starting: boolean;
  opening?: boolean;
  startError: Error | null;
  lastFailureMessage?: string;
  submit: (instructions: string, mode: ArchitectureContentMode) => void;
  restoreFocus?: (event: Event) => void;
}) {
  const [instructions, setInstructions] = useState("");
  const [selectedMode, setSelectedMode] = useState(mode ?? "auto");
  const instructionsId = useId();
  const checking = Boolean(query && (query.isFetching || query.isPending));
  const failed = query?.data?.request_status === "error";
  const busy = checking || starting || opening;

  return (
    <DialogContent className="gap-0 p-0 sm:max-w-[520px]" onCloseAutoFocus={restoreFocus}>
      <header className="space-y-1 border-b px-4 py-4 pr-12">
        <DialogTitle className="text-xl font-medium">{title}</DialogTitle>
        <DialogDescription className="break-words">{target}</DialogDescription>
      </header>
      <form aria-busy={busy} onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !query?.isError) submit(instructions, selectedMode);
      }}>
        <div className="space-y-3 px-4 pt-4">
          {checking || opening ? (
            <div className="space-y-2" aria-hidden>
              <Skeleton className="h-4 w-32 motion-reduce:animate-none" />
              <Skeleton className="h-22 w-full motion-reduce:animate-none" />
            </div>
          ) : query?.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {architectureRequestError(query.error, "Couldn’t check this page.")}
            </p>
          ) : (
            <>
              {mode && (
                <fieldset className="space-y-2" disabled={starting}>
                  <legend className="text-sm font-medium">Mode</legend>
                  <RadioGroup value={selectedMode} onValueChange={(value) => {
                    if (value === "auto" || value === "guided") setSelectedMode(value);
                  }} className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="auto" /> Auto</label>
                    <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="guided" /> Guided</label>
                  </RadioGroup>
                </fieldset>
              )}
              <div className="space-y-2">
                <label htmlFor={instructionsId} className="text-sm font-medium">
                  Instructions <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Textarea
                  id={instructionsId}
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                  maxLength={ARCHITECTURE_INSTRUCTIONS_LIMIT}
                  placeholder="What should this page emphasize or avoid?"
                  rows={4}
                  disabled={starting}
                />
              </div>
              {(startError || failed) && (
                <p role="alert" className="text-sm text-destructive">
                  {startError ? architectureRequestError(startError, "Couldn’t start this request.") : lastFailureMessage}
                </p>
              )}
            </>
          )}
        </div>
        <DialogFooter className="px-4 py-4 sm:justify-start">
          {busy ? (
            <Button type="button" disabled className="disabled:opacity-60">
              <MassicAmoebaLoader size={16} label={null} />
              {starting ? "Starting…" : opening ? "Opening…" : "Checking page…"}
            </Button>
          ) : query?.isError ? (
            <Button type="button" onClick={() => void query.refetch()}>Check again</Button>
          ) : (
            <Button type="submit">{startError || failed ? "Try again" : action}</Button>
          )}
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

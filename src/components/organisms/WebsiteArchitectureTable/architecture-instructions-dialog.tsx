"use client";

import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import type { UseQueryResult } from "@tanstack/react-query";
import { Compass, Zap } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { MassicAmoebaLoader } from "@/components/ui/massic-amoeba-loader";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ARCHITECTURE_INSTRUCTIONS_LIMIT, architectureRequestError } from "@/hooks/use-website-architecture-content";
import type { ArchitectureContentArtifact, ArchitectureContentMode } from "@/types/website-architecture-content-types";

const actionClass = "transition-colors active:opacity-80 disabled:opacity-60 motion-reduce:transition-none";
const focusClass = "focus-visible:ring-1 focus-visible:ring-ring/40";

const MODES = [
  { value: "auto", label: "Auto", Icon: Zap, description: "Massic makes routine decisions and only asks when it needs your input." },
  { value: "guided", label: "Guided", Icon: Compass, description: "Massic checks in at key decisions so you can steer the page." },
] as const satisfies ReadonlyArray<{ value: ArchitectureContentMode; label: string; Icon: typeof Zap; description: string }>;

export function ArchitectureModeField({
  value,
  onChange,
  disabled,
}: {
  value: ArchitectureContentMode;
  onChange: (value: ArchitectureContentMode) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="space-y-1.5" disabled={disabled}>
      <legend id={`${id}-mode`} className="mb-1.5 text-sm font-medium">Mode</legend>
      <RadioGroupPrimitive.Root
        value={value}
        onValueChange={(next: string) => {
          if (next === "auto" || next === "guided") onChange(next);
        }}
        aria-labelledby={`${id}-mode`}
        aria-describedby={`${id}-mode-help`}
        disabled={disabled}
        orientation="horizontal"
        className="inline-grid grid-cols-2 gap-0.5 rounded-lg bg-muted p-0.5"
      >
        {MODES.map(({ value: optionValue, label, Icon }) => (
          <RadioGroupPrimitive.Item
            key={optionValue}
            value={optionValue}
            className="inline-flex h-8 min-w-28 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent px-3 text-sm text-general-muted-foreground transition-colors hover:text-general-foreground outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60 data-[state=checked]:border-general-border data-[state=checked]:bg-white data-[state=checked]:font-medium data-[state=checked]:text-general-foreground data-[state=checked]:shadow-xs motion-reduce:transition-none"
          >
            <Icon aria-hidden className="size-3.5" />
            {label}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>
      <p id={`${id}-mode-help`} aria-live="polite" className="text-[13px] text-general-muted-foreground">
        {MODES.find((item) => item.value === value)?.description}
      </p>
    </fieldset>
  );
}

export function ArchitectureInstructionsDialog({
  title,
  target,
  action,
  mode = "auto",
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
  const [selectedMode, setSelectedMode] = useState<ArchitectureContentMode>(mode);
  const instructionsId = useId();
  const limitId = useId();
  const checking = Boolean(query && (query.isFetching || query.isPending));
  const failed = query?.data?.request_status === "error";
  const busy = checking || starting || opening;
  const submitting = Boolean(starting || opening);

  return (
    <DialogContent
      className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 motion-reduce:animate-none sm:max-w-[520px]"
      showCloseButton={!submitting}
      onCloseAutoFocus={restoreFocus}
    >
      <header className="space-y-0.5 px-5 pt-5 pr-12">
        <DialogTitle className="text-lg font-medium">{title}</DialogTitle>
        <DialogDescription className="break-words">{target}</DialogDescription>
      </header>
      <form aria-busy={busy} onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !query?.isError) submit(instructions, selectedMode);
      }}>
        <div className="space-y-4 px-5 pt-4 pb-5">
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
              <ArchitectureModeField
                value={selectedMode}
                onChange={setSelectedMode}
                disabled={starting}
              />
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={instructionsId} className="text-sm font-medium">
                    Instructions <span className="font-normal text-general-muted-foreground">(optional)</span>
                  </label>
                  <span id={limitId} className="text-xs text-general-muted-foreground tabular-nums">
                    {instructions.length.toLocaleString()} / {ARCHITECTURE_INSTRUCTIONS_LIMIT.toLocaleString()}
                  </span>
                </div>
                <Textarea
                  id={instructionsId}
                  aria-describedby={limitId}
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                  maxLength={ARCHITECTURE_INSTRUCTIONS_LIMIT}
                  placeholder="What should this page emphasize or avoid?"
                  rows={4}
                  disabled={starting}
                  className={focusClass}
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
        <DialogFooter className="border-t bg-general-primary-foreground px-5 py-3">
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={submitting} className={actionClass}>
              Cancel
            </Button>
          </DialogClose>
          {busy ? (
            <Button type="button" disabled className={actionClass}>
              <MassicAmoebaLoader size={16} label={null} />
              {starting ? "Starting…" : opening ? "Opening…" : "Checking page…"}
            </Button>
          ) : query?.isError ? (
            <Button type="button" onClick={() => void query.refetch()} className={actionClass}>Check again</Button>
          ) : (
            <Button type="submit" className={actionClass}>{startError || failed ? "Try again" : action}</Button>
          )}
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

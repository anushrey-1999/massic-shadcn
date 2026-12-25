"use client";

import type { RefObject } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { FormSubmission } from "@/hooks/use-form-submissions";
import { formName, SubmissionPage, SubmissionStatus, SubmissionTime } from "./submission-display";

function AnswerValue({ value }: { value: FormSubmission["answers"][number]["value"] }) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (!value.length) return <span className="text-general-muted-foreground">No answer</span>;
  if (typeof value === "string") return <span className="whitespace-pre-wrap">{value}</span>;
  return (
    <ul role="list" className="flex flex-wrap gap-1.5">
      {value.map((choice, index) => (
        <li key={index} className="max-w-full rounded-sm bg-general-secondary px-2 py-1 text-xs">{choice}</li>
      ))}
    </ul>
  );
}

export function SubmissionDetail({
  submission,
  onClose,
  returnFocus,
}: {
  submission: FormSubmission | null;
  onClose: () => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Sheet open={Boolean(submission)} onOpenChange={open => { if (!open) onClose(); }}>
      <SheetContent
        className="w-full gap-0 overflow-hidden p-0 sm:max-w-[560px]"
        onCloseAutoFocus={event => {
          if (returnFocus.current?.isConnected) {
            event.preventDefault();
            returnFocus.current.focus();
          }
        }}
      >
        {submission && (
          <>
            <SheetHeader className="shrink-0 gap-1 border-b border-general-border bg-background px-5 py-4 pr-12">
              <SheetTitle className="wrap-break-word text-lg font-medium">{formName(submission.formSlug)}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-baseline gap-x-1.5 text-xs">
                Submitted <SubmissionTime submittedAt={submission.submittedAt} />
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-foreground-light p-4 sm:p-5">
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 rounded-lg border border-general-border bg-background p-4 text-sm">
                <div className="min-w-0">
                  <dt className="mb-1.5 text-xs text-general-muted-foreground">Source page</dt>
                  <dd><SubmissionPage pageUrl={submission.pageUrl} detailed /></dd>
                </div>
                <div>
                  <dt className="mb-1.5 text-xs text-general-muted-foreground">Status</dt>
                  <dd><SubmissionStatus status={submission.status} /></dd>
                </div>
              </dl>
              <section className="rounded-lg border border-general-border bg-background">
                <h3 className="border-b border-general-border px-4 py-3 text-sm font-medium">Answers</h3>
                {submission.answers.length ? (
                  <dl className="divide-y divide-general-border px-4 text-sm">
                    {submission.answers.map(answer => (
                      <div className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4" key={answer.fieldId}>
                        <dt className="wrap-anywhere text-general-muted-foreground">{answer.label}</dt>
                        <dd className="wrap-anywhere"><AnswerValue value={answer.value} /></dd>
                      </div>
                    ))}
                  </dl>
                ) : <p className="p-4 text-sm text-general-muted-foreground">No answers were saved.</p>}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

"use client";

import { useId, useMemo, type RefObject } from "react";
import { getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ArrowRight } from "lucide-react";
import { DataTable } from "@/components/filter-table";
import { Button } from "@/components/ui/button";
import type { FormSubmission } from "@/hooks/use-form-submissions";
import { useIsMobile } from "@/hooks/use-mobile";
import { formName, SubmissionPage, SubmissionStatus, SubmissionTime } from "./submission-display";

export function SubmissionsTable({
  items,
  loading,
  emptyMessage,
  selectedId,
  onSelect,
  returnFocus,
}: {
  items: FormSubmission[];
  loading: boolean;
  emptyMessage: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  const isMobile = useIsMobile();
  const id = useId();
  const columns = useMemo<ColumnDef<FormSubmission>[]>(() => [
    {
      id: "form",
      header: "Form",
      size: 260,
      minSize: 136,
      cell: ({ row: { original: item } }) => (
        <div className="min-w-0">
          <p className="truncate font-medium" title={item.formSlug ?? undefined}>{formName(item.formSlug)}</p>
          {isMobile && <div className="mt-0.5 truncate text-xs text-general-muted-foreground"><SubmissionTime submittedAt={item.submittedAt} /></div>}
        </div>
      ),
    },
    {
      id: "submitted",
      header: "Submitted",
      size: 156,
      minSize: 132,
      cell: ({ row }) => <SubmissionTime submittedAt={row.original.submittedAt} stacked />,
    },
    {
      id: "page",
      header: "Source page",
      size: 240,
      minSize: 136,
      cell: ({ row }) => <SubmissionPage pageUrl={row.original.pageUrl} />,
    },
    {
      id: "status",
      header: "Status",
      size: 112,
      minSize: 78,
      cell: ({ row }) => <SubmissionStatus status={row.original.status} />,
    },
    {
      id: "details",
      header: () => <span className="sr-only">Actions</span>,
      size: 64,
      minSize: 48,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            id={`${id}-${row.id}`}
            variant="ghost"
            size="icon"
            className="size-7 text-general-muted-foreground group-hover:text-general-foreground"
            aria-label={`View answers for ${formName(row.original.formSlug)}`}
            aria-haspopup="dialog"
            onClick={event => {
              event.stopPropagation();
              returnFocus.current = event.currentTarget;
              onSelect(row.id);
            }}
          >
            <ArrowRight className="size-4" />
          </Button>
        </div>
      ),
    },
  ], [id, isMobile, onSelect, returnFocus]);

  const table = useReactTable({
    data: items,
    columns,
    getRowId: item => item.id,
    getCoreRowModel: getCoreRowModel(),
    state: { columnVisibility: { submitted: !isMobile, page: !isMobile } },
  });

  return (
    <DataTable
      table={table}
      className="min-h-0 flex-1 [&_td]:px-3 [&_th]:h-9 [&_th]:bg-foreground-light [&_th]:px-3 [&_th]:text-general-muted-foreground [&_tr[data-row-id]]:h-11"
      fitToWidth
      showPagination={false}
      isLoading={loading}
      loadingRowCount={5}
      aria-busy={loading}
      emptyMessage={emptyMessage}
      selectedRowId={selectedId}
      onRowClick={item => {
        const trigger = document.getElementById(`${id}-${item.id}`);
        returnFocus.current = trigger instanceof HTMLButtonElement ? trigger : null;
        onSelect(item.id);
      }}
    />
  );
}

"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Building2, Globe, ArrowRight, Tag, CalendarClock, CircleDot } from "lucide-react";
import Link from "next/link";

import { DataTableColumnHeader } from "@/components/filter-table/data-table-column-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatUtcToLocalDateTime } from "@/lib/format";

export type PitchRow = {
  id: string;
  business: string;
  website: string;
  business_id: string;
  createdAt?: string | null;
  createdAtTs?: number;
};

export type PitchHistoryRow = {
  id: string;
  business: string;
  type: string;
  status: string;
  dateTime: string;
  business_id: string;
};

export function getPitchHistoryTableColumns(): ColumnDef<PitchHistoryRow>[] {
  return [
    {
      id: "business",
      accessorKey: "business",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Business" />
      ),
      cell: ({ row }) => (
        <span className="block truncate">
          {row.getValue("business")}
        </span>
      ),
      meta: {
        label: "Business",
        placeholder: "Search businesses...",
        variant: "text",
        icon: Building2,
      },
      enableColumnFilter: true,
      enableSorting: true,
      size: 320,
      minSize: 220,
      maxSize: 420,
    },
    {
      id: "type",
      accessorKey: "type",
      header: ({ column }) => <DataTableColumnHeader column={column} label="Type" />,
      cell: ({ row }) => (
        <span className="block truncate">
          {row.getValue("type")}
        </span>
      ),
      meta: {
        label: "Type",
        placeholder: "Search types...",
        variant: "text",
        icon: Tag,
      },
      enableColumnFilter: true,
      enableSorting: true,
      size: 200,
      minSize: 160,
      maxSize: 260,
    },
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Status" />
      ),
      cell: ({ row }) => {
        const status = String(row.getValue("status") ?? "");
        const normalized = status.trim().toLowerCase();
        const variant =
          normalized === "error"
            ? "destructive"
            : normalized === "processing"
              ? "secondary"
              : normalized === "completed" || normalized === "complete"
                ? "default"
                : "outline";

        return (
          <Badge variant={variant} className="capitalize">
            {status || "N/A"}
          </Badge>
        );
      },
      meta: {
        label: "Status",
        placeholder: "Search status...",
        variant: "text",
        icon: CircleDot,
      },
      enableColumnFilter: true,
      enableSorting: true,
      size: 160,
      minSize: 130,
      maxSize: 200,
    },
    {
      id: "dateTime",
      accessorKey: "dateTime",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Date & Time" />
      ),
      cell: ({ row }) => (
        <span className="block truncate">
          {formatUtcToLocalDateTime(row.getValue("dateTime")) || "—"}
        </span>
      ),
      meta: {
        label: "Date & Time",
        placeholder: "Filter by date...",
        variant: "dateRange",
        icon: CalendarClock,
      },
      enableColumnFilter: true,
      enableSorting: true,
      size: 220,
      minSize: 180,
      maxSize: 300,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center justify-start">
          <Button asChild variant="ghost" size="icon-xs">
            <Link href={`/pitches/${row.original.business_id}/reports?view=cards`} aria-label="View pitch summary">
              <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
            </Link>
            </Button>
        </div>
      ),
      enableSorting: false,
      enableColumnFilter: false,
      size: 90,
      minSize: 80,
      maxSize: 100,
    },
  ];
}

export function getPitchesTableColumns(): ColumnDef<PitchRow>[] {
  return [
    {
      id: "business",
      accessorKey: "business",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Business" />
      ),
      cell: ({ row }) => (
        <span className="block truncate">
          {row.getValue("business")}
        </span>
      ),
      meta: {
        label: "Business",
        placeholder: "Search businesses...",
        variant: "text",
        icon: Building2,
      },
      enableColumnFilter: true,
      enableSorting: true,
      size: 320,
      minSize: 220,
      maxSize: 420,
    },
    {
      id: "website",
      accessorKey: "website",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Website" />
      ),
      cell: ({ row }) => {
        const website = row.getValue("website") as string;
        return website ? (
          <a
            href={website.startsWith("http") ? website : `https://${website}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline truncate block"
          >
            {website}
          </a>
        ) : (
          <span className="block truncate text-muted-foreground">
            —
          </span>
        );
      },
      meta: {
        label: "Website",
        placeholder: "Search websites...",
        variant: "text",
        icon: Globe,
      },
      enableColumnFilter: true,
      enableSorting: true,
      size: 280,
      minSize: 180,
      maxSize: 380,
    },
    {
      id: "createdAt",
      accessorKey: "createdAtTs",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label="Created At" />
      ),
      cell: ({ row }) => (
        <span className="block truncate">
          {row.original.createdAt
            ? formatUtcToLocalDateTime(row.original.createdAt)
            : "—"}
        </span>
      ),
      sortingFn: (rowA, rowB) =>
        (rowA.original.createdAtTs ?? 0) - (rowB.original.createdAtTs ?? 0),
      meta: {
        label: "Created At",
        placeholder: "Filter by date...",
        variant: "dateRange",
        icon: CalendarClock,
      },
      enableColumnFilter: true,
      enableSorting: true,
      size: 220,
      minSize: 180,
      maxSize: 300,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center justify-start">
          <Button asChild variant="ghost" size="icon-xs">
            <Link href={`/pitches/${row.original.business_id}/reports?view=cards`} aria-label="View pitch summary">
              <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
            </Link>
            </Button>
        </div>
      ),
      enableSorting: false,
      enableColumnFilter: false,
      size: 90,
      minSize: 80,
      maxSize: 100,
    },
  ];
}

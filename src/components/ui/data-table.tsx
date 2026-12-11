"use client"

import * as React from "react"
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table"
import { Loader2, ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"

// Data table component using TanStack Table
interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  className?: string
  onLoadMore?: () => void
  isLoading?: boolean
  hasMore?: boolean
  isInitialLoading?: boolean
}

function DataTable<TData, TValue>({
  columns,
  data,
  className,
  onLoadMore,
  isLoading = false,
  hasMore = false,
  isInitialLoading = false,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const tableContainerRef = React.useRef<HTMLDivElement>(null)


  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    enableSortingRemoval: false,
    state: {
      sorting,
    },
  })


  // Infinite scroll handler
  React.useEffect(() => {
    const container = tableContainerRef.current
    if (!container || !onLoadMore || !hasMore || isLoading) return

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container
      // Trigger when user is 200px from bottom
      if (scrollHeight - scrollTop - clientHeight < 200) {
        onLoadMore()
      }
    }

    container.addEventListener("scroll", handleScroll)
    return () => {
      container.removeEventListener("scroll", handleScroll)
    }
  }, [onLoadMore, hasMore, isLoading])

  return (
    <div className={cn("relative h-full flex flex-col", className?.replace("h-full", "").trim() || "")}>
      <div
        ref={tableContainerRef}
        className="relative w-full flex-1 min-h-0 overflow-auto"
      >
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sortState = header.column.getIsSorted()
                  const headerContent = header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())

                  const onHeaderSortClick = () => {
                    const tableInstance = header.getContext().table
                    const currentSorting = tableInstance.getState().sorting
                    const columnId = header.column.id
                    const existingIndex = currentSorting.findIndex(
                      (sort) => sort.id === columnId
                    )

                    if (existingIndex === -1) {
                      tableInstance.setSorting([
                        ...currentSorting,
                        { id: columnId, desc: false },
                      ])
                      return
                    }

                    tableInstance.setSorting(
                      currentSorting.map((sort) =>
                        sort.id === columnId
                          ? { ...sort, desc: !sort.desc }
                          : sort
                      )
                    )
                  }

                  return (
                    <TableHead key={header.id} className={cn(canSort && "p-0")}>
                      {canSort ? (
                        <button
                          type="button"
                          onClick={onHeaderSortClick}
                          aria-sort={
                            sortState === "asc"
                              ? "ascending"
                              : sortState === "desc"
                                ? "descending"
                                : "none"
                          }
                          className={cn(
                            "group flex h-full w-full items-center justify-between gap-2 px-2 py-1 text-left transition-colors",
                            "hover:bg-secondary focus-visible:outline-none massic-focus",
                            sortState && "bg-secondary"
                          )}
                        >
                          <span className="min-w-0 truncate">{headerContent}</span>
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center justify-center [&_svg]:size-4 [&_svg]:shrink-0",
                              sortState
                                ? "[&_svg]:text-foreground"
                                : "opacity-0 transition-opacity duration-200 ease-in-out group-hover:opacity-80 [&_svg]:text-muted-foreground"
                            )}
                          >
                            {sortState === "asc" ? (
                              <ChevronUp />
                            ) : sortState === "desc" ? (
                              <ChevronDown />
                            ) : (
                              <ChevronsUpDown />
                            )}
                          </span>
                        </button>
                      ) : (
                        headerContent
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isInitialLoading && data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Loading...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              <>
                {table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-24">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">Loading more...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </>
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export { DataTable }

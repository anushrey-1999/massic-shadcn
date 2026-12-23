"use client";

import { useId, type ReactNode } from "react";
import {
  closestCorners, DndContext, KeyboardSensor, pointerWithin, PointerSensor, useSensor, useSensors,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Row = { id: string };

export function SortableRows<T extends Row>({
  rows, name, onMove, onSortingChange, children, className, rowClassName, disabled,
}: {
  rows: T[];
  name: (row: T, index: number) => string;
  onMove: (from: number, to: number) => void;
  onSortingChange: (sorting: boolean) => void;
  children: (row: T, index: number, handle: ReactNode) => ReactNode;
  className?: string;
  rowClassName?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = rows.map(row => row.id);
  const position = (id: string | number) => ids.indexOf(String(id));

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={(args) => {
        const hits = pointerWithin(args);
        return hits.length ? hits : closestCorners(args);
      }}
      modifiers={[({ transform }) => ({ ...transform, x: 0 })]}
      accessibility={{
        screenReaderInstructions: {
          draggable: "Press Space to pick up, Up or Down to move, Space to drop, or Escape to cancel.",
        },
        announcements: {
          onDragStart: ({ active }) => {
            const index = position(active.id);
            return index >= 0 ? `Picked up ${name(rows[index], index)}.` : undefined;
          },
          onDragOver: ({ over }) => over ? `Position ${position(over.id) + 1} of ${rows.length}.` : undefined,
          onDragEnd: () => "Released.",
          onDragCancel: () => "Reorder cancelled.",
        },
      }}
      onDragStart={() => onSortingChange(true)}
      onDragCancel={() => onSortingChange(false)}
      onDragEnd={({ active, over }) => {
        onSortingChange(false);
        if (disabled || !over || active.id === over.id) return;
        const from = position(active.id);
        const to = position(over.id);
        if (from >= 0 && to >= 0) onMove(from, to);
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className={className}>
          {rows.map((row, index) => (
            <SortableRow key={row.id} id={row.id} name={name(row, index)} className={rowClassName}
              disabled={disabled || rows.length < 2}>
              {(handle) => children(row, index, handle)}
            </SortableRow>
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, name, className, disabled, children }: {
  id: string;
  name: string;
  className?: string;
  disabled: boolean;
  children: (handle: ReactNode) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled });
  return (
    <li ref={setNodeRef} className={cn("relative", className, isDragging && "z-10 bg-background shadow-md ring-1 ring-ring")}
      style={{ transform: CSS.Translate.toString(transform), transition }}>
      {children(
        <Button type="button" ref={setActivatorNodeRef} variant="ghost" size="icon-sm"
          className="touch-none cursor-grab text-muted-foreground active:cursor-grabbing"
          {...attributes} {...listeners} aria-label={`Reorder ${name}`} title={`Reorder ${name}`} disabled={disabled}>
          <GripVertical className="size-4" aria-hidden />
        </Button>,
      )}
    </li>
  );
}

"use client";

import type { ReactNode } from "react";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export interface HandleProps {
  attributes: Record<string, unknown>;
  listeners: Record<string, unknown> | undefined;
  setActivatorNodeRef: (el: HTMLElement | null) => void;
}

function Item({ id, children }: { id: string; children: (h: HandleProps) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1, position: "relative", zIndex: isDragging ? 2 : 0 }}
    >
      {children({ attributes: attributes as unknown as Record<string, unknown>, listeners, setActivatorNodeRef })}
    </div>
  );
}

export function DragHandle({ h, label }: { h: HandleProps; label: string }) {
  return (
    <button
      type="button"
      className="grip"
      aria-label={label}
      ref={h.setActivatorNodeRef}
      {...h.attributes}
      {...(h.listeners ?? {})}
    >
      ⋮⋮
    </button>
  );
}

export function SortableList<T extends { id: string }>({
  items, onReorder, render,
}: {
  items: T[];
  onReorder: (next: T[]) => void;
  render: (item: T, h: HandleProps) => ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(items, from, to));
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="stack">
          {items.map((it) => (
            <Item key={it.id} id={it.id}>{(h) => render(it, h)}</Item>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

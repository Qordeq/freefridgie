import { useRef, useState, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { Shelf } from '@/entities/product';

type ViewRef = ComponentRef<typeof View>;

export type DropZone = { shelf: Shelf; y0: number; y1: number };

export type ShelfDrag = {
  /** Позиція «літаючої» картки відносно кореня перетягування. */
  x: SharedValue<number>;
  y: SharedValue<number>;
  /** Положення кореня у вікні (для перерахунку absoluteX/Y). */
  originX: SharedValue<number>;
  originY: SharedValue<number>;
  zones: SharedValue<DropZone[]>;
  hover: SharedValue<Shelf | null>;
  draggingId: string | null;
  begin: (id: string) => void;
  end: (id: string, shelf: Shelf | null) => void;
};

/**
 * Перетягування продуктів між полицями довгим натисканням (замість HTML5 drag&drop у дизайні).
 * Межі полиць міряються на початку жесту; підсвічування полиці під пальцем — на UI-потоці.
 */
export function useShelfDrag(onDrop: (id: string, shelf: Shelf) => void) {
  const rootRef = useRef<ViewRef>(null);
  const sections = useRef(new Map<Shelf, ViewRef>());
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);
  const zones = useSharedValue<DropZone[]>([]);
  const hover = useSharedValue<Shelf | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const begin = (id: string) => {
    setDraggingId(id);
    rootRef.current?.measureInWindow((rx, ry) => {
      originX.set(rx);
      originY.set(ry);
    });
    const measured: DropZone[] = [];
    sections.current.forEach((view, shelf) => {
      view.measureInWindow((_x, sy, _w, h) => {
        measured.push({ shelf, y0: sy, y1: sy + h });
        zones.set([...measured]);
      });
    });
  };

  const end = (id: string, shelf: Shelf | null) => {
    setDraggingId(null);
    hover.set(null);
    if (shelf) onDrop(id, shelf);
  };

  const registerSection = (shelf: Shelf) => (view: ViewRef | null) => {
    if (view) sections.current.set(shelf, view);
    else sections.current.delete(shelf);
  };

  const drag: ShelfDrag = { x, y, originX, originY, zones, hover, draggingId, begin, end };
  return { rootRef, registerSection, drag };
}

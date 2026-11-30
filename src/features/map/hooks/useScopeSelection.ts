"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

export interface SelectionPoint { x: number; y: number }
export interface ScopeSelectionOptions {
  onComplete: (points: SelectionPoint[]) => void;
  onCancel: () => void;
  shape?: "lasso" | "rectangle";
}
interface PointerDrag { id: number; start: number; origin: SelectionPoint }
interface ScopeSelectionController {
  rootRef: RefObject<HTMLDivElement | null>;
  trailRef: RefObject<SVGPolygonElement | null>;
  isRectangle: boolean;
  canComplete: boolean;
  finish: () => void;
  keyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  pointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  pointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  pointerUp: (event: PointerEvent<HTMLDivElement>) => void;
}

export function useScopeSelection({ onComplete, onCancel, shape = "lasso" }: ScopeSelectionOptions): ScopeSelectionController {
  const rootRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<SVGPolygonElement>(null);
  const pointsRef = useRef<SelectionPoint[]>([]);
  const dragRef = useRef<PointerDrag | null>(null);
  const [pointCount, setPointCount] = useState(0);
  const isRectangle = shape === "rectangle";
  useEffect(() => { rootRef.current?.focus(); }, []);

  function localPoint(event: PointerEvent<HTMLDivElement>): SelectionPoint {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }
  function paintTrail(): void {
    trailRef.current?.setAttribute("points", pointsRef.current.map(({ x, y }) => `${x},${y}`).join(" "));
  }
  function append(point: SelectionPoint): void {
    const last = pointsRef.current.at(-1);
    if (last && Math.hypot(last.x - point.x, last.y - point.y) < 3) return;
    pointsRef.current.push(point);
    paintTrail();
  }
  function finish(): void {
    const bounds = rootRef.current?.getBoundingClientRect();
    if (pointsRef.current.length < 3 || !bounds) return;
    onComplete(pointsRef.current.map(({ x, y }) => ({ x: x + bounds.left, y: y + bounds.top })));
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") { event.preventDefault(); onCancel(); }
    if (event.key === "Enter") { event.preventDefault(); finish(); }
  }
  function pointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest("button"))) return;
    event.preventDefault();
    if (isRectangle) pointsRef.current = [];
    append(localPoint(event));
    dragRef.current = { id: event.pointerId, start: pointsRef.current.length, origin: localPoint(event) };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>): void {
    if (dragRef.current?.id !== event.pointerId) return;
    if (isRectangle) {
      const origin = dragRef.current.origin;
      const point = localPoint(event);
      pointsRef.current = [origin, { x: point.x, y: origin.y }, point, { x: origin.x, y: point.y }];
      paintTrail();
    } else append(localPoint(event));
  }
  function pointerUp(event: PointerEvent<HTMLDivElement>): void {
    if (dragRef.current?.id !== event.pointerId) return;
    const isFreehand = pointsRef.current.length - dragRef.current.start >= 2;
    dragRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
    setPointCount(pointsRef.current.length);
    if (isFreehand || isRectangle) finish();
  }
  return { rootRef, trailRef, isRectangle, canComplete: pointCount >= 3,
    finish, keyDown, pointerDown, pointerMove, pointerUp };
}

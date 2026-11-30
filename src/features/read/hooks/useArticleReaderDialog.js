import { useEffect, useRef, useState } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "details > summary:first-of-type",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function focusableElements(container) {
  if (!container) return [];
  return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter((element) => (
    !element.hasAttribute("disabled")
    && element.getAttribute("aria-hidden") !== "true"
    && !element.closest("[hidden]")
  ));
}

export function useArticleReaderDialog({
  articleId,
  onClose,
  onSelectStackArticle,
  previousStackArticle,
  nextStackArticle,
  stationArticleIds,
}) {
  const closeButtonRef = useRef(null);
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const returnFocusRef = useRef(null);
  const stackMotionTimerRef = useRef(null);
  const stackNavRef = useRef({ previous: null, next: null });
  const [stackMotion, setStackMotion] = useState(null);
  onCloseRef.current = onClose;

  const selectStackArticle = (nextArticle, direction) => {
    if (!nextArticle) return;
    if (stackMotionTimerRef.current !== null) {
      window.clearTimeout(stackMotionTimerRef.current);
    }
    setStackMotion(direction);
    onSelectStackArticle?.(nextArticle, stationArticleIds);
  };

  stackNavRef.current = {
    previous: previousStackArticle
      ? () => selectStackArticle(previousStackArticle, "previous")
      : null,
    next: nextStackArticle
      ? () => selectStackArticle(nextStackArticle, "next")
      : null,
  };

  useEffect(() => {
    if (!articleId) return undefined;
    returnFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        if (event.target instanceof HTMLElement
          && event.target.closest("input, textarea, select, [contenteditable=\"true\"]")) return;
        const step = event.key === "ArrowLeft"
          ? stackNavRef.current.previous
          : stackNavRef.current.next;
        if (!step) return;
        event.preventDefault();
        step();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = focusableElements(dialogRef.current);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === first || !dialogRef.current?.contains(activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeElement === last || !dialogRef.current?.contains(activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFocusIn = (event) => {
      if (dialogRef.current?.contains(event.target)) return;
      const [first] = focusableElements(dialogRef.current);
      (first ?? dialogRef.current)?.focus();
    };

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn);
      if (returnFocusRef.current?.isConnected) {
        returnFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [articleId]);

  useEffect(() => {
    if (dialogRef.current?.contains(document.activeElement)) return;
    closeButtonRef.current?.focus();
  }, [articleId]);

  useEffect(() => {
    if (!stackMotion) return undefined;
    stackMotionTimerRef.current = window.setTimeout(() => {
      stackMotionTimerRef.current = null;
      setStackMotion(null);
    }, 360);
    return () => {
      if (stackMotionTimerRef.current !== null) {
        window.clearTimeout(stackMotionTimerRef.current);
      }
      stackMotionTimerRef.current = null;
    };
  }, [articleId, stackMotion]);

  return { closeButtonRef, dialogRef, onCloseRef, selectStackArticle, stackMotion };
}

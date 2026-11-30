import { useCallback, useEffect, useRef, useState } from "react";
import {
  MAX_PATH_MODEL_REVISIONS,
  pathModelRevisionSignature,
  snapshotPathModel,
} from "@/features/map/utils/pathModelSnapshots";

/**
 * Owns editable map-model history independently from the canvas renderer.
 * The parent supplies restoration because it owns map compilation and UI mode.
 */
export function usePathModelHistory({ articleSetKey, restoreSnapshotRef }) {
  const [pathModel, setPathModel] = useState(null);
  const latestPathModelRef = useRef(null);
  const pathHistoryRef = useRef({ past: [], future: [] });
  const [pathHistoryVersion, setPathHistoryVersion] = useState(0);

  latestPathModelRef.current = pathModel;

  const publishPathHistory = useCallback((history) => {
    pathHistoryRef.current = history;
    setPathHistoryVersion((version) => version + 1);
  }, []);

  const historyArticleSetRef = useRef(articleSetKey);
  useEffect(() => {
    if (historyArticleSetRef.current === articleSetKey) return;
    historyArticleSetRef.current = articleSetKey;
    publishPathHistory({ past: [], future: [] });
  }, [articleSetKey, publishPathHistory]);

  const commitPathModel = useCallback((nextOrUpdater, { record = true } = {}) => {
    const current = latestPathModelRef.current;
    const next = typeof nextOrUpdater === "function"
      ? nextOrUpdater(current)
      : nextOrUpdater;
    if (next === current) return current;

    if (record && pathModelRevisionSignature(current) !== pathModelRevisionSignature(next)) {
      publishPathHistory({
        past: [...pathHistoryRef.current.past, snapshotPathModel(current)].slice(-MAX_PATH_MODEL_REVISIONS),
        future: [],
      });
    }
    latestPathModelRef.current = next;
    setPathModel(next);
    return next;
  }, [publishPathHistory]);

  const undoPathModel = useCallback(() => {
    const history = pathHistoryRef.current;
    const target = history.past.at(-1);
    if (!target) return;
    publishPathHistory({
      past: history.past.slice(0, -1),
      future: [snapshotPathModel(latestPathModelRef.current), ...history.future]
        .slice(0, MAX_PATH_MODEL_REVISIONS),
    });
    restoreSnapshotRef.current?.(target);
  }, [publishPathHistory, restoreSnapshotRef]);

  const redoPathModel = useCallback(() => {
    const history = pathHistoryRef.current;
    const [target, ...future] = history.future;
    if (!target) return;
    publishPathHistory({
      past: [...history.past, snapshotPathModel(latestPathModelRef.current)]
        .slice(-MAX_PATH_MODEL_REVISIONS),
      future,
    });
    restoreSnapshotRef.current?.(target);
  }, [publishPathHistory, restoreSnapshotRef]);

  return {
    commitPathModel,
    latestPathModelRef,
    pathHistoryRef,
    pathHistoryVersion,
    pathModel,
    redoPathModel,
    setPathModel,
    undoPathModel,
  };
}

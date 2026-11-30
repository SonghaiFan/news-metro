import { useCallback, useState } from "react";
import {
  mapDocumentSignature,
  removeCachedMapSnapshot,
} from "@/lib/plans/mapSnapshotCache";

export function useSchemaScopeState({ activeMapSnapshotRef }) {
  const [schemaDocument, setSchemaDocument] = useState(null);
  const [schemaEditorSection, setSchemaEditorSection] = useState(null);
  const [selectedScopeKey, setSelectedScopeKey] = useState(null);
  const [isEditingSharedFrame, setIsEditingSharedFrame] = useState(false);
  const [scopeDocumentUpdate, setScopeDocumentUpdate] = useState(null);
  const [draftScope, setDraftScope] = useState(null);

  const handleMapDocumentChange = useCallback((document) => {
    setSchemaDocument(document);
    const activeSnapshot = activeMapSnapshotRef.current;
    if (!activeSnapshot
      || mapDocumentSignature(document) === activeSnapshot.documentSignature) return;
    removeCachedMapSnapshot(activeSnapshot.preset, activeSnapshot.articles);
    activeMapSnapshotRef.current = null;
  }, [activeMapSnapshotRef]);

  const scopeEntries = schemaDocument?.map?.frames ?? [];
  const activeScope = scopeEntries.find(({ key }) => key === selectedScopeKey)
    ?? scopeEntries[0];

  return {
    activeScope,
    draftScope,
    handleMapDocumentChange,
    isEditingSharedFrame,
    isMultiScope: scopeEntries.length > 1,
    isScopeCanvas: scopeEntries.length > 0 || Boolean(draftScope),
    schemaDocument,
    schemaEditorSection,
    scopeDocumentUpdate,
    scopeEntries,
    selectedScopeKey,
    setDraftScope,
    setIsEditingSharedFrame,
    setSchemaDocument,
    setSchemaEditorSection,
    setScopeDocumentUpdate,
    setSelectedScopeKey,
  };
}

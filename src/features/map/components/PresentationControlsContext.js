import { createContext, useContext } from "react";

/** Slots page controls into the map toolbar without coupling its camera to the renderer. */
export const PresentationControlsContext = createContext(null);
export const usePresentationControls = () => useContext(PresentationControlsContext);

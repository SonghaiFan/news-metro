import { motion } from "motion/react";
import { InspectorPanel } from "@/client/shared/InspectorPanel";
import { cx } from "@/components/ui";
import { PANEL_MOTION } from "@/components/ui/motion";

// Read's full edition is a document; every side inspector shares one shell.
export function StageWorkflowPanel({ stage, position, variant = "control", title = null,
  revealKey = 0, className = "", children }) {
  if (variant !== "feed") return <InspectorPanel id={stage} position={position}
    title={title ?? ({ frame: "Context", connect: "Routes", read: "Articles" }[stage])}
    revealKey={revealKey} variant={variant} className={cx("stage-workflow-panel", className)}>{children}</InspectorPanel>;
  return <motion.aside
    initial={{ x: position === "left" ? "-100%" : "100%" }}
    animate={{ x: 0 }}
    exit={{ x: position === "left" ? "-100%" : "100%" }}
    transition={PANEL_MOTION}
    className={cx(
      "workflow-panel stage-workflow-panel is-feed absolute bottom-0 z-[12] min-w-0 overflow-hidden [container-type:inline-size]",
      `position-${position}`,
      position === "left" ? "left-0" : "right-0",
      className,
    )}
    aria-label={`${stage} controls`}>
    {children}
  </motion.aside>;
}

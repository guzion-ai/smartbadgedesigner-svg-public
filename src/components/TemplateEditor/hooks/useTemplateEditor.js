import { useCallback } from "react";

/**
 * Coordinates the active badge side and editor mode.
 *
 * React state is the single source of truth for the working SVG, so switching
 * side or mode is a plain state change; there is no separate editor holding a
 * newer copy that would need capturing first.
 */
export default function useTemplateEditor({ setSide, setEditorMode }) {
  const handleSideChange = useCallback(
    (nextSide) => setSide(nextSide),
    [setSide],
  );

  const handleModeChange = useCallback(
    (nextMode) => setEditorMode(nextMode),
    [setEditorMode],
  );

  return { handleSideChange, handleModeChange };
}

export default function EditorToolbar({
  editorMode,
  previewEditorView,
  saving,
  loading,
  currentSvg,
  previewError,
  onModeChange,
  onPreviewEditorViewChange,
  onPrint,
  onCancel,
  styles,
}) {
  return (
    <div style={styles.toolbar}>
      <strong>Editor Mode:</strong>
      <label>
        <input
          type="radio"
          disabled={saving}
          name="editorMode"
          checked={editorMode === "svg"}
          onChange={() => onModeChange("svg")}
        />{" "}
        SVG Editor
      </label>
      <label>
        <input
          type="radio"
          disabled={saving}
          name="editorMode"
          checked={editorMode === "text"}
          onChange={() => onModeChange("text")}
        />{" "}
        Preview
      </label>
      {editorMode === "text" && (
        <select
          disabled={saving}
          value={previewEditorView}
          onChange={(event) => onPreviewEditorViewChange(event.target.value)}
          aria-label="Preview editor view"
          style={styles.viewSelect}
        >
          <option value="form">Edit Preview Data</option>
          <option value="json">Edit Preview Data (JSON)</option>
          <option value="svg">SVG Source</option>
          <option value="attributes">Template Attributes</option>
        </select>
      )}
      <div style={styles.toolbarSpacer} />
      <button
        type="button"
        className="btn"
        onClick={onPrint}
        disabled={saving || !currentSvg.trim() || Boolean(previewError)}
      >
        Print
      </button>
      <button
        type="submit"
        className="btn btn-primary"
        disabled={saving || loading}
      >
        {saving ? "Saving..." : "Save"}
      </button>
      <button
        type="button"
        className="btn"
        disabled={saving}
        onClick={onCancel}
      >
        Cancel
      </button>
    </div>
  );
}

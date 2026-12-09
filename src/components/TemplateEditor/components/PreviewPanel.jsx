export default function PreviewPanel({
  previewEditorView,
  previewSrc,
  previewError,
  side,
  styles,
}) {
  return (
    <div
      style={
        previewEditorView === "attributes"
          ? styles.attributePreviewColumn
          : undefined
      }
    >
      <div style={styles.editorTitle}>Preview</div>
      <div
        style={
          previewEditorView === "attributes"
            ? styles.attributePreview
            : styles.preview
        }
      >
        {previewSrc ? (
          <img
            src={previewSrc}
            alt={`${side} preview`}
            style={styles.previewImage}
          />
        ) : (
          <span>
            {previewError ? "Preview unavailable" : "No SVG content"}
          </span>
        )}
      </div>
    </div>
  );
}

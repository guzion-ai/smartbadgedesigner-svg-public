export default function SvgElementList({
  elements,
  selectedElementId,
  saving,
  onSelect,
  styles,
}) {
  return (
    <div style={styles.attributeElementList}>
      <strong>SVG Elements</strong>
      {elements.length === 0 ? (
        <p style={styles.fieldHint}>No SVG elements match the current filter.</p>
      ) : (
        elements.map((element) => (
          <button
            key={element.id}
            type="button"
            disabled={saving}
            onClick={() => onSelect(element.id)}
            style={
              selectedElementId === element.id
                ? element.category === "Identity"
                  ? styles.attributeElementActive
                  : styles.attributeElementInactiveActive
                : element.category === "Identity"
                  ? styles.attributeElement
                  : styles.attributeElementInactive
            }
          >
            <span>{element.id}</span>
            <small>
              {element.type} · {element.category}
            </small>
          </button>
        ))
      )}
    </div>
  );
}

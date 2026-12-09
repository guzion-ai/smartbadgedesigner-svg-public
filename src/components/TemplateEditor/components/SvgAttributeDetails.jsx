const BARCODE_FORMATS = [
  "CODE_128",
  "CODE_128A",
  "CODE_128B",
  "CODE_128C",
  "CODE_39",
  "PDF417",
  "QR_CODE",
];

export default function SvgAttributeDetails({
  element,
  allowedAttributes,
  saving,
  categoryAttribute,
  defaultCategory,
  onUpdate,
  styles,
}) {
  return (
    <div style={styles.attributeDetails}>
      {element ? (
        <>
          <div style={styles.attributeDetailsHeading}>{element.id} — Details</div>
          {allowedAttributes.map((attributeName) => {
            const currentValue = element.attributes[attributeName] ?? "";
            return (
              <label key={attributeName} style={styles.attributeField}>
                <span>{attributeName}</span>
                {attributeName === categoryAttribute ? (
                  <input
                    disabled={saving}
                    list="svg-element-categories"
                    value={currentValue || defaultCategory}
                    onChange={(event) =>
                      onUpdate(element.id, attributeName, event.target.value)
                    }
                    style={styles.fieldInput}
                  />
                ) : attributeName === "data-barcode-format" ? (
                  <select
                    disabled={saving}
                    value={currentValue || "CODE_128A"}
                    onChange={(event) =>
                      onUpdate(element.id, attributeName, event.target.value)
                    }
                    style={styles.fieldInput}
                  >
                    {BARCODE_FORMATS.map((format) => (
                      <option key={format} value={format}>
                        {format}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    disabled={saving}
                    type="text"
                    value={currentValue}
                    onChange={(event) =>
                      onUpdate(element.id, attributeName, event.target.value)
                    }
                    style={styles.fieldInput}
                  />
                )}
              </label>
            );
          })}
        </>
      ) : (
        <p style={styles.fieldHint}>
          Select an SVG element to edit its allowed attributes.
        </p>
      )}
    </div>
  );
}

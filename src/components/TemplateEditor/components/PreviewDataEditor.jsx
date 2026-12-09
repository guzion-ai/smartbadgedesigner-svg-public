import { toast } from "react-toastify";

const BARCODE_FORMATS = [
  "CODE_128",
  "CODE_128A",
  "CODE_128B",
  "CODE_128C",
  "CODE_39",
  "PDF417",
  "QR_CODE",
];

export default function PreviewDataEditor({
  fields,
  previewData,
  saving,
  side,
  onUpdateField,
  styles,
}) {
  return (
    <div style={styles.previewForm}>
      {fields.length === 0 ? (
        <p style={styles.fieldHint}>
          No editable text, image, or barcode elements were found in this SVG.
        </p>
      ) : (
        fields.map((field) => {
          const value = previewData[field.keyName]?.value ?? "";
          return (
            <div key={field.keyName} style={styles.fieldRow}>
              <label
                style={styles.fieldLabel}
                htmlFor={`preview-${side}-${field.keyName}`}
              >
                {field.keyName}
              </label>
              {field.fieldType === "text" ? (
                <input
                  id={`preview-${side}-${field.keyName}`}
                  disabled={saving}
                  type="text"
                  value={String(value)}
                  onChange={(event) =>
                    onUpdateField(field.keyName, { value: event.target.value })
                  }
                  style={styles.fieldInput}
                />
              ) : field.fieldType === "image" ? (
                <div style={styles.imageField}>
                  <input
                    id={`preview-${side}-${field.keyName}`}
                    disabled={saving}
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () =>
                        onUpdateField(field.keyName, {
                          value: String(reader.result || ""),
                        });
                      reader.onerror = () =>
                        toast.error("Unable to read the selected image.");
                      reader.readAsDataURL(file);
                    }}
                    style={styles.fileInput}
                  />
                  {value ? (
                    <button
                      type="button"
                      className="btn"
                      disabled={saving}
                      onClick={() => onUpdateField(field.keyName, { value: "" })}
                    >
                      Clear selection
                    </button>
                  ) : null}
                </div>
              ) : (
                <div style={styles.barcodeFields}>
                  <input
                    id={`preview-${side}-${field.keyName}`}
                    disabled={saving}
                    type="text"
                    value={String(value)}
                    placeholder="Barcode value"
                    onChange={(event) =>
                      onUpdateField(field.keyName, { value: event.target.value })
                    }
                    style={styles.fieldInput}
                  />
                  <select
                    disabled={saving}
                    aria-label={`${field.keyName} barcode format`}
                    value={previewData[field.keyName]?.barcodeFormat || "CODE_128A"}
                    onChange={(event) =>
                      onUpdateField(field.keyName, {
                        barcodeFormat: event.target.value,
                      })
                    }
                    style={styles.fieldInput}
                  >
                    {BARCODE_FORMATS.map((format) => (
                      <option key={format} value={format}>
                        {format}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

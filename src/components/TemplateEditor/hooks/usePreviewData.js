import { useMemo } from "react";

/**
 * Builds the editable preview-data schema from the active SVG and keeps the
 * user-supplied preview JSON synchronized with those fields.
 *
 * Preview rendering and JSON validation intentionally remain in TemplateEditor.
 */
export default function usePreviewData({ currentSvg, previewJson, setPreviewJson }) {
  // Build editable fields directly from the selected side's SVG.
  const svgFieldSchema = useMemo(() => {
    if (!currentSvg.trim()) return [];
    try {
      const doc = new DOMParser().parseFromString(currentSvg, "image/svg+xml");
      if (
        doc.querySelector("parsererror") ||
        doc.documentElement?.nodeName.toLowerCase() !== "svg"
      )
        return [];

      const fields = [];
      const seen = new Set();
      doc.querySelectorAll("[id]").forEach((element) => {
        const keyName = element.getAttribute("id") || "";
        if (!keyName || seen.has(keyName)) return;

        const tag = element.localName?.toLowerCase();
        let fieldType = "";
        if (tag === "text") fieldType = "text";
        if (tag === "image")
          fieldType =
            element.getAttribute("data-editor-type")?.toLowerCase() ===
            "barcode"
              ? "barcode"
              : "image";
        if (!fieldType) return;

        seen.add(keyName);
        fields.push({
          keyName,
          fieldType,
          defaultValue:
            fieldType === "text" ? (element.textContent || "").trim() : "",
          // Prefer the format authored on the SVG; support older templates too.
          barcodeFormat:
            fieldType === "barcode"
              ? element.getAttribute("data-barcode-format")?.trim() ||
                "CODE_128A"
              : undefined,
        });
      });
      return fields;
    } catch {
      return [];
    }
  }, [currentSvg]);

  const previewData = useMemo(() => {
    let supplied = {};
    if (previewJson.trim()) {
      try {
        const parsed = JSON.parse(previewJson);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
          supplied = parsed;
      } catch {
        // Preview validation in TemplateEditor reports malformed raw JSON.
      }
    }

    const result = {};
    svgFieldSchema.forEach(
      ({ keyName, fieldType, defaultValue, barcodeFormat }) => {
        const existing = supplied[keyName];
        result[keyName] = {
          keyName,
          fieldType,
          value:
            existing && Object.prototype.hasOwnProperty.call(existing, "value")
              ? existing.value
              : defaultValue,
          ...(fieldType === "barcode"
            ? { barcodeFormat: existing?.barcodeFormat || barcodeFormat }
            : {}),
        };
      },
    );

    // Preserve advanced/custom fields such as __icons and __privilegeLabel.
    Object.entries(supplied).forEach(([key, value]) => {
      if (!Object.prototype.hasOwnProperty.call(result, key))
        result[key] = value;
    });
    return result;
  }, [previewJson, svgFieldSchema]);

  const updatePreviewField = (keyName, patch) => {
    const next = {
      ...previewData,
      [keyName]: { ...previewData[keyName], ...patch },
    };
    setPreviewJson(JSON.stringify(next, null, 2));
  };

  return { svgFieldSchema, previewData, updatePreviewField };
}

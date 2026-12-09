import { useMemo } from "react";
import {
  getParsedData,
  updateSvgIcons,
  updateSvgTextContent,
} from "../../../utils/svgDataBinding";

/**
 * Generates the rendered SVG preview from the active SVG and preview data.
 * JSON/field validation and optional icon/privilege-label handling are kept
 * together here so TemplateEditor only needs to consume { src, error }.
 */
export default function useSvgPreview({
  currentSvg,
  previewJson,
  previewEditorView,
  previewData,
}) {
  return useMemo(() => {
    if (!currentSvg.trim()) {
      return { src: "", error: "" };
    }

    let data;

    try {
      if (previewEditorView === "json" && previewJson.trim()) {
        data = JSON.parse(previewJson);
        if (!data || typeof data !== "object" || Array.isArray(data))
          throw new Error("Preview data must be a JSON object.");
      } else {
        data = previewData;
      }

      for (const [key, field] of Object.entries(data)) {
        if (!field || typeof field !== "object" || Array.isArray(field)) {
          throw new Error(`Field "${key}" must be an object.`);
        }

        if (typeof field.keyName !== "string" || !field.keyName.trim()) {
          throw new Error(`Field "${key}" requires a keyName.`);
        }

        if (typeof field.fieldType !== "string" || !field.fieldType.trim()) {
          throw new Error(`Field "${key}" requires a fieldType.`);
        }

        if (!Object.prototype.hasOwnProperty.call(field, "value")) {
          throw new Error(`Field "${key}" requires a value property.`);
        }
      }
    } catch (e) {
      return {
        src: "",
        error:
          e.message.startsWith("Field ") ||
          e.message === "Preview data must be a JSON object."
            ? e.message
            : `Invalid JSON: ${e.message}`,
      };
    }

    try {
      // Always start with the original SVG for the currently selected side.
      let svg = currentSvg;

      const parsed = getParsedData({
        svgText: svg,
        data,
        idMappings: [],
        isBarcodeEnable: true,
      });

      svg = parsed.svgText;

      // Only regenerate icons when icon data is explicitly supplied.
      // Otherwise existing template icons are preserved.
      if (Array.isArray(data?.__icons?.value)) {
        const result = updateSvgIcons({
          svgText: svg,
          containerId: "privilege-icons",
          icons: data.__icons.value,
          options: {
            iconWidth: 35,
            iconHeight: 50,
            gap: 0,
            direction: "column",
          },
        });

        svg = result.svgText;
      }

      // Update the optional privilege label only when supplied.
      if (typeof data.__privilegeLabel === "string") {
        const result = updateSvgTextContent({
          svgText: svg,
          containerId: "privilege",
          prvlLable: data.__privilegeLabel,
        });

        svg = result.svgText;
      }

      return {
        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        error: "",
      };
    } catch (e) {
      return {
        src: "",
        error: e.message || "Unable to generate preview.",
      };
    }
  }, [currentSvg, previewJson, previewEditorView, previewData]);
}

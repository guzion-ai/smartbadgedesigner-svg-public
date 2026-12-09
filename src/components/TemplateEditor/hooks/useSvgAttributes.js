import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

const SVG_ATTRIBUTE_EDITOR_CONFIG = {
  categoryAttribute: "data-editor-element-datacategory",
  defaultCategory: "Card",
  categoryOrder: ["Identity", "Card"],
  showDataCategoryFilter: true,
  defaultCategoryFilter: ["All"],
  showAttributeFilter: true,
  defaultAttributeFilter: ["Show all attributes"],
};

const attributeConfig = {
  text: [
    "fill",
    "stroke",
    "stroke-width",
    "font-family",
    "font-size",
    "font-weight",
    "text-anchor",
  ],
  image: ["width", "height", "x", "y", "preserveAspectRatio"],
  barcode: [
    "data-barcode-format",
    "width",
    "height",
    "x",
    "y",
    "preserveAspectRatio",
  ],
  other: ["fill", "stroke", "stroke-width", "opacity"],
  all: ["fill", "stroke", "stroke-width"],
};

const attributeGroups = [
  "HTML built-in attributes",
  "Editor attributes",
  "Show all attributes",
];

const isEditorAttribute = (name) =>
  name.startsWith("data-editor-") ||
  name === "data-barcode-format" ||
  name === "data-editor-type";

export default function useSvgAttributes({
  currentSvg,
  setCurrentSvg,
  side,
  appliedSvg,
  setAppliedSvg,
  previewData,
  setPreviewJson,
}) {
  const [selectedAttributeId, setSelectedAttributeId] = useState("");
  const [categoryFilter, setCategoryFilter] = useState(
    SVG_ATTRIBUTE_EDITOR_CONFIG.defaultCategoryFilter,
  );
  const [attributeFilter, setAttributeFilter] = useState(
    SVG_ATTRIBUTE_EDITOR_CONFIG.defaultAttributeFilter,
  );

  const svgAttributeElements = useMemo(() => {
    if (!currentSvg.trim()) return [];
    try {
      const doc = new DOMParser().parseFromString(currentSvg, "image/svg+xml");
      if (
        doc.querySelector("parsererror") ||
        doc.documentElement?.nodeName.toLowerCase() !== "svg"
      )
        return [];
      const categoryAttribute = SVG_ATTRIBUTE_EDITOR_CONFIG.categoryAttribute;
      const elements = Array.from(doc.querySelectorAll("[id]"))
        .map((element) => {
          const id = element.getAttribute("id");
          const tag = element.localName.toLowerCase();
          const category =
            element.getAttribute(categoryAttribute)?.trim() ||
            SVG_ATTRIBUTE_EDITOR_CONFIG.defaultCategory;
          return {
            id,
            tag,
            category,
            editable: category === "Identity",
            type:
              tag === "image" &&
              element.getAttribute("data-editor-type")?.toLowerCase() ===
                "barcode"
                ? "barcode"
                : ["text", "image"].includes(tag)
                  ? tag
                  : "other",
            attributes: Array.from(element.attributes).reduce((acc, attr) => {
              acc[attr.name] = attr.value;
              return acc;
            }, {}),
          };
        })
        .filter((element) => element.id);
      const order = SVG_ATTRIBUTE_EDITOR_CONFIG.categoryOrder;
      return elements.sort((a, b) => {
        const aIndex = order.indexOf(a.category);
        const bIndex = order.indexOf(b.category);
        const normalizedA = aIndex < 0 ? order.length : aIndex;
        const normalizedB = bIndex < 0 ? order.length : bIndex;
        return normalizedA - normalizedB || a.id.localeCompare(b.id);
      });
    } catch {
      return [];
    }
  }, [currentSvg]);

  const availableCategories = useMemo(
    () => [...new Set(svgAttributeElements.map((element) => element.category))],
    [svgAttributeElements],
  );

  const visibleSvgAttributeElements = useMemo(() => {
    if (
      !SVG_ATTRIBUTE_EDITOR_CONFIG.showDataCategoryFilter ||
      categoryFilter.includes("All")
    )
      return svgAttributeElements;
    return svgAttributeElements.filter((element) =>
      categoryFilter.includes(element.category),
    );
  }, [svgAttributeElements, categoryFilter]);

  const selectedAttributeElement =
    visibleSvgAttributeElements.find(
      (element) => element.id === selectedAttributeId,
    ) ||
    visibleSvgAttributeElements[0] ||
    null;

  const configuredAttributes = selectedAttributeElement
    ? [
        ...new Set([
          ...(attributeConfig[selectedAttributeElement.type] || []),
          ...attributeConfig.all,
          SVG_ATTRIBUTE_EDITOR_CONFIG.categoryAttribute,
        ]),
      ]
    : [];

  const allowedAttributes = useMemo(() => {
    if (!selectedAttributeElement) return [];
    const names = Object.keys(selectedAttributeElement.attributes);
    if (!SVG_ATTRIBUTE_EDITOR_CONFIG.showAttributeFilter) {
      return [
        ...new Set([
          ...configuredAttributes,
          SVG_ATTRIBUTE_EDITOR_CONFIG.categoryAttribute,
        ]),
      ];
    }
    const selected = new Set(attributeFilter);
    if (selected.has("Show all attributes")) {
      return [
        ...new Set([...names, SVG_ATTRIBUTE_EDITOR_CONFIG.categoryAttribute]),
      ];
    }
    return [
      ...new Set(
        names.filter((name) => {
          if (name === SVG_ATTRIBUTE_EDITOR_CONFIG.categoryAttribute)
            return true;
          return (
            (selected.has("Editor attributes") && isEditorAttribute(name)) ||
            (selected.has("HTML built-in attributes") &&
              !isEditorAttribute(name))
          );
        }),
      ),
    ];
  }, [selectedAttributeElement, configuredAttributes, attributeFilter]);

  useEffect(() => {
    if (
      !visibleSvgAttributeElements.some(
        (element) => element.id === selectedAttributeId,
      )
    ) {
      setSelectedAttributeId(visibleSvgAttributeElements[0]?.id || "");
    }
  }, [visibleSvgAttributeElements, selectedAttributeId]);

  const updateSvgAttribute = (elementId, attributeName, value) => {
    try {
      const doc = new DOMParser().parseFromString(currentSvg, "image/svg+xml");
      if (doc.querySelector("parsererror"))
        throw new Error("Invalid SVG content.");
      const element = doc.getElementById(elementId);
      if (!element) return;
      const nextValue = String(value);
      if (attributeName === "id") {
        const trimmedId = nextValue.trim();
        if (!trimmedId) {
          toast.error("SVG element ID cannot be empty.");
          return;
        }
        const duplicate = Array.from(doc.querySelectorAll("[id]")).some(
          (candidate) =>
            candidate !== element && candidate.getAttribute("id") === trimmedId,
        );
        if (duplicate) {
          toast.error(
            `The SVG already contains an element with ID "${trimmedId}".`,
          );
          return;
        }
        element.setAttribute("id", trimmedId);
        setSelectedAttributeId(trimmedId);
        if (Object.prototype.hasOwnProperty.call(previewData, elementId)) {
          const nextData = { ...previewData };
          const field = { ...nextData[elementId], keyName: trimmedId };
          delete nextData[elementId];
          nextData[trimmedId] = field;
          setPreviewJson(JSON.stringify(nextData, null, 2));
        }
      } else if (
        attributeName === SVG_ATTRIBUTE_EDITOR_CONFIG.categoryAttribute
      ) {
        if (nextValue === "") element.removeAttribute(attributeName);
        else element.setAttribute(attributeName, nextValue);
      } else if (nextValue === "" && !["id"].includes(attributeName)) {
        element.removeAttribute(attributeName);
      } else {
        element.setAttribute(attributeName, nextValue);
      }
      setCurrentSvg(new XMLSerializer().serializeToString(doc));
      if (attributeName === "data-barcode-format") {
        const supplied = previewData[elementId] || {
          keyName: elementId,
          fieldType: "barcode",
          value: "",
        };
        setPreviewJson(
          JSON.stringify(
            {
              ...previewData,
              [elementId]: { ...supplied, barcodeFormat: nextValue },
            },
            null,
            2,
          ),
        );
      }
    } catch (e) {
      toast.error(e.message || "Unable to update SVG attribute.");
    }
  };

  const hasUnappliedAttributeChanges = currentSvg !== (appliedSvg[side] || "");
  const applyAttributeChanges = () => {
    setAppliedSvg((previous) => ({ ...previous, [side]: currentSvg }));
    toast.success("Template attribute changes applied to the working SVG.");
  };
  const discardAttributeChanges = () => {
    setCurrentSvg(appliedSvg[side] || "");
    toast.info("Unapplied attribute changes discarded.");
  };

  return {
    config: SVG_ATTRIBUTE_EDITOR_CONFIG,
    selectedAttributeId,
    setSelectedAttributeId,
    categoryFilter,
    setCategoryFilter,
    attributeFilter,
    setAttributeFilter,
    svgAttributeElements,
    availableCategories,
    visibleSvgAttributeElements,
    selectedAttributeElement,
    attributeGroups,
    allowedAttributes,
    updateSvgAttribute,
    hasUnappliedAttributeChanges,
    applyAttributeChanges,
    discardAttributeChanges,
  };
}

import { appConfig, resolveAssetUrl } from "../config/appConfig";
import { generateBarcodeCanvas } from "./barcodeUtils";

const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";

const parseSvg = (svgText) => {
  if (typeof svgText !== "string" || !svgText.trim()) {
    throw new Error("SVG content is empty.");
  }

  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");

  if (
    doc.documentElement?.nodeName.toLowerCase() !== "svg" ||
    doc.querySelector("parsererror")
  ) {
    throw new Error("Invalid SVG content.");
  }

  return doc;
};

const serializeSvg = (doc) => new XMLSerializer().serializeToString(doc);

const getFieldValue = (field) => {
  if (!field || typeof field !== "object") return undefined;
  return field.value;
};

const getMappingElementId = (mapping) =>
  mapping?.elementId || mapping?.svgId || mapping?.id || mapping?.keyName;

const setImageHref = (element, value) => {
  // Keep modern href and legacy xlink:href in sync if both exist.
  element.setAttribute("href", value);

  if (element.hasAttributeNS(XLINK_NS, "href")) {
    element.setAttributeNS(XLINK_NS, "xlink:href", value);
  } else if (element.hasAttribute("xlink:href")) {
    element.setAttribute("xlink:href", value);
  }
};

const normalizeImageValue = (value) => {
  if (typeof value !== "string") return "";

  const imageValue = value.trim();
  if (!imageValue) return "";

  // Existing data URLs and URL/path values should not be treated as raw Base64.
  if (/^(data:image\/|https?:\/\/|blob:|\/|\.\/|\.\.\/)/i.test(imageValue)) {
    return resolveAssetUrl(imageValue);
  }

  // Backward compatibility for raw Base64 image content.
  return `data:image/png;base64,${imageValue}`;
};

/**
 * Populate SVG elements from structured badge/card/user data.
 *
 * Data example:
 * {
 *   FIRSTNAME: { keyName: 'FIRSTNAME', fieldType: 'text', value: 'Cheyenne' },
 *   PHOTO: { keyName: 'PHOTO', fieldType: 'image', value: 'data:image/jpeg;base64,...' },
 *   BARCODE: {
 *     keyName: 'BARCODE',
 *     fieldType: 'barcode',
 *     barcodeFormat: 'CODE_128A',
 *     value: 'UID007204'
 *   }
 * }
 *
 * Mapping example:
 * [{ keyName: 'FIRSTNAME', elementId: 'FIRSTNAME' }]
 *
 * If idMappings is empty, field.keyName is used as the SVG id.
 */
export const getParsedData = ({
  svgText,
  data = {},
  idMappings = [],
  isBarcodeEnable = true,
} = {}) => {
  if (!svgText) {
    return { isSvgSet: false, svgText };
  }

  const doc = parseSvg(svgText);
  let isSvgSet = false;

  const fields = Object.values(data).filter(
    (field) =>
      field &&
      typeof field === "object" &&
      typeof field.keyName === "string" &&
      field.keyName.trim(),
  );

  const mappings = Array.isArray(idMappings)
    ? idMappings.filter(
        (mapping) =>
          mapping &&
          typeof mapping === "object" &&
          typeof mapping.keyName === "string",
      )
    : [];

  const mappingsByKey = new Map(
    mappings.map((mapping) => [mapping.keyName, mapping]),
  );

  fields.forEach((field) => {
    const mapping = mappingsByKey.get(field.keyName);
    const elementId = mapping ? getMappingElementId(mapping) : field.keyName;

    if (!elementId) return;

    const element = doc.getElementById(elementId);
    if (!element) return;

    const rawValue = getFieldValue(field);

    // Empty values preserve the existing placeholder by default.
    if (
      rawValue == null ||
      (typeof rawValue === "string" && rawValue.trim() === "")
    ) {
      if (appConfig.EMPTY_VALUE_BEHAVIOR === "clear") {
        if (field.fieldType === "text") {
          element.textContent = "";
          isSvgSet = true;
        } else if (
          field.fieldType === "image" ||
          appConfig.ENUM_BARCODE.includes(field.fieldType)
        ) {
          element.removeAttribute("href");
          element.removeAttributeNS(XLINK_NS, "href");
          element.removeAttribute("xlink:href");
          isSvgSet = true;
        }
      }
      return;
    }

    const value = String(rawValue);

    if (field.fieldType === "text") {
      element.textContent = value;
      isSvgSet = true;
      return;
    }

    if (field.fieldType === "image") {
      const imageValue = normalizeImageValue(value);
      if (imageValue) {
        setImageHref(element, imageValue);
        isSvgSet = true;
      }
      return;
    }

    if (appConfig.ENUM_BARCODE.includes(field.fieldType)) {
      if (!isBarcodeEnable) return;

      const barcodeUrl = generateBarcodeCanvas({
        value,
        type: field.barcodeFormat || "CODE_128",
      });

      if (barcodeUrl) {
        setImageHref(element, barcodeUrl);
        isSvgSet = true;
      }
    }
  });

  return {
    isSvgSet,
    svgText: isSvgSet ? serializeSvg(doc) : svgText,
  };
};

/**
 * Replace the children of a container (usually a <g>) with icon images.
 * Existing icon IDs are intentionally not preserved.
 */
export const updateSvgIcons = ({
  svgText,
  containerId,
  icons = [],
  options = {},
} = {}) => {
  if (!svgText || !containerId) {
    return { isSvgSet: false, svgText };
  }

  const doc = parseSvg(svgText);
  const container = doc.getElementById(containerId);

  if (!container) {
    return { isSvgSet: false, svgText };
  }

  const {
    iconWidth = 18,
    iconHeight = 18,
    gap = 4,
    direction = "row",
  } = options;

  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }

  icons?.forEach &&
    icons?.forEach((icon, index) => {
      const href = resolveAssetUrl(icon?.iconUrl);
      if (!href) return;

      const image = doc.createElementNS(SVG_NS, "image");
      image.setAttribute(
        "x",
        String(direction === "row" ? index * (iconWidth + gap) : 0),
      );
      image.setAttribute(
        "y",
        String(direction === "column" ? index * (iconHeight + gap) : 0),
      );
      image.setAttribute("width", String(iconWidth));
      image.setAttribute("height", String(iconHeight));
      setImageHref(image, href);
      container.appendChild(image);
    });

  return {
    isSvgSet: true,
    svgText: serializeSvg(doc),
  };
};

/**
 * Update a named element's text, e.g. the privilege label.
 */
export const updateSvgTextContent = ({
  svgText,
  containerId,
  prvlLable = "",
} = {}) => {
  if (!svgText || !containerId) {
    return { isSvgSet: false, svgText };
  }

  const doc = parseSvg(svgText);
  const element = doc.getElementById(containerId);

  if (!element) {
    return { isSvgSet: false, svgText };
  }

  // Preserve the previous behavior of explicitly clearing this label
  // when prvlLable is empty.
  element.textContent = prvlLable == null ? "" : String(prvlLable);

  return {
    isSvgSet: true,
    svgText: serializeSvg(doc),
  };
};

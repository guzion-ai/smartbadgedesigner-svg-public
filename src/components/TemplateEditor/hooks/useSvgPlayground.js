import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  movePoint,
  parsePathData,
  resolvePoints,
  serializePathData,
} from "@/utils/svgPathData";
import { composeTransform, decomposeTransform } from "@/utils/svgTransform";

// The background shape is written into the SVG under this id so the playground
// can find and replace its own output on a later edit instead of appending a
// duplicate every time the user applies.
export const PLAYGROUND_SHAPE_ID = "TEMPLATEBG";

// Slider bounds are sized for the 208x343 badge this app designs for, so the
// handles stay useful instead of spanning a generic 0-1000 range.
//
// Each entry maps a slider to the real SVG attribute it writes. Keeping the
// attribute name here (rather than a private key) means the panel edits the
// document directly and works for any element that carries that attribute.
const GEOMETRY = {
  x: { attr: "x", label: "x", min: -200, max: 600, step: 0.5 },
  y: { attr: "y", label: "y", min: -200, max: 600, step: 0.5 },
  width: { attr: "width", label: "Width", min: 0, max: 600, step: 1 },
  height: { attr: "height", label: "Height", min: 0, max: 600, step: 1 },
  rx: { attr: "rx", label: "Corner radius", min: 0, max: 100, step: 1 },
  cx: { attr: "cx", label: "Center x", min: -200, max: 600, step: 0.5 },
  cy: { attr: "cy", label: "Center y", min: -200, max: 600, step: 0.5 },
  r: { attr: "r", label: "Radius", min: 0, max: 300, step: 0.5 },
  x1: { attr: "x1", label: "x1", min: -200, max: 600, step: 0.5 },
  y1: { attr: "y1", label: "y1", min: -200, max: 600, step: 0.5 },
  x2: { attr: "x2", label: "x2", min: -200, max: 600, step: 0.5 },
  y2: { attr: "y2", label: "y2", min: -200, max: 600, step: 0.5 },
  fontSize: {
    attr: "font-size",
    label: "Font size",
    min: 1,
    max: 120,
    step: 1,
  },
};

const PAINT = {
  strokeWidth: {
    attr: "stroke-width",
    label: "Stroke width",
    min: 0,
    max: 20,
    step: 0.1,
  },
  dash: {
    attr: "stroke-dasharray",
    label: "Dash",
    min: 0,
    max: 40,
    step: 1,
  },
  opacity: { attr: "opacity", label: "Opacity", min: 0, max: 1, step: 0.05 },
};

// Attributes whose value is geometry text rather than a number. These get a
// text field instead of a slider: a path's `d` is the only place its shape
// lives, so without this the outline cannot be edited at all.
const TEXT_ATTRS = {
  d: { attr: "d", label: "Path data (d)", rows: 3, mono: true },
  points: { attr: "points", label: "Points", rows: 2, mono: true },
  transform: { attr: "transform", label: "Transform", rows: 1, mono: true },
};

// Which controls make sense for each element type. A <path> has no x/y/width,
// so offering them would produce attributes the renderer ignores - its shape
// is edited through `d` instead.
const CONTROLS_BY_TAG = {
  rect: ["x", "y", "width", "height", "rx", "strokeWidth", "dash", "opacity"],
  image: ["x", "y", "width", "height", "opacity"],
  text: ["x", "y", "fontSize", "strokeWidth", "opacity"],
  circle: ["cx", "cy", "r", "strokeWidth", "dash", "opacity"],
  ellipse: ["cx", "cy", "rx", "strokeWidth", "dash", "opacity"],
  line: ["x1", "y1", "x2", "y2", "strokeWidth", "dash", "opacity"],
  path: ["strokeWidth", "dash", "opacity"],
  polygon: ["strokeWidth", "dash", "opacity"],
  polyline: ["strokeWidth", "dash", "opacity"],
  g: ["opacity"],
};

// Typography controls for <text>, mirroring the toolbar SVGEdit shows: the
// attributes a badge designer actually reaches for.
export const TEXT_TOGGLES = [
  { key: "bold", attr: "font-weight", on: "bold", off: "normal", label: "B" },
  {
    key: "italic",
    attr: "font-style",
    on: "italic",
    off: "normal",
    label: "I",
  },
  {
    key: "underline",
    attr: "text-decoration",
    on: "underline",
    off: "",
    label: "U",
  },
  {
    key: "lineThrough",
    attr: "text-decoration",
    on: "line-through",
    off: "",
    label: "S",
  },
];

export const TEXT_ANCHORS = [
  { value: "start", label: "Left" },
  { value: "middle", label: "Center" },
  { value: "end", label: "Right" },
];

export const TEXT_SPACING = [
  {
    key: "letterSpacing",
    attr: "letter-spacing",
    label: "Letter spacing",
    min: -10,
    max: 30,
    step: 0.5,
    fallback: 0,
  },
  {
    key: "wordSpacing",
    attr: "word-spacing",
    label: "Word spacing",
    min: -10,
    max: 40,
    step: 0.5,
    fallback: 0,
  },
];

// Text-valued controls per type, shown below the sliders.
const TEXT_CONTROLS_BY_TAG = {
  path: ["d", "transform"],
  polygon: ["points", "transform"],
  polyline: ["points", "transform"],
  rect: ["transform"],
  image: ["transform"],
  text: ["transform"],
  circle: ["transform"],
  ellipse: ["transform"],
  line: ["transform"],
  g: ["transform"],
};

// Elements worth listing in the panel. Structural wrappers and metadata are
// excluded so the list stays a list of things you can actually restyle.
const SELECTABLE_TAGS = Object.keys(CONTROLS_BY_TAG);

const round = (value) => Math.round(Number(value) * 100) / 100;

const controlsForTag = (tag) =>
  (CONTROLS_BY_TAG[tag] || ["opacity"]).map((key) => ({
    key,
    ...(GEOMETRY[key] || PAINT[key]),
  }));

const textControlsForTag = (tag) =>
  (TEXT_CONTROLS_BY_TAG[tag] || []).map((key) => ({
    key,
    ...TEXT_ATTRS[key],
  }));

// Reads width/height/viewBox off the working SVG so the playground preview is
// framed exactly like the badge instead of guessing a canvas size.
const readCanvas = (svg) => {
  const fallback = { width: 208, height: 343 };

  if (typeof window === "undefined" || typeof svg !== "string" || !svg.trim()) {
    return fallback;
  }

  try {
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    if (doc.querySelector("parsererror")) return fallback;

    const root = doc.documentElement;
    const viewBox = root.getAttribute("viewBox");

    if (viewBox) {
      const parts = viewBox
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (parts.length === 4 && parts.every((part) => Number.isFinite(part))) {
        return { width: parts[2], height: parts[3] };
      }
    }

    const width = Number.parseFloat(root.getAttribute("width"));
    const height = Number.parseFloat(root.getAttribute("height"));

    return {
      width: Number.isFinite(width) ? width : fallback.width,
      height: Number.isFinite(height) ? height : fallback.height,
    };
  } catch {
    return fallback;
  }
};

// Walks the document and lists every editable element, grouped under the
// layer (<g> with a <title>) it belongs to, so the panel mirrors the layer
// structure SVGEdit shows rather than presenting one flat list.
//
// Elements without an id get a generated path reference, so unnamed shapes are
// still addressable without mutating the user's document just to select them.
const collectElements = (svg) => {
  if (typeof window === "undefined" || typeof svg !== "string" || !svg.trim()) {
    return [];
  }

  let doc;
  try {
    doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  } catch {
    return [];
  }
  if (!doc || doc.querySelector("parsererror")) return [];

  const out = [];

  // Unnamed elements are addressed by their ordinal among same-tag elements in
  // document order, which stays stable across re-serialization.
  const counters = {};

  const walk = (parent, layer) => {
    for (const element of Array.from(parent.children)) {
      const tag = element.tagName.toLowerCase();
      if (tag === "title" || tag === "desc" || tag === "defs") continue;

      const isLayer =
        tag === "g" &&
        Boolean(element.querySelector(":scope > title")?.textContent?.trim());

      if (!isLayer && SELECTABLE_TAGS.includes(tag)) {
        counters[tag] = (counters[tag] || 0) + 1;
        const id = element.getAttribute("id") || "";

        // A short, human label: the id when present, else the tag plus a hint
        // of its content so two unnamed texts are still tellable apart.
        const text = (element.textContent || "").trim().slice(0, 18);
        const label = id || (tag === "text" && text ? `text "${text}"` : tag);

        out.push({
          ref: id ? `#${id}` : `${tag}:${counters[tag]}`,
          id,
          tag,
          label,
          layer,
          controls: controlsForTag(tag),
          textControls: textControlsForTag(tag),
        });
      }

      if (tag === "g") {
        // A <g> with a <title> is a layer in SVGEdit's model: use its name as
        // the heading for everything inside it.
        const name = element
          .querySelector(":scope > title")
          ?.textContent?.trim();
        walk(element, name || layer);
      }
    }
  };

  walk(doc.documentElement, "Document");

  return out;
};

// Resolves a ref produced by collectElements against a root <svg> element.
// Takes the root rather than a Document so it works for both a parsed document
// and a live node mounted in the page for measurement.
const findInRoot = (root, ref) => {
  if (!ref || !root) return null;

  if (ref.startsWith("#")) {
    const id = ref.slice(1);
    return root.querySelector(`[id="${CSS.escape(id)}"]`);
  }

  const [tag, nth] = ref.split(":");
  const index = Number(nth);
  if (!tag || !Number.isFinite(index)) return null;

  // Mirrors collectElements' traversal so the Nth element here is the same one
  // the panel listed.
  let seen = 0;
  let found = null;

  const walk = (parent) => {
    for (const element of Array.from(parent.children)) {
      if (found) return;

      const name = element.tagName.toLowerCase();
      if (name === "title" || name === "desc" || name === "defs") continue;

      const isLayer =
        name === "g" &&
        Boolean(element.querySelector(":scope > title")?.textContent?.trim());

      if (!isLayer && name === tag) {
        seen += 1;
        if (seen === index) {
          found = element;
          return;
        }
      }

      if (name === "g") walk(element);
    }
  };

  walk(root);
  return found;
};

// Convenience wrapper for the common case of searching a parsed document.
const findByRef = (doc, ref) => findInRoot(doc?.documentElement, ref);

// Reads the current value of one control off an element, falling back to the
// attribute's SVG default so a slider never jumps from an empty attribute.
const readControlValue = (element, control) => {
  if (control.key === "dash") {
    const parsed = Number.parseFloat(element.getAttribute("stroke-dasharray"));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  if (control.key === "opacity") {
    const parsed = Number.parseFloat(element.getAttribute("opacity"));
    return Number.isFinite(parsed) ? parsed : 1;
  }

  const parsed = Number.parseFloat(element.getAttribute(control.attr));
  if (Number.isFinite(parsed)) return parsed;

  return control.key === "strokeWidth" || control.key === "rx" ? 0 : 0;
};

export default function useSvgPlayground({
  currentSvg,
  setCurrentSvg,
  open,
  side,
}) {
  // The full SVG document shown in the code box. This is the working copy the
  // playground edits: controls rewrite the selected element inside it, and the
  // user can hand-edit any other part of the document directly.
  const [source, setSource] = useState("");

  // Set when the user types in the code box, so the status line can say whose
  // edits are currently on screen.
  const [sourceEdited, setSourceEdited] = useState(false);

  // Ref of the element the control panel is driving.
  const [selectedRef, setSelectedRef] = useState("");

  // The document the playground opened with, so Reset can restore it.
  const baselineRef = useRef("");

  // Derived from the saved side only, never from the editable `source`: the
  // box feeds `source`, so keying the canvas off it would make every keystroke
  // churn loadFromTemplate's identity.
  const canvas = useMemo(() => readCanvas(currentSvg), [currentSvg]);

  // Every editable element in the document, grouped by layer.
  const elements = useMemo(() => collectElements(source), [source]);

  const selected = useMemo(
    () => elements.find((element) => element.ref === selectedRef) || null,
    [elements, selectedRef],
  );

  // Current attribute values of the selected element, read straight from the
  // document so the sliders always reflect what is actually in the source -
  // including hand-edits typed into the code box.
  const values = useMemo(() => {
    if (!selected || !source.trim()) return {};

    try {
      const doc = new DOMParser().parseFromString(source, "image/svg+xml");
      if (doc.querySelector("parsererror")) return {};

      const element = findByRef(doc, selected.ref);
      if (!element) return {};

      const next = {};
      selected.controls.forEach((control) => {
        next[control.key] = readControlValue(element, control);
      });

      selected.textControls.forEach((control) => {
        next[control.key] = element.getAttribute(control.attr) || "";
      });

      next.fill = element.getAttribute("fill") || "";
      next.stroke = element.getAttribute("stroke") || "";

      if (selected.tag === "image") {
        next.href =
          element.getAttribute("href") ||
          element.getAttributeNS("http://www.w3.org/1999/xlink", "href") ||
          "";
      }

      if (selected.tag === "text") {
        next.textContent = element.textContent || "";

        // Typography, read as the raw attribute so a toggle can tell "set to
        // normal" from "never set".
        next.fontFamily = element.getAttribute("font-family") || "";
        next.textAnchor = element.getAttribute("text-anchor") || "start";
        next.fontWeight = element.getAttribute("font-weight") || "";
        next.fontStyle = element.getAttribute("font-style") || "";
        next.textDecoration = element.getAttribute("text-decoration") || "";

        TEXT_SPACING.forEach((control) => {
          const parsed = Number.parseFloat(element.getAttribute(control.attr));
          next[control.key] = Number.isFinite(parsed)
            ? parsed
            : control.fallback;
        });
      }

      return next;
    } catch {
      return {};
    }
  }, [selected, source]);

  // Writes one attribute onto the selected element, leaving the rest of the
  // document untouched. An empty value removes the attribute rather than
  // writing an empty string the renderer would have to interpret.
  const updateAttribute = useCallback(
    (name, value) => {
      if (!selected) return;

      try {
        const doc = new DOMParser().parseFromString(source, "image/svg+xml");
        if (doc.querySelector("parsererror")) return;

        const element = findByRef(doc, selected.ref);
        if (!element) return;

        if (value === "" || value === null || value === undefined) {
          element.removeAttribute(name);
        } else {
          element.setAttribute(name, value);
        }

        setSource(new XMLSerializer().serializeToString(doc));
        setSourceEdited(false);
      } catch {
        // An unparseable document cannot be updated; the preview already
        // surfaces the error, so the control is a no-op until it is fixed.
      }
    },
    [selected, source],
  );

  // Sets the sample text shown by the selected <text>, so the badge can be
  // judged with realistic content rather than a placeholder.
  //
  // When the element wraps its content in a single <tspan> (as SVGEdit writes
  // it), the text is written inside that tspan so its styling and position
  // survive; otherwise the element's own text node is replaced.
  const updateTextContent = useCallback(
    (value) => {
      if (!selected || selected.tag !== "text") return;

      try {
        const doc = new DOMParser().parseFromString(source, "image/svg+xml");
        if (doc.querySelector("parsererror")) return;

        const element = findByRef(doc, selected.ref);
        if (!element) return;

        const tspans = element.getElementsByTagName("tspan");

        if (tspans.length === 1) {
          tspans[0].textContent = value;
        } else {
          element.textContent = value;
        }

        setSource(new XMLSerializer().serializeToString(doc));
        setSourceEdited(false);
      } catch {
        // An unparseable document cannot be updated; the preview already
        // surfaces the error, so the control is a no-op until it is fixed.
      }
    },
    [selected, source],
  );

  // Renames the selected element's id. Ids address elements elsewhere in the
  // app (preview data keys, barcode lookups), so a blank or duplicate id is
  // refused rather than written and left to break those lookups.
  const updateElementId = useCallback(
    (value) => {
      if (!selected) return;

      const nextId = value.trim();

      try {
        const doc = new DOMParser().parseFromString(source, "image/svg+xml");
        if (doc.querySelector("parsererror")) return;

        const element = findByRef(doc, selected.ref);
        if (!element) return;

        if (!nextId) {
          // Without an id the element is only addressable by ordinal, which
          // this control cannot recompute mid-edit; keeping the id avoids
          // silently dropping the selection.
          toast.error("An element id cannot be empty.");
          return;
        } else {
          const clash = Array.from(doc.querySelectorAll("[id]")).some(
            (candidate) =>
              candidate !== element && candidate.getAttribute("id") === nextId,
          );
          if (clash) {
            toast.error(`An element with id "${nextId}" already exists.`);
            return;
          }
          element.setAttribute("id", nextId);
        }

        setSource(new XMLSerializer().serializeToString(doc));
        setSourceEdited(false);

        // The ref is derived from the id, so follow the element to its new one
        // rather than losing the selection.
        setSelectedRef(`#${nextId}`);
      } catch {
        // An unparseable document cannot be updated; the preview already
        // surfaces the error, so the control is a no-op until it is fixed.
      }
    },
    [selected, source],
  );

  // --- Transform ----------------------------------------------------------
  //
  // The raw attribute is often an unreadable chain of matrices. Decomposing it
  // into translate / rotate / scale / skew gives sliders to drive; null means
  // the attribute uses something this cannot represent, so the UI leaves it to
  // the text field rather than rewriting what it misread.
  // The selected element's box, recomputed whenever the document or the
  // selection changes so the drag target tracks edits made elsewhere.
  const [moveBox, setMoveBox] = useState(null);

  const transformParts = useMemo(
    () => (selected ? decomposeTransform(values.transform ?? "") : null),
    [selected, values.transform],
  );

  const updateTransformPart = useCallback(
    (key, value) => {
      if (!transformParts) return;

      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return;

      updateAttribute(
        "transform",
        composeTransform({ ...transformParts, [key]: parsed }),
      );
    },
    [transformParts, updateAttribute],
  );

  // --- Dragging any element ----------------------------------------------
  //
  // Elements position themselves differently: a rect/image/text by x/y, a
  // circle by cx/cy, a line by both endpoints, and a path or group only
  // through its transform. One descriptor per element says which attributes a
  // drag should move, so the preview can offer a handle for every element
  // rather than only for paths.
  const dragPlan = useMemo(() => {
    if (!selected) return null;

    switch (selected.tag) {
      case "rect":
      case "image":
      case "text":
        return { kind: "xy", pairs: [["x", "y"]] };
      case "circle":
        return { kind: "xy", pairs: [["cx", "cy"]] };
      case "ellipse":
        return { kind: "xy", pairs: [["cx", "cy"]] };
      case "line":
        return {
          kind: "xy",
          pairs: [
            ["x1", "y1"],
            ["x2", "y2"],
          ],
        };
      default:
        // path, polygon, polyline, g: no positional attributes of their own,
        // so they move by an added translate on their transform.
        return { kind: "translate" };
    }
  }, [selected]);

  // Measures the selected element's on-screen box in user space. Attributes
  // alone cannot say where a transformed element lands, so the document is
  // mounted off-screen and measured, the same way the selection outline is.
  const measureSelected = useCallback(() => {
    if (!selected || typeof window === "undefined") return null;

    let host = null;
    try {
      const doc = new DOMParser().parseFromString(source, "image/svg+xml");
      if (doc.querySelector("parsererror")) return null;

      host = document.createElement("div");
      host.setAttribute(
        "style",
        "position:absolute;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;",
      );
      host.appendChild(document.importNode(doc.documentElement, true));
      document.body.appendChild(host);

      const live = host.firstElementChild;
      const target = findInRoot(live, selected.ref);
      if (!target?.getBBox) return null;

      const box = target.getBBox();
      const ctm = target.getCTM?.();
      const rootCtm = live.getCTM?.();

      let { x, y, width, height } = box;

      if (ctm && rootCtm) {
        const relative = rootCtm.inverse().multiply(ctm);
        const corners = [
          [box.x, box.y],
          [box.x + box.width, box.y],
          [box.x, box.y + box.height],
          [box.x + box.width, box.y + box.height],
        ].map(([px, py]) => {
          const point = live.createSVGPoint();
          point.x = px;
          point.y = py;
          return point.matrixTransform(relative);
        });

        const xs = corners.map((p) => p.x);
        const ys = corners.map((p) => p.y);
        x = Math.min(...xs);
        y = Math.min(...ys);
        width = Math.max(...xs) - x;
        height = Math.max(...ys) - y;
      }

      return { x, y, width, height };
    } catch {
      return null;
    } finally {
      if (host?.parentNode) host.parentNode.removeChild(host);
    }
  }, [selected, source]);

  // Moves the selected element by a user-space delta. Positional attributes
  // are preferred so the markup stays readable; elements that have none get a
  // translate folded into their existing transform.
  const dragSelectedBy = useCallback(
    (dx, dy) => {
      if (!selected || !dragPlan) return;

      try {
        const doc = new DOMParser().parseFromString(source, "image/svg+xml");
        if (doc.querySelector("parsererror")) return;

        const element = findByRef(doc, selected.ref);
        if (!element) return;

        if (dragPlan.kind === "xy") {
          dragPlan.pairs.forEach(([xName, yName]) => {
            const x = Number.parseFloat(element.getAttribute(xName)) || 0;
            const y = Number.parseFloat(element.getAttribute(yName)) || 0;
            element.setAttribute(xName, round(x + dx));
            element.setAttribute(yName, round(y + dy));
          });
        } else {
          // Prepending keeps the translate in the parent's coordinate system,
          // so the element moves exactly as far as the pointer did whatever
          // scaling its own transform applies.
          const existing = element.getAttribute("transform") || "";
          element.setAttribute(
            "transform",
            `translate(${round(dx)},${round(dy)}) ${existing}`.trim(),
          );
        }

        setSource(new XMLSerializer().serializeToString(doc));
        setSourceEdited(false);
      } catch {
        // Unparseable documents are already reported by the preview.
      }
    },
    [selected, dragPlan, source],
  );

  useEffect(() => {
    setMoveBox(selected ? measureSelected() : null);
  }, [selected, measureSelected]);

  // --- Path geometry -----------------------------------------------------
  //
  // The selected path's `d` broken into editable segments, plus the absolute
  // points those segments resolve to. `segments` is null when the data cannot
  // be parsed, which tells the UI to fall back to the raw text field rather
  // than offer controls that would rewrite a path it misread.
  const pathSegments = useMemo(() => {
    if (selected?.tag !== "path") return null;
    return parsePathData(values.d ?? "");
  }, [selected, values.d]);

  const pathPoints = useMemo(
    () => (pathSegments ? resolvePoints(pathSegments) : []),
    [pathSegments],
  );

  // All path edits funnel through here so the `d` attribute is the single
  // source of truth; the segment rows and drag handles are just two views.
  const writeSegments = useCallback(
    (nextSegments) => updateAttribute("d", serializePathData(nextSegments)),
    [updateAttribute],
  );

  const updatePathValue = useCallback(
    (segmentIndex, name, value) => {
      if (!pathSegments) return;

      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return;

      writeSegments(
        pathSegments.map((segment, index) =>
          index === segmentIndex
            ? { ...segment, values: { ...segment.values, [name]: parsed } }
            : segment,
        ),
      );
    },
    [pathSegments, writeSegments],
  );

  const movePathPoint = useCallback(
    (pointIndex, x, y) => {
      if (!pathSegments) return;
      writeSegments(movePoint(pathSegments, pointIndex, x, y));
    },
    [pathSegments, writeSegments],
  );

  const deletePathSegment = useCallback(
    (segmentIndex) => {
      if (!pathSegments || pathSegments.length <= 1) return;
      writeSegments(pathSegments.filter((_, index) => index !== segmentIndex));
    },
    [pathSegments, writeSegments],
  );

  const onSourceChange = useCallback((value) => {
    setSource(value);
    setSourceEdited(true);
  }, []);

  // Reads a picked file and writes it onto the selected <image> as a base64
  // data URI, so the artwork travels with the template instead of depending on
  // a URL that may not resolve wherever the badge is printed.
  //
  // Both `href` and the legacy `xlink:href` are set: SVGEdit and some older
  // renderers still read the xlink form.
  const uploadImage = useCallback(
    (file) => {
      if (!selected || selected.tag !== "image" || !file) return;

      if (!file.type.startsWith("image/")) {
        toast.error("Pick an image file.");
        return;
      }

      // Data URIs inflate by ~33%, and the whole SVG is stored in one column,
      // so a large upload is refused rather than silently bloating the row.
      const MAX_BYTES = 2 * 1024 * 1024;
      if (file.size > MAX_BYTES) {
        toast.error("Image is larger than 2 MB. Use a smaller file.");
        return;
      }

      const reader = new FileReader();

      reader.onerror = () => toast.error("Could not read that file.");

      reader.onload = () => {
        const dataUri = String(reader.result || "");
        if (!dataUri.startsWith("data:image/")) {
          toast.error("Could not read that file as an image.");
          return;
        }

        try {
          const doc = new DOMParser().parseFromString(source, "image/svg+xml");
          if (doc.querySelector("parsererror")) {
            toast.error("The SVG could not be parsed.");
            return;
          }

          const element = findByRef(doc, selected.ref);
          if (!element) {
            toast.error("That element is no longer in the document.");
            return;
          }

          element.setAttribute("href", dataUri);
          element.setAttributeNS(
            "http://www.w3.org/1999/xlink",
            "xlink:href",
            dataUri,
          );

          setSource(new XMLSerializer().serializeToString(doc));
          setSourceEdited(false);
          toast.success(`Image set on ${selected.label}.`);
        } catch (uploadError) {
          toast.error(uploadError.message || "Could not set the image.");
        }
      };

      reader.readAsDataURL(file);
    },
    [selected, source],
  );

  // Restores the document the playground opened with, discarding every control
  // move and hand-edit made since.
  const resetShape = useCallback(() => {
    setSource(baselineRef.current);
    setSourceEdited(false);
  }, []);

  // Restores just the selected element to how it looked when the playground
  // opened, leaving edits to every other element in place. Copies the baseline
  // element's attributes over the current one rather than replacing the node,
  // so the element keeps its position in the document.
  const resetSelected = useCallback(() => {
    if (!selected || !baselineRef.current) return;

    try {
      const doc = new DOMParser().parseFromString(source, "image/svg+xml");
      const base = new DOMParser().parseFromString(
        baselineRef.current,
        "image/svg+xml",
      );
      if (
        doc.querySelector("parsererror") ||
        base.querySelector("parsererror")
      ) {
        toast.error("The SVG could not be parsed.");
        return;
      }

      const element = findByRef(doc, selected.ref);
      const original = findByRef(base, selected.ref);

      if (!element || !original) {
        toast.error("That element is no longer in the document.");
        return;
      }

      Array.from(element.attributes).forEach((attribute) => {
        element.removeAttribute(attribute.name);
      });
      Array.from(original.attributes).forEach((attribute) => {
        element.setAttribute(attribute.name, attribute.value);
      });

      // Restore the children too, so sample text typed into a <text> (or a
      // replaced <tspan>) reverts along with the attributes.
      element.replaceChildren(
        ...Array.from(original.childNodes).map((node) =>
          doc.importNode(node, true),
        ),
      );

      setSource(new XMLSerializer().serializeToString(doc));
      setSourceEdited(false);
      toast.success(`Reset ${selected.label}.`);
    } catch (resetError) {
      toast.error(resetError.message || "Could not reset the element.");
    }
  }, [selected, source]);

  // Validated preview of exactly what is in the code box, so the picture and
  // the source can never disagree. An invalid edit surfaces as an error rather
  // than silently rendering the previous good markup.
  //
  // The selected element is outlined so it can be found on the badge. The box
  // is measured by mounting the document off-screen and calling getBBox(),
  // which is the only way to get real bounds for a <path> or a transformed
  // element - its attributes alone do not describe where it lands.
  const { previewSrc, previewError } = useMemo(() => {
    if (typeof window === "undefined" || !source.trim()) {
      return { previewSrc: "", previewError: "" };
    }

    let doc;
    try {
      doc = new DOMParser().parseFromString(source, "image/svg+xml");
      if (doc.querySelector("parsererror")) {
        return { previewSrc: "", previewError: "Invalid SVG markup." };
      }
    } catch (parseError) {
      return { previewSrc: "", previewError: parseError.message };
    }

    if (selected?.ref) {
      let host = null;
      try {
        host = document.createElement("div");
        host.setAttribute(
          "style",
          "position:absolute;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;",
        );
        host.appendChild(document.importNode(doc.documentElement, true));
        document.body.appendChild(host);

        const live = host.firstElementChild;
        const target = findInRoot(live, selected.ref);

        if (target?.getBBox) {
          const box = target.getBBox();

          if (box.width > 0 || box.height > 0) {
            // Account for any transform between the element and the root, so
            // the outline lands where the shape is actually painted.
            const matrix = target.getCTM?.() || live.getScreenCTM?.();
            const rootMatrix = live.getCTM?.();
            let { x, y, width, height } = box;

            if (matrix && rootMatrix) {
              const relative = rootMatrix.inverse().multiply(matrix);
              const corners = [
                [box.x, box.y],
                [box.x + box.width, box.y],
                [box.x, box.y + box.height],
                [box.x + box.width, box.y + box.height],
              ].map(([px, py]) => {
                const point = live.createSVGPoint();
                point.x = px;
                point.y = py;
                return point.matrixTransform(relative);
              });

              const xs = corners.map((point) => point.x);
              const ys = corners.map((point) => point.y);
              x = Math.min(...xs);
              y = Math.min(...ys);
              width = Math.max(...xs) - x;
              height = Math.max(...ys) - y;
            }

            const outline = doc.createElementNS(
              "http://www.w3.org/2000/svg",
              "rect",
            );
            const pad = 1;
            outline.setAttribute("x", x - pad);
            outline.setAttribute("y", y - pad);
            outline.setAttribute("width", Math.max(width + pad * 2, 2));
            outline.setAttribute("height", Math.max(height + pad * 2, 2));
            outline.setAttribute("fill", "none");
            outline.setAttribute("stroke", "#e4002b");
            outline.setAttribute("stroke-width", "1.5");
            outline.setAttribute("stroke-dasharray", "4 3");
            outline.setAttribute("pointer-events", "none");
            doc.documentElement.appendChild(outline);
          }
        }
      } catch {
        // Measuring is best-effort: a document that cannot be mounted still
        // previews fine, just without the selection outline.
      } finally {
        if (host?.parentNode) host.parentNode.removeChild(host);
      }
    }

    const markup = new XMLSerializer().serializeToString(doc);

    return {
      previewSrc: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`,
      previewError: "",
    };
  }, [source, selected]);

  const copyMarkup = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(source);
      toast.success("SVG copied.");
    } catch {
      toast.error("Could not copy to the clipboard.");
    }
  }, [source]);

  // Writes the edited document back to the working SVG. The code box holds the
  // whole document, so this is a straight replacement rather than a merge.
  //
  // Returns the applied SVG string on success (null otherwise) so the caller
  // can also push it into the live SVGEdit canvas, which owns its own copy of
  // the document and would otherwise keep showing the old content.
  const applyToTemplate = useCallback(() => {
    if (previewError) {
      toast.error("Fix the SVG markup before applying.");
      return null;
    }

    if (!source.trim()) {
      toast.error("There is no SVG to apply.");
      return null;
    }

    setCurrentSvg(source);
    toast.success(`Applied to the ${side} SVG.`);
    return source;
  }, [source, previewError, setCurrentSvg, side]);

  // True while the code box holds edits that have not been applied to the
  // working SVG. Control moves and hand-edits both land in `source` only, so
  // without this a user can edit, hit Save, and persist the pre-edit document.
  const hasPendingChanges = useMemo(() => {
    if (!source.trim()) return false;
    return source !== (typeof currentSvg === "string" ? currentSvg : "");
  }, [source, currentSvg]);

  // The pending document, for callers that must not go through React state.
  //
  // Save needs the edits in the same tick it runs, and `setCurrentSvg` would
  // not have re-rendered by then, so it reads the string from here instead of
  // applying first and hoping state caught up. Returns null when there is
  // nothing pending or the markup is invalid, so Save can refuse rather than
  // persist a document that will not parse.
  const getPendingSvg = useCallback(() => {
    if (!hasPendingChanges) return null;
    if (previewError) return { error: previewError };
    return { svg: source };
  }, [hasPendingChanges, previewError, source]);

  // Loads the side's full SVG into the code box and selects a starting
  // element, so the playground always opens showing the real document.
  //
  // `silent` suppresses the toast when this runs automatically on open.
  const loadFromTemplate = useCallback(
    ({ silent = false } = {}) => {
      // An untouched side has no document yet, so start from a bare canvas
      // sized like the badge rather than leaving the box empty.
      const incoming =
        typeof currentSvg === "string" && currentSvg.trim()
          ? currentSvg
          : `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"></svg>`;

      setSource(incoming);
      setSourceEdited(false);
      baselineRef.current = incoming;

      // Prefer the background, else the first element, so the panel opens with
      // something selected rather than an empty right-hand column.
      const found = collectElements(incoming);
      const background = found.find(
        (element) => element.id === PLAYGROUND_SHAPE_ID,
      );
      setSelectedRef(background?.ref || found[0]?.ref || "");

      if (!silent) toast.success(`Loaded the ${side} SVG.`);
    },
    [currentSvg, canvas.width, canvas.height, side],
  );

  // Load the side's SVG when the playground opens, and again when the user
  // switches Front/Back while it stays open. Keyed on open+side so ordinary
  // edits do not clobber what the user is working on.
  const loadedKeyRef = useRef("");

  useEffect(() => {
    if (!open) {
      loadedKeyRef.current = "";
      return;
    }

    // Load once per side, then again if the saved SVG changes underneath us.
    //
    // The playground can mount before the template has finished loading, so
    // keying on the side alone would leave it showing the placeholder for the
    // rest of the session. Tracking the loaded string instead means a late
    // arrival is picked up, while an Apply is not: Apply writes the same
    // string the playground already holds, so there is nothing new to adopt.
    if (loadedKeyRef.current === `${side} ${currentSvg}`) return;

    loadedKeyRef.current = `${side} ${currentSvg}`;
    loadFromTemplate({ silent: true });
  }, [open, side, currentSvg, loadFromTemplate]);

  return {
    source,
    sourceEdited,
    canvas,
    elements,
    selected,
    selectedRef,
    setSelectedRef,
    values,
    previewSrc,
    previewError,
    transformParts,
    updateTransformPart,
    moveBox,
    dragPlan,
    dragSelectedBy,
    textToggles: TEXT_TOGGLES,
    textAnchors: TEXT_ANCHORS,
    textSpacing: TEXT_SPACING,
    pathSegments,
    pathPoints,
    updatePathValue,
    movePathPoint,
    deletePathSegment,
    updateAttribute,
    updateElementId,
    updateTextContent,
    onSourceChange,
    resetShape,
    resetSelected,
    uploadImage,
    copyMarkup,
    applyToTemplate,
    hasPendingChanges,
    getPendingSvg,
    loadFromTemplate,
  };
}

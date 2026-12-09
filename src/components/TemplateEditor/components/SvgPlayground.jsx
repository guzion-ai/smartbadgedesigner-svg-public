import { useState } from "react";

import SvgControlGroup from "./SvgControlGroup";
import SvgPathEditor from "./SvgPathEditor";
import SvgPathHandles from "./SvgPathHandles";
import SvgTextAttributes from "./SvgTextAttributes";
import SvgTransformEditor from "./SvgTransformEditor";

export default function SvgPlayground({
  source,
  sourceEdited,
  elements,
  selected,
  selectedRef,
  values,
  canvas,
  pathSegments,
  pathPoints,
  transformParts,
  textToggles,
  textAnchors,
  textSpacing,
  moveBox,
  previewSrc,
  previewError,
  saving,
  side,
  onUpdatePathValue,
  onMovePathPoint,
  onDeletePathSegment,
  onUpdateTransformPart,
  onDragBy,
  onSelect,
  onUpdateAttribute,
  onUpdateElementId,
  onUpdateTextContent,
  onUploadImage,
  onSourceChange,
  onResetSelected,
  onReset,
  onCopy,
  onApply,
  onLoad,
  styles,
}) {
  // Which layers the user has explicitly opened or closed. Layers not listed
  // here fall back to opening when they hold the current selection.
  const [openLayers, setOpenLayers] = useState({});

  // In-progress id edit; null means "show the element's current id".
  const [idDraft, setIdDraft] = useState(null);

  // Which path point is highlighted, shared between the handles and the
  // segment rows so hovering one shows you the other.
  const [activePoint, setActivePoint] = useState(null);

  // Open/closed state per control group. Attributes and the source start open
  // because they are what you reach for first; the rest are opt-in.
  const [openGroups, setOpenGroups] = useState({
    attributes: true,
    path: true,
    transform: false,
    source: true,
  });

  const setGroup = (key) => (isOpen) =>
    setOpenGroups((previous) => ({ ...previous, [key]: isOpen }));

  const commitId = () => {
    if (idDraft !== null && idDraft.trim() !== selected?.id) {
      onUpdateElementId(idDraft);
    }
    setIdDraft(null);
  };

  // Group by the layer each element belongs to, preserving document order so
  // the list reads the same way the SVG does.
  const layers = [];
  elements.forEach((element) => {
    const last = layers[layers.length - 1];
    if (last && last.name === element.layer) last.items.push(element);
    else layers.push({ name: element.layer, items: [element] });
  });

  return (
    <div>
      <div style={styles.playgroundHeader}>
        <strong>SVG Playground — {side}</strong>
      </div>

      <p style={styles.fieldHint}>
        Pick any shape, path, text or image from the {side} SVG and adjust it
        with the controls. Edits go straight into the source below, and the
        preview re-renders as you go. Apply replaces the {side} SVG with it.
      </p>

      <div style={styles.playgroundGrid3}>
        <div style={styles.playgroundListColumn}>
          <div style={styles.playgroundList}>
            {layers.length === 0 && (
              <span style={styles.fieldHint}>No editable elements found.</span>
            )}
            {layers.map((layer) => (
              <details
                key={layer.name}
                className="pg-layer"
                style={styles.playgroundLayerSection}
                // Open the layer holding the current selection, so picking an
                // element from the preview or on load never leaves it hidden
                // inside a collapsed group.
                open={
                  openLayers[layer.name] ??
                  layer.items.some((item) => item.ref === selectedRef)
                }
                onToggle={(event) => {
                  // Read `open` before the state updater runs: currentTarget is
                  // no longer available inside the deferred callback.
                  const isOpen = event.target.open;
                  setOpenLayers((previous) => ({
                    ...previous,
                    [layer.name]: isOpen,
                  }));
                }}
              >
                <summary style={styles.playgroundLayerName}>
                  <span style={styles.playgroundCaret} aria-hidden="true">
                    {(openLayers[layer.name] ??
                    layer.items.some((item) => item.ref === selectedRef))
                      ? "▾"
                      : "▸"}
                  </span>
                  <span>{layer.name}</span>
                  <span style={styles.playgroundLayerCount}>
                    {layer.items.length}
                  </span>
                </summary>
                <div style={styles.playgroundLayerItems}>
                  {layer.items.map((element) => (
                    <button
                      key={element.ref}
                      type="button"
                      disabled={saving}
                      style={
                        element.ref === selectedRef
                          ? styles.playgroundItemActive
                          : styles.playgroundItem
                      }
                      onClick={() => {
                        // Drop any in-progress id edit so it cannot be
                        // committed onto the newly selected element.
                        setIdDraft(null);
                        onSelect(element.ref);
                      }}
                    >
                      <span style={styles.playgroundItemLabel}>
                        {element.label}
                      </span>
                      <span style={styles.playgroundTagHint}>
                        {element.tag}
                      </span>
                    </button>
                  ))}
                </div>
              </details>
            ))}
          </div>
          {/* Empty footer slot: keeps this column's box aligned with the
              others, which carry a button or caption here. */}
          <div style={styles.playgroundColumnFooter} />
        </div>

        <div style={styles.playgroundControlsColumn}>
          <div style={styles.playgroundControls}>
            {!selected && (
              <span style={styles.fieldHint}>
                Select an element to edit it.
              </span>
            )}

            {selected && (
              <SvgControlGroup
                title="Attributes"
                open={openGroups.attributes}
                onToggle={setGroup("attributes")}
                styles={styles}
              >
                <div style={styles.playgroundRow}>
                  <label htmlFor="playground-id" style={styles.playgroundLabel}>
                    Element id
                  </label>
                  <input
                    id="playground-id"
                    type="text"
                    disabled={saving}
                    // Local draft so a half-typed id is not validated on every
                    // keystroke; committed on blur or Enter.
                    value={idDraft ?? selected.id}
                    onChange={(event) => setIdDraft(event.target.value)}
                    onBlur={() => commitId()}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitId();
                      } else if (event.key === "Escape") {
                        setIdDraft(null);
                      }
                    }}
                    style={styles.playgroundSampleText}
                  />
                </div>

                {selected?.tag === "text" && (
                  <div style={styles.playgroundRow}>
                    <label
                      htmlFor="playground-textcontent"
                      style={styles.playgroundLabel}
                    >
                      Sample text
                    </label>
                    <input
                      id="playground-textcontent"
                      type="text"
                      disabled={saving}
                      value={values.textContent ?? ""}
                      placeholder={selected.id || "Text"}
                      onChange={(event) =>
                        onUpdateTextContent(event.target.value)
                      }
                      style={styles.playgroundSampleText}
                    />
                  </div>
                )}

                {selected?.tag === "text" && (
                  <SvgTextAttributes
                    values={values}
                    toggles={textToggles}
                    anchors={textAnchors}
                    spacing={textSpacing}
                    saving={saving}
                    onUpdateAttribute={onUpdateAttribute}
                    styles={styles}
                  />
                )}

                {selected &&
                  selected.controls.map((control) => (
                    <div key={control.key} style={styles.playgroundRow}>
                      <label
                        htmlFor={`playground-${control.key}`}
                        style={styles.playgroundLabel}
                      >
                        {control.label}
                      </label>
                      <input
                        id={`playground-${control.key}`}
                        type="range"
                        disabled={saving}
                        min={control.min}
                        max={control.max}
                        step={control.step}
                        value={values[control.key] ?? 0}
                        onChange={(event) =>
                          onUpdateAttribute(control.attr, event.target.value)
                        }
                        style={styles.playgroundSlider}
                      />
                      <input
                        type="number"
                        disabled={saving}
                        step={control.step}
                        value={values[control.key] ?? 0}
                        onChange={(event) =>
                          onUpdateAttribute(control.attr, event.target.value)
                        }
                        aria-label={`${control.label} value`}
                        style={styles.playgroundNumber}
                      />
                    </div>
                  ))}

                {selected && (
                  <div style={styles.playgroundRow}>
                    <label
                      htmlFor="playground-fill"
                      style={styles.playgroundLabel}
                    >
                      Fill
                    </label>
                    <div style={styles.playgroundSwatchRow}>
                      <input
                        id="playground-fill"
                        type="color"
                        disabled={saving || values.fill === "none"}
                        value={normalizeColor(values.fill, "#ffffff")}
                        onChange={(event) =>
                          onUpdateAttribute("fill", event.target.value)
                        }
                        style={styles.playgroundSwatch}
                      />
                      <label style={styles.playgroundInlineLabel}>
                        <input
                          type="checkbox"
                          disabled={saving}
                          checked={values.fill === "none"}
                          onChange={(event) =>
                            onUpdateAttribute(
                              "fill",
                              event.target.checked ? "none" : "#ffffff",
                            )
                          }
                        />{" "}
                        No fill
                      </label>

                      <label
                        htmlFor="playground-stroke"
                        style={styles.playgroundInlineLabel}
                      >
                        Stroke
                      </label>
                      <input
                        id="playground-stroke"
                        type="color"
                        disabled={saving}
                        value={normalizeColor(values.stroke, "#000000")}
                        onChange={(event) =>
                          onUpdateAttribute("stroke", event.target.value)
                        }
                        style={styles.playgroundSwatch}
                      />
                    </div>
                  </div>
                )}

                {selected?.tag === "image" && (
                  <div style={styles.playgroundUploadRow}>
                    <label
                      htmlFor="playground-image"
                      style={styles.playgroundLabel}
                    >
                      Image
                    </label>
                    <div style={styles.playgroundUploadMeta}>
                      {values.href ? (
                        <img
                          src={values.href}
                          alt={`${selected.label} artwork`}
                          style={styles.playgroundThumb}
                        />
                      ) : (
                        <span style={styles.fieldHint}>No image set</span>
                      )}
                      <span style={styles.playgroundTagHint}>
                        {describeHref(values.href)}
                      </span>
                    </div>
                    <input
                      id="playground-image"
                      type="file"
                      accept="image/*"
                      disabled={saving}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) onUploadImage(file);
                        // Clear so picking the same file twice still fires onChange.
                        event.target.value = "";
                      }}
                      style={styles.fileInput}
                    />
                    <span style={styles.fieldHint}>
                      Stored inside the SVG as a base64 data URI. Max 2 MB.
                    </span>
                  </div>
                )}
              </SvgControlGroup>
            )}

            {selected?.textControls?.map((control) => {
              // A parseable `d` gets the segment editor instead of raw text.
              // The text field returns automatically if the data stops
              // parsing, so an unusual path is never locked out of editing.
              if (control.key === "d" && pathSegments) {
                return (
                  <SvgControlGroup
                    key={control.key}
                    title="Path points"
                    count={pathSegments.length}
                    hint="Drag the dots on the preview"
                    open={openGroups.path}
                    onToggle={setGroup("path")}
                    styles={styles}
                  >
                    <SvgPathEditor
                      segments={pathSegments}
                      saving={saving}
                      activePoint={pathPoints[activePoint] ?? null}
                      onChangeValue={onUpdatePathValue}
                      onDeleteSegment={onDeletePathSegment}
                      onHoverSegment={(index) =>
                        setActivePoint(
                          index === null
                            ? null
                            : pathPoints.findIndex((p) => p.index === index),
                        )
                      }
                      styles={styles}
                    />
                  </SvgControlGroup>
                );
              }

              // A representable transform gets sliders instead of the raw
              // matrix chain; unusual forms keep the text field.
              if (control.key === "transform" && transformParts) {
                return (
                  <SvgTransformEditor
                    key={control.key}
                    parts={transformParts}
                    saving={saving}
                    open={openGroups.transform}
                    onToggle={setGroup("transform")}
                    onChange={onUpdateTransformPart}
                    onClear={() => onUpdateAttribute("transform", "")}
                    styles={styles}
                  />
                );
              }

              return (
                <div key={control.key} style={styles.playgroundTextRow}>
                  <label
                    htmlFor={`playground-${control.key}`}
                    style={styles.playgroundLabel}
                  >
                    {control.label}
                  </label>
                  <textarea
                    id={`playground-${control.key}`}
                    rows={control.rows}
                    disabled={saving}
                    value={values[control.key] ?? ""}
                    spellCheck="false"
                    onChange={(event) =>
                      onUpdateAttribute(control.attr, event.target.value)
                    }
                    style={styles.playgroundTextInput}
                  />
                </div>
              );
            })}
          </div>

          {/*
              Pinned below the scrolling controls: an element with many sliders
              would otherwise push Reset out of view.
          */}
          <div style={styles.playgroundColumnFooter}>
            {selected && (
              <button
                type="button"
                className="btn"
                disabled={saving}
                title={`Restore ${selected.label} to how it was when the playground opened, leaving other elements alone.`}
                onClick={onResetSelected}
              >
                ↺ Reset {selected.label}
              </button>
            )}
          </div>
        </div>

        <div style={styles.playgroundPreviewColumn}>
          <div style={styles.playgroundPreview}>
            {previewSrc && (pathPoints.length > 0 || moveBox) ? (
              <SvgPathHandles
                previewSrc={previewSrc}
                canvas={canvas}
                points={pathPoints}
                activeIndex={activePoint}
                saving={saving}
                onMovePoint={onMovePathPoint}
                onActivate={setActivePoint}
                // Path points take precedence: when a path is selected its
                // individual points are the useful targets, not a bulk move.
                moveBox={pathPoints.length > 0 ? null : moveBox}
                onDragBy={onDragBy}
                styles={styles}
              />
            ) : previewSrc ? (
              <img
                src={previewSrc}
                alt={`${side} preview`}
                style={styles.playgroundPreviewImage}
              />
            ) : (
              <span>{previewError ? "Preview unavailable" : "No SVG"}</span>
            )}
          </div>
          <div style={styles.playgroundColumnFooterCaption}>
            Live render of the {side} SVG below
          </div>
        </div>
      </div>

      <div style={styles.playgroundSourceGroup}>
        <SvgControlGroup
          title={`${side === "front" ? "Front" : "Back"} SVG Source`}
          hint={
            selected
              ? `editing <${selected.tag}>${selected.id ? ` id="${selected.id}"` : ""}`
              : undefined
          }
          open={openGroups.source}
          onToggle={setGroup("source")}
          styles={styles}
        >
          <textarea
            value={source}
            disabled={saving}
            onChange={(event) => onSourceChange(event.target.value)}
            spellCheck="false"
            aria-label={`${side} SVG source`}
            style={styles.playgroundCode}
          />
        </SvgControlGroup>
      </div>

      {previewError && <div style={styles.previewError}>{previewError}</div>}

      <div style={styles.playgroundActions}>
        <button
          type="button"
          className="btn"
          disabled={saving}
          onClick={onCopy}
        >
          Copy SVG
        </button>
        <button
          type="button"
          className="btn"
          disabled={saving}
          title="Discard every change made since the playground was opened."
          onClick={onReset}
        >
          Reset
        </button>
        <button
          type="button"
          className="btn"
          disabled={saving}
          onClick={() => onLoad()}
        >
          Reload {side} SVG
        </button>
        <span style={styles.playgroundStatus}>
          {sourceEdited ? "Showing your edited SVG" : `Showing the ${side} SVG`}
        </span>
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || Boolean(previewError)}
          title="Replace the working SVG with the source below. Use Save to persist it."
          onClick={onApply}
        >
          Apply to {side}
        </button>
      </div>
    </div>
  );
}

// Data URIs are thousands of characters long, so report their kind and size
// rather than dumping the string into the panel.
function describeHref(href) {
  if (!href) return "";

  const match = href.match(/^data:(image\/[\w+.-]+);base64,(.*)$/s);
  if (!match) return href.length > 48 ? `${href.slice(0, 48)}…` : href;

  const kb = Math.round((match[2].length * 3) / 4 / 1024);
  return `${match[1].replace("image/", "")} · ${kb} KB embedded`;
}

// <input type="color"> only accepts #rrggbb, so named colors, "none" and the
// shorthand #FFF the templates use are mapped to something it can display.
function normalizeColor(value, fallback) {
  if (typeof value !== "string" || !value || value === "none") return fallback;

  const short = value.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (short)
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;

  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

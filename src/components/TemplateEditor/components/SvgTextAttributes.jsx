// Typography controls for a selected <text>, mirroring the toolbar SVGEdit
// shows: the attributes a badge designer actually reaches for.

const FONT_FAMILIES = [
  "Calibri",
  "Arial",
  "Helvetica",
  "Times New Roman",
  "Georgia",
  "Courier New",
  "Verdana",
  "Tahoma",
];

export default function SvgTextAttributes({
  values,
  toggles,
  anchors,
  spacing,
  saving,
  onUpdateAttribute,
  styles,
}) {
  // text-decoration carries both underline and line-through, so a toggle has
  // to add or remove its own token rather than overwrite the attribute.
  const decorations = (values.textDecoration || "")
    .split(/\s+/)
    .filter(Boolean);

  const toggleDecoration = (token) => {
    const next = decorations.includes(token)
      ? decorations.filter((item) => item !== token)
      : [...decorations, token];
    onUpdateAttribute("text-decoration", next.join(" "));
  };

  const isOn = (toggle) => {
    if (toggle.attr === "text-decoration")
      return decorations.includes(toggle.on);
    if (toggle.attr === "font-weight") return values.fontWeight === toggle.on;
    return values.fontStyle === toggle.on;
  };

  const toggle = (item) => {
    if (item.attr === "text-decoration") {
      toggleDecoration(item.on);
      return;
    }
    onUpdateAttribute(item.attr, isOn(item) ? item.off : item.on);
  };

  return (
    <>
      <div style={styles.playgroundRow}>
        <span style={styles.playgroundLabel}>Style</span>
        <div style={styles.playgroundSwatchRow}>
          {toggles.map((item) => (
            <button
              key={item.key}
              type="button"
              disabled={saving}
              aria-pressed={isOn(item)}
              title={item.key}
              onClick={() => toggle(item)}
              style={{
                ...(isOn(item) ? styles.textToggleOn : styles.textToggle),
                fontWeight: item.key === "bold" ? 800 : 600,
                fontStyle: item.key === "italic" ? "italic" : "normal",
                textDecoration:
                  item.key === "underline"
                    ? "underline"
                    : item.key === "lineThrough"
                      ? "line-through"
                      : "none",
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div style={styles.playgroundRow}>
        <label htmlFor="text-font-family" style={styles.playgroundLabel}>
          Font
        </label>
        <select
          id="text-font-family"
          disabled={saving}
          value={values.fontFamily ?? ""}
          onChange={(event) =>
            onUpdateAttribute("font-family", event.target.value)
          }
          style={styles.playgroundSelect}
        >
          <option value="">(inherit)</option>
          {/*
              A font already on the element but outside the list stays
              selectable, so opening an existing template never silently
              rewrites its typeface.
          */}
          {values.fontFamily && !FONT_FAMILIES.includes(values.fontFamily) && (
            <option value={values.fontFamily}>{values.fontFamily}</option>
          )}
          {FONT_FAMILIES.map((font) => (
            <option key={font} value={font} style={{ fontFamily: font }}>
              {font}
            </option>
          ))}
        </select>
      </div>

      <div style={styles.playgroundRow}>
        <label htmlFor="text-anchor" style={styles.playgroundLabel}>
          Align
        </label>
        <div style={styles.playgroundSwatchRow}>
          {anchors.map((anchor) => (
            <button
              key={anchor.value}
              type="button"
              disabled={saving}
              aria-pressed={values.textAnchor === anchor.value}
              onClick={() => onUpdateAttribute("text-anchor", anchor.value)}
              style={
                values.textAnchor === anchor.value
                  ? styles.textToggleOn
                  : styles.textToggle
              }
            >
              {anchor.label}
            </button>
          ))}
        </div>
      </div>

      {spacing.map((control) => (
        <div key={control.key} style={styles.playgroundRow}>
          <label htmlFor={`text-${control.key}`} style={styles.playgroundLabel}>
            {control.label}
          </label>
          <input
            id={`text-${control.key}`}
            type="range"
            disabled={saving}
            min={control.min}
            max={control.max}
            step={control.step}
            value={values[control.key] ?? control.fallback}
            onChange={(event) =>
              onUpdateAttribute(control.attr, event.target.value)
            }
            style={styles.playgroundSlider}
          />
          <input
            type="number"
            disabled={saving}
            step={control.step}
            value={values[control.key] ?? control.fallback}
            onChange={(event) =>
              onUpdateAttribute(control.attr, event.target.value)
            }
            aria-label={`${control.label} value`}
            style={styles.playgroundNumber}
          />
        </div>
      ))}
    </>
  );
}

// Sliders for a decomposed `transform`, shown instead of the raw attribute
// when it can be represented. SVGEdit leaves chains like
//   matrix(1 0 0 1 0 0) matrix(1 0 0 1 47 197)
// which say "move right 47, down 197" but read as noise.
const CONTROLS = [
  { key: "translateX", label: "Move x", min: -400, max: 600, step: 0.5 },
  { key: "translateY", label: "Move y", min: -400, max: 600, step: 0.5 },
  { key: "rotate", label: "Rotate", min: -180, max: 180, step: 1 },
  { key: "scaleX", label: "Scale x", min: 0.05, max: 5, step: 0.01 },
  { key: "scaleY", label: "Scale y", min: 0.05, max: 5, step: 0.01 },
  { key: "skewX", label: "Skew", min: -80, max: 80, step: 1 },
];

import SvgControlGroup from "./SvgControlGroup";

export default function SvgTransformEditor({
  parts,
  saving,
  open,
  onToggle,
  onChange,
  onClear,
  styles,
}) {
  return (
    <SvgControlGroup
      title="Transform"
      open={open}
      onToggle={onToggle}
      styles={styles}
      action={
        <button
          type="button"
          className="btn"
          disabled={saving}
          title="Remove the transform from this element"
          onClick={onClear}
          style={styles.pathDeleteButton}
        >
          Clear
        </button>
      }
    >
      {CONTROLS.map((control) => (
        <div key={control.key} style={styles.playgroundRow}>
          <label
            htmlFor={`transform-${control.key}`}
            style={styles.playgroundLabel}
          >
            {control.label}
          </label>
          <input
            id={`transform-${control.key}`}
            type="range"
            disabled={saving}
            min={control.min}
            max={control.max}
            step={control.step}
            value={parts[control.key] ?? 0}
            onChange={(event) => onChange(control.key, event.target.value)}
            style={styles.playgroundSlider}
          />
          <input
            type="number"
            disabled={saving}
            step={control.step}
            value={parts[control.key] ?? 0}
            onChange={(event) => onChange(control.key, event.target.value)}
            aria-label={`${control.label} value`}
            style={styles.playgroundNumber}
          />
        </div>
      ))}
    </SvgControlGroup>
  );
}

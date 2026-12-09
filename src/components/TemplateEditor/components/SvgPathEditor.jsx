import { commandParams } from "@/utils/svgPathData";

// One row per path command, with a number input per parameter. Shown instead
// of the raw `d` text when the data parses; the text field stays available
// underneath for paths this cannot represent.
export default function SvgPathEditor({
  segments,
  saving,
  activePoint,
  onChangeValue,
  onDeleteSegment,
  onHoverSegment,
  styles,
}) {
  return (
    <div style={styles.pathEditor}>
      {segments.map((segment, index) => {
        const names = commandParams(segment.letter);
        const isActive = activePoint?.index === index;

        return (
          <div
            key={index}
            style={isActive ? styles.pathSegmentActive : styles.pathSegment}
            onMouseEnter={() => onHoverSegment?.(index)}
            onMouseLeave={() => onHoverSegment?.(null)}
          >
            <span style={styles.pathSegmentIndex}>{index + 1}</span>
            <code
              style={styles.pathSegmentLetter}
              title={describe(segment.letter)}
            >
              {segment.letter}
            </code>

            <div style={styles.pathSegmentFields}>
              {names.length === 0 ? (
                <span style={styles.fieldHint}>close path</span>
              ) : (
                names.map((name) => (
                  <label key={name} style={styles.pathField}>
                    <span style={styles.pathFieldLabel}>{name}</span>
                    <input
                      type="number"
                      step="0.5"
                      disabled={saving}
                      value={segment.values[name] ?? 0}
                      onChange={(event) =>
                        onChangeValue(index, name, event.target.value)
                      }
                      aria-label={`Segment ${index + 1} ${segment.letter} ${name}`}
                      style={styles.pathFieldInput}
                    />
                  </label>
                ))
              )}
            </div>

            <button
              type="button"
              className="btn"
              disabled={saving || segments.length <= 1}
              title="Remove this segment"
              aria-label={`Delete segment ${index + 1}`}
              onClick={() => onDeleteSegment(index)}
              style={styles.pathDeleteButton}
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}

// Lowercase commands are relative to the previous point; uppercase absolute.
function describe(letter) {
  const upper = letter.toUpperCase();
  const names = {
    M: "move to",
    L: "line to",
    H: "horizontal line",
    V: "vertical line",
    C: "cubic curve",
    S: "smooth cubic",
    Q: "quadratic curve",
    T: "smooth quadratic",
    A: "arc",
    Z: "close path",
  };
  const kind = letter === upper ? "absolute" : "relative";
  return `${names[upper] || upper} (${kind})`;
}

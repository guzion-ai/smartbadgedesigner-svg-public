export default function SideTabs({
  side,
  frontSvg,
  backSvg,
  saving,
  onSideChange,
  styles,
}) {
  return (
    <div style={styles.sideTabBar}>
      <button
        type="button"
        disabled={saving}
        style={side === "front" ? styles.sideTabActive : styles.sideTab}
        onClick={() => onSideChange("front")}
      >
        Front {frontSvg ? "✓" : ""}
      </button>
      <button
        type="button"
        disabled={saving}
        style={side === "back" ? styles.sideTabActive : styles.sideTab}
        onClick={() => onSideChange("back")}
      >
        Back {backSvg ? "✓" : ""}
      </button>
    </div>
  );
}

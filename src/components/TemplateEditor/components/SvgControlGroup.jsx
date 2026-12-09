// A collapsible, titled group of controls in the playground's centre column.
//
// Mirrors the layer drilldowns in the element list, so the two columns read
// the same way: a highlighted header you can collapse, with its controls
// indented beneath.
export default function SvgControlGroup({
  title,
  count,
  hint,
  action,
  open,
  onToggle,
  children,
  styles,
}) {
  return (
    <details
      className="pg-layer"
      style={styles.playgroundGroup}
      open={open}
      onToggle={(event) => {
        // Read `open` before the state updater runs: currentTarget is no
        // longer available inside the deferred callback.
        const isOpen = event.target.open;
        onToggle?.(isOpen);
      }}
    >
      <summary style={styles.playgroundGroupHeader}>
        <span style={styles.playgroundCaret} aria-hidden="true">
          {open ? "▾" : "▸"}
        </span>
        <span style={styles.playgroundGroupTitle}>{title}</span>
        {count !== undefined && (
          <span style={styles.playgroundLayerCount}>{count}</span>
        )}
        {hint && <span style={styles.playgroundGroupHint}>{hint}</span>}
        {/*
            Stop the click reaching <summary>, which would toggle the group
            every time the action button is used.
        */}
        {action && (
          <span
            style={styles.playgroundGroupAction}
            onClick={(event) => event.stopPropagation()}
          >
            {action}
          </span>
        )}
      </summary>

      <div style={styles.playgroundGroupBody}>{children}</div>
    </details>
  );
}

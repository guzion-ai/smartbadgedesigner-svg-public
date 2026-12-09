export default function TemplatePrintTarget({ printContentRef, printSvgSrc, side }) {
  return (
    // Keep this target separate from the editor so only the rendered badge is printed.
    <div
      ref={printContentRef}
      className="badge-print-page"
      style={styles.printOnlyPage}
    >
      {printSvgSrc ? (
        <img
          className="badge-print-image"
          src={printSvgSrc}
          alt={`${side} badge print`}
          style={styles.printImage}
        />
      ) : null}
    </div>
  );
}

const styles = {
  // Hidden on screen and positioned normally inside the print document.
  printOnlyPage: {
    position: "fixed",
    left: "-100000px",
    top: 0,
    width: "55mm",
    height: "91mm",
    overflow: "hidden",
  },
  printImage: {
    display: "block",
    width: "55mm",
    height: "91mm",
    objectFit: "contain",
  },
};

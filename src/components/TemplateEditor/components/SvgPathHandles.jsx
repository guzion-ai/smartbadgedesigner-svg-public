import { useEffect, useRef, useState } from "react";

// Draggable handles for a path, drawn over the rendered badge.
//
// The badge itself stays an <img> of the whole SVG (so it renders exactly as
// the document says); this overlay is a transparent <svg> sharing its viewBox,
// which keeps handle coordinates in user space with no manual scaling.
export default function SvgPathHandles({
  previewSrc,
  canvas,
  points,
  activeIndex,
  saving,
  onMovePoint,
  onActivate,
  // When no path points are available, the whole selected element is dragged
  // instead, using its measured box.
  moveBox,
  onDragBy,
  styles,
}) {
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(null);

  // Tracks a whole-element drag: the last pointer position in user space, so
  // each move reports a delta rather than an absolute position (the element's
  // own origin may be anywhere, or behind a transform).
  const [boxDrag, setBoxDrag] = useState(null);

  // Converts a pointer event to user-space coordinates via the SVG's own CTM,
  // so the mapping stays correct at any rendered size.
  const toUserSpace = (event) => {
    const svg = svgRef.current;
    if (!svg) return null;

    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;

    const ctm = svg.getScreenCTM();
    if (!ctm) return null;

    return point.matrixTransform(ctm.inverse());
  };

  // Drag is tracked on the window so the pointer can leave the preview box
  // mid-drag without the handle sticking.
  useEffect(() => {
    if (dragging === null) return undefined;

    const onMove = (event) => {
      const position = toUserSpace(event);
      if (position) onMovePoint(dragging, position.x, position.y);
    };
    const onUp = () => setDragging(null);

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragging, onMovePoint]);

  // Whole-element drag, reported as deltas.
  useEffect(() => {
    if (!boxDrag) return undefined;

    const onMove = (event) => {
      const position = toUserSpace(event);
      if (!position) return;
      onDragBy(position.x - boxDrag.x, position.y - boxDrag.y);
      setBoxDrag({ x: position.x, y: position.y });
    };
    const onUp = () => setBoxDrag(null);

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [boxDrag, onDragBy]);

  const viewBox = `0 0 ${canvas.width} ${canvas.height}`;

  // Handles are sized in user units, so scale them off the canvas to stay a
  // consistent visual size on a small badge or a large one.
  const radius = Math.max(canvas.width, canvas.height) / 55;

  return (
    <div style={styles.pathHandleStage}>
      {previewSrc && (
        <img src={previewSrc} alt="" style={styles.pathHandleImage} />
      )}

      <svg
        ref={svgRef}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        style={styles.pathHandleOverlay}
      >
        {/*
            Whole-element drag target: the measured box, filled transparently
            so the pointer can grab anywhere inside it rather than only on its
            edge.
        */}
        {moveBox && onDragBy && (
          <g>
            <rect
              x={moveBox.x}
              y={moveBox.y}
              width={Math.max(moveBox.width, radius)}
              height={Math.max(moveBox.height, radius)}
              fill="rgba(228,0,43,0.06)"
              stroke="#e4002b"
              strokeWidth={radius / 4}
              strokeDasharray={`${radius / 2} ${radius / 2}`}
              style={{
                cursor: saving ? "default" : boxDrag ? "grabbing" : "grab",
                pointerEvents: saving ? "none" : "auto",
              }}
              onPointerDown={(event) => {
                if (saving) return;
                event.preventDefault();
                const position = toUserSpace(event);
                if (position) setBoxDrag({ x: position.x, y: position.y });
              }}
            />
            <circle
              cx={moveBox.x + moveBox.width / 2}
              cy={moveBox.y + moveBox.height / 2}
              r={radius * 0.8}
              fill="#e4002b"
              style={{ pointerEvents: "none" }}
            />
          </g>
        )}

        {/* The path's own outline, so the shape is visible while dragging. */}
        {points.length > 1 && (
          <polyline
            points={points.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke="#e4002b"
            strokeOpacity="0.35"
            strokeWidth={radius / 3}
            strokeDasharray={`${radius / 2} ${radius / 2}`}
          />
        )}

        {points.map((point, index) => {
          const isActive = index === activeIndex || index === dragging;
          return (
            <g key={index}>
              <circle
                cx={point.x}
                cy={point.y}
                r={radius}
                fill={isActive ? "#e4002b" : "#ffffff"}
                stroke="#e4002b"
                strokeWidth={radius / 3}
                style={{
                  cursor: saving ? "default" : "grab",
                  pointerEvents: saving ? "none" : "auto",
                }}
                onPointerDown={(event) => {
                  if (saving) return;
                  event.preventDefault();
                  setDragging(index);
                  onActivate?.(index);
                }}
              />
              <text
                x={point.x}
                y={point.y + radius / 2.4}
                textAnchor="middle"
                fontSize={radius * 1.3}
                fill={isActive ? "#ffffff" : "#e4002b"}
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {index + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

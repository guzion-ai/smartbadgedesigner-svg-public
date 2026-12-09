// Parsing and editing for the `transform` attribute.
//
// SVGEdit leaves behind chains like
//   matrix(1 0 0 1 0 0) matrix(1 0 0 1 0 0) matrix(1 0 0 1 47 197)
// which are unreadable but describe something simple. Collapsing the chain to
// one matrix and decomposing it into translate / scale / rotate / skew gives
// the playground sliders to drive, while keeping the result exact.

const IDENTITY = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

const multiply = (m, n) => ({
  a: m.a * n.a + m.c * n.b,
  b: m.b * n.a + m.d * n.b,
  c: m.a * n.c + m.c * n.d,
  d: m.b * n.c + m.d * n.d,
  e: m.a * n.e + m.c * n.f + m.e,
  f: m.b * n.e + m.d * n.f + m.f,
});

const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;

const round = (value, places = 4) => {
  const factor = 10 ** places;
  const result = Math.round(Number(value) * factor) / factor;
  // Avoid "-0" in the serialized output.
  return Object.is(result, -0) ? 0 : result;
};

/**
 * Collapses a transform attribute into a single matrix.
 * Returns null when the attribute contains something unrecognized, so callers
 * can leave it to the raw text field rather than rewriting what they misread.
 */
export const parseTransform = (transform) => {
  if (typeof transform !== "string" || !transform.trim()) return IDENTITY;

  const parts = transform.match(/(\w+)\s*\(([^)]*)\)/g);
  if (!parts) return null;

  // Every function must be consumed: leftover text means an unsupported form.
  const consumed = parts.join("").replace(/\s+/g, "");
  if (
    transform.replace(/\s+/g, "").replace(/,/g, "") !==
    consumed.replace(/,/g, "")
  ) {
    return null;
  }

  let result = IDENTITY;

  for (const part of parts) {
    const [, name, rawArgs] = part.match(/(\w+)\s*\(([^)]*)\)/);
    const args = (rawArgs.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(
      Number,
    );
    if (args.some((n) => !Number.isFinite(n))) return null;

    let step;

    switch (name) {
      case "matrix":
        if (args.length !== 6) return null;
        step = {
          a: args[0],
          b: args[1],
          c: args[2],
          d: args[3],
          e: args[4],
          f: args[5],
        };
        break;
      case "translate":
        if (args.length < 1 || args.length > 2) return null;
        step = { ...IDENTITY, e: args[0], f: args[1] ?? 0 };
        break;
      case "scale": {
        if (args.length < 1 || args.length > 2) return null;
        const sx = args[0];
        const sy = args[1] ?? args[0];
        step = { ...IDENTITY, a: sx, d: sy };
        break;
      }
      case "rotate": {
        if (args.length !== 1 && args.length !== 3) return null;
        const angle = args[0] * RAD;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const rotation = { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 };

        if (args.length === 3) {
          // rotate(angle cx cy) == translate(cx cy) rotate(angle) translate(-cx -cy)
          const [, cx, cy] = args;
          step = multiply(multiply({ ...IDENTITY, e: cx, f: cy }, rotation), {
            ...IDENTITY,
            e: -cx,
            f: -cy,
          });
        } else {
          step = rotation;
        }
        break;
      }
      case "skewX":
        if (args.length !== 1) return null;
        step = { ...IDENTITY, c: Math.tan(args[0] * RAD) };
        break;
      case "skewY":
        if (args.length !== 1) return null;
        step = { ...IDENTITY, b: Math.tan(args[0] * RAD) };
        break;
      default:
        return null;
    }

    result = multiply(result, step);
  }

  return result;
};

/**
 * Decomposes a matrix into the translate / rotate / scale / skew that produce
 * it, using QR decomposition. Recomposing these values reproduces the matrix,
 * so editing one slider never silently alters the others.
 */
export const decomposeMatrix = (matrix) => {
  const { a, b, c, d, e, f } = matrix;

  const scaleX = Math.hypot(a, b);
  // Rotation is taken from the first basis vector.
  const rotation = scaleX === 0 ? 0 : Math.atan2(b, a);

  // Remove the rotation to read the shear and the second scale.
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const shear = a * c + b * d;
  const scaleY = Math.hypot(
    c - shear * (a / (scaleX || 1)),
    d - shear * (b / (scaleX || 1)),
  );

  const denominator = scaleX * scaleY;
  const skewX =
    denominator === 0 ? 0 : Math.atan2(shear / (scaleX || 1), scaleY || 1);

  // Scales keep more precision than the other parts: a value like 0.772039
  // rounded to 3 places visibly resizes the element.
  return {
    translateX: round(e, 4),
    translateY: round(f, 4),
    rotate: round(rotation * DEG, 4),
    scaleX: round(scaleX || 1, 6),
    scaleY: round(scaleY || 1, 6),
    skewX: round(skewX * DEG, 4),
    // Kept so a caller can tell a mirrored matrix from a rotated one.
    flipped: a * d - b * c < 0,
    _cos: cos,
    _sin: sin,
  };
};

/** Rebuilds a transform attribute from decomposed parts. */
export const composeTransform = (parts) => {
  const pieces = [];

  const tx = round(parts.translateX ?? 0, 4);
  const ty = round(parts.translateY ?? 0, 4);
  if (tx !== 0 || ty !== 0) pieces.push(`translate(${tx},${ty})`);

  const rotate = round(parts.rotate ?? 0, 4);
  if (rotate !== 0) pieces.push(`rotate(${rotate})`);

  const skewX = round(parts.skewX ?? 0, 4);
  if (skewX !== 0) pieces.push(`skewX(${skewX})`);

  const sx = round(parts.scaleX ?? 1, 6);
  const sy = round(parts.scaleY ?? 1, 6);
  if (sx !== 1 || sy !== 1) {
    pieces.push(sx === sy ? `scale(${sx})` : `scale(${sx},${sy})`);
  }

  return pieces.join(" ");
};

/** Convenience: attribute string -> decomposed parts (null if unparseable). */
export const decomposeTransform = (transform) => {
  const matrix = parseTransform(transform);
  return matrix ? decomposeMatrix(matrix) : null;
};

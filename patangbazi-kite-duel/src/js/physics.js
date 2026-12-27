// Wind physics, altitude meters, line-segment intersection & catenary string curve

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function lerpColor(rgbA, rgbB, t) {
  const r = Math.round(lerp(rgbA[0], rgbB[0], t));
  const g = Math.round(lerp(rgbA[1], rgbB[1], t));
  const b = Math.round(lerp(rgbA[2], rgbB[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function yToAltitudeMeters(y, roofY) {
  const topY = 56;
  const bottomY = roofY - 46;
  const ratio = clamp((bottomY - y) / Math.max(1, bottomY - topY), 0, 1);
  return Math.round(15 + ratio * 225);
}

export function segmentIntersection(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;

  const qpX = cx - ax;
  const qpY = cy - ay;
  const t = (qpX * sY - qpY * sX) / denom;
  const u = (qpX * rY - qpY * rX) / denom;

  if (t >= 0.04 && t <= 0.96 && u >= 0.04 && u <= 0.96) {
    return { x: ax + t * rX, y: ay + t * rY, t, u };
  }
  return null;
}

export function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function getStringControlPoint(ax, ay, kx, ky, tension, windX) {
  const midX = (ax + kx) * 0.5;
  const midY = (ay + ky) * 0.5;
  const slack = clamp(1 - tension / 100, 0.06, 1);
  const length = Math.hypot(kx - ax, ky - ay);
  const sag = length * 0.15 * slack;
  return {
    cx: midX + windX * 0.44 * (0.4 + slack * 0.6),
    cy: midY + sag
  };
}

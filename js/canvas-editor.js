// Handwritten Vector-Stroke Canvas Engine (Stylus, Touch & Mouse)
// Logical coordinate space: 1200 x 750 (16:10)

export const LOGICAL_W = 1200;
export const LOGICAL_H = 750;

export const PRESET_COLORS = [
  "#18181b", // Ink Black
  "#2563eb", // Royal Blue
  "#dc2626", // Crimson
  "#059669", // Emerald
  "#d97706", // Amber
  "#7c3aed"  // Violet
];

const ROTATE_CURSOR_URL =
  `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='%2318181b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M21 12a9 9 0 1 1-3-6.7L21 8'/><path d='M21 3v5h-5'/></svg>") 10 10, grab`;

export function drawPaperBackground(ctx, w, h, bgType = "plain") {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  if (bgType === "grid") {
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    const step = 30;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  } else if (bgType === "dots") {
    ctx.fillStyle = "#cbd5e1";
    const step = 30;
    for (let x = step; x < w; x += step) {
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawVectorGeometry(ctx, shape, color, baseWidth) {
  ctx.save();
  ctx.strokeStyle = color || "#18181b";
  ctx.lineWidth = Math.max(1.5, baseWidth || 3);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = 1;

  ctx.beginPath();
  if (shape.type === "line") {
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x2, shape.y2);
    ctx.stroke();
  } else if (shape.type === "arc") {
    ctx.moveTo(shape.x1, shape.y1);
    ctx.quadraticCurveTo(shape.cx, shape.cy, shape.x2, shape.y2);
    ctx.stroke();
  } else if (shape.type === "ellipse") {
    ctx.ellipse(shape.cx, shape.cy, shape.rx, shape.ry, shape.angle || 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape.type === "polygon") {
    const v = shape.vertices;
    if (v && v.length > 0) {
      ctx.moveTo(v[0].x, v[0].y);
      for (let i = 1; i < v.length; i++) ctx.lineTo(v[i].x, v[i].y);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (shape.type === "arrow") {
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x2, shape.y2);
    ctx.stroke();

    const ang = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
    const hs = shape.headSize || 18;
    const spread = Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(shape.x2 - hs * Math.cos(ang - spread), shape.y2 - hs * Math.sin(ang - spread));
    ctx.lineTo(shape.x2, shape.y2);
    ctx.lineTo(shape.x2 - hs * Math.cos(ang + spread), shape.y2 - hs * Math.sin(ang + spread));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSingleStroke(ctx, stroke) {
  if (stroke.shape && stroke.tool !== "highlighter") {
    drawVectorGeometry(ctx, stroke.shape, stroke.color, stroke.width);
    return;
  }

  const pts = stroke.points;
  if (!pts || pts.length === 0) return;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = stroke.color || "#18181b";
  ctx.fillStyle = stroke.color || "#18181b";

  const baseWidth = stroke.width || 3;

  // Highlighter: constant width, constant intensity, NO pressure sensitivity, single continuous path
  if (stroke.tool === "highlighter") {
    ctx.globalAlpha = 0.32;
    ctx.globalCompositeOperation = "multiply";
    ctx.lineWidth = baseWidth * 3.4;

    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, (baseWidth * 3.4) / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      if (next) {
        const midX = (curr.x + next.x) / 2;
        const midY = (curr.y + next.y) / 2;
        ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
      } else {
        ctx.lineTo(curr.x, curr.y);
      }
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Pen: smooth quadratic Bezier segments with subtle pressure modulation
  ctx.globalAlpha = 1;

  if (pts.length === 1) {
    const p = pts[0];
    const r = Math.max(1, (baseWidth * (0.65 + (p.p || 0.5) * 0.7)) / 2);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const pressure = curr.p !== undefined ? curr.p : 0.5;
    ctx.lineWidth = Math.max(1, baseWidth * (0.65 + pressure * 0.7));

    ctx.beginPath();
    if (i === 1) {
      ctx.moveTo(prev.x, prev.y);
      if (next) {
        const midX = (curr.x + next.x) / 2;
        const midY = (curr.y + next.y) / 2;
        ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
      } else {
        ctx.lineTo(curr.x, curr.y);
      }
    } else {
      const prevMidX = (prev.x + curr.x) / 2;
      const prevMidY = (prev.y + curr.y) / 2;
      ctx.moveTo(prevMidX, prevMidY);
      if (next) {
        const nextMidX = (curr.x + next.x) / 2;
        const nextMidY = (curr.y + next.y) / 2;
        ctx.quadraticCurveTo(curr.x, curr.y, nextMidX, nextMidY);
      } else {
        ctx.lineTo(curr.x, curr.y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function renderStrokesToCanvas(canvas, strokes = [], bgType = "plain") {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const displayW = rect.width || canvas.clientWidth || 600;
  const displayH = rect.height || canvas.clientHeight || 375;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);

  canvas.width = Math.round(displayW * dpr);
  canvas.height = Math.round(displayH * dpr);

  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const scaleX = (displayW * dpr) / LOGICAL_W;
  const scaleY = (displayH * dpr) / LOGICAL_H;
  ctx.scale(scaleX, scaleY);

  drawPaperBackground(ctx, LOGICAL_W, LOGICAL_H, bgType);
  for (const stroke of strokes) {
    drawSingleStroke(ctx, stroke);
  }
}

// ============================================================================
// SAMSUNG NOTES DRAW-AND-HOLD SHAPE RECOGNITION ENGINE
// ============================================================================

function distPtToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getStrokeBBox(stroke) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of stroke.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = Math.max(4, (stroke.width || 3) * (stroke.tool === "highlighter" ? 1.7 : 0.6));
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function resamplePath(points, spacing = 4) {
  if (points.length < 2) return points.slice();
  const resampled = [points[0]];
  let accum = 0;
  let prev = points[0];

  for (let i = 1; i < points.length; i++) {
    let curr = points[i];
    let d = dist(prev, curr);
    while (accum + d >= spacing) {
      const t = (spacing - accum) / d;
      const nx = prev.x + t * (curr.x - prev.x);
      const ny = prev.y + t * (curr.y - prev.y);
      const np = { x: nx, y: ny };
      resampled.push(np);
      prev = np;
      d = dist(prev, curr);
      accum = 0;
    }
    accum += d;
    prev = curr;
  }
  if (dist(resampled[resampled.length - 1], points[points.length - 1]) > spacing * 0.3) {
    resampled.push(points[points.length - 1]);
  }
  return resampled;
}

function perpendicularDistance(pt, lineStart, lineEnd) {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const mag = Math.hypot(dx, dy);
  if (mag === 0) return dist(pt, lineStart);
  return Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / mag;
}

function rdp(points, epsilon) {
  if (points.length < 3) return points.slice();
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdp(points.slice(0, index + 1), epsilon);
    const right = rdp(points.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [points[0], points[end]];
}

function computePCA(points) {
  const n = points.length;
  let mx = 0, my = 0;
  for (const p of points) {
    mx += p.x;
    my += p.y;
  }
  mx /= n;
  my /= n;

  let cxx = 0, cyy = 0, cxy = 0;
  for (const p of points) {
    const dx = p.x - mx;
    const dy = p.y - my;
    cxx += dx * dx;
    cyy += dy * dy;
    cxy += dx * dy;
  }
  cxx /= n;
  cyy /= n;
  cxy /= n;

  const trace = cxx + cyy;
  const det = cxx * cyy - cxy * cxy;
  const disc = Math.max(0, (trace * trace) / 4 - det);
  const l1 = trace / 2 + Math.sqrt(disc);

  let angle = 0;
  if (Math.abs(cxy) > 1e-6) {
    angle = Math.atan2(l1 - cxx, cxy);
  } else if (cyy > cxx) {
    angle = Math.PI / 2;
  }

  // Snap only near cardinal axes (0, ±π/2, ±π) within 5° so tilted rectangles keep their true angle
  const cardinalAngles = [0, Math.PI / 2, -Math.PI / 2, Math.PI, -Math.PI];
  for (const ca of cardinalAngles) {
    if (Math.abs(angle - ca) < (5 * Math.PI) / 180) {
      angle = ca;
      break;
    }
  }

  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;

  for (const p of points) {
    const dx = p.x - mx;
    const dy = p.y - my;
    const u = dx * cos - dy * sin;
    const v = dx * sin + dy * cos;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const uMid = (minU + maxU) / 2;
  const vMid = (minV + maxV) / 2;
  const cx = mx + uMid * Math.cos(angle) - vMid * Math.sin(angle);
  const cy = my + uMid * Math.sin(angle) + vMid * Math.cos(angle);

  return {
    cx,
    cy,
    angle,
    width: maxU - minU,
    height: maxV - minV
  };
}

function pathLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += dist(pts[i], pts[i - 1]);
  return len;
}

function detectArrowhead(pts) {
  if (pts.length < 12) return null;
  const n = pts.length;
  const totalLen = pathLength(pts);
  const lookbackDist = Math.min(totalLen * 0.35, 75);

  let splitIdx = n - 1;
  let accum = 0;
  for (let i = n - 1; i > 0; i--) {
    accum += dist(pts[i], pts[i - 1]);
    if (accum >= lookbackDist) {
      splitIdx = i;
      break;
    }
  }

  if (splitIdx < 5) return null;

  const shaftPts = pts.slice(0, splitIdx + 1);
  const headPts = pts.slice(splitIdx);

  const shaftStart = shaftPts[0];
  const shaftEnd = shaftPts[shaftPts.length - 1];
  const shaftChord = dist(shaftStart, shaftEnd);
  const shaftLen = pathLength(shaftPts);

  if (shaftChord < 35 || shaftChord / shaftLen < 0.90) return null;

  const simplifiedHead = rdp(headPts, 6);
  if (simplifiedHead.length < 3 || simplifiedHead.length > 5) return null;

  const shaftAngle = Math.atan2(shaftEnd.y - shaftStart.y, shaftEnd.x - shaftStart.x);
  let maxLateral = 0;
  let tip = shaftEnd;
  let maxForward = -Infinity;

  for (const p of headPts) {
    const dx = p.x - shaftEnd.x;
    const dy = p.y - shaftEnd.y;
    const forward = dx * Math.cos(shaftAngle) + dy * Math.sin(shaftAngle);
    const lateral = Math.abs(-dx * Math.sin(shaftAngle) + dy * Math.cos(shaftAngle));
    if (lateral > maxLateral) maxLateral = lateral;
    if (forward > maxForward) {
      maxForward = forward;
      tip = p;
    }
  }

  if (maxLateral > 8 && maxLateral < shaftChord * 0.5) {
    return {
      type: "arrow",
      label: "Arrow",
      x1: shaftStart.x,
      y1: shaftStart.y,
      x2: tip.x,
      y2: tip.y,
      headSize: Math.max(14, Math.min(28, maxLateral * 1.35))
    };
  }
  return null;
}

function detectStar(pts, cx, cy, outerR) {
  if (pts.length < 32) return false;
  const radii = pts.map(p => dist(p, { x: cx, y: cy }));
  const minR = Math.min(...radii);
  const maxR = Math.max(...radii);
  if (maxR < 20 || minR / maxR > 0.58) return false;

  const smoothed = radii.map((r, i) => {
    const prev = radii[(i - 1 + radii.length) % radii.length];
    const next = radii[(i + 1) % radii.length];
    return (prev + r + next) / 3;
  });

  let peaks = 0;
  let valleys = 0;
  const minProminence = outerR * 0.28;

  for (let i = 1; i < smoothed.length - 1; i++) {
    if (smoothed[i] > smoothed[i - 1] && smoothed[i] > smoothed[i + 1] && smoothed[i] > outerR * 0.78) {
      peaks++;
    }
    if (smoothed[i] < smoothed[i - 1] && smoothed[i] < smoothed[i + 1] && (outerR - smoothed[i]) > minProminence) {
      valleys++;
    }
  }
  return peaks === 5 && valleys >= 4;
}

function angleBetweenSegments(pPrev, pCurr, pNext) {
  const v1x = pPrev.x - pCurr.x;
  const v1y = pPrev.y - pCurr.y;
  const v2x = pNext.x - pCurr.x;
  const v2y = pNext.y - pCurr.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 < 1e-4 || mag2 < 1e-4) return Math.PI;
  const cosTheta = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return Math.acos(cosTheta);
}

function prunePolygonVertices(verts) {
  let v = verts.slice();
  let changed = true;

  while (changed && v.length > 3) {
    changed = false;
    const n = v.length;
    const edges = [];
    let maxEdge = 0;

    for (let i = 0; i < n; i++) {
      const len = dist(v[i], v[(i + 1) % n]);
      edges.push(len);
      if (len > maxEdge) maxEdge = len;
    }

    let shortestIdx = 0;
    for (let i = 1; i < n; i++) {
      if (edges[i] < edges[shortestIdx]) shortestIdx = i;
    }

    // Only collapse genuinely tiny micro-segments (<= 6% of the longest line)
    if (maxEdge > 0 && edges[shortestIdx] <= maxEdge * 0.06) {
      const iA = shortestIdx;
      const iB = (shortestIdx + 1) % n;
      const pPrev = v[(iA - 1 + n) % n];
      const pA = v[iA];
      const pB = v[iB];
      const pNext = v[(iB + 1) % n];

      const denom = (pPrev.x - pA.x) * (pNext.y - pB.y) - (pPrev.y - pA.y) * (pNext.x - pB.x);
      let mergedPt = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 };

      if (Math.abs(denom) > 1e-4) {
        const t = ((pPrev.x - pNext.x) * (pNext.y - pB.y) - (pPrev.y - pNext.y) * (pNext.x - pB.x)) / denom;
        const ix = pPrev.x + t * (pA.x - pPrev.x);
        const iy = pPrev.y + t * (pA.y - pPrev.y);
        if (dist({ x: ix, y: iy }, mergedPt) < maxEdge * 0.25) {
          mergedPt = { x: ix, y: iy };
        }
      }

      const nextV = [];
      for (let k = 0; k < n; k++) {
        if (k === iA) {
          nextV.push(mergedPt);
        } else if (k !== iB) {
          nextV.push(v[k]);
        }
      }
      v = nextV;
      changed = true;
      continue;
    }

    let flattestIdx = -1;
    let maxAngle = 0;
    for (let i = 0; i < n; i++) {
      const ang = angleBetweenSegments(v[(i - 1 + n) % n], v[i], v[(i + 1) % n]);
      if (ang > maxAngle) {
        maxAngle = ang;
        flattestIdx = i;
      }
    }
    if (maxAngle > (162 * Math.PI) / 180) {
      v.splice(flattestIdx, 1);
      changed = true;
    }
  }

  return v;
}

function countSharpCorners(closedPts, diag) {
  const step = Math.max(2, Math.round((diag * 0.06) / 4));
  const n = closedPts.length - 1;
  if (n < step * 4) return 0;

  const turnAngles = [];
  for (let i = 0; i < n; i++) {
    const pPrev = closedPts[(i - step + n) % n];
    const pCurr = closedPts[i];
    const pNext = closedPts[(i + step) % n];
    const interior = angleBetweenSegments(pPrev, pCurr, pNext);
    turnAngles.push(Math.PI - interior);
  }

  let sharpCount = 0;
  const minCornerTurn = (36 * Math.PI) / 180;
  const minSpacing = Math.max(3, Math.floor(n / 10));
  let lastPeakIdx = -minSpacing;

  for (let i = 0; i < n; i++) {
    const prev = turnAngles[(i - 1 + n) % n];
    const curr = turnAngles[i];
    const next = turnAngles[(i + 1) % n];
    if (curr >= prev && curr > next && curr > minCornerTurn && (i - lastPeakIdx) >= minSpacing) {
      sharpCount++;
      lastPeakIdx = i;
    }
  }
  return sharpCount;
}

function buildEquilateralPolygon(verts, sides) {
  let cx = 0, cy = 0;
  for (const p of verts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= verts.length;
  cy /= verts.length;

  let avgR = 0;
  for (const p of verts) {
    avgR += dist(p, { x: cx, y: cy });
  }
  avgR /= verts.length;

  let startAngle = Math.atan2(verts[0].y - cy, verts[0].x - cx);
  if (Math.abs(startAngle - (-Math.PI / 2)) < (10 * Math.PI) / 180) {
    startAngle = -Math.PI / 2;
  }

  const poly = [];
  for (let i = 0; i < sides; i++) {
    const theta = startAngle + (i * 2 * Math.PI) / sides;
    poly.push({
      x: cx + avgR * Math.cos(theta),
      y: cy + avgR * Math.sin(theta)
    });
  }

  const sideLen = Math.round(2 * avgR * Math.sin(Math.PI / sides));
  const names = { 5: "Regular Pentagon", 6: "Regular Hexagon", 7: "Regular Heptagon", 8: "Regular Octagon" };
  return {
    type: "polygon",
    label: `${names[sides] || `${sides}-Gon`} (${sides} equal sides)`,
    cx,
    cy,
    radius: avgR,
    sides,
    startAngle,
    sideLen,
    vertices: poly
  };
}

function recognizeShape(rawPoints) {
  if (rawPoints.length < 6) return null;

  const pts = resamplePath(rawPoints, 4);
  const totalLen = pathLength(pts);
  if (totalLen < 24) return null;

  const first = pts[0];
  const last = pts[pts.length - 1];
  const endGap = dist(first, last);
  const pca = computePCA(pts);
  const diag = Math.hypot(pca.width, pca.height);

  const arrow = detectArrowhead(pts);
  if (arrow) return arrow;

  const isClosed = endGap < Math.max(28, diag * 0.24);

  if (!isClosed) {
    const straightness = endGap / totalLen;
    if (straightness > 0.93) {
      let x1 = first.x, y1 = first.y, x2 = last.x, y2 = last.y;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const step = Math.PI / 12;
      const snappedAng = Math.round(ang / step) * step;
      if (Math.abs(ang - snappedAng) < (6 * Math.PI) / 180) {
        const len = dist(first, last);
        x2 = x1 + len * Math.cos(snappedAng);
        y2 = y1 + len * Math.sin(snappedAng);
      }
      return {
        type: "line",
        label: "Straight Line",
        x1, y1, x2, y2
      };
    }

    const midPt = pts[Math.floor(pts.length / 2)];
    const ctrl = {
      x: 2 * midPt.x - 0.5 * (first.x + last.x),
      y: 2 * midPt.y - 0.5 * (first.y + last.y)
    };
    return {
      type: "arc",
      label: "Smooth Curve",
      x1: first.x,
      y1: first.y,
      cx: ctrl.x,
      cy: ctrl.y,
      x2: last.x,
      y2: last.y
    };
  }

  const closedPts = pts.slice();
  closedPts.push({ x: first.x, y: first.y });

  const rx = pca.width / 2;
  const ry = pca.height / 2;
  let radialErrSum = 0;
  const cos = Math.cos(-pca.angle);
  const sin = Math.sin(-pca.angle);

  for (const p of closedPts) {
    const dx = p.x - pca.cx;
    const dy = p.y - pca.cy;
    const u = (dx * cos - dy * sin) / Math.max(1, rx);
    const v = (dx * sin + dy * cos) / Math.max(1, ry);
    const normR = Math.hypot(u, v);
    radialErrSum += Math.abs(normR - 1);
  }
  const meanEllipseErr = radialErrSum / closedPts.length;
  const sharpCorners = countSharpCorners(closedPts, diag);

  if (meanEllipseErr < 0.115 && sharpCorners <= 2) {
    const aspect = Math.min(rx, ry) / Math.max(rx, ry);
    if (aspect > 0.84) {
      const r = (rx + ry) / 2;
      return {
        type: "ellipse",
        label: "Circle",
        cx: pca.cx,
        cy: pca.cy,
        rx: r,
        ry: r,
        angle: 0
      };
    }
    return {
      type: "ellipse",
      label: "Ellipse",
      cx: pca.cx,
      cy: pca.cy,
      rx,
      ry,
      angle: pca.angle
    };
  }

  const epsilon = Math.max(7, diag * 0.048);
  let simplified = rdp(closedPts, epsilon);
  if (simplified.length > 1 && dist(simplified[0], simplified[simplified.length - 1]) < epsilon * 1.2) {
    simplified.pop();
  }

  if (simplified.length >= 8 && detectStar(closedPts, pca.cx, pca.cy, Math.max(pca.width, pca.height) / 2)) {
    const outerR = Math.max(pca.width, pca.height) / 2;
    const innerR = outerR * 0.42;
    const starVerts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      starVerts.push({
        x: pca.cx + r * Math.cos(a),
        y: pca.cy + r * Math.sin(a)
      });
    }
    return {
      type: "polygon",
      label: "5-Point Star",
      cx: pca.cx,
      cy: pca.cy,
      radius: outerR,
      sides: 10,
      vertices: starVerts
    };
  }

  let corners = prunePolygonVertices(simplified);

  if (corners.length === 3) {
    return {
      type: "polygon",
      label: "Triangle",
      vertices: corners
    };
  }

  if (corners.length === 4) {
    const c0 = corners[0], c1 = corners[1], c2 = corners[2], c3 = corners[3];
    const d01 = dist(c0, c1);
    const d12 = dist(c1, c2);
    const d23 = dist(c2, c3);
    const d30 = dist(c3, c0);
    const oppMatch = Math.abs(d01 - d23) / Math.max(d01, d23) < 0.34 &&
                     Math.abs(d12 - d30) / Math.max(d12, d30) < 0.34;

    if (oppMatch) {
      const aspect = Math.min(pca.width, pca.height) / Math.max(pca.width, pca.height);
      const isSquare = aspect > 0.87;
      const w = isSquare ? (pca.width + pca.height) / 2 : pca.width;
      const h = isSquare ? w : pca.height;
      const hw = w / 2;
      const hh = h / 2;
      const c = Math.cos(pca.angle);
      const s = Math.sin(pca.angle);

      const local = [
        { x: -hw, y: -hh },
        { x:  hw, y: -hh },
        { x:  hw, y:  hh },
        { x: -hw, y:  hh }
      ];
      const rectVerts = local.map(pt => ({
        x: pca.cx + pt.x * c - pt.y * s,
        y: pca.cy + pt.x * s + pt.y * c
      }));

      return {
        type: "polygon",
        label: isSquare ? "Square" : "Rectangle",
        isRect: true,
        cx: pca.cx,
        cy: pca.cy,
        width: w,
        height: h,
        angle: pca.angle,
        vertices: rectVerts
      };
    }

    return {
      type: "polygon",
      label: "Quadrilateral",
      vertices: corners
    };
  }

  if (corners.length >= 5 && corners.length <= 8 && sharpCorners >= 3) {
    return buildEquilateralPolygon(corners, corners.length);
  }

  const aspect = Math.min(rx, ry) / Math.max(rx, ry);
  if (aspect > 0.84) {
    const r = (rx + ry) / 2;
    return {
      type: "ellipse",
      label: "Circle",
      cx: pca.cx,
      cy: pca.cy,
      rx: r,
      ry: r,
      angle: 0
    };
  }
  return {
    type: "ellipse",
    label: "Ellipse",
    cx: pca.cx,
    cy: pca.cy,
    rx,
    ry,
    angle: pca.angle
  };
}

function sampleShapePoints(shape, count = 80) {
  const out = [];
  if (shape.type === "line") {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      out.push({
        x: shape.x1 + (shape.x2 - shape.x1) * t,
        y: shape.y1 + (shape.y2 - shape.y1) * t
      });
    }
  } else if (shape.type === "arc") {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const mt = 1 - t;
      out.push({
        x: mt * mt * shape.x1 + 2 * mt * t * shape.cx + t * t * shape.x2,
        y: mt * mt * shape.y1 + 2 * mt * t * shape.cy + t * t * shape.y2
      });
    }
  } else if (shape.type === "ellipse") {
    const c = Math.cos(shape.angle || 0);
    const s = Math.sin(shape.angle || 0);
    for (let i = 0; i < count; i++) {
      const a = (i / (count - 1)) * Math.PI * 2;
      const lx = shape.rx * Math.cos(a);
      const ly = shape.ry * Math.sin(a);
      out.push({
        x: shape.cx + lx * c - ly * s,
        y: shape.cy + lx * s + ly * c
      });
    }
  } else if (shape.type === "polygon") {
    const verts = shape.vertices;
    const n = verts.length;
    const perEdge = Math.max(2, Math.floor(count / n));
    for (let e = 0; e < n; e++) {
      const a = verts[e];
      const b = verts[(e + 1) % n];
      for (let k = 0; k < perEdge; k++) {
        const t = k / perEdge;
        out.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t
        });
      }
    }
    out.push({ x: verts[0].x, y: verts[0].y });
  } else if (shape.type === "arrow") {
    const ang = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
    const hs = shape.headSize || 18;
    const spread = Math.PI / 6;
    const w1 = { x: shape.x2 - hs * Math.cos(ang - spread), y: shape.y2 - hs * Math.sin(ang - spread) };
    const w2 = { x: shape.x2 - hs * Math.cos(ang + spread), y: shape.y2 - hs * Math.sin(ang + spread) };
    const half = Math.max(4, Math.floor(count * 0.6));
    for (let i = 0; i < half; i++) {
      const t = i / (half - 1);
      out.push({ x: shape.x1 + (shape.x2 - shape.x1) * t, y: shape.y1 + (shape.y2 - shape.y1) * t });
    }
    out.push(w1, { x: shape.x2, y: shape.y2 }, w2);
  }
  return out;
}

function resampleFixedCount(points, count) {
  if (points.length === 0) return [];
  if (points.length === 1) return Array(count).fill(points[0]);
  const total = pathLength(points);
  const step = total / (count - 1);
  const out = [points[0]];
  let accum = 0;
  let prev = points[0];

  for (let i = 1; i < points.length && out.length < count - 1; i++) {
    let curr = points[i];
    let d = dist(prev, curr);
    while (accum + d >= step && out.length < count - 1 && d > 1e-6) {
      const t = (step - accum) / d;
      const np = { x: prev.x + t * (curr.x - prev.x), y: prev.y + t * (curr.y - prev.y) };
      out.push(np);
      prev = np;
      d = dist(prev, curr);
      accum = 0;
    }
    accum += d;
    prev = curr;
  }
  while (out.length < count) out.push(points[points.length - 1]);
  return out;
}

function shapeToStrokePoints(shape, avgP = 0.5) {
  let raw = [];
  if (shape.type === "line") {
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      raw.push({ x: shape.x1 + (shape.x2 - shape.x1) * t, y: shape.y1 + (shape.y2 - shape.y1) * t });
    }
  } else if (shape.type === "arc") {
    raw = sampleShapePoints(shape, 28);
  } else if (shape.type === "ellipse") {
    raw = sampleShapePoints(shape, 49);
  } else if (shape.type === "polygon") {
    raw = [...shape.vertices, shape.vertices[0]];
  } else if (shape.type === "arrow") {
    const ang = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
    const hs = shape.headSize || 18;
    const spread = Math.PI / 6;
    const w1 = { x: shape.x2 - hs * Math.cos(ang - spread), y: shape.y2 - hs * Math.sin(ang - spread) };
    const w2 = { x: shape.x2 - hs * Math.cos(ang + spread), y: shape.y2 - hs * Math.sin(ang + spread) };
    raw = [{ x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 }, w1, { x: shape.x2, y: shape.y2 }, w2];
  }
  return raw.map((pt) => ({
    x: Math.round(pt.x * 10) / 10,
    y: Math.round(pt.y * 10) / 10,
    p: avgP
  }));
}

function updateSnappedShapeWithPointer(shape, pt) {
  if (shape.type === "line" || shape.type === "arrow") {
    shape.x2 = pt.x;
    shape.y2 = pt.y;
  } else if (shape.type === "ellipse") {
    const dx = pt.x - shape.cx;
    const dy = pt.y - shape.cy;
    const r = Math.max(12, Math.hypot(dx, dy));
    if (shape.label === "Circle") {
      shape.rx = r;
      shape.ry = r;
    } else {
      const aspect = shape.ry / Math.max(1, shape.rx);
      shape.rx = r;
      shape.ry = Math.max(10, r * aspect);
      shape.angle = Math.atan2(dy, dx);
    }
  } else if (shape.type === "polygon" && shape.isRect) {
    const dx = pt.x - shape.cx;
    const dy = pt.y - shape.cy;
    const diagR = Math.max(16, Math.hypot(dx, dy));
    const baseDiag = Math.hypot(shape.origWidth, shape.origHeight);
    const scale = diagR / Math.max(1, baseDiag / 2);

    const newW = shape.origWidth * scale;
    const newH = shape.origHeight * scale;
    const baseCornerAngle = Math.atan2(shape.origHeight / 2, shape.origWidth / 2);
    const newAngle = Math.atan2(dy, dx) - baseCornerAngle;

    const hw = newW / 2;
    const hh = newH / 2;
    const c = Math.cos(newAngle);
    const s = Math.sin(newAngle);

    const local = [
      { x: -hw, y: -hh },
      { x:  hw, y: -hh },
      { x:  hw, y:  hh },
      { x: -hw, y:  hh }
    ];
    shape.vertices = local.map(v => ({
      x: shape.cx + v.x * c - v.y * s,
      y: shape.cy + v.x * s + v.y * c
    }));
  } else if (shape.type === "polygon" && shape.origVertices) {
    if (shape.cx === undefined || shape.cy === undefined) {
      let sx = 0, sy = 0;
      for (const v of shape.origVertices) { sx += v.x; sy += v.y; }
      shape.cx = sx / shape.origVertices.length;
      shape.cy = sy / shape.origVertices.length;
      shape.baseRadius = Math.max(1, Math.hypot(pt.x - shape.cx, pt.y - shape.cy));
      shape.baseAngle = Math.atan2(pt.y - shape.cy, pt.x - shape.cx);
    }
    const dx = pt.x - shape.cx;
    const dy = pt.y - shape.cy;
    const newR = Math.max(14, Math.hypot(dx, dy));
    const newAngle = Math.atan2(dy, dx);
    const dTheta = newAngle - shape.baseAngle;
    const scale = newR / Math.max(1, shape.baseRadius);

    shape.vertices = shape.origVertices.map(v => {
      const vx = (v.x - shape.cx) * scale;
      const vy = (v.y - shape.cy) * scale;
      return {
        x: shape.cx + vx * Math.cos(dTheta) - vy * Math.sin(dTheta),
        y: shape.cy + vx * Math.sin(dTheta) + vy * Math.cos(dTheta)
      };
    });
  }
}

export class HandwrittenEditor {
  constructor(canvasEl, onStateChange, onShapeSnap = null) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext("2d", { desynchronized: true });
    this.onStateChange = onStateChange;
    this.onShapeSnap = onShapeSnap;

    this.activeSide = "question"; // "question" | "answer"
    this.sides = {
      question: { strokes: [], undoStack: [], redoStack: [], bg: "plain" },
      answer: { strokes: [], undoStack: [], redoStack: [], bg: "plain" }
    };

    this.tool = "pen"; // "pen" | "highlighter" | "eraser" | "select"
    this.color = PRESET_COLORS[0];
    this.brushSize = 3;
    this.zoom = 1;
    this.stylusOnly = false;
    this.holdShapeDelayMs = 420;
    this.holdMoveTolerance = 9;
    this.dirty = false;

    this.selectedIndices = [];
    this.clipboard = [];

    this._drawing = false;
    this._currentStroke = null;
    this._activePointerId = null;

    // Selection move / resize / rotate / freehand lasso state
    this._selectMode = null; // "move" | "resize" | "rotate" | "lasso"
    this._dragStartPt = null;
    this._dragLastPt = null;
    this._dragMoved = false;
    this._lassoPoints = [];
    this._resizeHandle = null;
    this._origStrokesMap = null;
    this._rotateCenter = null;
    this._rotateStartAngle = 0;
    this._currentRotateDeg = 0;

    // Eraser cursor ring
    this._eraserCursorPt = null;

    // S Pen side-button temporary eraser state
    this._tempEraserActive = false;
    this._toolBeforeTempEraser = null;

    // Hold-at-end shape recognition + morph + live resize/rotate state
    this._holdTimer = null;
    this._holdAnchorPt = null;
    this._shapedInPlace = false;
    this._snappedShape = null;
    this._snapPulse = null;
    this._snappedAvgP = 0.5;
    this._morphAnim = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (e) => this._onPointerDown(e));
    this.canvas.addEventListener("pointermove", (e) => this._onPointerMove(e));
    this.canvas.addEventListener("pointerup", (e) => this._onPointerUp(e));
    this.canvas.addEventListener("pointercancel", (e) => this._onPointerCancel(e));
    this.canvas.addEventListener("pointerover", (e) => this._onPointerHoverCheck(e));
    this.canvas.addEventListener("lostpointercapture", () => this._restoreTempEraser());
    this.canvas.addEventListener("pointerleave", () => {
      if (this._eraserCursorPt) {
        this._eraserCursorPt = null;
        this.render();
      }
      if (!this._drawing) this._restoreTempEraser();
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => this._restoreTempEraser());
  }

  _isPenSideButton(e) {
    if (e.pointerType !== "pen") return false;
    return e.button === 5 || (e.buttons & 32) !== 0 || e.button === 2 || (e.buttons & 2) !== 0;
  }

  _onPointerHoverCheck(e) {
    if (this._isPenSideButton(e)) {
      this._activateTempEraser();
    }
  }

  _activateTempEraser() {
    if (this._tempEraserActive || this.tool === "eraser") return;
    this._toolBeforeTempEraser = this.tool;
    this.tool = "eraser";
    this._tempEraserActive = true;
    this._notify();
  }

  _restoreTempEraser() {
    if (!this._tempEraserActive) return;
    this.tool = this._toolBeforeTempEraser || "pen";
    this._toolBeforeTempEraser = null;
    this._tempEraserActive = false;
    this._eraserCursorPt = null;
    this.render();
    this._notify();
  }

  _clearHoldTimer() {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
  }

  _scheduleHoldShapeCheck(pt) {
    if (this._shapedInPlace) return;
    if (!this._holdAnchorPt) {
      this._holdAnchorPt = pt;
    } else {
      const movedDist = Math.hypot(pt.x - this._holdAnchorPt.x, pt.y - this._holdAnchorPt.y);
      if (movedDist <= this.holdMoveTolerance) {
        return;
      }
      this._holdAnchorPt = pt;
    }

    this._clearHoldTimer();
    this._holdTimer = setTimeout(() => {
      this._holdTimer = null;
      if (!this._drawing || !this._currentStroke || this._currentStroke.tool !== "pen" || this._shapedInPlace) {
        return;
      }
      const recognized = recognizeShape(this._currentStroke.points);
      if (recognized) {
        const rawPts = this._currentStroke.points;
        const avgP = Math.round((rawPts.reduce((s, p) => s + (p.p ?? 0.5), 0) / rawPts.length) * 100) / 100;
        this._snappedAvgP = avgP;
        if (recognized.type === "polygon" && recognized.isRect) {
          recognized.origWidth = recognized.width;
          recognized.origHeight = recognized.height;
        } else if (recognized.type === "polygon") {
          recognized.origVertices = recognized.vertices.map((v) => ({ ...v }));
          if (recognized.cx === undefined || recognized.cy === undefined) {
            let sx = 0, sy = 0;
            for (const v of recognized.origVertices) { sx += v.x; sy += v.y; }
            recognized.cx = sx / recognized.origVertices.length;
            recognized.cy = sy / recognized.origVertices.length;
          }
          recognized.baseRadius = Math.max(1, dist(pt, { x: recognized.cx, y: recognized.cy }));
          recognized.baseAngle = Math.atan2(pt.y - recognized.cy, pt.x - recognized.cx);
        }

        const N = 84;
        this._morphAnim = {
          startTime: performance.now(),
          duration: 180,
          fromPts: resampleFixedCount(rawPts, N),
          toPts: sampleShapePoints(recognized, N)
        };

        this._snappedShape = recognized;
        this._currentStroke.shape = structuredClone(recognized);
        this._currentStroke.points = shapeToStrokePoints(recognized, avgP);
        this._shapedInPlace = true;
        this._snapPulse = { x: pt.x, y: pt.y, startTime: performance.now() };
        this.render();
        if (this.onShapeSnap) this.onShapeSnap(recognized.label || recognized.type);
      }
    }, this.holdShapeDelayMs);
  }

  getEraserRadius() {
    return Math.max(14, this.brushSize * 3.5);
  }

  loadCard(cardData = null) {
    this._clearHoldTimer();
    this._restoreTempEraser();
    const qStrokes = cardData?.questionStrokes ? structuredClone(cardData.questionStrokes) : [];
    const aStrokes = cardData?.answerStrokes ? structuredClone(cardData.answerStrokes) : [];
    this.sides.question = {
      strokes: qStrokes,
      undoStack: [],
      redoStack: [],
      bg: cardData?.questionBg || "plain"
    };
    this.sides.answer = {
      strokes: aStrokes,
      undoStack: [],
      redoStack: [],
      bg: cardData?.answerBg || "plain"
    };
    this.activeSide = "question";
    this.selectedIndices = [];
    this._eraserCursorPt = null;
    this.dirty = false;
    this.zoom = 1;
    this.resizeAndRender();
    this._notify();
  }

  setSide(side) {
    if (side !== "question" && side !== "answer") return;
    this._clearHoldTimer();
    this.activeSide = side;
    this.selectedIndices = [];
    this._eraserCursorPt = null;
    this.resizeAndRender();
    this._notify();
  }

  setTool(nextTool) {
    this._clearHoldTimer();
    this._tempEraserActive = false;
    this._toolBeforeTempEraser = null;
    this.tool = nextTool;
    if (nextTool !== "select") {
      this.selectedIndices = [];
    }
    if (nextTool !== "eraser") {
      this._eraserCursorPt = null;
    }
    this.canvas.style.cursor = "crosshair";
    this.render();
    this._notify();
  }

  getSideState() {
    return this.sides[this.activeSide];
  }

  setPaperBg(bg) {
    this.getSideState().bg = bg;
    this.dirty = true;
    this.resizeAndRender();
    this._notify();
  }

  setZoom(nextZoom) {
    this.zoom = Math.max(0.6, Math.min(2.5, Number(nextZoom.toFixed(2))));
    this.resizeAndRender();
    this._notify();
  }

  resizeAndRender() {
    const wrap = this.canvas.parentElement;
    if (!wrap) return;
    const stage = wrap.parentElement;
    const availW = Math.max(300, (stage?.clientWidth || window.innerWidth) - 36);
    const availH = Math.max(220, (stage?.clientHeight || window.innerHeight - 200) - 36);

    const aspect = LOGICAL_W / LOGICAL_H;
    let baseW = availW;
    let baseH = baseW / aspect;
    if (baseH > availH) {
      baseH = availH;
      baseW = baseH * aspect;
    }

    const cssW = Math.round(baseW * this.zoom);
    const cssH = Math.round(baseH * this.zoom);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    wrap.style.width = `${cssW}px`;
    wrap.style.height = `${cssH}px`;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);

    this.render();
  }

  getSelectionBBox() {
    const strokes = this.getSideState().strokes;
    if (this.selectedIndices.length === 0) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const idx of this.selectedIndices) {
      const s = strokes[idx];
      if (!s) continue;
      const b = getStrokeBBox(s);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    if (!isFinite(minX)) return null;
    return { minX: minX - 6, minY: minY - 6, maxX: maxX + 6, maxY: maxY + 6 };
  }

  _getHandles(selBox) {
    if (!selBox) return { resize: [], rotate: null };
    const cx = (selBox.minX + selBox.maxX) / 2;
    const cy = (selBox.minY + selBox.maxY) / 2;
    const resize = [
      { id: "nw", x: selBox.minX, y: selBox.minY, ax: selBox.maxX, ay: selBox.maxY, sx: true, sy: true, cursor: "nwse-resize" },
      { id: "n",  x: cx,          y: selBox.minY, ax: cx,          ay: selBox.maxY, sx: false, sy: true, cursor: "ns-resize" },
      { id: "ne", x: selBox.maxX, y: selBox.minY, ax: selBox.minX, ay: selBox.maxY, sx: true, sy: true, cursor: "nesw-resize" },
      { id: "e",  x: selBox.maxX, y: cy,          ax: selBox.minX, ay: cy,          sx: true, sy: false, cursor: "ew-resize" },
      { id: "se", x: selBox.maxX, y: selBox.maxY, ax: selBox.minX, ay: selBox.minY, sx: true, sy: true, cursor: "nwse-resize" },
      { id: "s",  x: cx,          y: selBox.maxY, ax: cx,          ay: selBox.minY, sx: false, sy: true, cursor: "ns-resize" },
      { id: "sw", x: selBox.minX, y: selBox.maxY, ax: selBox.maxX, ay: selBox.minY, sx: true, sy: true, cursor: "nesw-resize" },
      { id: "w",  x: selBox.minX, y: cy,          ax: selBox.maxX, ay: cy,          sx: true, sy: false, cursor: "ew-resize" }
    ];
    const rotate = { x: cx, y: Math.max(18, selBox.minY - 28), cx, cy };
    return { resize, rotate };
  }

  _hitTestSelectionUI(pt, selBox) {
    if (!selBox) return null;
    const tol = Math.max(14, 18 / this.zoom);
    const { resize, rotate } = this._getHandles(selBox);
    if (rotate && Math.hypot(pt.x - rotate.x, pt.y - rotate.y) <= tol + 2) {
      return { type: "rotate", handle: rotate, cursor: ROTATE_CURSOR_URL };
    }
    for (const h of resize) {
      if (Math.hypot(pt.x - h.x, pt.y - h.y) <= tol) {
        return { type: "resize", handle: h, cursor: h.cursor };
      }
    }
    if (pt.x >= selBox.minX && pt.x <= selBox.maxX && pt.y >= selBox.minY && pt.y <= selBox.maxY) {
      return { type: "move", cursor: "move" };
    }
    return null;
  }

  isDraggingSelection() {
    return (
      this._drawing &&
      this.tool === "select" &&
      (this._selectMode === "move" || this._selectMode === "resize" || this._selectMode === "rotate" || this._selectMode === "lasso")
    );
  }

  render() {
    const side = this.getSideState();
    const scaleX = this.canvas.width / LOGICAL_W;
    const scaleY = this.canvas.height / LOGICAL_H;

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(scaleX, scaleY);

    drawPaperBackground(this.ctx, LOGICAL_W, LOGICAL_H, side.bg);
    for (const s of side.strokes) {
      drawSingleStroke(this.ctx, s);
    }
    if (this._currentStroke) {
      if (this._morphAnim) {
        const elapsed = performance.now() - this._morphAnim.startTime;
        const rawT = Math.min(1, elapsed / this._morphAnim.duration);
        const t = 1 - Math.pow(1 - rawT, 3);
        const interpPts = this._morphAnim.fromPts.map((p, i) => {
          const target = this._morphAnim.toPts[i] || p;
          return {
            x: p.x + (target.x - p.x) * t,
            y: p.y + (target.y - p.y) * t,
            p: this._snappedAvgP
          };
        });
        drawSingleStroke(this.ctx, {
          tool: "pen",
          color: this._currentStroke.color,
          width: this._currentStroke.width,
          points: interpPts
        });
        if (rawT >= 1) {
          this._morphAnim = null;
        }
        requestAnimationFrame(() => this.render());
      } else {
        drawSingleStroke(this.ctx, this._currentStroke);
      }
    }

    // Draw selection outline, 8 resize handles, and top-center rotate knob (hidden while actively rotating)
    const selBox = this.getSelectionBBox();
    if (selBox && this._selectMode === "rotate" && this._rotateCenter) {
      const { x: cx, y: cy } = this._rotateCenter;
      const degText = `${this._currentRotateDeg}°`;
      this.ctx.save();
      this.ctx.font = "600 13px 'JetBrains Mono', monospace";
      const tw = this.ctx.measureText(degText).width;
      const pw = Math.max(44, tw + 16);
      const ph = 26;
      this.ctx.fillStyle = "rgba(24, 24, 27, 0.88)";
      this.ctx.beginPath();
      this.ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, 8);
      this.ctx.fill();
      this.ctx.fillStyle = "#ffffff";
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.fillText(degText, cx, cy + 0.5);
      this.ctx.restore();
    } else if (selBox) {
      const { resize, rotate } = this._getHandles(selBox);
      this.ctx.save();
      const bw = selBox.maxX - selBox.minX;
      const bh = selBox.maxY - selBox.minY;
      this.ctx.fillStyle = "rgba(37, 99, 235, 0.05)";
      this.ctx.fillRect(selBox.minX, selBox.minY, bw, bh);
      this.ctx.strokeStyle = "#2563eb";
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([6, 4]);
      this.ctx.strokeRect(selBox.minX, selBox.minY, bw, bh);
      this.ctx.setLineDash([]);

      // Rotate stem + knob
      this.ctx.beginPath();
      this.ctx.moveTo((selBox.minX + selBox.maxX) / 2, selBox.minY);
      this.ctx.lineTo(rotate.x, rotate.y);
      this.ctx.stroke();

      this.ctx.beginPath();
      this.ctx.arc(rotate.x, rotate.y, 10, 0, Math.PI * 2);
      this.ctx.fillStyle = "#ffffff";
      this.ctx.fill();
      this.ctx.strokeStyle = "#2563eb";
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      // Tiny curved arrow inside rotate knob
      this.ctx.beginPath();
      this.ctx.arc(rotate.x, rotate.y, 4.5, -Math.PI * 0.7, Math.PI * 0.8);
      this.ctx.strokeStyle = "#2563eb";
      this.ctx.lineWidth = 1.6;
      this.ctx.stroke();

      // 8 resize handles
      const hs = 9;
      this.ctx.fillStyle = "#ffffff";
      this.ctx.strokeStyle = "#2563eb";
      this.ctx.lineWidth = 2;
      for (const h of resize) {
        this.ctx.fillRect(h.x - hs / 2, h.y - hs / 2, hs, hs);
        this.ctx.strokeRect(h.x - hs / 2, h.y - hs / 2, hs, hs);
      }
      this.ctx.restore();
    }

    // Draw freehand lasso selection path
    if (this._lassoPoints.length > 1) {
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.moveTo(this._lassoPoints[0].x, this._lassoPoints[0].y);
      for (let i = 1; i < this._lassoPoints.length; i++) {
        this.ctx.lineTo(this._lassoPoints[i].x, this._lassoPoints[i].y);
      }
      this.ctx.closePath();
      this.ctx.fillStyle = "rgba(37, 99, 235, 0.08)";
      this.ctx.fill();
      this.ctx.strokeStyle = "#2563eb";
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([5, 4]);
      this.ctx.stroke();
      this.ctx.restore();
    }

    // Draw brief snap pulse feedback ring
    if (this._snapPulse) {
      const age = performance.now() - this._snapPulse.startTime;
      if (age < 320) {
        const t = age / 320;
        this.ctx.save();
        this.ctx.strokeStyle = `rgba(37, 99, 235, ${1 - t})`;
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(this._snapPulse.x, this._snapPulse.y, 10 + t * 28, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.restore();
        requestAnimationFrame(() => this.render());
      } else {
        this._snapPulse = null;
      }
    }

    // Draw visible eraser radius ring
    if (this.tool === "eraser" && this._eraserCursorPt) {
      const r = this.getEraserRadius();
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.arc(this._eraserCursorPt.x, this._eraserCursorPt.y, r, 0, Math.PI * 2);
      this.ctx.fillStyle = "rgba(220, 38, 38, 0.08)";
      this.ctx.fill();
      this.ctx.strokeStyle = "rgba(24, 24, 27, 0.72)";
      this.ctx.lineWidth = 1.6;
      this.ctx.setLineDash([4, 3]);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  _toLogicalPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
    const p = this.tool !== "highlighter" && e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.5;
    return {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      p: Math.round(p * 100) / 100
    };
  }

  _pushUndoSnapshot() {
    const side = this.getSideState();
    side.undoStack.push(structuredClone(side.strokes));
    if (side.undoStack.length > 50) side.undoStack.shift();
    side.redoStack = [];
  }

  _hitTestStrokeIndex(pt) {
    const strokes = this.getSideState().strokes;
    const baseTol = Math.max(12, 18 / this.zoom);
    for (let i = strokes.length - 1; i >= 0; i--) {
      const s = strokes[i];
      const tol = baseTol + (s.width || 3) * (s.tool === "highlighter" ? 1.5 : 0.6);
      const pts = s.points;
      if (!pts || pts.length === 0) continue;
      if (pts.length === 1) {
        if (Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) <= tol) return i;
        continue;
      }
      for (let j = 1; j < pts.length; j++) {
        if (distPtToSegment(pt.x, pt.y, pts[j - 1].x, pts[j - 1].y, pts[j].x, pts[j].y) <= tol) {
          return i;
        }
      }
    }
    return -1;
  }

  _onPointerDown(e) {
    if (this.stylusOnly && e.pointerType !== "pen") return;
    this._clearHoldTimer();

    if (this._isPenSideButton(e)) {
      this._activateTempEraser();
    } else if (e.button !== 0 && e.pointerType === "mouse") {
      return;
    }

    e.preventDefault();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    this._activePointerId = e.pointerId;
    this._drawing = true;

    const pt = this._toLogicalPoint(e);

    if (this.tool === "select") {
      const selBox = this.getSelectionBBox();
      const uiHit = this._hitTestSelectionUI(pt, selBox);
      const strokes = this.getSideState().strokes;

      if (uiHit?.type === "rotate") {
        this._selectMode = "rotate";
        this._dragStartPt = pt;
        this._dragMoved = false;
        this._rotateCenter = { x: uiHit.handle.cx, y: uiHit.handle.cy };
        this._rotateStartAngle = Math.atan2(pt.y - uiHit.handle.cy, pt.x - uiHit.handle.cx);
        this._currentRotateDeg = 0;
        this._origStrokesMap = new Map(
          this.selectedIndices.map((idx) => [idx, structuredClone(strokes[idx].points)])
        );
        this.canvas.style.cursor = ROTATE_CURSOR_URL;
        this._notify();
        return;
      }

      if (uiHit?.type === "resize") {
        this._selectMode = "resize";
        this._dragStartPt = pt;
        this._dragMoved = false;
        this._resizeHandle = uiHit.handle;
        this._origStrokesMap = new Map(
          this.selectedIndices.map((idx) => [idx, structuredClone(strokes[idx].points)])
        );
        this.canvas.style.cursor = uiHit.cursor;
        this._notify();
        return;
      }

      if (uiHit?.type === "move") {
        this._selectMode = "move";
        this._dragStartPt = pt;
        this._dragLastPt = pt;
        this._dragMoved = false;
        this.canvas.style.cursor = "move";
        this._notify();
        return;
      }

      const hit = this._hitTestStrokeIndex(pt);
      if (hit !== -1) {
        if (e.shiftKey) {
          if (this.selectedIndices.includes(hit)) {
            this.selectedIndices = this.selectedIndices.filter((i) => i !== hit);
          } else {
            this.selectedIndices.push(hit);
          }
        } else {
          this.selectedIndices = [hit];
        }
        this._selectMode = "move";
        this._dragStartPt = pt;
        this._dragLastPt = pt;
        this._dragMoved = false;
        this.canvas.style.cursor = "move";
        this.render();
        this._notify();
        return;
      }

      // Start freehand lasso selection
      this.selectedIndices = [];
      this._selectMode = "lasso";
      this._dragStartPt = pt;
      this._lassoPoints = [pt];
      this.render();
      this._notify();
      return;
    }

    if (this.tool === "eraser") {
      this._eraserCursorPt = pt;
      this._eraseAt(pt);
      this.render();
      return;
    }

    this._pushUndoSnapshot();
    this._shapedInPlace = false;
    this._snappedShape = null;
    this._snapPulse = null;
    this._snappedAvgP = 0.5;
    this._holdAnchorPt = null;
    this._currentStroke = {
      tool: this.tool,
      color: this.color,
      width: this.brushSize,
      points: [pt]
    };
    if (this.tool === "pen") {
      this._scheduleHoldShapeCheck(pt);
    }
    this.render();
  }

  _onPointerMove(e) {
    if (this.stylusOnly && e.pointerType !== "pen") return;

    if (this._isPenSideButton(e) && !this._tempEraserActive) {
      this._activateTempEraser();
    } else if (this._tempEraserActive && e.pointerType === "pen" && !this._isPenSideButton(e)) {
      this._restoreTempEraser();
    }

    // Hover feedback when not dragging
    if (!this._drawing) {
      const pt = this._toLogicalPoint(e);
      if (this.tool === "eraser") {
        this._eraserCursorPt = pt;
        this.canvas.style.cursor = "none";
        this.render();
      } else if (this.tool === "select") {
        const selBox = this.getSelectionBBox();
        const uiHit = this._hitTestSelectionUI(pt, selBox);
        if (uiHit) {
          this.canvas.style.cursor = uiHit.cursor;
        } else if (this._hitTestStrokeIndex(pt) !== -1) {
          this.canvas.style.cursor = "move";
        } else {
          this.canvas.style.cursor = "crosshair";
        }
      } else {
        this.canvas.style.cursor = "crosshair";
      }
      return;
    }

    if (e.pointerId !== this._activePointerId) return;
    e.preventDefault();

    if (this.tool === "select") {
      const pt = this._toLogicalPoint(e);
      const strokes = this.getSideState().strokes;

      if (this._selectMode === "rotate" && this._origStrokesMap && this._rotateCenter) {
        if (!this._dragMoved && Math.hypot(pt.x - this._dragStartPt.x, pt.y - this._dragStartPt.y) > 2) {
          this._pushUndoSnapshot();
          this._dragMoved = true;
          this._notify();
        }
        if (this._dragMoved) {
          const { x: cx, y: cy } = this._rotateCenter;
          const angle = Math.atan2(pt.y - cy, pt.x - cx) - this._rotateStartAngle;
          let deg = Math.round((angle * 180) / Math.PI) % 360;
          if (deg > 180) deg -= 360;
          if (deg < -180) deg += 360;
          this._currentRotateDeg = deg;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          for (const [idx, origPts] of this._origStrokesMap.entries()) {
            const s = strokes[idx];
            if (!s) continue;
            delete s.shape;
            s.points = origPts.map((op) => {
              const dx = op.x - cx;
              const dy = op.y - cy;
              return {
                x: Math.round((cx + dx * cosA - dy * sinA) * 10) / 10,
                y: Math.round((cy + dx * sinA + dy * cosA) * 10) / 10,
                p: op.p
              };
            });
          }
          this.render();
        }
      } else if (this._selectMode === "resize" && this._origStrokesMap && this._resizeHandle) {
        if (!this._dragMoved && Math.hypot(pt.x - this._dragStartPt.x, pt.y - this._dragStartPt.y) > 2) {
          this._pushUndoSnapshot();
          this._dragMoved = true;
          this._notify();
        }
        if (this._dragMoved) {
          const h = this._resizeHandle;
          const denomX = this._dragStartPt.x - h.ax;
          const denomY = this._dragStartPt.y - h.ay;
          let sx = h.sx && Math.abs(denomX) > 6 ? (pt.x - h.ax) / denomX : 1;
          let sy = h.sy && Math.abs(denomY) > 6 ? (pt.y - h.ay) / denomY : 1;
          sx = Math.max(0.12, Math.min(8, sx));
          sy = Math.max(0.12, Math.min(8, sy));
          if (e.shiftKey && h.sx && h.sy) {
            const u = Math.max(sx, sy);
            sx = u;
            sy = u;
          }
          for (const [idx, origPts] of this._origStrokesMap.entries()) {
            const s = strokes[idx];
            if (!s) continue;
            delete s.shape;
            s.points = origPts.map((op) => ({
              x: Math.round((h.ax + (op.x - h.ax) * sx) * 10) / 10,
              y: Math.round((h.ay + (op.y - h.ay) * sy) * 10) / 10,
              p: op.p
            }));
          }
          this.render();
        }
      } else if (this._selectMode === "move" && this.selectedIndices.length > 0) {
        const dx = pt.x - this._dragLastPt.x;
        const dy = pt.y - this._dragLastPt.y;
        if (!this._dragMoved && Math.hypot(pt.x - this._dragStartPt.x, pt.y - this._dragStartPt.y) > 2) {
          this._pushUndoSnapshot();
          this._dragMoved = true;
          this._notify();
        }
        if (this._dragMoved && (dx !== 0 || dy !== 0)) {
          for (const idx of this.selectedIndices) {
            const s = strokes[idx];
            if (!s) continue;
            delete s.shape;
            for (const p of s.points) {
              p.x = Math.round((p.x + dx) * 10) / 10;
              p.y = Math.round((p.y + dy) * 10) / 10;
            }
          }
          this._dragLastPt = pt;
          this.render();
        }
      } else if (this._selectMode === "lasso") {
        const last = this._lassoPoints[this._lassoPoints.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 4) {
          this._lassoPoints.push(pt);
          this.render();
        }
      }
      return;
    }

    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events) {
      const pt = this._toLogicalPoint(ev);
      if (this.tool === "eraser") {
        this._eraserCursorPt = pt;
        this._eraseAt(pt);
      } else if (this._currentStroke && this._shapedInPlace && this._snappedShape) {
        this._morphAnim = null;
        updateSnappedShapeWithPointer(this._snappedShape, pt);
        this._currentStroke.shape = structuredClone(this._snappedShape);
        this._currentStroke.points = shapeToStrokePoints(this._snappedShape, this._snappedAvgP);
      } else if (this._currentStroke && !this._shapedInPlace) {
        const pts = this._currentStroke.points;
        const last = pts[pts.length - 1];
        const stepDist = Math.hypot(pt.x - last.x, pt.y - last.y);
        if (stepDist >= 1.5) {
          pts.push(pt);
        }
        if (this.tool === "pen") {
          this._scheduleHoldShapeCheck(pt);
        }
      }
    }
    this.render();
  }

  _onPointerUp(e) {
    this._clearHoldTimer();
    if (!this._drawing || e.pointerId !== this._activePointerId) {
      this._restoreTempEraser();
      return;
    }
    this._drawing = false;
    this._activePointerId = null;

    if (this.tool === "select") {
      if ((this._selectMode === "move" || this._selectMode === "resize" || this._selectMode === "rotate") && this._dragMoved) {
        this.dirty = true;
      } else if (this._selectMode === "lasso" && this._lassoPoints.length > 2) {
        const poly = this._lassoPoints;
        const strokes = this.getSideState().strokes;
        const hits = [];
        strokes.forEach((s, idx) => {
          const pts = s.points || [];
          if (pts.length === 0) return;
          const insideCount = pts.filter((p) => pointInPolygon(p.x, p.y, poly)).length;
          if (insideCount > 0 && insideCount >= Math.ceil(pts.length * 0.25)) {
            hits.push(idx);
          }
        });
        this.selectedIndices = hits;
      }
      this._lassoPoints = [];
      this._origStrokesMap = null;
      this._resizeHandle = null;
      this._rotateCenter = null;
      this._selectMode = null;
      this._dragMoved = false;
      this.render();
      this._notify();
      this._restoreTempEraser();
      return;
    }

    if (this._currentStroke) {
      const finished = this._currentStroke;
      this._currentStroke = null;

      this._shapedInPlace = false;
      this._snappedShape = null;
      this._snapPulse = null;
      this._morphAnim = null;
      this._snappedAvgP = 0.5;
      this._holdAnchorPt = null;
      this.getSideState().strokes.push(finished);
      this.dirty = true;
      this.render();
      this._notify();
    }

    if (this.tool === "eraser") {
      this.render();
    }
    this._restoreTempEraser();
  }

  _onPointerCancel(e) {
    this._clearHoldTimer();
    this._onPointerUp(e);
    this._restoreTempEraser();
  }

  _eraseAt(pt) {
    const side = this.getSideState();
    const radius = this.getEraserRadius();
    const rSq = radius * radius;

    const hitIndex = side.strokes.findIndex((stroke) =>
      stroke.points.some((p) => {
        const dx = p.x - pt.x;
        const dy = p.y - pt.y;
        return dx * dx + dy * dy <= rSq;
      })
    );

    if (hitIndex !== -1) {
      this._pushUndoSnapshot();
      side.strokes.splice(hitIndex, 1);
      this.selectedIndices = [];
      this.dirty = true;
      this.render();
      this._notify();
    }
  }

  // Selection Edit Actions
  hasSelection() {
    return this.selectedIndices.length > 0;
  }

  copySelection() {
    if (!this.hasSelection()) return false;
    const strokes = this.getSideState().strokes;
    this.clipboard = this.selectedIndices
      .map((i) => strokes[i])
      .filter(Boolean)
      .map((s) => structuredClone(s));
    this._notify();
    return this.clipboard.length > 0;
  }

  deleteSelection() {
    if (!this.hasSelection()) return false;
    this._pushUndoSnapshot();
    const side = this.getSideState();
    const toRemove = new Set(this.selectedIndices);
    side.strokes = side.strokes.filter((_, idx) => !toRemove.has(idx));
    this.selectedIndices = [];
    this.dirty = true;
    this.render();
    this._notify();
    return true;
  }

  cutSelection() {
    if (!this.copySelection()) return false;
    return this.deleteSelection();
  }

  pasteClipboard() {
    if (!this.clipboard || this.clipboard.length === 0) return false;
    this._pushUndoSnapshot();
    const side = this.getSideState();
    const newIndices = [];
    for (const item of this.clipboard) {
      const clone = structuredClone(item);
      delete clone.shape;
      for (const p of clone.points) {
        p.x = Math.min(LOGICAL_W - 10, Math.round((p.x + 24) * 10) / 10);
        p.y = Math.min(LOGICAL_H - 10, Math.round((p.y + 24) * 10) / 10);
      }
      side.strokes.push(clone);
      newIndices.push(side.strokes.length - 1);
    }
    this.tool = "select";
    this.selectedIndices = newIndices;
    this.dirty = true;
    this.render();
    this._notify();
    return true;
  }

  undo() {
    this._clearHoldTimer();
    const side = this.getSideState();
    if (side.undoStack.length === 0) return;
    side.redoStack.push(structuredClone(side.strokes));
    side.strokes = side.undoStack.pop();
    this.selectedIndices = [];
    this.dirty = true;
    this.render();
    this._notify();
  }

  redo() {
    this._clearHoldTimer();
    const side = this.getSideState();
    if (side.redoStack.length === 0) return;
    side.undoStack.push(structuredClone(side.strokes));
    side.strokes = side.redoStack.pop();
    this.selectedIndices = [];
    this.dirty = true;
    this.render();
    this._notify();
  }

  clearCurrent() {
    this._clearHoldTimer();
    const side = this.getSideState();
    if (side.strokes.length === 0) return;
    this._pushUndoSnapshot();
    side.strokes = [];
    this.selectedIndices = [];
    this.dirty = true;
    this.render();
    this._notify();
  }

  exportData() {
    return {
      questionStrokes: structuredClone(this.sides.question.strokes),
      answerStrokes: structuredClone(this.sides.answer.strokes),
      questionBg: this.sides.question.bg,
      answerBg: this.sides.answer.bg
    };
  }

  _notify() {
    if (this.onStateChange) this.onStateChange();
  }
  }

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

export function drawSingleStroke(ctx, stroke) {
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

  // Snapped geometry: crisp segments with sharp corners
  if (stroke.snapped && pts.length > 1) {
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.5, baseWidth);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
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

// --- Farthest-Vertex Corner Finding + Oriented Shape Beautification ---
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

function smoothPenJitter(points) {
  if (!points || points.length < 4) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    out.push({
      x: Math.round((0.2 * prev.x + 0.6 * curr.x + 0.2 * next.x) * 10) / 10,
      y: Math.round((0.2 * prev.y + 0.6 * curr.y + 0.2 * next.y) * 10) / 10,
      p: curr.p !== undefined ? curr.p : 0.5
    });
  }
  out.push(points[points.length - 1]);
  return out;
}

function rdpSimplify(points, epsilon) {
  if (points.length <= 2) return points;
  const first = points[0];
  const last = points[points.length - 1];
  let maxDist = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distPtToSegment(points[i].x, points[i].y, first.x, first.y, last.x, last.y);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function polyMeanError(points, verts) {
  let errSum = 0;
  for (const pt of points) {
    let best = Infinity;
    for (let i = 0; i < verts.length - 1; i++) {
      const d = distPtToSegment(pt.x, pt.y, verts[i].x, verts[i].y, verts[i + 1].x, verts[i + 1].y);
      if (d < best) best = d;
    }
    errSum += best;
  }
  return errSum / points.length;
}

function makeCleanRectFromQuad(q, avgP) {
  // q = [p0, p1, p2, p3]
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4;
  const cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  // Estimate primary edge angle from edge 0->1 and opposite 3->2
  const dx1 = q[1].x - q[0].x, dy1 = q[1].y - q[0].y;
  const dx2 = q[2].x - q[3].x, dy2 = q[2].y - q[3].y;
  let angle = Math.atan2(dy1 + dy2, dx1 + dx2);
  // Snap to 0/90/180/-90 if within 10 deg
  const snapped = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(angle - snapped) <= (10 * Math.PI) / 180) angle = snapped;

  const cosA = Math.cos(-angle), sinA = Math.sin(-angle);
  let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
  for (const p of q) {
    const u = (p.x - cx) * cosA - (p.y - cy) * sinA;
    const v = (p.x - cx) * sinA + (p.y - cy) * cosA;
    if (u < minU) minU = u;
    if (v < minV) minV = v;
    if (u > maxU) maxU = u;
    if (v > maxV) maxV = v;
  }
  const w = maxU - minU;
  const h = maxV - minV;
  const isSquare = Math.abs(w - h) / Math.max(w, h) < 0.16;
  const hw = isSquare ? (w + h) / 4 : w / 2;
  const hh = isSquare ? (w + h) / 4 : h / 2;
  const cosR = Math.cos(angle), sinR = Math.sin(angle);
  const pts = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
    [-hw, -hh]
  ].map(([u, v]) => ({
    x: Math.round((cx + u * cosR - v * sinR) * 10) / 10,
    y: Math.round((cy + u * sinR + v * cosR) * 10) / 10,
    p: avgP
  }));
  return { type: isSquare ? "square" : "rectangle", points: pts };
}

function pruneTinyMicroSides(verts, maxSideRatio = 0.08) {
  let v = verts.slice();
  let changed = true;
  while (changed && v.length > 4) {
    changed = false;
    const n = v.length;
    const lens = [];
    let maxLen = 0;
    for (let i = 0; i < n; i++) {
      const a = v[i];
      const b = v[(i + 1) % n];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      lens.push(d);
      if (d > maxLen) maxLen = d;
    }
    let minIdx = 0;
    for (let i = 1; i < n; i++) {
      if (lens[i] < lens[minIdx]) minIdx = i;
    }
    if (maxLen > 0 && lens[minIdx] <= maxLen * maxSideRatio) {
      const iA = minIdx;
      const iB = (minIdx + 1) % n;
      const mid = { x: (v[iA].x + v[iB].x) / 2, y: (v[iA].y + v[iB].y) / 2 };
      const nextV = [];
      for (let k = 0; k < n; k++) {
        if (k === iA) nextV.push(mid);
        else if (k !== iB) nextV.push(v[k]);
      }
      v = nextV;
      changed = true;
    }
  }
  return v;
}

function makeEqualSidePolygon(verts, avgP) {
  const n = verts.length;
  if (n < 5) return null;
  let cx = 0, cy = 0;
  for (const p of verts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= n;
  cy /= n;

  let avgR = 0;
  for (const p of verts) {
    avgR += Math.hypot(p.x - cx, p.y - cy);
  }
  avgR /= n;
  if (avgR < 14) return null;

  const baseAngle = Math.atan2(verts[0].y - cy, verts[0].x - cx);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const theta = baseAngle + (i * 2 * Math.PI) / n;
    pts.push({
      x: Math.round((cx + avgR * Math.cos(theta)) * 10) / 10,
      y: Math.round((cy + avgR * Math.sin(theta)) * 10) / 10,
      p: avgP
    });
  }
  return { type: `polygon_${n}`, points: pts };
}

export function recognizeGeometry(points) {
  if (!points || points.length < 6) return null;
  let totalLen = 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let sumP = 0, mx = 0, my = 0;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
    mx += pt.x;
    my += pt.y;
    sumP += pt.p !== undefined ? pt.p : 0.5;
    if (i > 0) totalLen += Math.hypot(pt.x - points[i - 1].x, pt.y - points[i - 1].y);
  }
  if (totalLen < 42) return null;

  mx /= points.length;
  my /= points.length;
  const avgP = Math.round((sumP / points.length) * 100) / 100;
  const start = points[0];
  const end = points[points.length - 1];
  const endDist = Math.hypot(end.x - start.x, end.y - start.y);

  // 1. Straight Line (with 15-degree / H / V snapping when close)
  if (endDist >= 40 && totalLen / endDist < 1.15) {
    let maxDev = 0;
    for (const pt of points) {
      const d = distPtToSegment(pt.x, pt.y, start.x, start.y, end.x, end.y);
      if (d > maxDev) maxDev = d;
    }
    if (maxDev <= Math.max(10, 0.06 * endDist)) {
      let ex = end.x;
      let ey = end.y;
      const rawAngle = Math.atan2(ey - start.y, ex - start.x);
      const snapAngle = Math.round(rawAngle / (Math.PI / 12)) * (Math.PI / 12);
      if (Math.abs(rawAngle - snapAngle) <= (6 * Math.PI) / 180) {
        ex = start.x + endDist * Math.cos(snapAngle);
        ey = start.y + endDist * Math.sin(snapAngle);
      }
      const linePts = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        linePts.push({
          x: Math.round((start.x + (ex - start.x) * t) * 10) / 10,
          y: Math.round((start.y + (ey - start.y) * t) * 10) / 10,
          p: avgP
        });
      }
      return { type: "line", points: linePts };
    }
  }

  // Must be closed enough for polygons / circles (keeps handwriting as ink)
  const wBox = maxX - minX;
  const hBox = maxY - minY;
  const diag = Math.hypot(wBox, hBox);
  if (wBox < 26 || hBox < 26 || endDist > Math.max(55, 0.28 * totalLen)) {
    return null;
  }

  // 2. Circle / Ellipse check first with tight radial tolerance (squares have corners at ~1.41x radius so they fail this)
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = wBox / 2;
  const ry = hBox / 2;
  if (rx > 12 && ry > 12) {
    let radErr = 0;
    for (const pt of points) {
      const nx = (pt.x - cx) / rx;
      const ny = (pt.y - cy) / ry;
      radErr += Math.abs(nx * nx + ny * ny - 1);
    }
    const meanRadErr = radErr / points.length;
    const expectedCirc = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
    if (meanRadErr < 0.14 && totalLen > expectedCirc * 0.78 && totalLen < expectedCirc * 1.28) {
      const isCircle = Math.abs(rx - ry) / Math.max(rx, ry) < 0.18;
      const finalRx = isCircle ? (rx + ry) / 2 : rx;
      const finalRy = isCircle ? (rx + ry) / 2 : ry;
      const ellipsePts = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        ellipsePts.push({
          x: Math.round((cx + finalRx * Math.cos(a)) * 10) / 10,
          y: Math.round((cy + finalRy * Math.sin(a)) * 10) / 10,
          p: avgP
        });
      }
      return { type: isCircle ? "circle" : "ellipse", points: ellipsePts };
    }
  }

  // 3. Reorder closed loop to start at the vertex farthest from centroid (fixes mid-edge starts!)
  let farIdx = 0;
  let farDist = -1;
  for (let i = 0; i < points.length; i++) {
    const d = Math.hypot(points[i].x - mx, points[i].y - my);
    if (d > farDist) {
      farDist = d;
      farIdx = i;
    }
  }
  const reordered = [...points.slice(farIdx), ...points.slice(0, farIdx), points[farIdx]];

  // 4. Polygon Corner Finding (3 corners = Triangle, 4 corners = Rectangle/Square/Quad, 5+ = Equal-sided Polygon)
  const maxPolyErr = Math.max(12, 0.068 * diag);
  for (const factor of [0.055, 0.075, 0.095, 0.115]) {
    let simp = rdpSimplify(reordered, Math.max(9, factor * diag));
    if (simp.length > 5) {
      const prunedVerts = pruneTinyMicroSides(simp.slice(0, -1), 0.08);
      simp = [...prunedVerts, prunedVerts[0]];
    }
    if (simp.length === 4) {
      const [p0, p1, p2] = simp;
      const area = Math.abs((p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y)) / 2;
      if (area > 0.15 * wBox * hBox && polyMeanError(points, simp) <= maxPolyErr) {
        const triPts = [p0, p1, p2, p0].map((c) => ({
          x: Math.round(c.x * 10) / 10,
          y: Math.round(c.y * 10) / 10,
          p: avgP
        }));
        return { type: "triangle", points: triPts };
      }
    } else if (simp.length === 5) {
      const quad = simp.slice(0, 4);
      if (polyMeanError(points, simp) <= maxPolyErr) {
        let rightAngles = 0;
        for (let i = 0; i < 4; i++) {
          const prev = quad[(i + 3) % 4];
          const curr = quad[i];
          const next = quad[(i + 1) % 4];
          const v1x = prev.x - curr.x, v1y = prev.y - curr.y;
          const v2x = next.x - curr.x, v2y = next.y - curr.y;
          const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
          if (l1 > 10 && l2 > 10) {
            const cosT = Math.abs((v1x * v2x + v1y * v2y) / (l1 * l2));
            if (cosT < 0.34) rightAngles++;
          }
        }
        if (rightAngles >= 3) {
          return makeCleanRectFromQuad(quad, avgP);
        }
        const polyPts = [...quad, quad[0]].map((c) => ({
          x: Math.round(c.x * 10) / 10,
          y: Math.round(c.y * 10) / 10,
          p: avgP
        }));
        return { type: "quad", points: polyPts };
      }
    } else if (simp.length >= 6 && simp.length <= 9) {
      const verts = simp.slice(0, -1);
      if (polyMeanError(points, simp) <= maxPolyErr * 1.15) {
        const eqPoly = makeEqualSidePolygon(verts, avgP);
        if (eqPoly) return eqPoly;
      }
    }
  }

  return null;
}

export class HandwrittenEditor {
  constructor(canvasEl, onStateChange, onShapeSnap = null) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext("2d");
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
    this.holdShapeDelayMs = 380;
    this.holdMoveTolerance = 14;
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
      this._currentRotateDeg = 0;
    this._rotateStartAngle = 0;
    this._currentRotateDeg = 0;

    // Eraser cursor ring
    this._eraserCursorPt = null;

    // S Pen side-button temporary eraser state
    this._tempEraserActive = false;
    this._toolBeforeTempEraser = null;

    // Hold-at-end shape recognition state
    this._holdTimer = null;
    this._holdAnchorPt = null;
    this._shapedInPlace = false;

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
      const dist = Math.hypot(pt.x - this._holdAnchorPt.x, pt.y - this._holdAnchorPt.y);
      if (dist <= this.holdMoveTolerance) {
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
      const recognized = recognizeGeometry(this._currentStroke.points);
      if (recognized) {
        this._currentStroke.points = recognized.points;
        this._currentStroke.snapped = true;
        this._shapedInPlace = true;
        this.render();
        if (this.onShapeSnap) this.onShapeSnap(recognized.type);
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
      drawSingleStroke(this.ctx, this._currentStroke);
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
      } else if (this._currentStroke && !this._shapedInPlace) {
        const pts = this._currentStroke.points;
        const last = pts[pts.length - 1];
        const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
        if (dist >= 1.5) {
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
      if (finished.tool === "pen" && !this._shapedInPlace && finished.points.length >= 4) {
        finished.points = smoothPenJitter(finished.points);
      }
      this._shapedInPlace = false;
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

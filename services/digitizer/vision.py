import math

import cv2
import numpy as np

MAX_WALL_THICKNESS = 30
COORD_TOLERANCE = 3
GAP_JOIN = 8
ANGLE_TOLERANCE = 8.0


def preprocess(gray):
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    ink = cv2.adaptiveThreshold(
        blur, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 15, 10
    )
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    bw = cv2.morphologyEx(ink, cv2.MORPH_OPEN, kernel, iterations=2)
    return ink, bw


def detect_lines(bw, min_len=40):
    edges = cv2.Canny(bw, 50, 150)
    lines = cv2.HoughLinesP(
        edges, 1, np.pi / 180, threshold=30, minLineLength=min_len, maxLineGap=8
    )
    return [] if lines is None else [tuple(int(v) for v in l) for l in lines.reshape(-1, 4)]


def snap_lines(lines, angle_tol=ANGLE_TOLERANCE):
    horizontal, vertical, other = [], [], []
    for x1, y1, x2, y2 in lines:
        angle = math.degrees(math.atan2(y2 - y1, x2 - x1)) % 180
        if angle <= angle_tol or angle >= 180 - angle_tol:
            horizontal.append(((y1 + y2) / 2, min(x1, x2), max(x1, x2)))
        elif abs(angle - 90) <= angle_tol:
            vertical.append(((x1 + x2) / 2, min(y1, y2), max(y1, y2)))
        else:
            other.append((x1, y1, x2, y2))
    return horizontal, vertical, other


def extend_to_run(edges, horizontal, seg, gap_tol=GAP_JOIN):
    c, a, b = seg
    lo, hi = max(0, int(round(c)) - 2), int(round(c)) + 3
    strip = edges[lo:hi, :] if horizontal else edges[:, lo:hi].T
    hits = np.flatnonzero(strip.any(axis=0))
    if hits.size == 0:
        return seg
    breaks = np.flatnonzero(np.diff(hits) > gap_tol) + 1
    mid = (a + b) / 2
    for run in np.split(hits, breaks):
        if run[0] <= mid <= run[-1]:
            return (c, float(min(a, run[0])), float(max(b, run[-1])))
    return seg


def merge_collinear(segments, coord_tol=COORD_TOLERANCE, gap_tol=GAP_JOIN):
    merged = []
    clusters = []
    for seg in sorted(segments):
        if clusters and seg[0] - clusters[-1][0][0] <= coord_tol:
            clusters[-1].append(seg)
        else:
            clusters.append([seg])
    for cluster in clusters:
        coord = sum(s[0] for s in cluster) / len(cluster)
        spans = sorted((s[1], s[2]) for s in cluster)
        start, end = spans[0]
        for a, b in spans[1:]:
            if a <= end + gap_tol:
                end = max(end, b)
            else:
                merged.append((coord, start, end))
                start, end = a, b
        merged.append((coord, start, end))
    return sorted(merged)


def overlap(a, b):
    return min(a[2], b[2]) - max(a[1], b[1])


def pair_edges(edges, max_thickness=MAX_WALL_THICKNESS):
    used = set()
    walls = []
    for i, e in enumerate(edges):
        if i in used:
            continue
        for j in range(i + 1, len(edges)):
            f = edges[j]
            if f[0] - e[0] > max_thickness:
                break
            shortest = min(e[2] - e[1], f[2] - f[1])
            if j in used or f[0] - e[0] < 2 or overlap(e, f) < 0.5 * shortest:
                continue
            walls.append(
                ((e[0] + f[0]) / 2, min(e[1], f[1]), max(e[2], f[2]), f[0] - e[0])
            )
            used.update((i, j))
            break
    return walls


def detect_walls(bw, min_len=40):
    edges = cv2.Canny(bw, 50, 150)
    horizontal, vertical, _ = snap_lines(detect_lines(bw, min_len))
    horizontal = [extend_to_run(edges, True, s) for s in horizontal]
    vertical = [extend_to_run(edges, False, s) for s in vertical]
    walls = []
    for c, a, b, t in pair_edges(merge_collinear(horizontal)):
        walls.append({"x1": a, "y1": c, "x2": b, "y2": c, "thickness": t})
    for c, a, b, t in pair_edges(merge_collinear(vertical)):
        walls.append({"x1": c, "y1": a, "x2": c, "y2": b, "thickness": t})
    return walls


def join_wall_runs(walls, gap_tol=GAP_JOIN):
    runs = []
    for horizontal in (True, False):
        group = [w for w in walls if (w["y1"] == w["y2"]) == horizontal]
        key = (lambda w: w["y1"]) if horizontal else (lambda w: w["x1"])
        lo = (lambda w: w["x1"]) if horizontal else (lambda w: w["y1"])
        hi = (lambda w: w["x2"]) if horizontal else (lambda w: w["y2"])
        group.sort(key=lambda w: (round(key(w) / COORD_TOLERANCE), lo(w)))
        for prev, cur in zip(group, group[1:]):
            if abs(key(prev) - key(cur)) <= COORD_TOLERANCE and lo(cur) - hi(prev) > gap_tol:
                runs.append((horizontal, key(prev), hi(prev), lo(cur), prev["thickness"]))
    return runs


def wall_mask(shape, walls, extra=()):
    mask = np.zeros(shape, np.uint8)
    for w in walls:
        cv2.line(
            mask,
            (round(w["x1"]), round(w["y1"])),
            (round(w["x2"]), round(w["y2"])),
            255,
            max(1, round(w["thickness"])),
        )
    for o in extra:
        cv2.line(mask, o[0], o[1], 255, max(1, round(o[2])))
    return mask


def residual_ink(ink, walls):
    mask = wall_mask(ink.shape, walls)
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
    return cv2.bitwise_and(ink, cv2.bitwise_not(mask))


def count_parallel_lines(residual, horizontal, c, a, b, half_band):
    c, a, b = int(round(c)), int(round(a)), int(round(b))
    lo, hi = max(0, c - half_band), c + half_band + 1
    if horizontal:
        band = residual[lo:hi, a:b]
        coverage = band.sum(axis=1) / 255.0
    else:
        band = residual[a:b, lo:hi]
        coverage = band.sum(axis=0) / 255.0
    length = max(1, b - a)
    runs, inside = 0, False
    for value in coverage:
        hit = value >= 0.7 * length
        if hit and not inside:
            runs += 1
        inside = hit
    return runs


def has_arc(residual, horizontal, c, a, b):
    width = b - a
    for hinge_pos in (a, b):
        for side in (-1, 1):
            hx, hy = (hinge_pos, c) if horizontal else (c, hinge_pos)
            ys, xs = np.nonzero(residual)
            if horizontal:
                inside = (abs(xs - hx) <= width) & ((ys - hy) * side > 0) & ((ys - hy) * side <= width)
            else:
                inside = (abs(ys - hy) <= width) & ((xs - hx) * side > 0) & ((xs - hx) * side <= width)
            dist = np.hypot(xs[inside] - hx, ys[inside] - hy)
            on_arc = np.abs(dist - width) <= 2.5
            if on_arc.sum() >= 0.5 * (math.pi * width / 2):
                return True
    return False


def detect_openings(ink, walls, min_gap=20, max_gap=200):
    residual = residual_ink(ink, walls)
    openings = []
    for horizontal, c, a, b, thickness in join_wall_runs(walls):
        if not (min_gap <= b - a <= max_gap):
            continue
        half_band = max(3, int(thickness))
        lines = count_parallel_lines(residual, horizontal, c, a, b, half_band)
        if lines >= 2:
            kind = "window"
        elif has_arc(residual, horizontal, c, a, b):
            kind = "door"
        else:
            kind = "door"
        x, y = ((a + b) / 2, c) if horizontal else (c, (a + b) / 2)
        openings.append(
            {
                "kind": kind,
                "x": x,
                "y": y,
                "width": b - a,
                "angle": 0 if horizontal else 90,
                "thickness": thickness,
                "span": [(a, c), (b, c)] if horizontal else [(c, a), (c, b)],
            }
        )
    return openings


def detect_rooms(shape, walls, openings, min_area=1500):
    extra = [(tuple(map(round, o["span"][0])), tuple(map(round, o["span"][1])), o["thickness"]) for o in openings]
    solid = wall_mask(shape, walls, extra)
    free = cv2.bitwise_not(solid)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(free, connectivity=4)
    height, width = shape
    rooms = []
    for i in range(1, count):
        x, y, w, h, area = stats[i]
        if area < min_area or x == 0 or y == 0 or x + w >= width or y + h >= height:
            continue
        mask = (labels == i).astype(np.uint8) * 255
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        contour = max(contours, key=cv2.contourArea)
        poly = cv2.approxPolyDP(contour, 0.01 * cv2.arcLength(contour, True), True)
        rooms.append({"polygon": [[int(p[0][0]), int(p[0][1])] for p in poly], "area": float(area)})
    return rooms


def digitize(gray, min_len=40):
    ink, bw = preprocess(gray)
    walls = detect_walls(bw, min_len)
    openings = detect_openings(ink, walls)
    rooms = detect_rooms(gray.shape, walls, openings)
    return {"walls": walls, "openings": openings, "rooms": rooms}


def calibrate(x1, y1, x2, y2, metres):
    length = math.hypot(x2 - x1, y2 - y1)
    if length <= 0 or metres <= 0:
        raise ValueError("invalid known dimension")
    return metres / length


def to_metres(vector, scale, width, height):
    s = scale
    walls = [
        {"x1": w["x1"] * s, "y1": w["y1"] * s, "x2": w["x2"] * s, "y2": w["y2"] * s, "thickness": w["thickness"] * s}
        for w in vector["walls"]
    ]
    openings = [
        {
            "kind": o["kind"],
            "x": o["x"] * s,
            "y": o["y"] * s,
            "width": o["width"] * s,
            "angle": o["angle"],
            "thickness": o["thickness"] * s,
        }
        for o in vector["openings"]
    ]
    rooms = [
        {"polygon": [[p[0] * s, p[1] * s] for p in r["polygon"]], "area": r["area"] * s * s}
        for r in vector["rooms"]
    ]
    return {
        "unit": "m",
        "scaleMetresPerPx": s,
        "image": {"width": width, "height": height},
        "walls": walls,
        "openings": openings,
        "rooms": rooms,
    }


def load_image(data):
    if data[:5] == b"%PDF-":
        import fitz

        page = fitz.open(stream=data, filetype="pdf")[0]
        data = page.get_pixmap(dpi=150).tobytes("png")
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_GRAYSCALE)
    if img is None:
        raise ValueError("unreadable image")
    return img

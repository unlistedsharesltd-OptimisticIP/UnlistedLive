"""Builds public/geo/globe.json for the home-page globe.

Source: Natural Earth 1:10m Admin-0 countries, India point-of-view edition
(public domain), which draws India's boundary as officially recognised by India:
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_0_countries_ind.geojson

Usage:
  python scripts/build-globe-data.py <path-to-ne_10m_admin_0_countries_ind.geojson>

Output (flat arrays to keep the file small):
  world:  rings of other countries, heavily simplified  [[lon,lat,lon,lat,...], ...]
  india:  India's rings at higher detail                [[lon,lat,...], ...]
  dots:   grid points inside India                      [lon,lat,lon,lat,...]
"""

import json
import sys
from pathlib import Path

WORLD_TOLERANCE = 0.35  # degrees
INDIA_TOLERANCE = 0.03
DOT_STEP = 0.55  # grid spacing of India's interior dots, degrees


def perpendicular_distance(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
    t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
    px, py = x1 + t * dx, y1 + t * dy
    return ((x - px) ** 2 + (y - py) ** 2) ** 0.5


def simplify(points, tol):
    """Iterative Douglas-Peucker."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        s, e = stack.pop()
        best, idx = 0.0, -1
        for i in range(s + 1, e):
            d = perpendicular_distance(points[i], points[s], points[e])
            if d > best:
                best, idx = d, i
        if best > tol and idx != -1:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    return [p for p, k in zip(points, keep) if k]


def rings_of(geometry):
    if geometry["type"] == "Polygon":
        return [geometry["coordinates"][0]]
    if geometry["type"] == "MultiPolygon":
        return [poly[0] for poly in geometry["coordinates"]]
    return []


def ring_extent(ring):
    xs = [p[0] for p in ring]
    ys = [p[1] for p in ring]
    return max(max(xs) - min(xs), max(ys) - min(ys))


def flat(ring, digits):
    out = []
    for lon, lat in ring:
        out += [round(lon, digits), round(lat, digits)]
    return out


def inside(lon, lat, rings):
    """Even-odd point-in-polygon over all rings."""
    hit = False
    for ring in rings:
        n = len(ring)
        j = n - 1
        for i in range(n):
            xi, yi = ring[i]
            xj, yj = ring[j]
            if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
                hit = not hit
            j = i
    return hit


def main(src):
    data = json.loads(Path(src).read_text(encoding="utf-8"))
    world, india_rings = [], []
    for feature in data["features"]:
        props = feature["properties"]
        is_india = props.get("ADM0_A3") == "IND" or props.get("ADM0_A3_IN") == "IND"
        for ring in rings_of(feature["geometry"]):
            if is_india:
                simplified = simplify(ring, INDIA_TOLERANCE)
                if len(simplified) >= 4:
                    india_rings.append(simplified)
            elif ring_extent(ring) > 1.0:  # drop tiny islands
                simplified = simplify(ring, WORLD_TOLERANCE)
                if len(simplified) >= 4:
                    world.append(flat(simplified, 1))

    if not india_rings:
        sys.exit("India not found in source data")

    lons = [p[0] for r in india_rings for p in r]
    lats = [p[1] for r in india_rings for p in r]
    dots = []
    lat = min(lats)
    while lat <= max(lats):
        lon = min(lons)
        while lon <= max(lons):
            if inside(lon, lat, india_rings):
                dots += [round(lon, 2), round(lat, 2)]
            lon += DOT_STEP
        lat += DOT_STEP

    out = {
        "source": "Natural Earth 1:10m Admin-0 countries, India point of view (public domain)",
        "world": world,
        "india": [flat(r, 2) for r in india_rings],
        "dots": dots,
    }
    dest = Path(__file__).resolve().parent.parent / "public" / "geo" / "globe.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    print(
        f"wrote {dest} ({dest.stat().st_size // 1024} KB): {len(world)} world rings, "
        f"{len(india_rings)} India rings ({sum(len(r) for r in india_rings)} pts), "
        f"{len(dots) // 2} India dots; India bbox lon {min(lons):.2f}..{max(lons):.2f}, lat {min(lats):.2f}..{max(lats):.2f}"
    )


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])

# Fabrique la carte dessinée du centre-ville de Chicoutimi (données OpenStreetMap, licence ODbL).
# Entrée : raw.json (requête Overpass de query.txt). Sortie : src/components/carte-data.json
# Usage : python -I carte.py raw.json ../../src/components/carte-data.json
import json, math, sys

src, out = sys.argv[1], sys.argv[2]
data = json.load(open(src, encoding='utf-8'))
# contours complets des rivières (requête query-eau.txt), facultatif
try:
    eau = json.load(open('eau.json', encoding='utf-8'))['elements']
except (OSError, ValueError):
    eau = []

LAT0, LNG0 = 48.42780, -71.06618          # l'église
HALF_LAT, HALF_LNG = 0.0036, 0.0068        # demi-hauteur, demi-largeur de la vue
W = 1000
K = math.cos(math.radians(LAT0))
H = round(W * (HALF_LAT * 2) / (HALF_LNG * 2 * K))

def proj(lat, lng):
    x = (lng - (LNG0 - HALF_LNG)) / (HALF_LNG * 2) * W
    y = ((LAT0 + HALF_LAT) - lat) / (HALF_LAT * 2) * H
    return (x, y)

def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    n = math.hypot(dx, dy)
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        # anneau fermé (début = fin) : distance au point de départ
        d = math.hypot(px - x1, py - y1) if n < 1e-6 else abs(dy * px - dx * py + x2 * y1 - y2 * x1) / n
        if d > dmax:
            dmax, idx = d, i
    if dmax > eps:
        return rdp(pts[:idx + 1], eps)[:-1] + rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]

def clip(ring, m=40):
    # découpe d'un anneau au cadre de la carte (Sutherland-Hodgman)
    def cut(pts, inside_fn, inter):
        out = []
        for i in range(len(pts)):
            cur, prev = pts[i], pts[i - 1]
            if inside_fn(cur):
                if not inside_fn(prev):
                    out.append(inter(prev, cur))
                out.append(cur)
            elif inside_fn(prev):
                out.append(inter(prev, cur))
        return out
    def ix(a, b, x):
        t = (x - a[0]) / (b[0] - a[0]); return (x, a[1] + t * (b[1] - a[1]))
    def iy(a, b, y):
        t = (y - a[1]) / (b[1] - a[1]); return (a[0] + t * (b[0] - a[0]), y)
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    for f, g in ((lambda q: q[0] >= -m, lambda a, b: ix(a, b, -m)), (lambda q: q[0] <= W + m, lambda a, b: ix(a, b, W + m)),
                 (lambda q: q[1] >= -m, lambda a, b: iy(a, b, -m)), (lambda q: q[1] <= H + m, lambda a, b: iy(a, b, H + m))):
        if not pts:
            break
        pts = cut(pts, f, g)
    return pts + pts[:1] if pts else []

def path(pts, close=False):
    pts = rdp(pts, 0.8)
    s = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    return s + (' Z' if close else '')

def inside(pts, m=120):
    return any(-m <= x <= W + m and -m <= y <= H + m for x, y in pts)

roads = {'major': [], 'minor': [], 'service': []}
named = {}
parks, parkings, water_lines, water_polys = [], [], [], []

def rings_from_members(members):
    return rings_role(members, 'outer')

def rings_role(members, role):
    segs = [[proj(p['lat'], p['lon']) for p in m['geometry']] for m in members if m.get('role') == role and m.get('geometry')]
    rings = []
    while segs:
        ring = segs.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]:
                    ring += s[1:]; segs.pop(i); changed = True; break
                if s[-1] == ring[-1]:
                    ring += s[::-1][1:]; segs.pop(i); changed = True; break
        rings.append(ring)
    return rings

for e in data['elements']:
    t = e.get('tags', {})
    if e['type'] == 'relation' and t.get('natural') == 'water':
        for ring in rings_from_members(e.get('members', [])):
            if inside(ring, 2000):
                water_polys.append(path(ring, True))
        continue
    if e['type'] != 'way' or 'geometry' not in e:
        continue
    pts = [proj(p['lat'], p['lon']) for p in e['geometry']]
    if not inside(pts):
        continue
    hw = t.get('highway')
    if hw:
        cls = 'major' if hw in ('primary', 'secondary', 'tertiary') else ('service' if hw == 'service' else 'minor')
        roads[cls].append(path(pts))
        if t.get('name'):
            named.setdefault(t['name'], []).append(pts)
    elif t.get('natural') == 'water':
        water_polys.append(path(pts, True))
    elif t.get('waterway') in ('river', 'stream'):
        water_lines.append({'name': t.get('name', ''), 'd': path(pts)})
    elif t.get('amenity') == 'parking':
        if t.get('access') in ('private', 'customers', 'permit'):
            continue
        parkings.append(path(pts, True))
    elif t.get('leisure') == 'park':
        parks.append({'name': t.get('name', ''), 'd': path(pts, True)})

# Rivières : anneaux extérieurs et îles, en un seul chemin (règle evenodd).
for rel in eau:
    parts = []
    for role in ('outer', 'inner'):
        for ring in rings_role(rel.get('members', []), role):
            ring = clip(ring) if len(ring) > 2 else []
            if len(ring) > 3:
                parts.append(path(ring, True))
    if parts:
        water_polys.append(' '.join(parts))

# Rues à nommer sur la carte : le plus long tronçon visible, tracé de gauche à droite.
LABELS = ['Rue Racine Est', 'Rue Jacques-Cartier Est', 'Boulevard du Saguenay Est', 'Rue Morin',
          'Rue Bégin', 'Rue Price Est', 'Rue La Fontaine', 'Rue Montcalm', 'Rue Lorne Est', 'Rue Sainte-Anne', 'Boulevard Saint-Paul']
labels = []
for name in LABELS:
    if name not in named:
        continue
    # assemble les tronçons bout à bout quand c'est possible
    best = max(named[name], key=lambda p: sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1)))
    pts = [p for p in best if -20 <= p[0] <= W + 20 and -20 <= p[1] <= H + 20]
    if len(pts) < 2:
        continue
    if pts[0][0] > pts[-1][0]:
        pts = pts[::-1]
    length = sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
    labels.append({'name': name, 'd': path(pts), 'length': round(length)})

church = proj(LAT0, LNG0)
result = {
    'width': W, 'height': H,
    'church': [round(church[0], 1), round(church[1], 1)],
    'roads': roads, 'labels': labels, 'parks': parks, 'parkings': parkings,
    'waterLines': water_lines, 'waterPolys': water_polys,
}
json.dump(result, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
print('vue', W, 'x', H, '| routes', {k: len(v) for k, v in roads.items()}, '| etiquettes', [(l['name'], l['length']) for l in labels],
      '| stationnements', len(parkings), '| eau', len(water_polys), len(water_lines))

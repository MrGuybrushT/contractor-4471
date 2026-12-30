"""Ricava la pianta del gioco dai dati scaricati: python3 costruisci.py [quartiere...]

La pianta vera, in scala, avrebbe vicoli da 3 metri o percorsi da un chilometro. Quindi si ruota perché le strade
principali seguano gli assi, si rimpicciolisce, e si rifanno le carreggiate larghe quanto quelle del gioco.
Gli edifici veri si adattano all'isolato rimasto e ai moduli di facciata da 3 metri; dove avanza fronte vuoto se ne aggiungono.
Assi del gioco: x verso est, z verso sud. Direzione zero verso est, positiva a sinistra.
"""
import heapq
import json
import math
import random
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

HERE = Path(__file__).parent
OUT = HERE.parents[1] / 'src' / 'data' / 'quartieri'
# Le stesse misure di src/sim/city.ts
ROAD, WALK, BAY, DEPTH = 5.6, 2.6, 3, 9
WALL = ROAD + WALK + 0.2
GATE = WALL + 2.6
# Passaggio minimo fra due palazzi: o ci passa un'auto o non c'è.
LANE = 4.4


def polys(g):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 1]


def rect(x, z, yaw, w, d):
    """Rettangolo del gioco: asse lungo `w` in direzione `yaw`."""
    c, s = math.cos(yaw), math.sin(yaw)
    return Polygon([(x + c * a + s * b, z - s * a + c * b) for a, b in ((w / 2, d / 2), (w / 2, -d / 2), (-w / 2, -d / 2), (-w / 2, d / 2))])


def rows(room, yaw, busy, rnd):
    """Filari di tombe paralleli al viale principale: [x, z, direzione, metà lunghezza]. Fra uno e l'altro passa un'auto."""
    out, c, busy = [], room.centroid, unary_union(busy).buffer(LANE)
    u, n = np.array([math.cos(yaw), -math.sin(yaw)]), np.array([math.sin(yaw), math.cos(yaw)])
    space = room.buffer(-2.2).difference(busy)
    for i in range(-14, 15):
        a = -110 + (i % 2) * 7
        while a < 110:
            half = rnd.choice((3.9, 5.2, 6.5))
            x, z = np.array(c.coords[0]) + n * i * 7.4 + u * (a + half)
            if space.contains(rect(x, z, yaw, half * 2, 1.9)):
                out.append([round(float(x), 2), round(float(z), 2), round(yaw, 4), half])
                a += half * 2 + LANE + 1.2
            else:
                a += 2
    return out


class Network:
    def __init__(self, roads):
        self.g = defaultdict(list)
        for r in roads:
            pts = [tuple(p) for p in r['punti']]
            for a, b in zip(pts, pts[1:]):
                self.g[a].append((b, math.dist(a, b)))
                self.g[b].append((a, math.dist(a, b)))

    def near(self, p):
        return min(self.g, key=lambda q: math.dist(p, q))

    def path(self, a, b):
        best, back, queue = {a: 0}, {}, [(0, a)]
        while queue:
            d, u = heapq.heappop(queue)
            if u == b:
                break
            for v, l in self.g[u]:
                if d + l < best.get(v, math.inf):
                    best[v], back[v] = d + l, u
                    heapq.heappush(queue, (d + l, v))
        out = [b]
        while out[-1] != a:
            out.append(back[out[-1]])
        return out[::-1]


def soften(p, rounds=2):
    """Smussa gli spigoli della strada senza muovere gli estremi."""
    for _ in range(rounds):
        q = [p[0]]
        for a, b in zip(p, p[1:]):
            q += [a * 0.75 + b * 0.25, a * 0.25 + b * 0.75]
        p = np.array([*q, p[-1]])
    return np.array(LineString(p).simplify(0.12).coords)


def build(name, cfg):
    raw, rnd = json.loads((HERE / 'dati' / f'{name}.json').read_text()), random.Random(4471)
    t, (sx, sz) = math.radians(cfg['rotazione']), cfg['scala']
    flat_turn = lambda p: np.array([sx * (p[0] * math.cos(t) - p[1] * math.sin(t)), -sz * (p[0] * math.sin(t) + p[1] * math.cos(t))])

    # un canale in scala sarebbe largo cinque metri: si allarga lui e si sposta tutto quello che sta a sud
    canal = cfg.get('canale')
    if canal:
        top, bottom = (flat_turn(canal[k])[1] for k in ('nord', 'sud'))
        extra = canal['largo'] - (bottom - top)

    def turn(p):
        q = flat_turn(p)
        if canal:
            q[1] += extra * min(1, max(0, (q[1] - top) / (bottom - top)))
        return q

    # ---------- incroci: quelli veri, con le vie principali raddrizzate
    net = Network(raw['strade'])
    real = {k: net.near(v) for k, v in cfg['nodi'].items()}
    node = {k: turn(v) for k, v in real.items()}
    # punti messi a mano, dove la mappa non ha un incrocio: si raggiungono solo coi raccordi
    node.update({k: turn(v) for k, v in cfg.get('liberi', {}).items()})
    ring = cfg['rotatoria']
    node[ring['nodo']] = turn(cfg['nodi'][ring['nodo']])
    for k, (dx, dz) in cfg['sposta'].items():
        node[k] = node[k] + [dx, dz]
    for row in cfg['dritte']:
        z = np.mean([node[k][1] for k in row])
        for k in row:
            node[k] = np.array([node[k][0], z])
    flat = {frozenset(q) for row in cfg['dritte'] for q in zip(row, row[1:])}

    roads = []
    for a, b, title in cfg['vie']:
        if frozenset((a, b)) in flat:
            p = np.array([node[a], node[b]])
        else:
            p = np.array(LineString([turn(q) for q in net.path(real[a], real[b])]).simplify(1.6).coords)
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
            s = (s / s[-1])[:, None]
            p = soften(p + (1 - s) * (node[a] - p[0]) + s * (node[b] - p[-1]))
        roads.append([title, p])
    for a, b, title in cfg['raccordi']:
        roads.append([title, np.array([node[a], node[b]])])
    # la rotatoria: le vie si fermano sull'anello
    hub, radius = node[ring['nodo']], ring['raggio']
    disc = Point(hub).buffer(radius, 32)
    for r in roads:
        l = LineString(r[1])
        if l.intersects(disc):
            l = l.difference(disc)
            l = max(getattr(l, 'geoms', [l]), key=lambda q: q.length)
            r[1] = np.array(l.coords)
            e = 0 if disc.exterior.distance(Point(r[1][0])) < 0.1 else -1
            r[1] = np.insert(r[1], 0 if e == 0 else len(r[1]), hub + (r[1][e] - hub) * 0.97, axis=0)
    roads.append([ring['nome'], np.array(disc.exterior.coords)])

    # origine: la strada più a ovest e quella più a nord stanno a zero
    low = np.min([r[1].min(axis=0) for r in roads], axis=0)
    size = np.max([r[1].max(axis=0) for r in roads], axis=0) - low
    for r in roads:
        r[1] = r[1] - low
    node = {k: v - low for k, v in node.items()}
    place = lambda p: turn(p) - low
    west, east = node[cfg['ingresso']], node[cfg['uscita']]
    entry, exit_ = (float(west[0] - GATE), float(west[1])), (float(size[0] + GATE), float(east[1]))
    inner = [r for r in roads]
    # il primo quartiere non ha un ingresso: la strada a ovest finisce contro il muro
    roads += [] if cfg.get('chiuso') else [['', np.array([west, [entry[0] - 56, west[1]]])]]
    roads += [['', np.array([[size[0] - 1, east[1]], [exit_[0] + 56, east[1]]])]]

    # ---------- isolati: quello che resta tolte le carreggiate
    lines = unary_union([LineString(r[1]) for r in inner])
    faces = list(polygonize(lines))
    wide = unary_union([LineString(r[1]).buffer(ROAD, 12, cap_style='flat', join_style='mitre') for r in roads] + [Point(p).buffer(ROAD) for r in inner for p in r[1][[0, -1]]])
    town = unary_union(faces).union(lines.buffer(0.05))
    blocks = []
    graves = unary_union([Polygon([place(p) for p in t['punti']]).buffer(0) for t in raw.get('terreni', []) if t['tipo'] == 'cemetery']) if cfg.get('cimitero') else Polygon()
    tracks = MultiLineString([[place(p) for p in r] for r in raw['binari']])
    for f in faces:
        for p in polys(f.difference(wide)):
            wet = canal and top - low[1] < p.centroid.y < top - low[1] + canal['largo']
            kind = 'canale' if wet and p.bounds[3] - p.bounds[1] < canal['largo'] else 'isola' if p.contains(Point(node[ring['nodo']])) else 'binari' if tracks.intersection(f).length > 250 else 'cimitero' if graves.intersection(p).area > 0.6 * p.area else 'isolato'
            blocks.append({'kind': kind, 'poly': p, 'face': f})
    rim = town.buffer(WALL, join_style='mitre')
    outside = polys(rim.buffer(DEPTH + 1, join_style='mitre').difference(unary_union([town, wide])))

    # ---------- palazzi
    houses, taken = [], []
    # davanti agli edifici di servizio non si costruisce
    keep = []
    for s in cfg['servizi'].values():
        a, b, c, d = s['libero']
        o = node[s['da']]
        s['x'], s['z'] = float(o[0] + s['dx']), float(o[1] + WALL)
        keep.append(box(s['x'] + a, s['z'] + b, s['x'] + c, s['z'] + d))
    # oltre i varchi: a ovest l'ingresso, a est l'uscita
    beyond = [(entry[0] - 60, entry[0] + 3), (exit_[0] - 6, exit_[0] + 60)]
    gates = unary_union([box(a, q[1] - 9.05, b, q[1] + 9.05) for q, (a, b) in list(zip((entry, exit_), beyond))[1 if cfg.get('chiuso') else 0:]])
    keep = unary_union([*keep, gates.buffer(0.15)])
    front_of = unary_union([LineString(r[1]) for r in inner])

    def fits(r, room):
        if not room.covers(r) or r.intersects(keep):
            return False
        return all(r.distance(o) < 0.35 and r.intersection(o).area < 0.6 or r.distance(o) > LANE for o in taken)

    def add(x, z, yaw, w, d, floors, kit, real_one):
        r = rect(x, z, yaw, w, d)
        taken.append(r)
        # un lato ha la facciata vera se guarda una strada vicina
        sides = 0
        for i, (nx, nz, off) in enumerate(((0, 1, d), (0, -1, d), (1, 0, w), (-1, 0, w))):
            c, s = math.cos(yaw), math.sin(yaw)
            m = Point(x + (c * nx + s * nz) * off / 2, z + (-s * nx + c * nz) * off / 2)
            if front_of.distance(m) < WALL + 5:
                sides |= 1 << i
        houses.append([round(x, 2), round(z, 2), round(yaw, 4), round(w / BAY), round(d / BAY), floors, kit, sides, int(real_one)])

    footprints = [Polygon([place(p) for p in e]).buffer(0) for e in raw['edifici'] if len(e) > 3]
    tree = STRtree(footprints)
    tanks, tombs, lakes = [], [], []
    # i laghi si scelgono a mano, con quanto ingrandirli: nei dati ci sono anche i canali, che non sono superfici
    shapes, waters = [Polygon([place(p) for p in w['punti']]).buffer(0) for w in raw.get('acque', []) if len(w['punti']) > 3], []
    for a, c, grow in cfg.get('laghi', []):
        q = min((s for s in shapes if s.buffer(2).contains(Point(place((a, c))))), key=lambda s: s.area)
        waters.append(affinity.scale(q, grow, grow, origin='centroid'))
    axis = math.radians(cfg.get('filari', 0))
    busy = [Point(p).buffer(9) for p in (cfg['ricettatore'], cfg['rottame'])]
    for b in blocks:
        if b['kind'] not in ('isolato', 'cimitero'):
            continue
        room = b['poly'].buffer(-(WALK + 0.15), join_style='mitre')
        if room.is_empty:
            continue
        k = math.sqrt(room.area / b['face'].area)
        c0, c1 = np.array(b['face'].centroid.coords[0]), np.array(room.centroid.coords[0])
        fit = lambda g: affinity.translate(affinity.scale(g, k, k, origin=tuple(c0)), *(c1 - c0))
        for g in cfg['gasometri']:
            if b['face'].contains(Point(place(g))):
                p = fit(Point(place(g)))
                tanks.append([round(p.x, 1), round(p.y, 1), 8.0])
                taken.append(p.buffer(8.6))
        # specchi d'acqua: solo quelli abbastanza grandi da girarci intorno
        for g in waters:
            for q in polys(fit(g.intersection(b['face'])).buffer(1.5).buffer(-1.5).simplify(0.7).intersection(room.buffer(-LANE))):
                if q.area > 60:
                    lakes.append(Polygon(q.exterior))
                    taken.append(lakes[-1])
        mine = [fit(footprints[i]) for i in tree.query(b['face']) if footprints[i].centroid.within(b['face'])]
        edges = [np.array(q) for q in zip(b['poly'].exterior.coords, b['poly'].exterior.coords[1:]) if math.dist(*q) > 6]
        for g in sorted(mine, key=lambda q: -q.area):
            if g.area < (90 if b['kind'] == 'cimitero' else 30):
                break
            c = np.array(g.minimum_rotated_rectangle.exterior.coords)
            u, v = c[1] - c[0], c[2] - c[1]
            if np.hypot(*u) < np.hypot(*v):
                u, v = v, u
            yaw = math.atan2(-u[1], u[0])
            # quasi parallelo a una strada vicina: si allinea
            near = min(edges, key=lambda e: LineString(e).distance(g.centroid))
            e = math.atan2(-(near[1] - near[0])[1], (near[1] - near[0])[0])
            off = (e - yaw + math.pi / 4) % (math.pi / 2) - math.pi / 4
            if abs(off) < 0.35:
                yaw += off
            fill = g.area / (np.hypot(*u) * np.hypot(*v))
            w0, d0 = max(3, round(np.hypot(*u) / BAY)), max(3, round(np.hypot(*v) * min(1, fill + 0.15) / BAY))
            done = False
            for shrink in range(max(w0, d0) - 2):
                w, d = max(3, w0 - shrink), max(3, d0 - shrink)
                for r in np.arange(0, 7, 0.75):
                    for a in np.arange(0, 2 * math.pi, math.pi / 6) if r else [0]:
                        x, z = g.centroid.x + r * math.cos(a), g.centroid.y + r * math.sin(a)
                        if fits(rect(x, z, yaw, w * BAY, d * BAY), room):
                            done = True
                            break
                    if done:
                        break
                if done:
                    break
            if done:
                shed = w * d >= 24
                add(x, z, yaw, w * BAY, d * BAY, rnd.choice((2, 2, 3)) if shed else rnd.choice((2, 3, 3, 4)), 'fac' if shed or rnd.random() < 0.6 else 'apt', True)
        if b['kind'] == 'cimitero':
            tombs += rows(room, axis, [*taken, keep, *busy], rnd)
            continue
        # dove il fronte strada è rimasto vuoto
        for a, c in (q for r in polys(room) for q in zip(r.exterior.coords, r.exterior.coords[1:])):
            a, c = np.array(a), np.array(c)
            length = math.dist(a, c)
            if length < 12:
                continue
            u = (c - a) / length
            mid = (a + c) / 2 + np.array([-u[1], u[0]]) * 0.5
            n = np.array([-u[1], u[0]]) * (1 if room.contains(Point(mid)) else -1)
            s = 0.05
            while s + 12 < length:
                w = min(rnd.choice((4, 5, 6, 7)), int((length - s) / BAY)) * BAY
                p = a + u * (s + w / 2) + n * (DEPTH / 2 + 0.02)
                yaw = math.atan2(-u[1], u[0])
                if rnd.random() < cfg['riempi'] and fits(rect(*p, yaw, w, DEPTH), room):
                    add(*p, yaw, w, DEPTH, rnd.choice((2, 3, 3, 4)), rnd.choice(('fac', 'fac', 'apt')), False)
                    s += w + LANE + 1.6
                else:
                    s += 3

    # ---------- bordo: palazzi verso l'interno e, dietro, un muro senza interruzioni
    walls = []
    edge = rim.exterior.difference(gates)
    for l in getattr(edge, 'geoms', [edge]):
        c = np.array(l.simplify(0.15).coords)
        for a, b in zip(c, c[1:]):
            length = math.dist(a, b)
            if length < 0.2:
                continue
            u = (b - a) / length
            n = np.array([u[1], -u[0]])
            if rim.contains(Point((a + b) / 2 + n * 0.3)):
                n = -n
            yaw = math.atan2(-u[1], u[0])
            m = (a + b) / 2 + n * 0.45
            walls.append([round(float(m[0]), 2), round(float(m[1]), 2), round(yaw, 4), round(length / 2 + 0.35, 2)])
            s = 0.0
            while length - s >= 9:
                w = min(rnd.choice((4, 5, 6, 7, 8)), int((length - s) / BAY)) * BAY
                p = a + u * (s + w / 2) + n * (DEPTH / 2)
                r = rect(*p, yaw, w, DEPTH)
                if r.intersection(rim).area < 0.8 and not r.intersects(gates) and all(r.intersection(o).area < 0.6 for o in taken):
                    add(*p, yaw, w, DEPTH, rnd.choice((2, 3, 4, 4, 5)), rnd.choice(('fac', 'apt')), False)
                    s += w
                else:
                    s += 1.5

    ring_out = lambda p: [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords[:-1]]
    hole = lambda p: [[[round(x, 2), round(z, 2)] for x, z in h.coords[:-1]] for h in p.interiors]
    rails = [[[round(float(v), 1) for v in q] for q in np.array(g.simplify(0.3).coords)] for b in blocks if b['kind'] == 'binari'
             for r in raw['binari'] for g in getattr(LineString([place(p) for p in r]).intersection(b['poly'].buffer(-1.2)), 'geoms', [LineString([place(p) for p in r]).intersection(b['poly'].buffer(-1.2))]) if g.length > 6]
    # binari vicini a meno di due metri: ne basta uno
    kept = []
    for r in sorted(rails, key=lambda q: -LineString(q).length):
        l = LineString(r)
        if all(l.interpolate(f, normalized=True).distance(LineString(o)) > 2.2 for o in kept for f in (0.1, 0.5, 0.9)):
            kept.append(r)
    # la rotatoria è curva e il varco no: due muretti di raccordo
    for s in (-1, 1):
        walls.append([round(exit_[0] - 3, 2), round(exit_[1] + s * 9.2, 2), 0, 3.6])

    # cassette sul marciapiede, rivolte alla strada più vicina
    stops = []
    for p in cfg['indirizzi']:
        q = front_of.interpolate(front_of.project(Point(p)))
        v = np.array(p) - [q.x, q.y]
        v /= np.hypot(*v)
        x, z = np.array([q.x, q.y]) + v * (WALL - 1.25)
        stops.append([round(float(x), 2), round(float(z), 2), round(math.atan2(v[0], v[1]), 4)])
    out = {
        'fonte': f"© {raw['fonte']}", 'distribuzione': raw['distribuzione'], 'misure': [round(float(v), 2) for v in size],
        'incroci': [[round(float(v), 2) for v in p] for k, p in node.items() if k != ring['nodo']],
        'vie': [{'nome': n, 'punti': [[round(float(v), 2) for v in p] for p in q]} for n, q in roads],
        'isolati': [{'tipo': b['kind'], 'bordo': ring_out(b['poly'])} for b in blocks],
        'fuori': [{'bordo': ring_out(p), 'buchi': hole(p)} for p in outside],
        'palazzi': houses, 'muri': walls, 'gasometri': tanks, 'binari': kept, **({'tombe': tombs} if tombs else {}), **({'laghi': [ring_out(q) for q in lakes]} if lakes else {}), 'rotatoria': [round(float(v), 2) for v in node[ring['nodo']]],
        **({'chiuso': True, 'consegna': cfg['consegna']} if cfg.get('chiuso') else {}), 'ingresso': [round(v, 2) for v in entry], 'uscita': [round(v, 2) for v in exit_],
        'indirizzi': stops, 'ricettatore': cfg['ricettatore'], 'rottame': cfg['rottame'],
        'servizi': {k: [round(s['x'], 2), round(s['z'], 2)] for k, s in cfg['servizi'].items()},
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f'{name}.json').write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False) + '\n')
    print(f"{name}: {size[0]:.0f} x {size[1]:.0f} m, {len(blocks)} isolati, {len(houses)} palazzi di cui {sum(h[8] for h in houses)} veri, {len(walls)} tratti di muro, {len(tanks)} gasometri, {len(kept)} binari, {len(tombs)} filari, {len(lakes)} laghi")


def main():
    zones = json.loads((HERE / 'quartieri.json').read_text())
    for name in sys.argv[1:] or zones:
        build(name, zones[name])


if __name__ == '__main__':
    main()

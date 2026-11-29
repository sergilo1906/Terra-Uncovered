"""Dibuixa onze símbols propis de l'atles amb la biblioteca estàndard."""

from math import hypot
from pathlib import Path
from struct import pack
from zlib import compress, crc32

strokes = {
    "capital": [[(8,25),(24,25)],[(10,23),(10,15),(22,15),(22,23)],[(8,15),(16,8),(24,15)],[(16,15),(16,23)],
                [(16,8),(16,4),(21,5),(16,6)]],
    "reference": [[(16,7),(19,13),(26,16),(19,19),(16,26),(13,19),(6,16),(13,13),(16,7)],[(16,12),(16,20)],[(12,16),(20,16)]],
    "castle": [[(7,25),(7,11),(10,11),(10,14),(13,14),(13,9),(17,9),(17,14),(20,14),(20,11),(25,11),(25,25),(7,25)],
               [(14,25),(14,20),(16,18),(18,20),(18,25)]],
    "monument": [[(8,25),(24,25)],[(11,22),(21,22)],[(13,21),(14,11),(16,6),(18,11),(19,21)]],
    "cathedral": [[(8,24),(8,16),(16,10),(24,16),(24,24),(8,24)],[(14,24),(14,19),(16,17),(18,19),(18,24)],
                  [(16,5),(16,11)],[(13,7),(19,7)]],
    "museum": [[(7,25),(25,25)],[(8,13),(16,8),(24,13),(8,13)],[(10,15),(10,22)],[(16,15),(16,22)],[(22,15),(22,22)]],
    "mountain": [[(6,24),(16,8),(26,24),(6,24)],[(11,16),(14,17),(16,14),(18,17),(21,16)]],
    "viewpoint": [[(6,16),(11,11),(20,11),(26,16),(20,21),(11,21),(6,16)],[(16,12),(19,16),(16,20),(13,16),(16,12)]],
    "park": [[(16,6),(9,15),(12,15),(7,22),(25,22),(20,15),(23,15),(16,6)],[(16,22),(16,26)]],
    "town": [[(6,24),(6,16),(12,11),(18,16),(18,24),(6,24)],[(18,24),(26,24),(26,18),(22,14),(18,18)],[(11,24),(11,20),(14,20),(14,24)]],
    "heritage": [[(16,6),(25,12),(25,21),(16,26),(7,21),(7,12),(16,6)],[(11,20),(16,12),(21,20),(11,20)],
                 [(16,16),(16,18)]],
}


def line_distance(x, y, start, end):
    a, b = start
    dx, dy = end[0] - a, end[1] - b
    at = max(0, min(1, ((x-a)*dx + (y-b)*dy) / (dx*dx + dy*dy)))
    return hypot(x-a-at*dx, y-b-at*dy)


def chunk(kind, data):
    return pack(">I", len(data)) + kind + data + pack(">I", crc32(kind + data))


def make_icon(path, paths):
    size = 64
    lines = [(a, b) for line in paths for a, b in zip(line, line[1:])]
    pixels = bytearray()
    for row in range(size):
        pixels.append(0)
        for column in range(size):
            x, y = (column + .5) / 2, (row + .5) / 2
            radius = hypot(x-16, y-16)
            if radius > 15.8:
                color = (0, 0, 0, 0)
            elif radius > 14.4:
                color = (94, 69, 53, 246)
            else:
                distance = min(line_distance(x, y, a, b) for a, b in lines)
                strength = max(0, min(1, (1.22 - distance) * 3))
                paper, ink = (226, 208, 174), (64, 47, 34)
                color = tuple(round(a + (b-a)*strength) for a, b in zip(paper, ink)) + (255,)
            pixels.extend(color)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", pack(">2I5B", size, size, 8, 6, 0, 0, 0))
                     + chunk(b"IDAT", compress(pixels, 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    folder = Path("assets/landmark-icons")
    folder.mkdir(parents=True, exist_ok=True)
    for name, paths in strokes.items():
        make_icon(folder / f"{name}.png", paths)

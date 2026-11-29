"""Descarrega fonts fixades per SHA-256 i tradueix els formats d'origen."""

import hashlib
import io
import json
import ssl
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZipFile

import certifi
import shapefile
from shapely.geometry import shape

CONFIG = Path(__file__).with_name("config")


def load_config(name):
    return json.loads((CONFIG / name).read_text(encoding="utf-8"))


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def source_file(key, entry, cache, offline):
    path = cache / entry["file"]
    if path.is_file() and sha256(path) == entry["sha256"]:
        return path
    if offline:
        raise ValueError(f"Font absent o amb hash incorrecte: {key}")
    cache.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".part")
    request = Request(entry["url"], headers={"User-Agent": "Terra-Uncovered-geography/1"})
    try:
        with urlopen(request, timeout=120, context=ssl.create_default_context(cafile=certifi.where())) as source, temporary.open("wb") as target:
            received = 0
            while block := source.read(1024 * 1024):
                received += len(block)
                if received > entry["maxBytes"]:
                    raise ValueError(f"Font massa gran: {key}")
                target.write(block)
        if sha256(temporary) != entry["sha256"]:
            raise ValueError(f"Ha canviat el contingut de la font: {key}")
        temporary.replace(path)
        return path
    finally:
        temporary.unlink(missing_ok=True)


def features(path):
    if path.suffix == ".zip":
        with ZipFile(path) as archive:
            name = next(file.removesuffix(".shp") for file in archive.namelist() if file.endswith(".shp"))
            with shapefile.Reader(shp=io.BytesIO(archive.read(name + ".shp")),
                                  shx=io.BytesIO(archive.read(name + ".shx")),
                                  dbf=io.BytesIO(archive.read(name + ".dbf"))) as reader:
                for item in reader.iterShapeRecords():
                    if item.shape.shapeType != shapefile.NULL:
                        yield {k.lower(): v for k, v in item.record.as_dict().items()}, shape(item.shape.__geo_interface__)
        return
    payload = json.loads(path.read_bytes())
    if payload.get("type") != "FeatureCollection":
        raise ValueError(f"No és una col·lecció GeoJSON: {path.name}")
    for feature in payload["features"]:
        if feature["geometry"]:
            yield feature["properties"], shape(feature["geometry"])

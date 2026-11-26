"""Patch the verified G22 paint palette without changing signed cluster assets."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct

ORIGINAL = "57906864a23e73690dfed5f22476fab970f04d0aadf3e8186cbb78549ba81a6a"
TARGET = "/mnt/dataro/dataro2/hmi/bmw/id7/widget/VEHICLE_CARPAINT_colorregistry.pbc"
SUFFIXES = ("almandinbraun_metallic_WX14", "almandinbraunII_metallic_WC46")
PAINT = {
    "BASE": ((0.071, 0.023, 0.039, 2.5), 0.015),
    "SPEC": ((0.720, 0.664, 0.675, 18.5), 0.17),
    "REFL": ((0.700, 0.676, 0.676, 1.0), 0.12),
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def vector_message(values):
    return b"\x10\x02\x32\x16\x32\x14" + b"".join(
        bytes([tag]) + struct.pack("<f", value)
        for tag, value in zip((13, 21, 29, 37), values)
    )


def build(original):
    if digest(original) != ORIGINAL:
        raise ValueError("Unrecognized OEM palette; refusing to patch")
    result = bytearray(original)
    changes = []
    for suffix in SUFFIXES:
        for kind, (before, linear) in PAINT.items():
            name = "CARPAINT_" + kind + "_" + suffix
            key = name.encode()
            if original.count(key) != 1:
                raise ValueError("Non-unique paint key: " + name)
            offset = original.index(key) + len(key)
            old = vector_message(before)
            # The cluster shader squares RGB inputs; the approved 3D patch uses linear values.
            after = (math.sqrt(linear),) * 3 + (before[3],)
            new = vector_message(after)
            if original[offset:offset + len(old)] != old:
                raise ValueError("Unexpected paint encoding: " + name)
            result[offset:offset + len(old)] = new
            changes.append(dict(key=name, offset=offset, before=before, after=after))
    return bytes(result), changes


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    candidate, changes = build(args.original.read_bytes())
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "palette.pbc").write_bytes(candidate)
    manifest = dict(target=TARGET, original=ORIGINAL, candidate=digest(candidate), changes=changes)
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps(dict(candidate=manifest["candidate"], changed_entries=len(changes))))

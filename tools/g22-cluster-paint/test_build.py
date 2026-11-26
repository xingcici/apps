"""Run against a private OEM palette; no vehicle assets are distributed here."""
import math
from pathlib import Path
import struct
import sys

from build import build

original = Path(sys.argv[1]).read_bytes()
candidate, changes = build(original)
assert len(changes) == 6 and len(candidate) == len(original)
allowed = set()
for change in changes:
    offset = change["offset"]
    for component in range(3):
        p = offset + 7 + component * 5
        allowed.update(range(p, p + 4))
        value = struct.unpack_from("<f", candidate, p)[0]
        assert math.isclose(value, change["after"][component], rel_tol=1e-6)
    assert original[offset + 21:offset + 26] == candidate[offset + 21:offset + 26]
actual = {i for i, (a, b) in enumerate(zip(original, candidate)) if a != b}
assert actual and actual <= allowed
for bad in (original[:-1], candidate, bytes([original[0] ^ 1]) + original[1:]):
    try:
        build(bad)
    except ValueError:
        pass
    else:
        raise AssertionError("Unrecognized input was accepted")
print("Verified six RGB-only changes, preserved glossiness/other bytes, rejected invalid inputs")

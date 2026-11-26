# G22 cluster vehicle paint

Changes the two matching Almandine Brown palette entries to neutral dark grey, using the approved center-display patch's linear RGB values: diffuse 0.015, specular 0.17, reflection 0.12. The cluster shader squares its RGB inputs, so the palette stores their square roots. Native glossiness is preserved. This changes paint only; daytime running lights and grille textures are not changed.

The verified MGU build supplies `EResourceID_Vehicle_Appearance` separately from signed `Vehicle.ramscene` / `Vehicle.ramres` assets. Its current appearance hash matched both brown entries, which have identical values. The builder changes those six RGB vectors only. The shared palette can also affect other native vehicle presentations using these same entries.

No BMW binaries, palettes, signing material, or vehicle credentials are included. Supply the matching palette privately:

```sh
python3 build.py /path/to/VEHICLE_CARPAINT_colorregistry.pbc /private/output
python3 test_build.py /path/to/VEHICLE_CARPAINT_colorregistry.pbc
node test_apply.js
```

The builder refuses any input with a different SHA-256. It preserves file length, protobuf layout, all other entries, and all glossiness values. Recheck the source and receiver on any other firmware or vehicle; this is not a generic paint selector.

Deployment layout, root-owned under `/var/opt/g22-cluster-paint/`:

- `original.pbc`: verified original palette.
- `palette.pbc`, `manifest.json`: builder outputs.
- `apply.js`: guarded bind mount, leaving the original firmware file intact.
- `enabled`: opt-in marker.

Install `g22-cluster-paint.service` in `/etc/systemd/system/` and an HMI drop-in with `Wants=g22-cluster-paint.service` and `After=g22-cluster-paint.service`. Reload systemd, start the paint service, and use the Store's supported head-unit restart while parked. Do not kill OAP/HMI processes to reload assets. Mount verification alone does not verify the cluster's displayed color; check the next boot's appearance resource hash and the physical display.

To restore, remove `/var/opt/g22-cluster-paint/enabled`, unmount the palette path in `manifest.json`, and perform the same supported restart. Keep the original backup. A firmware checksum mismatch leaves the firmware resource unchanged.

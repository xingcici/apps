'use strict';
const fs = require('fs');
const cp = require('child_process');
const crypto = require('crypto');
const dir = '/var/opt/g22-cluster-paint';
const target = '/mnt/dataro/dataro2/hmi/bmw/id7/widget/VEHICLE_CARPAINT_colorregistry.pbc';
const hash = path => crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');

if (fs.existsSync(dir + '/enabled')) {
    const manifest = JSON.parse(fs.readFileSync(dir + '/manifest.json', 'utf8'));
    if (manifest.target !== target || !fs.existsSync('/mnt/dataro/dataro2/hmi/common/kombi_model/G22/TrimE.zip')) {
        throw new Error('Unexpected vehicle/target; leaving palette unchanged');
    }
    const mounted = fs.readFileSync('/proc/mounts', 'utf8').split('\n')
        .some(line => line.split(' ')[1] === target);
    if (hash(dir + '/palette.pbc') !== manifest.candidate ||
        hash(dir + '/original.pbc') !== manifest.original ||
        hash(target) !== (mounted ? manifest.candidate : manifest.original)) {
        throw new Error('Palette checksum mismatch; leaving resource unchanged');
    }
    if (!mounted) cp.execFileSync('/bin/mount', ['--bind', dir + '/palette.pbc', target]);
    try {
        if (hash(target) !== manifest.candidate) throw new Error('Palette readback mismatch');
        fs.writeFileSync(dir + '/applied.json', JSON.stringify({
            bootId: fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim(),
            sha256: hash(target), timestamp: new Date().toISOString()
        }));
        console.log('G22 cluster paint palette mounted');
    } catch (error) {
        if (!mounted) cp.execFileSync('/bin/umount', [target]);
        throw error;
    }
}

'use strict';
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const code = fs.readFileSync(__dirname + '/apply.js', 'utf8');
const target = '/mnt/dataro/dataro2/hmi/bmw/id7/widget/VEHICLE_CARPAINT_colorregistry.pbc';

function run(options) {
    let mounted = !!options.mounted;
    const events = [];
    const fakeFs = {
        existsSync: path => path.endsWith('/enabled') ? !options.disabled : !options.wrongVehicle,
        readFileSync: path => {
            if (path.endsWith('/manifest.json')) return JSON.stringify({target, original: 'old', candidate: 'new'});
            if (path === '/proc/mounts') return mounted ? 'dev ' + target + ' ext4 rw 0 0' : '';
            if (path === target) return mounted ? (options.badReadback ? 'bad' : 'new') : (options.firmwareChanged ? 'bad' : 'old');
            if (path.endsWith('/original.pbc')) return options.badBackup ? 'bad' : 'old';
            if (path.endsWith('/palette.pbc')) return options.badCandidate ? 'bad' : 'new';
            return 'boot-id';
        },
        writeFileSync: () => {
            if (options.recordFailed) throw new Error('disk full');
            events.push('record');
        }
    };
    const cp = {execFileSync: command => {
        events.push(command);
        mounted = command === '/bin/mount';
    }};
    const crypto = {createHash: () => ({update: value => ({digest: () => value})})};
    let error;
    try {
        vm.runInNewContext(code, {require: name => ({fs: fakeFs, child_process: cp, crypto})[name], console: {log() {}}, Date});
    } catch (e) { error = e; }
    return {mounted, events, error};
}

assert.deepStrictEqual(run({disabled: true}).events, []);
const first = run({});
assert(first.mounted && !first.error);
assert.deepStrictEqual(first.events, ['/bin/mount', 'record']);
assert.deepStrictEqual(run({mounted: true}).events, ['record']);
for (const options of [{wrongVehicle: true}, {badCandidate: true}, {badBackup: true}, {firmwareChanged: true}]) {
    const result = run(options);
    assert(result.error && !result.mounted);
    assert.deepStrictEqual(result.events, []);
}
for (const options of [{badReadback: true}, {recordFailed: true}]) {
    const result = run(options);
    assert(result.error && !result.mounted);
    assert.deepStrictEqual(result.events, ['/bin/mount', '/bin/umount']);
}
console.log('Verified enable flag, idempotence, checksum guards, and mount rollback');

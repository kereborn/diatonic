import { normalizeDirection, normalizeGroup, normalizePitchToken } from './pitchNormalization.js';

export function buildKeyIndex(doc = document) {
    const byId = new Map();
    const byPitch = new Map();
    const buttons = doc.querySelectorAll('button.split-key[data-key]');

    for (const btn of buttons) {
        if (btn.dataset.empty === 'true') {
            continue;
        }
        const key = (btn.dataset.key ?? btn.id ?? '').trim();
        if (!key) {
            continue;
        }
        const group = normalizeGroup(btn.dataset.group);
        const kind = btn.dataset.kind ?? 'note';
        const top = (btn.dataset.top ?? '').trim();
        const bottom = (btn.dataset.bottom ?? '').trim();

        byId.set(key, { key, group, kind, top, bottom, el: btn });

        const addPitch = (dir, raw) => {
            const norm = normalizePitchToken(raw);
            if (!norm) {
                return;
            }
            const pKey = `${group}:${dir}:${norm}`;
            const list = byPitch.get(pKey) ?? [];
            if (!list.includes(key)) {
                list.push(key);
            }
            byPitch.set(pKey, list);
        };

        addPitch('push', top);
        addPitch('pull', bottom);
    }

    return { byId, byPitch };
}

export function resolveKeysForNote(note, index, doc = document) {
    const rawDir = note?.direction ?? note?.bellows ?? note?.dir ?? note?.action;
    const requestedDir = normalizeDirection(rawDir);
    let resolvedDir = requestedDir;
    const group = normalizeGroup(note?.voice ?? note?.group);
    const kind = note?.kind ?? 'note';
    const rawPitch = String(note?.note ?? note?.value ?? '').trim();
    const normPitch = normalizePitchToken(rawPitch);

    let matchedKeys = [];
    if (normPitch) {
        matchedKeys = [...(index.byPitch.get(`${group}:${requestedDir}:${normPitch}`) ?? [])];
        if (matchedKeys.length === 0) {
            const otherDir = requestedDir === 'push' ? 'pull' : 'push';
            const fallbackKeys = [...(index.byPitch.get(`${group}:${otherDir}:${normPitch}`) ?? [])];
            if (fallbackKeys.length > 0) {
                matchedKeys = fallbackKeys;
                resolvedDir = otherDir;
            }
        }
    }

    if (matchedKeys.length === 0 && kind === 'chord' && note?.key) {
        const candidateKey = String(note.key).trim();
        if (index.byId.has(candidateKey) || doc.getElementById(candidateKey)) {
            matchedKeys = [candidateKey];
        }
    }

    return {
        keys: matchedKeys,
        dir: resolvedDir,
        group,
        kind,
        value: rawPitch,
    };
}

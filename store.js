/* =========================================================
   1% BETTER — STOCKAGE v2 : migration, export / import
   Règle d'or : les anciennes clés (v1 et goals.v1) ne sont
   JAMAIS modifiées ni supprimées ici : elles servent de sauvegarde.
========================================================= */
(function (root) {
    'use strict';

    const V1 = 'onePercentBetter.v1';
    const GOALS = 'onePercentBetter.goals.v1';
    const SCHEDULE = 'onePercentBetter.schedule.v1';
    const V2 = 'onePercentBetter.v2';
    const PRE_IMPORT = 'onePercentBetter.v2.preImport';
    const LAST_EXPORT = 'onePercentBetter.lastExport';
    const CORE = ['habits', 'completions', 'moods', 'sleep']; // parties vérifiées à la migration
    let activeKey = V2;

    const ls = () => root.localStorage;
    const read = k => { try { return ls().getItem(k); } catch (e) { return null; } };
    const write = (k, v) => { try { ls().setItem(k, v); return true; } catch (e) { return false; } };
    const remove = k => { try { ls().removeItem(k); } catch (e) { /* ignore */ } };
    const parse = raw => { try { return JSON.parse(raw); } catch (e) { return undefined; } };
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    const emptyCollections = () => ({ tasks: [], events: [], notes: [], projects: [], courses: [], journal: {}, meta: {} });
    const expected = (d, k) => (k === 'habits' ? (Array.isArray(d.habits) ? d.habits : []) : (isObj(d[k]) ? d[k] : {}));

    // Complète les nouvelles collections sans toucher à l'existant
    function normalize(d, meta) {
        const out = Object.assign(emptyCollections(), d, { version: 2 });
        CORE.forEach(k => { out[k] = expected(d, k); });
        out.meta = Object.assign({}, isObj(d.meta) ? d.meta : {}, meta);
        return out;
    }

    const verified = (stored, data) => {
        const back = parse(stored);
        return isObj(back) && CORE.every(k => same(back[k], expected(data, k))) ? back : null;
    };

    function fail() { remove(V2); activeKey = V1; return { state: null, source: 'failed' }; }

    // Retourne { state, source } — source : 'v2' | 'migrated' | 'none' | 'failed'
    function load() {
        activeKey = V2;
        const raw2 = read(V2);
        if (raw2) {
            const s = parse(raw2);
            if (isObj(s) && s.version >= 2) return { state: s, source: 'v2' };
            write(V2 + '.corrupted', raw2);              // copie de secours
            if (!read(V1)) return { state: null, source: 'failed' };
            remove(V2);
        }
        const raw1 = read(V1);
        if (!raw1) return { state: null, source: 'none' };
        const d = parse(raw1);
        if (!isObj(d)) return fail();
        const next = normalize(d, { migratedFrom: 1, migratedAt: new Date().toISOString() });
        if (!write(V2, JSON.stringify(next))) return fail();
        const back = verified(read(V2), d);
        return back ? { state: back, source: 'migrated' } : fail();
    }

    function exportJSON() {
        const data = parse(read(activeKey));
        return JSON.stringify({
            app: '1% Better', format: 2, exportedAt: new Date().toISOString(),
            data: isObj(data) ? data : null,
            legacy: { goals: parse(read(GOALS)) || null, schedule: parse(read(SCHEDULE)) || null }
        }, null, 2);
    }

    function importJSON(text) {
        const p = parse(text);
        if (!isObj(p) || p.app !== '1% Better' || !isObj(p.data)) {
            return { ok: false, error: 'Ce fichier n’est pas une sauvegarde 1% Better.' };
        }
        const data = normalize(p.data, { importedAt: new Date().toISOString() });
        const prev = read(V2), prevGoals = read(GOALS), prevSched = read(SCHEDULE);
        if (prev) write(PRE_IMPORT, JSON.stringify({ at: Date.now(), v2: prev, goals: prevGoals, schedule: prevSched }));
        const good = write(V2, JSON.stringify(data)) && verified(read(V2), data);
        const lg = p.legacy || {};
        if (good && isObj(lg.goals)) write(GOALS, JSON.stringify(lg.goals));
        if (good && isObj(lg.schedule)) write(SCHEDULE, JSON.stringify(lg.schedule));
        if (!good) {
            if (prev) write(V2, prev); else remove(V2);
            return { ok: false, error: 'Import impossible : tes données actuelles n’ont pas été modifiées.' };
        }
        activeKey = V2;
        return { ok: true, habits: data.habits.length };
    }

    function bind() {
        const $ = id => document.getElementById(id);
        if (!$('export-data')) return;
        const status = () => {
            const t = read(LAST_EXPORT);
            $('backup-status').textContent = t
                ? 'Dernier export : ' + new Date(Number(t)).toLocaleString('fr-FR')
                : 'Aucun export pour l’instant.';
        };
        $('export-data').addEventListener('click', () => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' }));
            a.download = '1pourcent-better-' + new Date().toISOString().slice(0, 10) + '.json';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 4000);
            write(LAST_EXPORT, String(Date.now())); status();
        });
        $('import-data').addEventListener('click', () => $('import-file').click());
        $('import-file').addEventListener('change', e => {
            const f = e.target.files[0];
            e.target.value = '';
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
                if (!confirm('Remplacer les données de cet appareil par celles du fichier ?\nTes données actuelles sont gardées de côté avant le remplacement.')) return;
                const res = importJSON(String(r.result));
                if (res.ok) location.reload(); else alert(res.error);
            };
            r.readAsText(f);
        });
        status();
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
    }

    root.Store = { load, key: () => activeKey, emptyCollections, exportJSON, importJSON };
})(typeof window !== 'undefined' ? window : globalThis);
/* Emploi du temps — cours GRP6 (schedule-data.js) + objectifs (goals.js) + activités manuelles.
   Stockage : clé séparée 'onePercentBetter.schedule.v1'. Les objectifs ne sont jamais copiés : seule leur référence est gardée. */
(function () {
    'use strict';
    const KEY = 'onePercentBetter.schedule.v1', H0 = 7, H1 = 22, PX = 52;
    const CATS = { Perso: '#B79BD6', Sport: '#E3A06B', Repas: '#D9BC85', Social: '#E08FA8', Projet: '#7FB8B0', Repos: '#8C9AA8', Courses: '#C7B27A' };
    const COURSE = '#7FA3C7', GOAL = '#A5C9A9';
    const $ = id => document.getElementById(id), pad = n => String(n).padStart(2, '0');
    const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const parse = k => { const [a, b, c] = k.split('-').map(Number); return new Date(a, b - 1, c); };
    const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const hhmm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    let S = { items: [], hidden: [] };
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.items)) S = { items: s.items, hidden: Array.isArray(s.hidden) ? s.hidden : [] }; } catch (e) {}
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
    const uid = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    let off = 0, cur = null;   // décalage de semaine, élément en cours d'édition

    const goals = d => (window.OPBGoals ? window.OPBGoals.list(d) : []);
    const goalOf = it => goals(it.goalDate).find(g => g.id === it.goalId);

    function weekStart() {
        const d = new Date(); d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + off * 7); return d;
    }

    function events(from, to) {
        const ev = [];
        (window.OPB_COURSES || []).forEach(c => {
            if (!S.hidden.includes(c.id) && c.date >= from && c.date <= to) ev.push(Object.assign({}, c, { type: 'course', color: COURSE }));
        });
        S.items.forEach(it => {
            if (it.date < from || it.date > to) return;
            if (it.type === 'goal') { const g = goalOf(it); if (g) ev.push(Object.assign({}, it, { title: g.text, done: g.done, color: GOAL })); }
            else ev.push(it);
        });
        return ev;
    }

    // Chevauchements : les événements d'un même groupe se partagent la largeur de la colonne
    function layout(list) {
        list.sort((a, b) => mins(a.start) - mins(b.start) || mins(b.end) - mins(a.end));
        let cl = null, clEnd = 0;
        list.forEach(e => {
            const s = mins(e.start), en = mins(e.end);
            if (!cl || s >= clEnd) { cl = { lanes: [] }; clEnd = 0; }
            let l = cl.lanes.findIndex(x => x <= s);
            if (l < 0) { l = cl.lanes.length; cl.lanes.push(0); }
            cl.lanes[l] = en; clEnd = Math.max(clEnd, en); e.lane = l; e.cl = cl;
        });
    }

    function render() {
        const ws = weekStart(), days = [...Array(7)].map((_, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return d; });
        const from = key(days[0]), to = key(days[6]), today = key(new Date());
        const fmt = (d, o) => d.toLocaleDateString('fr-FR', o);
        $('sch-range').textContent = fmt(days[0], { day: 'numeric', month: 'short' }) + ' – ' + fmt(days[6], { day: 'numeric', month: 'short', year: 'numeric' });
        const all = events(from, to), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
        let h = '<div class="sch-corner"></div>' + days.map(d => '<div class="sch-dh' + (key(d) === today ? ' today' : '') + '"><span>' + fmt(d, { weekday: 'short' }) + '</span><b>' + d.getDate() + '</b></div>').join('');
        h += '<div class="sch-hours">' + [...Array(H1 - H0)].map((_, i) => '<span style="height:' + PX + 'px">' + (H0 + i) + 'h</span>').join('') + '</div>';
        days.forEach(d => {
            const k = key(d), list = all.filter(e => e.date === k); layout(list);
            h += '<div class="sch-col" data-date="' + k + '" style="height:' + (H1 - H0) * PX + 'px">';
            list.forEach(e => {
                const s = Math.max(mins(e.start), H0 * 60), en = Math.min(mins(e.end), H1 * 60); if (en <= s) return;
                const w = 100 / e.cl.lanes.length, sub = [e.room, e.teacher].filter(Boolean).join(' · ');
                h += '<div class="sch-ev ' + e.type + (e.done ? ' done' : '') + '" data-id="' + esc(e.id) + '" data-type="' + e.type + '" style="top:' + (s - H0 * 60) / 60 * PX + 'px;height:' + Math.max((en - s) / 60 * PX - 2, 16) + 'px;left:' + e.lane * w + '%;width:calc(' + w + '% - 2px);--c:' + esc(e.color) + '">'
                    + (e.type === 'goal' ? '<button class="sch-check" data-goal="1" aria-label="Terminé">' + (e.done ? '✓' : '') + '</button>' : '')
                    + '<b>' + esc(e.title) + '</b><small>' + e.start + '–' + e.end + (sub ? ' · ' + esc(sub) : '') + '</small></div>';
            });
            if (k === today && nowM >= H0 * 60 && nowM < H1 * 60) h += '<i class="sch-now" style="top:' + (nowM - H0 * 60) / 60 * PX + 'px"></i>';
            h += '</div>';
        });
        $('sch-grid').innerHTML = h;
    }

    /* ---------- fenêtre d'édition ---------- */
    const f = id => $('f-' + id);
    function goalChoices(date) {
        const t = key(new Date()), seen = {}, out = [];
        [t, date].forEach(d => goals(d).forEach(g => { const v = d + '|' + g.id; if (!seen[v]) { seen[v] = 1; out.push({ v, text: g.text, d }); } }));
        return out;
    }
    function fillGoals(sel) {
        const ch = goalChoices(f('date').value || key(new Date()));
        f('goal').innerHTML = ch.length ? ch.map(c => '<option value="' + esc(c.v) + '">' + esc(c.text) + (c.d !== key(new Date()) ? ' (' + c.d + ')' : '') + '</option>').join('') : '<option value="">Aucun objectif — crées-en un sur la Vue d’ensemble</option>';
        if (sel) f('goal').value = sel;
    }
    function setType(t) {
        f('type').value = t; $('sch-modal').dataset.t = t;
    }
    function open(it, isNew) {
        cur = isNew ? null : it; const m = $('sch-modal'); $('f-err').textContent = '';
        if (it.type === 'course') {
            m.dataset.t = 'course'; $('f-head').textContent = it.title;
            $('f-info').innerHTML = '<p>📅 ' + parse(it.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</p><p>🕒 ' + it.start + ' – ' + it.end + '</p>'
                + (it.room ? '<p>📍 ' + esc(it.room) + '</p>' : '') + (it.teacher ? '<p>👤 ' + esc(it.teacher) + '</p>' : '') + '<p>👥 ' + esc(it.grp) + '</p>';
            m.hidden = false; return;
        }
        $('f-head').textContent = isNew ? 'Nouvelle activité' : 'Modifier';
        setType(it.type === 'goal' ? 'goal' : 'custom');
        f('title').value = it.type === 'goal' ? '' : (it.title || ''); f('date').value = it.date; f('start').value = it.start; f('end').value = it.end;
        f('cat').value = it.cat || 'Perso'; f('color').value = it.color || CATS[f('cat').value]; f('desc').value = it.desc || '';
        fillGoals(it.type === 'goal' ? it.goalDate + '|' + it.goalId : '');
        $('f-del').hidden = isNew; m.hidden = false;
    }
    const close = () => { $('sch-modal').hidden = true; cur = null; };

    function submit() {
        const type = f('type').value, date = f('date').value, s = f('start').value, e = f('end').value, err = $('f-err');
        if (!date || !s || !e) return err.textContent = 'Date et horaires obligatoires.';
        if (mins(e) <= mins(s)) return err.textContent = 'L’heure de fin doit être après le début.';
        let it;
        if (type === 'goal') {
            const [gd, gid] = (f('goal').value || '').split('|'); if (!gid) return err.textContent = 'Choisis un objectif.';
            if (S.items.some(x => x.type === 'goal' && x.goalDate === gd && x.goalId === +gid && x !== cur)) return err.textContent = 'Cet objectif est déjà planifié.';
            it = { type: 'goal', goalDate: gd, goalId: +gid, date, start: s, end: e };
        } else {
            const title = f('title').value.trim(); if (!title) return err.textContent = 'Donne un nom à l’activité.';
            it = { type: 'custom', title, date, start: s, end: e, cat: f('cat').value, color: f('color').value, desc: f('desc').value.trim() };
        }
        if (cur) Object.assign(cur, it, { id: cur.id }); else S.items.push(Object.assign(it, { id: uid() }));
        save(); close(); render();
    }

    function init() {
        if (!$('sch-grid')) return;
        f('cat').innerHTML = Object.keys(CATS).map(c => '<option>' + c + '</option>').join('');
        f('cat').onchange = () => { f('color').value = CATS[f('cat').value]; };
        f('type').onchange = () => setType(f('type').value);
        f('date').onchange = () => { if (f('type').value === 'goal') fillGoals(); };
        $('sch-prev').onclick = () => { off--; render(); };
        $('sch-next').onclick = () => { off++; render(); };
        $('sch-today').onclick = () => { off = 0; render(); };
        $('sch-add').onclick = () => { const n = new Date(); open({ type: 'custom', date: key(n), start: pad(Math.min(n.getHours() + 1, 21)) + ':00', end: pad(Math.min(n.getHours() + 2, 22)) + ':00' }, true); };
        $('f-save').onclick = submit; $('f-cancel').onclick = close;
        $('f-del').onclick = () => { S.items = S.items.filter(x => x !== cur); save(); close(); render(); };
        $('f-hide').onclick = () => { const id = $('sch-modal').dataset.cid; if (id && !S.hidden.includes(id)) { S.hidden.push(id); save(); } close(); render(); };
        $('sch-modal').onclick = e => { if (e.target.id === 'sch-modal') close(); };
        $('sch-grid').onclick = e => {
            const ev = e.target.closest('.sch-ev');
            if (ev) {
                const id = ev.dataset.id;
                if (ev.dataset.type === 'course') { const c = window.OPB_COURSES.find(x => x.id === id); $('sch-modal').dataset.cid = id; return open(Object.assign({ type: 'course' }, c), false); }
                const it = S.items.find(x => x.id === id); if (!it) return;
                if (e.target.dataset.goal && window.OPBGoals) { window.OPBGoals.toggle(it.goalDate, it.goalId); return; }
                return open(it, false);
            }
            const col = e.target.closest('.sch-col'); if (!col) return;
            const y = e.clientY - col.getBoundingClientRect().top, m = Math.min(Math.floor(y / PX * 2) * 30 + H0 * 60, 21 * 60);
            open({ type: 'custom', date: col.dataset.date, start: hhmm(m), end: hhmm(m + 60) }, true);
        };
        window.addEventListener('opb:goals', render);            // objectif coché/modifié/supprimé sur l'accueil
        document.querySelectorAll('[data-page="schedule"],[data-page-link="schedule"]').forEach(b => b.addEventListener('click', () => { off = 0; render(); }));
        document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
        render();
    }
    init();
})();
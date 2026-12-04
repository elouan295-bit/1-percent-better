/* Objectifs du jour + hydratation — données dans localStorage (clé séparée de l'app) */
(function () {
    'use strict';
    const KEY = 'onePercentBetter.goals.v1';
    const WATER_MAX = 8;
    const IDEAS = ['📚 Réviser 1 h', '🏃 30 min de sport', '📖 Lire 10 pages', '🧘 5 min de calme', '💻 1 h de code', '📵 Moins d’1 h de réseaux', '🛏️ Faire son lit', '😴 Dormir avant 23 h'];
    const $ = id => document.getElementById(id);
    const pad = n => String(n).padStart(2, '0');
    const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

    let data = { days: {} };
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.days) data = s; } catch (e) {}
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} window.dispatchEvent(new Event('opb:goals')); };
    const day = () => (data.days[todayKey()] ||= { goals: [], water: 0, next: 1 });

    function render() {
        const d = day();
        const done = d.goals.filter(g => g.done).length;
        $('goals-count').textContent = done + ' / ' + d.goals.length + ' ATTEINTS';

        const list = $('goals-list'); list.innerHTML = '';
        if (!d.goals.length) {
            const p = document.createElement('p'); p.className = 'goals-empty';
            p.textContent = 'Aucun objectif pour l’instant. Choisis-en 1 à 3 pour aujourd’hui.';
            list.appendChild(p);
        }
        d.goals.forEach(g => {
            const el = document.createElement('div');
            el.className = 'goal-item' + (g.done ? ' done' : '');
            el.innerHTML = '<span class="goal-box">✓</span><span class="goal-text"></span><button class="goal-del" aria-label="Supprimer">✕</button>';
            el.querySelector('.goal-text').textContent = g.text;
            el.onclick = () => { g.done = !g.done; save(); render(); };
            el.querySelector('.goal-del').onclick = e => { e.stopPropagation(); d.goals = d.goals.filter(x => x.id !== g.id); save(); render(); };
            list.appendChild(el);
        });

        const chips = $('goal-chips'); chips.innerHTML = '';
        IDEAS.filter(t => !d.goals.some(g => g.text === t)).slice(0, 5).forEach(t => {
            const b = document.createElement('button'); b.className = 'goal-chip'; b.textContent = t;
            b.onclick = () => add(t); chips.appendChild(b);
        });

        const w = $('water-glasses'); w.innerHTML = '';
        for (let i = 1; i <= WATER_MAX; i++) {
            const b = document.createElement('button'); b.textContent = '🥛';
            if (i <= d.water) b.className = 'on';
            b.onclick = () => { d.water = d.water === i ? i - 1 : i; save(); render(); };
            w.appendChild(b);
        }
        $('water-count').textContent = d.water + ' / ' + WATER_MAX + ' VERRES';
    }

    function add(text) {
        text = (text || '').trim(); if (!text) return;
        const d = day(); d.goals.push({ id: d.next++, text: text, done: false });
        $('goal-input').value = ''; save(); render();
    }

    $('goal-add').onclick = () => add($('goal-input').value);
    $('goal-input').onkeydown = e => { if (e.key === 'Enter') add(e.target.value); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
    // API utilisée par l'emploi du temps (schedule.js) : lecture + coche d'un objectif d'un jour donné
    window.OPBGoals = {
        list: k => ((data.days[k] || {}).goals || []).map(g => ({ id: g.id, text: g.text, done: g.done })),
        toggle: (k, id) => { const g = ((data.days[k] || {}).goals || []).find(x => x.id === id); if (g) { g.done = !g.done; save(); render(); } }
    };
    render();
})();
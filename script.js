/* =========================================================
   1% BETTER — LOGIQUE FONCTIONNELLE
   Compatible avec index.html + style.css (aucune modification requise)
   Données sauvegardées dans localStorage.
========================================================= */

(() => {
    'use strict';

    /* =====================================================
       1. CONFIGURATION
    ===================================================== */

    if (window.Store) Store.load();   // migre v1 → v2 si besoin, sans toucher à l'ancienne clé
    const STORAGE_KEY = window.Store ? Store.key() : 'onePercentBetter.v1';

    const CALENDAR_DAYS = 30;     // calendrier + graphiques mensuels
    const WEEK_DAYS = 7;          // graphique et moyennes hebdomadaires
    const CONSISTENCY_DAYS = 14;  // graphique "Sleep consistency"
    const SLEEP_GOAL_HOURS = 8;   // ligne d'objectif du graphique de sommeil
    const MAX_NAME_LENGTH = 40;
    const MAX_DESC_LENGTH = 70;

    const PAGES = {
        home: 'Vue d’ensemble',
        habits: 'Habitudes du jour',
        mood: 'Suivi d’humeur',
        sleep: 'Suivi du sommeil',
        stats: 'Statistiques',
        schedule: 'Emploi du temps'
    };

    const MOODS = {
        great:   { label: 'Super',   emoji: '😄', value: 5 },
        good:    { label: 'Bien',    emoji: '🙂', value: 4 },
        neutral: { label: 'Neutre', emoji: '😐', value: 3 },
        sad:     { label: 'Triste',     emoji: '😔', value: 2 },
        bad:     { label: 'Mauvais',     emoji: '😣', value: 1 }
    };

    const MOOD_BY_VALUE = {};
    Object.keys(MOODS).forEach(key => { MOOD_BY_VALUE[MOODS[key].value] = { key, ...MOODS[key] }; });

    const SLEEP_QUALITY = { 5: 'Excellent', 4: 'Bien', 3: 'Moyen', 2: 'Mauvais', 1: 'Très mauvais' };

    const HABIT_ICONS = ['☀', '◉', '♨', '✎', '☘', '♡', '✦', '⚑', '♪', '◆', '☾', '▥'];

    const DEFAULT_HABITS = [
        { id: 'default-wake',     name: 'Se lever tôt',  description: 'Commencer la journée avec une intention', icon: '☀' },
        { id: 'default-water',    name: 'Boire de l’eau',    description: 'Rester hydraté — 2 litres',     icon: '◉' },
        { id: 'default-exercise', name: 'Faire du sport',       description: 'Bouger 30 minutes', icon: '♨' },
        { id: 'default-read',     name: 'Lire',           description: 'Lire au moins 10 pages',       icon: '✎' },
        { id: 'default-meditate', name: 'Méditer',       description: 'Prendre 10 minutes au calme',        icon: '☘' },
        { id: 'default-meal',     name: 'Repas sain',   description: 'Manger quelque chose de nourrissant',     icon: '♡' },
        { id: 'default-learn',    name: 'Apprendre',        description: 'Étudier ou pratiquer une compétence',   icon: '✦' },
        { id: 'default-plan',     name: 'Planifier demain',  description: 'Préparer ta prochaine journée',        icon: '⚑' }
    ];


    const EN_TO_FR = { 'Wake up early':['Se lever tôt','Commencer la journée avec une intention'], 'Drink water':['Boire de l’eau','Rester hydraté — 2 litres'], 'Exercise':['Faire du sport','Bouger 30 minutes'], 'Read':['Lire','Lire au moins 10 pages'], 'Meditate':['Méditer','Prendre 10 minutes au calme'], 'Healthy meal':['Repas sain','Manger quelque chose de nourrissant'], 'Learn something':['Apprendre','Étudier ou pratiquer une compétence'], 'Plan tomorrow':['Planifier demain','Préparer ta prochaine journée'] };
    const frenchifyDefaults = d => { (d.habits || []).forEach(h => { if (String(h.id).startsWith('default-') && EN_TO_FR[h.name]) { h.description = EN_TO_FR[h.name][1]; h.name = EN_TO_FR[h.name][0]; } }); return d; };

    const COLORS = {
        sage: '#A5C9A9',
        sageDark: '#789E7D',
        sageSoft: 'rgba(165, 201, 169, 0.12)',
        sageMid: 'rgba(165, 201, 169, 0.45)',
        grid: '#2A3029',
        text: '#A2AAA0',
        muted: '#737C72',
        warning: '#D9BC85',
        danger: '#D68D8D'
    };

    /* =====================================================
       2. OUTILS (dates, texte, DOM)
    ===================================================== */

    const $ = id => document.getElementById(id);

    const pad = n => String(n).padStart(2, '0');

    // Clés de date en heure locale : "YYYY-MM-DD" (jamais toISOString → décalage UTC)
    const toKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const fromKey = key => {
        const [y, m, d] = key.split('-').map(Number);
        return new Date(y, m - 1, d);
    };

    const todayKey = () => toKey(new Date());

    const addDays = (key, n) => {
        const d = fromKey(key);
        d.setDate(d.getDate() + n);
        return toKey(d);
    };

    // N derniers jours, du plus ancien au plus récent (aujourd'hui inclus)
    const lastDays = (n, end = todayKey()) =>
        Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)));

    // Toutes les dates de start à end (incluses)
    const rangeKeys = (start, end) => {
        const keys = [];
        let k = start;
        let guard = 0;
        while (k <= end && guard < 5000) {
            keys.push(k);
            k = addDays(k, 1);
            guard++;
        }
        return keys;
    };

    const fmtLong = key =>
        fromKey(key).toLocaleDateString('fr-FR', { weekday: 'short', month: 'short', day: 'numeric' });

    const fmtShort = key =>
        fromKey(key).toLocaleDateString('fr-FR', { month: 'short', day: 'numeric' });

    const fmtWeekday = key =>
        fromKey(key).toLocaleDateString('fr-FR', { weekday: 'short' });

    const fmtDuration = minutes => {
        if (minutes === null || minutes === undefined || isNaN(minutes)) return '--h --m';
        const total = Math.round(minutes);
        return `${Math.floor(total / 60)}h ${pad(total % 60)}m`;
    };

    const plural = (n, one, many) => (n < 2 ? one : many);

    const escapeHtml = value =>
        String(value ?? '').replace(/[&<>"']/g, c => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
        ));

    const setText = (id, text) => {
        const el = $(id);
        if (el) el.textContent = text;
    };

    const flashButton = (btn, text) => {
        if (!btn) return;
        if (!btn.dataset.label) btn.dataset.label = btn.textContent;
        btn.textContent = text;
        clearTimeout(btn._flashTimer);
        btn._flashTimer = setTimeout(() => { btn.textContent = btn.dataset.label; }, 1600);
    };

    /* =====================================================
       3. ÉTAT & SAUVEGARDE
    ===================================================== */

    let state = loadState();
    let currentPage = 'home';
    let selectedDate = todayKey();   // date affichée dans la page Habits
    let knownToday = todayKey();     // détecte le passage à minuit
    let selectedMood = null;         // humeur choisie dans le formulaire
    let saveWarningShown = false;

    function createDefaultState() {
        const today = todayKey();
        return {
            version: 2,
            ...(window.Store ? Store.emptyCollections() : {}),
            habits: DEFAULT_HABITS.map(h => ({ ...h, createdAt: today, deletedAt: null })),
            completions: {},   // { "2026-12-03": ["habitId", ...] }
            moods: {},         // { "2026-12-03": { mood, motivation, stress, note } }
            sleep: {}          // { "2026-12-03": { bedtime, wake, quality, minutes } }
        };
    }

    function isPlainObject(v) {
        return v && typeof v === 'object' && !Array.isArray(v);
    }

    function loadState() {
        let raw = null;
        try {
            raw = localStorage.getItem(STORAGE_KEY);
        } catch (e) {
            console.warn('localStorage indisponible :', e);
        }
        if (!raw) {
            const fresh = createDefaultState();
            persist(fresh);
            return fresh;
        }
        try {
            const data = JSON.parse(raw);
            if (!isPlainObject(data)) throw new Error('format invalide');
            const today = todayKey();
            const habits = (Array.isArray(data.habits) ? data.habits : [])
                .filter(h => h && typeof h.id === 'string' && typeof h.name === 'string')
                .map(h => ({
                    id: h.id,
                    name: h.name,
                    description: typeof h.description === 'string' ? h.description : '',
                    icon: typeof h.icon === 'string' && h.icon ? h.icon : HABIT_ICONS[0],
                    createdAt: typeof h.createdAt === 'string' ? h.createdAt : today,
                    deletedAt: typeof h.deletedAt === 'string' ? h.deletedAt : null
                }));
            return frenchifyDefaults({
                ...data,
                version: 2,
                habits,
                completions: isPlainObject(data.completions) ? data.completions : {},
                moods: isPlainObject(data.moods) ? data.moods : {},
                sleep: isPlainObject(data.sleep) ? data.sleep : {}
            });
        } catch (e) {
            console.error('Données corrompues, sauvegarde conservée sous une autre clé :', e);
            try { localStorage.setItem(STORAGE_KEY + '.corrupted', raw); } catch (_) { /* ignore */ }
            const fresh = createDefaultState();
            persist(fresh);
            return fresh;
        }
    }

    function persist(data) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            return true;
        } catch (e) {
            console.error('Sauvegarde impossible :', e);
            if (!saveWarningShown) {
                saveWarningShown = true;
                alert('Impossible de sauvegarder tes données (stockage du navigateur indisponible ou plein).');
            }
            return false;
        }
    }

    const save = () => persist(state);

    /* =====================================================
       4. LOGIQUE DES HABITUDES
    ===================================================== */

    // Une habitude existe à une date donnée si elle est créée avant et pas encore supprimée.
    // → l'historique des dates passées n'est jamais modifié par un ajout / une suppression.
    const isActiveOn = (habit, key) =>
        habit.createdAt <= key && (!habit.deletedAt || key < habit.deletedAt);

    const activeHabits = (key = todayKey()) => state.habits.filter(h => isActiveOn(h, key));

    const isDone = (habitId, key) => (state.completions[key] || []).includes(habitId);

    function dayStats(key) {
        const active = activeHabits(key);
        const done = active.filter(h => isDone(h.id, key)).length;
        return { done, total: active.length, rate: active.length ? done / active.length : null };
    }

    // Taux pondéré sur une liste de dates (ignore les jours sans habitude)
    function periodStats(keys) {
        let done = 0;
        let total = 0;
        keys.forEach(k => {
            const s = dayStats(k);
            done += s.done;
            total += s.total;
        });
        return { done, total, rate: total ? done / total : null };
    }

    function firstTrackedDate() {
        if (!state.habits.length) return null;
        return state.habits.reduce((min, h) => (h.createdAt < min ? h.createdAt : min), state.habits[0].createdAt);
    }

    function toggleHabit(habitId, key) {
        const set = new Set(state.completions[key] || []);
        if (set.has(habitId)) set.delete(habitId);
        else set.add(habitId);
        if (set.size) state.completions[key] = Array.from(set);
        else delete state.completions[key];
        save();
        renderAll();
    }

    function addHabit() {
        const name = prompt('Nom de ta nouvelle habitude :');
        if (name === null) return;
        const cleanName = name.trim().slice(0, MAX_NAME_LENGTH);
        if (!cleanName) return;
        const desc = prompt('Courte description (facultatif) :', '');
        const today = todayKey();
        state.habits.push({
            id: 'h_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            name: cleanName,
            description: (desc || '').trim().slice(0, MAX_DESC_LENGTH) || 'Habitude quotidienne',
            icon: HABIT_ICONS[state.habits.length % HABIT_ICONS.length],
            createdAt: today,
            deletedAt: null
        });
        save();
        renderAll();
    }

    function editHabit(habitId) {
        const habit = state.habits.find(h => h.id === habitId);
        if (!habit) return;
        const name = prompt('Nom de l’habitude :', habit.name);
        if (name === null) return;
        const cleanName = name.trim().slice(0, MAX_NAME_LENGTH);
        if (!cleanName) return;
        const desc = prompt('Courte description :', habit.description || '');
        habit.name = cleanName;
        if (desc !== null) habit.description = desc.trim().slice(0, MAX_DESC_LENGTH) || 'Habitude quotidienne';
        save();
        renderAll();
    }

    function deleteHabit(habitId) {
        const habit = state.habits.find(h => h.id === habitId);
        if (!habit) return;
        if (!confirm(`Supprimer « ${habit.name} » ?\nTon historique passé sera conservé.`)) return;
        const today = todayKey();
        if (habit.createdAt >= today) {
            // Créée aujourd'hui : elle n'a pas d'historique, on la supprime vraiment
            state.habits = state.habits.filter(h => h.id !== habitId);
            Object.keys(state.completions).forEach(k => {
                state.completions[k] = state.completions[k].filter(id => id !== habitId);
                if (!state.completions[k].length) delete state.completions[k];
            });
        } else {
            habit.deletedAt = today; // soft delete : les jours passés restent intacts
        }
        save();
        renderAll();
    }

    // Série d'une habitude : jours consécutifs terminés (aujourd'hui ne casse pas la série)
    function habitStreak(habit) {
        const today = todayKey();
        let k = isDone(habit.id, today) ? today : addDays(today, -1);
        let count = 0;
        while (isActiveOn(habit, k) && isDone(habit.id, k)) {
            count++;
            k = addDays(k, -1);
        }
        return count;
    }

    // Série globale : jours consécutifs à 100 %
    function currentStreak() {
        const first = firstTrackedDate();
        if (!first) return 0;
        const today = todayKey();
        let k = dayStats(today).rate === 1 ? today : addDays(today, -1);
        let count = 0;
        while (k >= first && dayStats(k).rate === 1) {
            count++;
            k = addDays(k, -1);
        }
        return count;
    }

    function bestStreak() {
        const first = firstTrackedDate();
        if (!first) return 0;
        let best = 0;
        let run = 0;
        rangeKeys(first, todayKey()).forEach(k => {
            if (dayStats(k).rate === 1) {
                run++;
                best = Math.max(best, run);
            } else {
                run = 0;
            }
        });
        return best;
    }

    /* =====================================================
       5. RENDU : COMPOSANTS COMMUNS
    ===================================================== */

    function habitRowHtml(habit, key, manage) {
        const done = isDone(habit.id, key);
        const desc = escapeHtml(habit.description || 'Habitude quotidienne');
        const streak = manage ? ` · ${habitStreak(habit)} ${plural(habitStreak(habit), 'jour', 'jours')} d’affilée` : '';
        const checkbox = `<input type="checkbox" data-action="toggle" data-id="${escapeHtml(habit.id)}" ${done ? 'checked' : ''} aria-label="Mark ${escapeHtml(habit.name)} as done">`;

        const right = manage
            ? `<div style="display:flex;align-items:center;gap:14px;">
                    <button class="text-button" data-action="edit" data-id="${escapeHtml(habit.id)}">Edit</button>
                    <button class="text-button" data-action="delete" data-id="${escapeHtml(habit.id)}" style="color:var(--danger);">Delete</button>
                    ${checkbox}
               </div>`
            : checkbox;

        return `
            <div class="habit-item${done ? ' completed' : ''}" data-id="${escapeHtml(habit.id)}">
                <div class="habit-info">
                    <div class="habit-icon">${escapeHtml(habit.icon)}</div>
                    <div>
                        <strong>${escapeHtml(habit.name)}</strong>
                        <p>${desc}${streak}</p>
                    </div>
                </div>
                ${right}
            </div>`;
    }

    const emptyHabitsHtml = `
        <div class="habit-item">
            <div class="habit-info">
                <div>
                    <strong>No habits yet</strong>
                    <p>Use “+ Add habit” on the Daily habits page to create your first one.</p>
                </div>
            </div>
        </div>`;

    const emptyHistoryHtml = text =>
        `<div class="history-item"><span>${escapeHtml(text)}</span></div>`;

    /* =====================================================
       6. RENDU : EN-TÊTE & PAGE OVERVIEW
    ===================================================== */

    function renderHeader() {
        const now = new Date();
        setText('current-date', now.toLocaleDateString('fr-FR', {
            weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
        }).toUpperCase());

        const h = now.getHours();
        const greeting = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
        const title = document.querySelector('#home .page-heading h2');
        if (title) title.innerHTML = `${greeting}<span>.</span>`;
    }

    function progressMessage(pct, total) {
        if (!total) return 'Ajoute une habitude pour commencer.';
        if (pct === 0) return 'Ton aventure commence aujourd’hui.';
        if (pct < 50) return 'Bon début, continue !';
        if (pct < 100) return 'Plus de la moitié faite.';
        return "Journée parfaite. Tu es 1 % meilleur.";
    }

    function renderHome() {
        const today = todayKey();
        const { done, total } = dayStats(today);
        const pct = total ? Math.round((done / total) * 100) : 0;

        // Cercle + barre de progression
        const ring = $('daily-progress-ring');
        if (ring) ring.style.setProperty('--progress', `${pct * 3.6}deg`);
        setText('progress-number', `${pct}%`);
        setText('progress-fraction', `${done} / ${total}`);
        setText('progress-description', progressMessage(pct, total));
        const fill = $('progress-fill');
        if (fill) fill.style.width = `${pct}%`;
        setText('habits-count', `${done} / ${total} TERMINÉES`);

        // Série
        const streak = currentStreak();
        const streakEl = $('current-streak');
        if (streakEl) streakEl.innerHTML = `${streak} <span>${plural(streak, 'jour', 'jours')}</span>`;

        // Liste des habitudes du jour
        const list = $('task-list');
        if (list) {
            const habits = activeHabits(today);
            list.innerHTML = habits.length
                ? habits.map(h => habitRowHtml(h, today, false)).join('')
                : emptyHabitsHtml;
        }

        // Résumé humeur
        const mood = state.moods[today];
        if (mood && MOODS[mood.mood]) {
            setText('today-mood-emoji', MOODS[mood.mood].emoji);
            setText('today-mood-label', MOODS[mood.mood].label);
        } else {
            setText('today-mood-emoji', '☻');
            setText('today-mood-label', 'Non renseignée');
        }

        // Résumé sommeil (dernier enregistrement)
        const last = latestSleep();
        setText('last-sleep-duration', last ? fmtDuration(last.minutes) : '--h --m');

        // Taux hebdomadaire
        const week = periodStats(lastDays(WEEK_DAYS));
        setText('weekly-progress', `${week.rate === null ? 0 : Math.round(week.rate * 100)}%`);
    }

    /* =====================================================
       7. RENDU : PAGE HABITS
    ===================================================== */

    function renderHabitsPage() {
        const today = todayKey();
        if (selectedDate > today) selectedDate = today;

        const active = activeHabits(today);
        const doneToday = dayStats(today).done;
        const month = periodStats(lastDays(CALENDAR_DAYS));

        setText('active-habits-count', String(active.length));
        setText('completed-habits-count', String(doneToday));
        setText('habit-success-rate', `${month.rate === null ? 0 : Math.round(month.rate * 100)}%`);

        // Liste de la date sélectionnée (aujourd'hui par défaut)
        const list = $('all-habits-list');
        if (list) {
            const habits = activeHabits(selectedDate);
            list.innerHTML = habits.length
                ? habits.map(h => habitRowHtml(h, selectedDate, true)).join('')
                : emptyHabitsHtml;
        }

        const heading = document.querySelector('#habits .section-header h3');
        if (heading) {
            heading.textContent = selectedDate === today ? 'Toutes les habitudes' : `Toutes les habitudes · ${fmtLong(selectedDate)}`;
        }

        renderCalendar();
    }

    function renderCalendar() {
        const grid = $('habit-calendar');
        if (!grid) return;
        const today = todayKey();
        const keys = lastDays(CALENDAR_DAYS);

        grid.innerHTML = keys.map(k => {
            const s = dayStats(k);
            const cls = s.rate === 1 ? ' completed' : (s.rate > 0 ? ' partial' : '');
            const ring = k === selectedDate ? 'box-shadow:0 0 0 2px var(--sage);' : '';
            const tip = s.total ? `${fmtLong(k)} — ${s.done}/${s.total} habitudes` : `${fmtLong(k)} — aucune habitude suivie`;
            return `<div class="calendar-day${cls}" data-date="${k}" role="button" tabindex="0"
                         title="${escapeHtml(tip)}" style="cursor:pointer;${ring}">${fromKey(k).getDate()}</div>`;
        }).join('');

        const range = `${fmtShort(keys[0])} – ${fmtShort(today)}, ${fromKey(today).getFullYear()}`;
        setText('calendar-month', selectedDate === today
            ? range
            : `Affichage : ${fmtLong(selectedDate)} · clique sur aujourd’hui pour revenir`);
    }

    /* =====================================================
       8. MOOD TRACKER
    ===================================================== */

    function loadMoodForm() {
        const entry = state.moods[todayKey()];
        selectedMood = entry && MOODS[entry.mood] ? entry.mood : null;
        $('motivation-level').value = entry ? entry.motivation : 5;
        $('stress-level').value = entry ? entry.stress : 5;
        $('mood-note').value = entry ? (entry.note || '') : '';
        syncMoodButtons();
    }

    function syncMoodButtons() {
        document.querySelectorAll('#mood-options .mood-option').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.mood === selectedMood);
        });
    }

    function saveMood() {
        const btn = $('save-mood-button');
        if (!selectedMood) {
            flashButton(btn, 'Choisis d’abord une humeur');
            return;
        }
        state.moods[todayKey()] = {
            mood: selectedMood,
            motivation: Number($('motivation-level').value),
            stress: Number($('stress-level').value),
            note: $('mood-note').value.trim(),
            savedAt: Date.now()
        };
        save();
        renderAll();
        flashButton(btn, 'Enregistré ✓');
    }

    function renderMoodPage() {
        const container = $('mood-history');
        if (!container) return;
        const keys = Object.keys(state.moods).filter(k => MOODS[state.moods[k].mood]).sort().reverse().slice(0, 14);

        if (!keys.length) {
            container.innerHTML = emptyHistoryHtml('Aucune humeur enregistrée. Tes bilans apparaîtront ici.');
            return;
        }

        container.innerHTML = keys.map(k => {
            const e = state.moods[k];
            const m = MOODS[e.mood];
            const note = e.note ? escapeHtml(e.note.length > 140 ? e.note.slice(0, 140) + '…' : e.note) : '';
            return `
                <div class="history-item">
                    <div>
                        <strong>${m.emoji} ${m.label}</strong>
                        <span style="display:block;margin-top:5px;">${fmtLong(k)}${note ? ' · ' + note : ''}</span>
                    </div>
                    <span>Motivation ${e.motivation}/10 · Stress ${e.stress}/10</span>
                </div>`;
        }).join('');
    }

    /* =====================================================
       9. SLEEP TRACKER
    ===================================================== */

    const parseTime = value => {
        if (!value || !/^\d{1,2}:\d{2}$/.test(value)) return null;
        const [h, m] = value.split(':').map(Number);
        return h * 60 + m;
    };

    // Durée entre le coucher et le réveil (gère le passage de minuit)
    function sleepMinutes(bedtime, wake) {
        const b = parseTime(bedtime);
        const w = parseTime(wake);
        if (b === null || w === null || b === w) return null;
        let diff = w - b;
        if (diff < 0) diff += 24 * 60;
        return diff;
    }

    function latestSleep() {
        const keys = Object.keys(state.sleep).sort();
        if (!keys.length) return null;
        return { date: keys[keys.length - 1], ...state.sleep[keys[keys.length - 1]] };
    }

    function averageSleep(keys) {
        const values = keys.map(k => state.sleep[k]).filter(Boolean).map(e => e.minutes);
        if (!values.length) return null;
        return values.reduce((a, b) => a + b, 0) / values.length;
    }

    function loadSleepForm() {
        const entry = state.sleep[todayKey()];
        if (!entry) return;
        $('bedtime').value = entry.bedtime;
        $('wake-time').value = entry.wake;
        $('sleep-quality').value = String(entry.quality);
    }

    function saveSleep() {
        const btn = $('save-sleep-button');
        const bedtime = $('bedtime').value;
        const wake = $('wake-time').value;
        if (!bedtime || !wake) {
            flashButton(btn, 'Renseigne les deux heures');
            return;
        }
        const minutes = sleepMinutes(bedtime, wake);
        if (minutes === null) {
            flashButton(btn, "Les heures ne peuvent pas être identiques");
            return;
        }
        state.sleep[todayKey()] = {
            bedtime,
            wake,
            quality: Number($('sleep-quality').value),
            minutes,
            savedAt: Date.now()
        };
        save();
        renderAll();
        flashButton(btn, 'Enregistré ✓');
    }

    function renderSleepPage() {
        const last = latestSleep();
        const week = averageSleep(lastDays(WEEK_DAYS));
        const month = averageSleep(lastDays(CALENDAR_DAYS));

        setText('sleep-last-night', last ? fmtDuration(last.minutes) : '--h');
        setText('sleep-week-average', week === null ? '--h' : fmtDuration(week));
        setText('sleep-month-average', month === null ? '--h' : fmtDuration(month));

        const container = $('sleep-history');
        if (!container) return;
        const keys = Object.keys(state.sleep).sort().reverse().slice(0, 14);

        if (!keys.length) {
            container.innerHTML = emptyHistoryHtml('Aucun sommeil enregistré. Tes nuits apparaîtront ici.');
            return;
        }

        container.innerHTML = keys.map(k => {
            const e = state.sleep[k];
            return `
                <div class="history-item">
                    <div>
                        <strong>${fmtDuration(e.minutes)}</strong>
                        <span style="display:block;margin-top:5px;">${fmtLong(k)}</span>
                    </div>
                    <span>${escapeHtml(e.bedtime)} → ${escapeHtml(e.wake)} · ${SLEEP_QUALITY[e.quality] || 'Average'}</span>
                </div>`;
        }).join('');
    }

    /* =====================================================
       10. STATISTIQUES
    ===================================================== */

    function renderStatsPage() {
        const first = firstTrackedDate();
        const all = first ? periodStats(rangeKeys(first, todayKey())) : { done: 0, total: 0, rate: null };
        const best = bestStreak();

        setText('overall-success', `${all.rate === null ? 0 : Math.round(all.rate * 100)}%`);
        setText('total-completions', String(all.done));
        setText('best-streak', `${best} ${plural(best, 'jour', 'jours')}`);

        const container = $('habit-statistics');
        if (!container) return;
        const window30 = lastDays(CALENDAR_DAYS);

        const rows = activeHabits(todayKey()).map(h => {
            const days = window30.filter(k => isActiveOn(h, k));
            const done = days.filter(k => isDone(h.id, k)).length;
            const rate = days.length ? done / days.length : 0;
            return { habit: h, done, possible: days.length, rate, streak: habitStreak(h) };
        }).sort((a, b) => b.rate - a.rate);

        if (!rows.length) {
            container.innerHTML = emptyHistoryHtml('Aucune habitude à analyser.');
            return;
        }

        container.innerHTML = rows.map(r => {
            const pct = Math.round(r.rate * 100);
            return `
                <div class="history-item">
                    <div style="min-width:0;flex:1.2;">
                        <strong>${escapeHtml(r.habit.icon)} ${escapeHtml(r.habit.name)}</strong>
                        <span style="display:block;margin-top:5px;">${r.done}/${r.possible} jours · ${r.streak} ${plural(r.streak, 'jour', 'jours')} d’affilée</span>
                    </div>
                    <div style="flex:1;min-width:60px;">
                        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
                    </div>
                    <strong style="width:42px;text-align:right;">${pct}%</strong>
                </div>`;
        }).join('');
    }

    /* =====================================================
       11. GRAPHIQUES CHART.JS
    ===================================================== */

    const charts = {};

    if (typeof Chart !== 'undefined') {
        Chart.defaults.font.family = '"DM Sans", sans-serif';
        Chart.defaults.font.size = 11;
        Chart.defaults.color = COLORS.text;
    }

    function upsertChart(id, config) {
        const canvas = $(id);
        if (!canvas || typeof Chart === 'undefined') return;
        const existing = charts[id];
        if (existing && existing.canvas === canvas) {
            existing.data.labels = config.data.labels;
            existing.data.datasets = config.data.datasets;
            existing.update();
            return;
        }
        charts[id] = new Chart(canvas, config);
    }

    function baseOptions(o = {}) {
        const yTicks = { color: COLORS.muted };
        if (o.yStep) yTicks.stepSize = o.yStep;
        if (o.yTick) yTicks.callback = o.yTick;

        const y = { grid: { color: COLORS.grid }, border: { display: false }, ticks: yTicks };
        if (o.yMin !== undefined) y.min = o.yMin;
        if (o.yMax !== undefined) y.max = o.yMax;
        if (o.ySuggestedMax !== undefined) y.suggestedMax = o.ySuggestedMax;

        const tooltip = {
            backgroundColor: '#222820',
            borderColor: '#343C33',
            borderWidth: 1,
            titleColor: '#ECEFEA',
            bodyColor: '#ECEFEA',
            padding: 10,
            displayColors: false,
            callbacks: o.tooltipCallbacks || {}
        };
        if (o.tooltipFilter) tooltip.filter = o.tooltipFilter;

        return {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            layout: { padding: { top: 8, bottom: 4 } },
            plugins: {
                legend: o.legend
                    ? { display: true, labels: { color: COLORS.text, usePointStyle: true, boxWidth: 8 } }
                    : { display: false },
                tooltip
            },
            scales: {
                x: {
                    grid: { display: false },
                    border: { color: COLORS.grid },
                    ticks: { color: COLORS.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: o.maxXTicks || 8 }
                },
                y
            }
        };
    }

    const percentTick = v => `${v}%`;
    const pctOrNull = rate => (rate === null ? null : Math.round(rate * 100));

    function renderWeeklyChart() {
        const keys = lastDays(WEEK_DAYS);
        const today = todayKey();
        upsertChart('weekly-chart', {
            type: 'bar',
            data: {
                labels: keys.map(fmtWeekday),
                datasets: [{
                    label: 'Réussite',
                    data: keys.map(k => pctOrNull(dayStats(k).rate)),
                    backgroundColor: keys.map(k => (k === today ? COLORS.sage : COLORS.sageMid)),
                    borderRadius: 7,
                    maxBarThickness: 38
                }]
            },
            options: baseOptions({
                yMin: 0, yMax: 100, yStep: 25, yTick: percentTick, maxXTicks: 7,
                tooltipCallbacks: { label: c => (c.raw === null ? 'Aucune habitude suivie' : `${c.raw}% réalisé`) }
            })
        });
    }

    function renderMoodChart() {
        const keys = lastDays(CALENDAR_DAYS);
        upsertChart('mood-chart', {
            type: 'line',
            data: {
                labels: keys.map(fmtShort),
                datasets: [{
                    label: 'Humeur',
                    data: keys.map(k => (state.moods[k] && MOODS[state.moods[k].mood] ? MOODS[state.moods[k].mood].value : null)),
                    borderColor: COLORS.sage,
                    backgroundColor: COLORS.sageSoft,
                    pointBackgroundColor: COLORS.sage,
                    pointRadius: 4,
                    tension: 0.35,
                    spanGaps: true
                }]
            },
            options: baseOptions({
                yMin: 1, yMax: 5, yStep: 1,
                yTick: v => (MOOD_BY_VALUE[v] ? MOOD_BY_VALUE[v].emoji : ''),
                tooltipCallbacks: { label: c => (MOOD_BY_VALUE[c.raw] ? `${MOOD_BY_VALUE[c.raw].emoji} ${MOOD_BY_VALUE[c.raw].label}` : '') }
            })
        });
    }

    function renderSleepChart() {
        const keys = lastDays(CALENDAR_DAYS);
        const options = baseOptions({
            yMin: 0, ySuggestedMax: 10, yTick: v => `${v}h`,
            tooltipFilter: item => item.dataset.label !== 'Goal',
            tooltipCallbacks: { label: c => fmtDuration(Math.round(c.raw * 60)) }
        });
        upsertChart('sleep-chart', {
            data: {
                labels: keys.map(fmtShort),
                datasets: [
                    {
                        type: 'bar',
                        label: 'Sommeil',
                        data: keys.map(k => (state.sleep[k] ? Math.round((state.sleep[k].minutes / 60) * 100) / 100 : null)),
                        backgroundColor: COLORS.sageMid,
                        borderRadius: 6,
                        maxBarThickness: 18,
                        order: 2
                    },
                    {
                        type: 'line',
                        label: 'Objectif',
                        data: keys.map(() => SLEEP_GOAL_HOURS),
                        borderColor: COLORS.warning,
                        borderDash: [5, 5],
                        borderWidth: 1.5,
                        pointRadius: 0,
                        order: 1
                    }
                ]
            },
            options
        });
    }

    function renderStatsChart() {
        const keys = lastDays(CALENDAR_DAYS);
        upsertChart('statistics-chart', {
            type: 'line',
            data: {
                labels: keys.map(fmtShort),
                datasets: [{
                    label: 'Réussite',
                    data: keys.map(k => pctOrNull(dayStats(k).rate)),
                    borderColor: COLORS.sage,
                    backgroundColor: COLORS.sageSoft,
                    fill: true,
                    tension: 0.35,
                    pointRadius: 3,
                    pointBackgroundColor: COLORS.sage,
                    spanGaps: true
                }]
            },
            options: baseOptions({
                yMin: 0, yMax: 100, yStep: 25, yTick: percentTick,
                tooltipCallbacks: { label: c => (c.raw === null ? 'Aucune habitude suivie' : `${c.raw}% réalisé`) }
            })
        });
    }

    function renderMoodDistributionChart() {
        const keys = Object.keys(MOODS);
        const counts = keys.map(() => 0);
        Object.values(state.moods).forEach(e => {
            const i = keys.indexOf(e.mood);
            if (i >= 0) counts[i]++;
        });
        const total = counts.reduce((a, b) => a + b, 0);

        const labels = total ? keys.map(k => `${MOODS[k].emoji} ${MOODS[k].label}`) : ['Pas encore de données'];
        const data = total ? counts : [1];
        const colors = total
            ? [COLORS.sage, COLORS.sageDark, COLORS.warning, '#B89B86', COLORS.danger]
            : ['#2A3029'];

        upsertChart('mood-distribution-chart', {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{ data, backgroundColor: colors, borderColor: '#1B1F1B', borderWidth: 3 }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '66%',
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { color: COLORS.text, usePointStyle: true, boxWidth: 8 }
                    },
                    tooltip: {
                        enabled: total > 0,
                        backgroundColor: '#222820',
                        borderColor: '#343C33',
                        borderWidth: 1,
                        callbacks: { label: c => ` ${c.label}: ${c.raw} ${plural(c.raw, 'jour', 'jours')}` }
                    }
                }
            }
        });
    }

    function renderSleepConsistencyChart() {
        const keys = lastDays(CONSISTENCY_DAYS);

        // Heure de coucher après minuit → +24h pour garder une courbe continue
        const bedHours = keys.map(k => {
            const e = state.sleep[k];
            const m = e ? parseTime(e.bedtime) : null;
            if (m === null) return null;
            return (m < 12 * 60 ? m + 1440 : m) / 60;
        });
        const wakeHours = keys.map(k => {
            const e = state.sleep[k];
            const m = e ? parseTime(e.wake) : null;
            return m === null ? null : m / 60;
        });

        const formatClock = v => {
            const x = ((v % 24) + 24) % 24;
            let h = Math.floor(x);
            let m = Math.round((x - h) * 60);
            if (m === 60) { h = (h + 1) % 24; m = 0; }
            return `${pad(h)}:${pad(m)}`;
        };

        upsertChart('sleep-consistency-chart', {
            type: 'line',
            data: {
                labels: keys.map(fmtShort),
                datasets: [
                    {
                        label: 'Coucher',
                        data: bedHours,
                        borderColor: COLORS.sage,
                        backgroundColor: COLORS.sage,
                        pointRadius: 3,
                        tension: 0.3,
                        spanGaps: true
                    },
                    {
                        label: 'Réveil',
                        data: wakeHours,
                        borderColor: COLORS.warning,
                        backgroundColor: COLORS.warning,
                        pointRadius: 3,
                        tension: 0.3,
                        spanGaps: true
                    }
                ]
            },
            options: baseOptions({
                legend: true, yStep: 4, yTick: formatClock,
                tooltipCallbacks: { label: c => `${c.dataset.label}: ${formatClock(c.raw)}` }
            })
        });
    }

    const PAGE_CHARTS = {
        home: [renderWeeklyChart],
        habits: [],
        mood: [renderMoodChart],
        sleep: [renderSleepChart],
        stats: [renderStatsChart, renderMoodDistributionChart, renderSleepConsistencyChart]
    };

    // Les graphiques ne sont (re)dessinés que pour la page visible
    // → les canvas ont toujours une taille correcte.
    const renderCharts = page => (PAGE_CHARTS[page] || []).forEach(fn => fn());

    /* =====================================================
       12. NAVIGATION
    ===================================================== */

    function showPage(page, { pushHistory = true } = {}) {
        if (!PAGES[page]) page = 'home';
        const changed = page !== currentPage;
        currentPage = page;

        document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === page));
        document.querySelectorAll('.nav-link').forEach(b => b.classList.toggle('active', b.dataset.page === page));
        setText('current-page-title', PAGES[page]);

        renderCharts(page);
        window.scrollTo({ top: 0, behavior: 'auto' });

        if (pushHistory && changed) {
            try { history.pushState({ page }, '', `#${page}`); } catch (_) { /* file:// restreint */ }
        }
    }

    function pageFromHash() {
        const page = location.hash.replace('#', '');
        return PAGES[page] ? page : 'home';
    }

    /* =====================================================
       13. RENDU GLOBAL
    ===================================================== */

    function renderAll() {
        renderHeader();
        renderHome();
        renderHabitsPage();
        renderMoodPage();
        renderSleepPage();
        renderStatsPage();
        renderCharts(currentPage);
    }

    /* =====================================================
       14. ÉVÉNEMENTS
    ===================================================== */

    function bindEvents() {
        // Navigation (sidebar + boutons "view all" / flèches)
        document.querySelectorAll('.nav-link').forEach(btn =>
            btn.addEventListener('click', () => showPage(btn.dataset.page)));
        document.querySelectorAll('[data-page-link]').forEach(btn =>
            btn.addEventListener('click', () => showPage(btn.dataset.pageLink)));

        window.addEventListener('popstate', () => showPage(pageFromHash(), { pushHistory: false }));

        // Habitudes : cases à cocher (accueil + page habits) et actions edit/delete
        const habitHandler = e => {
            const target = e.target.closest('[data-action]');
            if (!target) return;
            const id = target.dataset.id;
            const container = e.currentTarget;
            const key = container.id === 'task-list' ? todayKey() : selectedDate;

            if (target.dataset.action === 'toggle' && e.type === 'change') toggleHabit(id, key);
            else if (target.dataset.action === 'edit' && e.type === 'click') editHabit(id);
            else if (target.dataset.action === 'delete' && e.type === 'click') deleteHabit(id);
        };
        ['task-list', 'all-habits-list'].forEach(id => {
            const el = $(id);
            if (!el) return;
            el.addEventListener('change', habitHandler);
            el.addEventListener('click', habitHandler);
        });

        $('add-habit-button').addEventListener('click', addHabit);

        // Calendrier : sélection d'une date
        const calendar = $('habit-calendar');
        const selectDay = e => {
            const cell = e.target.closest('.calendar-day');
            if (!cell) return;
            selectedDate = cell.dataset.date;
            renderHabitsPage();
        };
        calendar.addEventListener('click', selectDay);
        calendar.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectDay(e);
            }
        });

        // Mood
        $('mood-options').addEventListener('click', e => {
            const btn = e.target.closest('.mood-option');
            if (!btn) return;
            selectedMood = btn.dataset.mood;
            syncMoodButtons();
        });
        $('save-mood-button').addEventListener('click', saveMood);

        // Sleep
        $('save-sleep-button').addEventListener('click', saveSleep);

        // Passage à minuit / retour sur l'onglet
        const checkDayChange = () => {
            const now = todayKey();
            if (now === knownToday) return;
            if (selectedDate === knownToday) selectedDate = now;
            knownToday = now;
            loadMoodForm();
            loadSleepForm();
            renderAll();
        };
        setInterval(checkDayChange, 30000);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) checkDayChange();
        });

        // Synchronisation entre plusieurs onglets
        window.addEventListener('storage', e => {
            if (e.key !== STORAGE_KEY) return;
            state = loadState();
            loadMoodForm();
            loadSleepForm();
            renderAll();
        });
    }

    /* =====================================================
       15. INITIALISATION
    ===================================================== */

    function init() {
        loadMoodForm();
        loadSleepForm();
        bindEvents();
        renderAll();
        showPage(pageFromHash(), { pushHistory: false });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
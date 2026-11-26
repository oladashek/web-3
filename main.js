import { initInput } from './input.js';
import { Game } from './Game.js';

const canvas = document.getElementById('game');
const game = new Game(canvas, {
    onWin: handleWin,
    onLose: handleLose,
});

initInput();

document.getElementById('btn-start').addEventListener('click', () => {
    if (game.state === 'paused') game.resume();
    else game.startLevel1();
});

document.getElementById('btn-pause').addEventListener('click', () => {
    if (game.state === 'running') game.pause();
    else if (game.state === 'paused') game.resume();
});

document.getElementById('btn-restart').addEventListener('click', () => {
    game.restart();
});

document.getElementById('overlay-btn').addEventListener('click', () => {
    if (game.state === 'paused') game.resume();
    else game.restart();
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'running') game.pause();
});

// --- Модальное окно выбора режима ---
const modeModal = document.getElementById('mode-modal');
const modeScore = document.getElementById('mode-score');
const modeRestart = document.getElementById('mode-restart');
const modeEndless = document.getElementById('mode-endless');

function handleWin(data) {
    if (data.mode === 'level1') {
        modeScore.textContent = data.score;
        modeModal.classList.remove('hidden');
    } else {
        game.nextEndlessLevel();
    }
}

modeRestart.addEventListener('click', () => {
    modeModal.classList.add('hidden');
    game.startLevel1();
});

modeEndless.addEventListener('click', () => {
    modeModal.classList.add('hidden');
    game.startEndless();
});

// --- Модальное окно ввода ника ---
const nickModal = document.getElementById('nick-modal');
const nickInput = document.getElementById('nick-input');
const nickScore = document.getElementById('nick-score');
const nickSave = document.getElementById('nick-save');

let pendingScore = 0;
let pendingReason = '';

function handleLose(data) {
    renderLeaderboard();

    // Всегда показываем окно ввода ника, если игра была в процессе
    // (даже если счет 0, это может быть интересно игроку)
    if (data.score >= 0) {
        pendingScore = data.score;
        pendingReason = data.reason;
        nickScore.textContent = data.score;
        nickInput.value = localStorage.getItem('last_nick') || '';
        nickModal.classList.remove('hidden');
        nickInput.focus();
    }
}

function showLoseOverlay(reason, score) {
    const overlay = document.getElementById('overlay');
    overlay.classList.remove('hidden');
    document.getElementById('overlay-title').textContent = 'Поражение';
    document.getElementById('overlay-text').textContent = `${reason} Счёт: ${score}`;
    document.getElementById('overlay-btn').textContent = 'Заново';
    document.getElementById('overlay-btn').onclick = () => {
        overlay.classList.add('hidden');
        game.restart();
    };
}

function saveNick() {
    const name = nickInput.value.trim() || 'Игрок';
    localStorage.setItem('last_nick', name); // Запоминаем ник для следующего раза
    
    // Сохраняем в таблицу, только если счет больше 0
    if (pendingScore > 0) {
        addRecord(name, pendingScore);
    }
    
    nickModal.classList.add('hidden');
    renderLeaderboard();
    showLoseOverlay(pendingReason, pendingScore);
}

nickSave.addEventListener('click', saveNick);
nickInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveNick();
});

// --- Таблица рекордов ---
const LEADERBOARD_KEY = 'campus_leaderboard';
const MAX_RECORDS = 10;

function loadLeaderboard() {
    try {
        const raw = localStorage.getItem(LEADERBOARD_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function saveLeaderboard(list) {
    try {
        localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(list));
    } catch {}
}

function addRecord(name, score) {
    const list = loadLeaderboard();
    list.push({ name, score, date: Date.now() });
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, MAX_RECORDS);
    saveLeaderboard(trimmed);
}

function renderLeaderboard() {
    const list = loadLeaderboard();
    const ol = document.getElementById('leaderboard-list');
    const empty = document.getElementById('leaderboard-empty');
    ol.innerHTML = '';
    if (list.length === 0) {
        empty.style.display = 'block';
        return;
    }
    empty.style.display = 'none';
    list.forEach((rec) => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${escapeHtml(rec.name)}</span><b>${rec.score}</b>`;
        ol.appendChild(li);
    });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

renderLeaderboard();
game.render();
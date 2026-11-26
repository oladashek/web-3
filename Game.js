import { Player } from './Player.js';
import { keys, resetKeys } from './input.js';
import { resolvePlatformCollisions, rectsOverlap } from './collision.js';

const WIDTH = 960;
const HEIGHT = 540;

const JUMP_VY = 650;
const GRAVITY = 2000;
const JUMP_HEIGHT = (JUMP_VY * JUMP_VY) / (2 * GRAVITY);
const JUMP_TIME = (2 * JUMP_VY) / GRAVITY;
const MAX_SPEED_X = 320;
const JUMP_DISTANCE_X = MAX_SPEED_X * JUMP_TIME;

const SAFE_H = JUMP_HEIGHT * 0.6;
const SAFE_W = JUMP_DISTANCE_X * 0.6;

export class Game {
    constructor(canvas, callbacks = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.player = new Player(60, 400);
        this.callbacks = callbacks;

        this.mode = 'level1';
        this.depth = 0;
        this.platforms = [];
        this.items = [];
        this.enemies = [];
        this.hazards = []; // Теперь массив для шипов
        this.finish = null;

        this.score = 0;
        this.itemsCollected = 0;
        this.state = 'idle';
        this.lastTime = 0;
        this.rafId = null;
        this.loopActive = false;

        this.bestScore = this.loadBest();
        this.updateHud();
        this.buildLevel1();
    }

    loadBest() {
        try {
            return parseInt(localStorage.getItem('campus_best') || '0', 10) || 0;
        } catch { return 0; }
    }
    saveBest(value) {
        try { localStorage.setItem('campus_best', String(value)); } catch {}
    }

    buildLevel1() {
        this.mode = 'level1';
        this.depth = 0;
        this.platforms = [
            { x: 0, y: 500, w: 960, h: 40 },
            { x: 180, y: 400, w: 140, h: 20 },
            { x: 400, y: 320, w: 140, h: 20 },
            { x: 620, y: 240, w: 140, h: 20 },
            { x: 820, y: 340, w: 100, h: 20 },
        ];
        this.items = [
            { x: 220, y: 360, w: 20, h: 20, collected: false },
            { x: 450, y: 280, w: 20, h: 20, collected: false },
            { x: 670, y: 200, w: 20, h: 20, collected: false },
        ];
        this.enemies = [];
        this.hazards = [{ x: 520, y: 480, w: 80, h: 20 }]; // Шипы на земле
        this.finish = { x: 880, y: 440, w: 50, h: 60 };
        this.resetPlayerPosition(60, 400);
        this.score = 0;
        this.itemsCollected = 0;
        this.updateHud();
    }

    buildEndlessLevel() {
        this.mode = 'endless';
        this.platforms = [];
        this.items = [];
        this.enemies = [];
        this.hazards = [];
        this.finish = null;

        const groundY = 500;
        this.platforms.push({ x: 0, y: groundY, w: WIDTH, h: 40 });

        let currentX = 80;
        let currentY = groundY - 80;
        let direction = 1;
        const platformCount = 4 + Math.min(this.depth, 4);

        // Первая безопасная платформа
        this.platforms.push({ x: currentX, y: currentY, w: 120, h: 20 });

        // Генерация платформ
        for (let i = 0; i < platformCount; i++) {
            let attempts = 0;
            let placed = false;
            let nextX, nextY, pw;

            while (!placed && attempts < 20) {
                attempts++;
                pw = 80 + Math.random() * 40;
                
                let dx = 60 + Math.random() * (SAFE_W - 60);
                let dy = (Math.random() * 2 - 1) * SAFE_H;
                
                nextX = currentX + dx * direction;
                nextY = currentY + dy;

                if (nextX < 20 || nextX + pw > WIDTH - 20) {
                    direction *= -1;
                    continue;
                }

                if (nextY < 100) nextY = 100;
                if (nextY > groundY - 60) nextY = groundY - 60;

                const testRect = { x: nextX, y: nextY, w: pw, h: 20 };
                let overlap = false;
                for (const p of this.platforms) {
                    const padded = { x: p.x - 15, y: p.y - 15, w: p.w + 30, h: p.h + 30 };
                    if (rectsOverlap(testRect, padded)) {
                        overlap = true;
                        break;
                    }
                }

                if (!overlap) {
                    placed = true;
                    this.platforms.push(testRect);
                    
                    if (Math.random() < 0.6) {
                        this.items.push({
                            x: nextX + pw / 2 - 10,
                            y: nextY - 40,
                            w: 20, h: 20, collected: false,
                        });
                    }
                    
                    currentX = nextX;
                    currentY = nextY;
                }
            }
        }

        // Финиш ставим на последней платформе
        const lastPlat = this.platforms[this.platforms.length - 1];
        this.finish = {
            x: lastPlat.x + lastPlat.w / 2 - 25,
            y: lastPlat.y - 60,
            w: 50, h: 60,
        };

        // Защита финиша от перекрытия другими платформами
        for (const p of this.platforms) {
            if (p === lastPlat) continue;
            if (rectsOverlap(this.finish, p)) {
                this.finish.y = p.y - 80; 
            }
        }

        // --- Генерация шипов ---
        // 1. Всегда один на земле
        this.hazards.push({
            x: 350 + Math.random() * 200,
            y: groundY - 20,
            w: 70, h: 20,
        });

        // 2. Шипы на платформах (шанс 50%, не на первой и не на последней)
        for (let i = 1; i < this.platforms.length - 1; i++) {
            if (Math.random() < 0.5) {
                const p = this.platforms[i];
                const hw = 60; // ширина шипов
                const hx = p.x + (p.w - hw) / 2;
                const hy = p.y - 20; // ставим сверху платформы
                
                // Проверка, чтобы шипы не перекрывали монеты
                const hRect = { x: hx, y: hy, w: hw, h: 20 };
                let overlap = false;
                for (const item of this.items) {
                    if (rectsOverlap(hRect, item)) {
                        overlap = true;
                        break;
                    }
                }
                
                // Не ставим шипы, если они мешают
                if (!overlap) {
                    this.hazards.push(hRect);
                }
            }
        }

        // --- Генерация врагов ---
        const enemyCount = Math.floor(this.depth / 5) + (this.depth >= 1 ? 1 : 0);
        for (let i = 0; i < enemyCount; i++) {
            if (this.platforms.length > 2) {
                const platIndex = 1 + Math.floor(Math.random() * (this.platforms.length - 2));
                const plat = this.platforms[platIndex];
                this.enemies.push({
                    x: plat.x + 10,
                    y: plat.y - 24,
                    w: 24, h: 24,
                    minX: plat.x + 5,
                    maxX: plat.x + plat.w - 29,
                    speed: 60 + Math.random() * 40,
                    dir: Math.random() > 0.5 ? 1 : -1,
                });
            }
        }

        // Не сбрасываем score здесь, он управляется извне
        this.resetPlayerPosition(60, groundY - 44);
    }

    resetPlayerPosition(x, y) {
        this.player.startX = x;
        this.player.startY = y;
        this.player.reset();
        this.updateHud();
    }

    startLevel1() {
        this.buildLevel1();
        this.start();
    }

    startEndless() {
        this.depth = 0;
        this.score = 0;
        this.itemsCollected = 0;
        this.buildEndlessLevel();
        this.start();
    }

    nextEndlessLevel() {
        this.depth++;
        const currentScore = this.score;
        this.buildEndlessLevel();
        this.score = currentScore;
        this.itemsCollected = 0; 
        this.state = 'running';
        this.lastTime = 0;
        this.updateHud();
        document.getElementById('overlay').classList.add('hidden');
    }

    start() {
        this.state = 'running';
        this.lastTime = 0;
        if (!this.loopActive) {
            this.loopActive = true;
            this.rafId = requestAnimationFrame((t) => this.loop(t));
        }
        document.getElementById('overlay').classList.add('hidden');
    }

    pause() {
        if (this.state !== 'running') return;
        this.state = 'paused';
        resetKeys();
        this.showOverlay('Пауза', 'Игра приостановлена.', 'Продолжить');
    }

    resume() {
        if (this.state !== 'paused') return;
        this.state = 'running';
        this.lastTime = 0;
        document.getElementById('overlay').classList.add('hidden');
    }

    restart() {
        if (this.mode === 'endless') this.startEndless();
        else this.startLevel1();
    }

    loop(timestamp) {
        if (!this.loopActive) return;
        if (!this.lastTime) this.lastTime = timestamp;
        let dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        dt = Math.min(dt, 0.05);

        if (this.state === 'running') this.update(dt);
        this.render();

        this.rafId = requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        this.player.update(dt, keys);
        const { onGround } = resolvePlatformCollisions(this.player, this.platforms);
        this.player.onGround = onGround;

        if (this.player.x < 0) { this.player.x = 0; this.player.vx = 0; }
        if (this.player.x + this.player.w > WIDTH) {
            this.player.x = WIDTH - this.player.w; this.player.vx = 0;
        }
        if (this.player.y > HEIGHT + 100) {
            this.lose('Вы упали!');
            return;
        }

        // Сбор предметов
        for (const item of this.items) {
            if (!item.collected && rectsOverlap(this.player, item)) {
                item.collected = true;
                this.score += 10;
                this.itemsCollected++;
                this.updateHud();
            }
        }

        // Враги
        for (const enemy of this.enemies) {
            enemy.x += enemy.speed * enemy.dir * dt;
            if (enemy.x <= enemy.minX) {
                enemy.x = enemy.minX;
                enemy.dir = 1;
            } else if (enemy.x >= enemy.maxX) {
                enemy.x = enemy.maxX;
                enemy.dir = -1;
            }

            if (rectsOverlap(this.player, enemy)) {
                this.lose('Враг поймал вас!');
                return;
            }
        }

        // Шипы
        for (const hazard of this.hazards) {
            if (rectsOverlap(this.player, hazard)) {
                this.lose('Опасная зона!');
                return;
            }
        }

        // Финиш
        const canFinish = this.mode === 'endless' || this.itemsCollected === this.items.length;
        if (this.finish && canFinish && rectsOverlap(this.player, this.finish)) {
            this.win();
        }
    }

    win() {
        if (this.mode === 'endless') {
            this.score += 30;
            this.updateHud();
            if (this.score > this.bestScore) {
                this.bestScore = this.score;
                this.saveBest(this.bestScore);
            }
            this.state = 'between';
            if (this.callbacks.onWin) {
                this.callbacks.onWin({ mode: 'endless', score: this.score, depth: this.depth });
            }
        } else {
            this.state = 'win';
            this.score += 30;
            this.updateHud();
            if (this.score > this.bestScore) {
                this.bestScore = this.score;
                this.saveBest(this.bestScore);
            }
            if (this.callbacks.onWin) {
                this.callbacks.onWin({ mode: 'level1', score: this.score });
            }
        }
    }

    lose(reason) {
        this.state = 'lose';
        const isRecord = this.score > this.bestScore;
        if (isRecord) {
            this.bestScore = this.score;
            this.saveBest(this.bestScore);
            this.updateHud();
        }
        if (this.callbacks.onLose) {
            this.callbacks.onLose({
                mode: this.mode,
                reason,
                score: this.score,
                isRecord,
            });
        }
    }

    showOverlay(title, text, btnText) {
        const overlay = document.getElementById('overlay');
        overlay.classList.remove('hidden');
        document.getElementById('overlay-title').textContent = title;
        document.getElementById('overlay-text').textContent = text;
        document.getElementById('overlay-btn').textContent = btnText;
    }

    updateHud() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('best').textContent = this.bestScore;
        document.getElementById('items').textContent = `${this.itemsCollected} / ${this.items.length}`;
        const modeLabel = document.getElementById('mode-label');
        if (modeLabel) {
            modeLabel.textContent = this.mode === 'endless' ? `Бесконечный · Ур. ${this.depth + 1}` : 'Уровень 1';
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        ctx.fillStyle = '#1c1c28';
        for (let i = 0; i < 8; i++) {
            ctx.fillRect(40 + i * 120, 60 + (i % 3) * 30, 80, 160);
        }

        for (const p of this.platforms) {
            ctx.fillStyle = '#3a3a48';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = '#5a5a6e';
            ctx.fillRect(p.x, p.y, p.w, 4);
        }

        // Отрисовка шипов (теперь их массив)
        for (const hazard of this.hazards) {
            ctx.fillStyle = '#e74c3c';
            ctx.fillRect(hazard.x, hazard.y, hazard.w, hazard.h);
            ctx.fillStyle = '#ff6b6b';
            const spikeCount = Math.floor(hazard.w / 20);
            for (let i = 0; i < spikeCount; i++) {
                ctx.beginPath();
                ctx.moveTo(hazard.x + i * 20, hazard.y);
                ctx.lineTo(hazard.x + i * 20 + 10, hazard.y - 10);
                ctx.lineTo(hazard.x + i * 20 + 20, hazard.y);
                ctx.fill();
            }
        }

        // Отрисовка врагов
        for (const enemy of this.enemies) {
            ctx.fillStyle = '#8e44ad';
            ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
            ctx.fillStyle = '#fff';
            ctx.fillRect(enemy.x + 6, enemy.y + 6, 4, 4);
            ctx.fillRect(enemy.x + 14, enemy.y + 6, 4, 4);
            ctx.fillStyle = '#000';
            let eyeOffset = enemy.dir > 0 ? 2 : 0;
            ctx.fillRect(enemy.x + 6 + eyeOffset, enemy.y + 6, 2, 2);
            ctx.fillRect(enemy.x + 14 + eyeOffset, enemy.y + 6, 2, 2);
        }

        if (this.finish) {
            ctx.fillStyle = this.itemsCollected === this.items.length ? '#2ecc71' : '#555';
            if (this.mode === 'endless') ctx.fillStyle = '#2ecc71';
            ctx.fillRect(this.finish.x, this.finish.y, this.finish.w, this.finish.h);
            ctx.fillStyle = '#fff';
            ctx.font = '14px sans-serif';
            ctx.fillText('FIN', this.finish.x + 12, this.finish.y + 35);
        }

        for (const item of this.items) {
            if (item.collected) continue;
            ctx.fillStyle = '#f1c40f';
            ctx.beginPath();
            ctx.arc(item.x + item.w / 2, item.y + item.h / 2, item.w / 2, 0, Math.PI * 2);
            ctx.fill();
        }

        this.player.render(ctx);
    }
}
export class Player {
    constructor(x, y) {
        this.startX = x;
        this.startY = y;
        this.w = 32;
        this.h = 44;
        this.reset();
    }

    reset() {
        this.x = this.startX;
        this.y = this.startY;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.jumpHeld = false;
    }

    update(dt, keys) {
        const ACCEL = 1800;      // px/s²
        const MAX_SPEED = 320;   // px/s
        const FRICTION = 0.82;
        const GRAVITY = 2000;    // px/s²
        const JUMP_VELOCITY = -650;

        // Горизонтальное движение
        if (keys.left) {
            this.vx -= ACCEL * dt;
        } else if (keys.right) {
            this.vx += ACCEL * dt;
        } else {
            // Трение, когда клавиши не нажаты
            this.vx *= Math.pow(FRICTION, dt * 60);
            if (Math.abs(this.vx) < 5) this.vx = 0;
        }

        this.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, this.vx));

        // Прыжок — только с опоры, без повторного прыжка в воздухе
        if (keys.jump && this.onGround && !this.jumpHeld) {
            this.vy = JUMP_VELOCITY;
            this.onGround = false;
            this.jumpHeld = true;
        }
        if (!keys.jump) {
            this.jumpHeld = false;
        }

        // Гравитация
        this.vy += GRAVITY * dt;
        // Ограничение скорости падения
        this.vy = Math.min(this.vy, 1200);

        // Применяем перемещение (позицию уточнит resolvePlatformCollisions)
        this.x += this.vx * dt;
        this.y += this.vy * dt;
    }

    render(ctx) {
        // Тело
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(this.x, this.y, this.w, this.h);
        // Голова
        ctx.fillStyle = '#f5c6a5';
        ctx.fillRect(this.x + 6, this.y - 10, this.w - 12, 14);
        // Глаза
        ctx.fillStyle = '#111';
        ctx.fillRect(this.x + 10, this.y - 6, 4, 4);
        ctx.fillRect(this.x + 20, this.y - 6, 4, 4);
    }
}
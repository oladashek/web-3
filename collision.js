// Проверка пересечения двух прямоугольников
export function rectsOverlap(a, b) {
    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

// Разрешение коллизий игрока с платформами.
// Возвращает { onGround: boolean }
export function resolvePlatformCollisions(player, platforms) {
    let onGround = false;

    for (const p of platforms) {
        if (!rectsOverlap(player, p)) continue;

        // Вычисляем перекрытия по каждой оси
        const overlapLeft = (player.x + player.w) - p.x;
        const overlapRight = (p.x + p.w) - player.x;
        const overlapTop = (player.y + player.h) - p.y;
        const overlapBottom = (p.y + p.h) - player.y;

        // Наименьшее перекрытие определяет сторону столкновения
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

        if (minOverlap === overlapTop) {
            // Приземление сверху
            player.y = p.y - player.h;
            player.vy = 0;
            onGround = true;
        } else if (minOverlap === overlapBottom) {
            // Удар головой снизу
            player.y = p.y + p.h;
            player.vy = 0;
        } else if (minOverlap === overlapLeft) {
            // Столкновение слева
            player.x = p.x - player.w;
            player.vx = 0;
        } else if (minOverlap === overlapRight) {
            // Столкновение справа
            player.x = p.x + p.w;
            player.vx = 0;
        }
    }

    return { onGround };
}
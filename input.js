// Управление: клавиатура + экранные кнопки
export const keys = {
    left: false,
    right: false,
    jump: false,
};

const keyMap = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'jump',
    KeyW: 'jump',
    ArrowUp: 'jump',
};

export function initInput() {
    window.addEventListener('keydown', (e) => {
        const action = keyMap[e.code];
        if (action) {
            keys[action] = true;
            // Не прокручиваем страницу, когда игра активна
            if (e.code === 'Space' || e.code.startsWith('Arrow')) {
                e.preventDefault();
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        const action = keyMap[e.code];
        if (action) {
            keys[action] = false;
        }
    });

    // Сброс клавиш при потере фокуса
    window.addEventListener('blur', resetKeys);

    // Экранные кнопки
    const touchLeft = document.getElementById('touch-left');
    const touchRight = document.getElementById('touch-right');
    const touchJump = document.getElementById('touch-jump');

    if (touchLeft && touchRight && touchJump) {
        bindTouchButton(touchLeft, 'left');
        bindTouchButton(touchRight, 'right');
        bindTouchButton(touchJump, 'jump');
    }
}

function bindTouchButton(el, action) {
    const start = (e) => {
        e.preventDefault();
        keys[action] = true;
    };
    const end = (e) => {
        e.preventDefault();
        keys[action] = false;
    };

    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
    // Для мыши / стилуса на гибридных устройствах
    el.addEventListener('mousedown', start);
    el.addEventListener('mouseup', end);
    el.addEventListener('mouseleave', end);
}

export function resetKeys() {
    keys.left = false;
    keys.right = false;
    keys.jump = false;
}
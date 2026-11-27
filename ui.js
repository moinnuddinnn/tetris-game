(function () {
    'use strict';

    const {
        Game,
        SHAPES,
        absolute,
        COLS,
        ROWS
    } = BlockEngine;

    const $ = id => document.getElementById(id);

    const game = new Game();
    const canvas = $('board');
    const ctx = canvas.getContext('2d');

    const colors = {
        I: '#52d9ea',
        J: '#648df7',
        L: '#f4a957',
        O: '#f5d465',
        S: '#7cdda0',
        T: '#bd94f5',
        Z: '#f1798b'
    };

    let mode = 'ready';
    let best = 0;
    let sound = false;
    let audio = null;
    let last = 0;
    let gravity = 0;
    let lockTime = 0;
    let resets = 0;
    let seen = game.serial;
    let eventUntil = 0;

    const held = new Map();

    try {
        best = Number(localStorage.getItem('block-lab-best')) || 0;
    } catch (e) {}

    function tone(freq = 250, duration = 0.055) {
        if (!sound) return;

        try {
            audio ||= new (
                window.AudioContext || window.webkitAudioContext
            )();

            if (audio.state === 'suspended') {
                audio.resume().catch(() => {});
            }

            const o = audio.createOscillator();
            const g = audio.createGain();

            o.type = 'triangle';
            o.frequency.value = freq;

            g.gain.setValueAtTime(
                0.035,
                audio.currentTime
            );

            g.gain.exponentialRampToValueAtTime(
                0.001,
                audio.currentTime + duration
            );

            o.connect(g);
            g.connect(audio.destination);

            o.start();
            o.stop(audio.currentTime + duration);

        } catch (e) {}
    }

    function cell(c, x, y, s, type, ghost = false) {
        const color = colors[type];

        if (ghost) {
            c.strokeStyle = color + '85';
            c.lineWidth = 1.5;
            c.strokeRect(x + 3, y + 3, s - 6, s - 6);

            return;
        }

        c.fillStyle = color;
        c.fillRect(x + 1, y + 1, s - 2, s - 2);

        c.fillStyle = '#ffffff38';
        c.fillRect(x + 3, y + 3, s - 6, 3);
        c.fillRect(x + 3, y + 3, 3, s - 6);

        c.fillStyle = '#00000033';
        c.fillRect(x + 3, y + s - 6, s - 6, 3);
        c.fillRect(x + s - 6, y + 3, 3, s - 6);
    }

    function drawPreview(id, type) {
        const el = $(id);
        const c = el.getContext('2d');

        c.clearRect(0, 0, el.width, el.height);

        if (!type) return;

        const pts = SHAPES[type];

        const xs = pts.map(p => p[0]);
        const ys = pts.map(p => p[1]);

        const s = 19;

        const w = (
            Math.max(...xs) - Math.min(...xs) + 1
        ) * s;

        const h = (
            Math.max(...ys) - Math.min(...ys) + 1
        ) * s;

        for (const [x, y] of pts) {
            cell(
                c,
                (el.width - w) / 2 + (x - Math.min(...xs)) * s,
                (el.height - h) / 2 + (y - Math.min(...ys)) * s,
                s,
                type
            );
        }
    }

    function draw() {
        ctx.fillStyle = '#0a111b';
        ctx.fillRect(0, 0, 300, 600);

        ctx.strokeStyle = '#192634';
        ctx.lineWidth = 0.6;

        ctx.beginPath();

        for (let x = 1; x < COLS; x++) {
            ctx.moveTo(x * 30, 0);
            ctx.lineTo(x * 30, 600);
        }

        for (let y = 1; y < ROWS; y++) {
            ctx.moveTo(0, y * 30);
            ctx.lineTo(300, y * 30);
        }

        ctx.stroke();

        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (game.board[y][x]) {
                    cell(
                        ctx,
                        x * 30,
                        y * 30,
                        30,
                        game.board[y][x]
                    );
                }
            }
        }

        if (mode !== 'ready' && !game.over) {
            for (const [x, y] of absolute(game.ghost())) {
                if (y >= 0) {
                    cell(
                        ctx,
                        x * 30,
                        y * 30,
                        30,
                        game.active.type,
                        true
                    );
                }
            }

            for (const [x, y] of absolute(game.active)) {
                if (y >= 0) {
                    cell(
                        ctx,
                        x * 30,
                        y * 30,
                        30,
                        game.active.type
                    );
                }
            }
        }

        $('score').textContent = game.score.toLocaleString();
        $('best').textContent = best.toLocaleString();
        $('level').textContent = game.level;
        $('lines').textContent = game.lines;

        $('holdNote').textContent = game.canHold
            ? 'C / Shift'
            : 'Used this turn';

        drawPreview('hold', game.held);

        for (let i = 0; i < 3; i++) {
            drawPreview('next' + i, game.queue[i]);
        }
    }

    function overlay() {
        const active = mode === 'running';

        $('overlay').hidden = active;

        $('pause').textContent = mode === 'paused'
            ? 'Resume'
            : 'Pause';

        if (active) return;

        const settings = {
            ready: [
                'READY / 01',
                'Build your stack.',
                'Move, rotate and clear rows. How long can you last?',
                'Start game'
            ],

            paused: [
                'BREAK / 02',
                'Paused.',
                'Your stack is safe.',
                'Resume game'
            ],

            over: [
                'RESULT / 03',
                'Game over.',
                'Final score: ' + game.score.toLocaleString()
                    + ' · ' + game.lines + ' lines',
                'Play again'
            ]
        }[mode];

        [
            'overlayTag',
            'overlayTitle',
            'overlayText',
            'overlayButton'
        ].forEach((id, i) => {
            $(id).textContent = settings[i];
        });
    }

    function saveBest() {
        if (game.score > best) {
            best = game.score;

            try {
                localStorage.setItem(
                    'block-lab-best',
                    String(best)
                );
            } catch (e) {}
        }
    }

    function start() {
        game.reset();

        mode = 'running';

        gravity = 0;
        lockTime = 0;
        resets = 0;

        seen = game.serial;

        held.clear();

        $('event').textContent = '';
        eventUntil = 0;

        overlay();
        draw();
    }

    function pause() {
        if (mode === 'ready' || mode === 'over') {
            start();
            return;
        }

        mode = mode === 'running'
            ? 'paused'
            : 'running';

        held.clear();

        overlay();
        draw();
    }

    function after(previous, locked = false) {
        if (game.active !== previous && locked) {
            const n = game.lastClear;

            if (n) {
                $('event').textContent = [
                    '',
                    'SINGLE',
                    'DOUBLE',
                    'TRIPLE',
                    'TETRIS!'
                ][n];

                eventUntil = performance.now() + 1600;

                tone(n === 4 ? 880 : 570, 0.18);

            } else {
                tone(120);
            }
        }

        if (game.serial !== seen) {
            seen = game.serial;

            gravity = 0;
            lockTime = 0;
            resets = 0;
        }

        saveBest();

        if (game.over) {
            mode = 'over';

            held.clear();

            overlay();

            tone(90, 0.25);
        }

        draw();
    }

    function act(action) {
        if (action === 'pause') {
            pause();
            return;
        }

        if (mode !== 'running') return;

        const prev = game.active;
        const was = game.grounded();

        let changed = false;

        switch (action) {
            case 'left':
                changed = game.move(-1);
                break;

            case 'right':
                changed = game.move(1);
                break;

            case 'cw':
                changed = game.rotate(1);
                break;

            case 'ccw':
                changed = game.rotate(-1);
                break;

            case 'down':
                changed = game.softDrop();

                if (changed) {
                    gravity = 0;
                }

                break;

            case 'drop':
                game.hardDrop();
                break;

            case 'hold':
                game.hold();
                break;
        }

        if (
            changed &&
            action !== 'down' &&
            was &&
            resets < 12
        ) {
            lockTime = 0;
            resets++;
        }

        if (changed && action !== 'down') {
            tone(190);
        }

        after(prev, action === 'drop');
    }

    const repeatable = new Set([
        'left',
        'right',
        'down'
    ]);

    const keymap = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowDown: 'down',
        ArrowUp: 'cw',
        KeyX: 'cw',
        KeyZ: 'ccw',
        Space: 'drop',
        KeyC: 'hold',
        ShiftLeft: 'hold',
        ShiftRight: 'hold',
        KeyP: 'pause',
        Escape: 'pause'
    };

    function press(id, action) {
        if (held.has(id)) return;

        act(action);

        if (
            mode === 'running' &&
            repeatable.has(action)
        ) {
            held.set(id, {
                action,
                next: performance.now()
                    + (action === 'down' ? 45 : 155)
            });
        }
    }

    window.addEventListener('keydown', e => {
        if (
            e.target instanceof HTMLButtonElement &&
            (e.code === 'Space' || e.code === 'Enter')
        ) {
            return;
        }

        if (e.code === 'KeyR') {
            if (!e.repeat) {
                start();
            }

            return;
        }

        if (
            e.code === 'Enter' &&
            mode !== 'running'
        ) {
            e.preventDefault();

            if (!e.repeat) {
                pause();
            }

            return;
        }

        const action = keymap[e.code];

        if (action) {
            e.preventDefault();

            if (!e.repeat) {
                press(e.code, action);
            }
        }
    });

    window.addEventListener('keyup', e => {
        held.delete(e.code);
    });

    for (
        const b of document.querySelectorAll('[data-action]')
    ) {
        b.addEventListener('pointerdown', e => {
            e.preventDefault();

            b.setPointerCapture(e.pointerId);

            press(
                'p' + e.pointerId,
                b.dataset.action
            );
        });

        for (const name of [
            'pointerup',
            'pointercancel',
            'lostpointercapture'
        ]) {
            b.addEventListener(name, e => {
                held.delete('p' + e.pointerId);
            });
        }

        b.addEventListener('click', e => {
            if (e.detail === 0) {
                act(b.dataset.action);
            }
        });
    }

    $('overlayButton').onclick = () => {
        pause();
        $('overlayButton').blur();
    };

    $('pause').onclick = () => {
        pause();
        $('pause').blur();
    };

    $('restart').onclick = () => {
        start();
        $('restart').blur();
    };

    $('sound').onclick = () => {
        sound = !sound;

        $('sound').textContent = sound
            ? 'Sound on'
            : 'Sound off';

        $('sound').setAttribute(
            'aria-pressed',
            sound
        );

        tone(440);

        $('sound').blur();
    };

    function autoPause() {
        if (mode === 'running') {
            pause();
        }

        held.clear();
    }

    window.addEventListener('blur', autoPause);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            autoPause();
        }
    });

    function frame(now) {
        const dt = last
            ? Math.min(100, now - last)
            : 0;

        last = now;

        if (mode === 'running') {
            for (const [id, h] of held) {
                if (now >= h.next) {
                    act(h.action);

                    h.next = now + (
                        h.action === 'down' ? 40 : 42
                    );
                }
            }

            if (mode === 'running') {
                gravity += dt;

                if (gravity >= game.interval()) {
                    gravity = 0;

                    game.move(0, 1);

                    draw();
                }

                if (game.grounded()) {
                    lockTime += dt;

                    if (lockTime >= 480) {
                        const prev = game.active;

                        game.lock();

                        after(prev, true);
                    }

                } else {
                    lockTime = 0;
                }
            }
        }

        if (eventUntil && now >= eventUntil) {
            $('event').textContent = '';
            eventUntil = 0;
        }

        requestAnimationFrame(frame);
    }

    overlay();
    draw();

    requestAnimationFrame(frame);

})();

// V15: a discreet floating stick. It only presses the keys a keyboard would press, so speed, inertia, collisions and
// fuel stay those of the game. Where the finger lands becomes the centre; a simple tap there is still a tap.
export const STICK = { reach: 130, dead: 11, radius: 44, tap: 320 };

/** Keyboard keys plus the ones held by the stick: releasing one side never releases the other. */
export class HeldKeys extends Set {
    stick = new Set();
    has(key) { return super.has(key) || !!this.stick?.has(key); }
    get size() { return super.size + (this.stick?.size || 0); }
    clear() { super.clear(); this.stick?.clear(); }
}
/** Keys matching a finger offset. On foot the eight directions are equal; in flight a diagonal asks for a clearer gesture, so that turning burns no fuel. */
export function stickKeys(dx, dy, mode = 'deck') {
    const length = Math.hypot(dx, dy); if (length < STICK.dead) return [];
    const x = dx / length, y = dy / length, edge = mode === 'flight' ? .5 : .383, keys = [];
    if (y < -edge) keys.push('w'); else if (y > edge) keys.push('s');
    if (x < -edge) keys.push('a'); else if (x > edge) keys.push('d');
    return keys;
}
const MOVES = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'z', 'q']);
const ARROWS = '<svg viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="46"/>', WALK = '<path data-k="w" d="m45 17 7-7 7 7"/><path data-k="d" d="m87 45 7 7-7 7"/><path data-k="s" d="m45 87 7 7 7-7"/><path data-k="a" d="m17 45-7 7 7 7"/></svg>',
    FLY = '<path data-k="w" d="m44 21 8-9 8 9M52 13v14"/><path data-k="d" d="M78 37a30 30 0 0 1 0 30M86 61l-8 7-5-9"/><path data-k="s" d="m46 85 6 7 6-7"/><path data-k="a" d="M26 37a30 30 0 0 0 0 30M18 61l8 7 5-9"/></svg>';

/** `mode()` answers 'deck', 'space', 'flight' or '' (menu open, pause, chart, death): the stick follows it every frame. */
export function createTouchControls({ root, held, mode, brake, brakeLabel = '' }) {
    const coarse = matchMedia('(pointer:coarse)'), base = document.createElement('div'), knob = document.createElement('i'), stop = document.createElement('button');
    base.className = 'touch-stick'; base.setAttribute('aria-hidden', 'true'); base.hidden = true;
    stop.className = 'touch-brake'; stop.type = 'button'; stop.hidden = true; stop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7M12 8.5v7" transform="rotate(45 12 12)"/></svg><small></small>';
    stop.lastElementChild.textContent = brakeLabel; stop.setAttribute('aria-label', brakeLabel); root.append(base, stop);
    let touch = coarse.matches, current = null, drawn = '', finger = null, braking = false;
    const point = event => { const rect = root.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
    const press = keys => { const same = keys.length === held.stick.size && keys.every(key => held.stick.has(key)); if (same) return; held.stick.clear(); keys.forEach(key => held.stick.add(key)); for (const arrow of base.querySelectorAll('[data-k]')) arrow.classList.toggle('on', held.stick.has(arrow.dataset.k)); };
    const letGo = () => { finger = null; press([]); base.classList.remove('active'); base.style.transform = knob.style.transform = ''; };
    const setBrake = on => { if (braking === on) return; braking = on; stop.classList.toggle('pressed', on); brake(on); };
    const show = () => {
        const wanted = touch && current ? current : ''; if (wanted === drawn) return;
        if (wanted && (wanted === 'flight') !== (drawn === 'flight') || !base.firstChild) { base.innerHTML = ARROWS + (wanted === 'flight' ? FLY : WALK); base.append(knob); }
        drawn = wanted; base.hidden = !wanted; stop.hidden = wanted !== 'flight'; document.body.classList.toggle('touch-on', touch);
    };
    const refresh = value => { touch = value; document.body.classList.toggle('touch-on', touch); show(); };
    addEventListener('pointerdown', event => { if (event.pointerType === 'touch') { if (!touch) refresh(true); } else if (event.pointerType === 'mouse' && touch && !coarse.matches) refresh(false); }, true);
    // A keyboard plugged into a tablet takes over: the drawing steps aside until the next touch.
    addEventListener('keydown', event => { if (touch && !finger && MOVES.has(event.key?.toLowerCase())) refresh(false); }, true);
    stop.addEventListener('pointerdown', event => { if (current !== 'flight') return; event.preventDefault(); setBrake(true); });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) stop.addEventListener(name, () => setBrake(false));
    stop.addEventListener('contextmenu', event => event.preventDefault());
    const near = place => { if (base.hidden) return false; const x = base.offsetLeft + base.offsetWidth / 2, y = base.offsetTop + base.offsetHeight / 2; return place.x < root.clientWidth * .55 && Math.abs(place.x - x) < STICK.reach && Math.abs(place.y - y) < STICK.reach; };
    return {
        /** True when the stick takes this finger. */
        down(event) {
            if (event.pointerType !== 'touch' || finger || !current) return false;
            const place = point(event); if (!near(place)) return false;
            finger = { id: event.pointerId, x: place.x, y: place.y, startX: place.x, startY: place.y, at: performance.now(), moved: false };
            // The whole drawing jumps under the finger and stays anchored there until the release: only the knob moves.
            base.classList.add('active'); base.style.transform = `translate(${Math.round(place.x - base.offsetLeft - base.offsetWidth / 2)}px,${Math.round(place.y - base.offsetTop - base.offsetHeight / 2)}px)`; return true;
        },
        move(event) {
            if (finger?.id !== event.pointerId) return false;
            const place = point(event), dx = place.x - finger.x, dy = place.y - finger.y, length = Math.hypot(dx, dy), reach = Math.min(1, STICK.radius / Math.max(1, length));
            knob.style.transform = `translate(${Math.round(dx * reach)}px,${Math.round(dy * reach)}px)`;
            if (!finger.moved && length < STICK.dead) return true;
            finger.moved = true; press(stickKeys(dx, dy, current)); return true;
        },
        /** 'tap' for a still and short touch, true for the end of a gesture, false when the finger is not ours. */
        up(event, cancelled = false) {
            if (finger?.id !== event.pointerId) return false;
            const tap = !cancelled && !finger.moved && performance.now() - finger.at < STICK.tap; letGo(); return tap ? 'tap' : true;
        },
        /** A second finger landing right after a still one is a pinch: gives the first finger back. */
        yield() { if (!finger || finger.moved || performance.now() - finger.at > STICK.tap) return null; const given = { id: finger.id, x: finger.startX, y: finger.startY }; letGo(); return given; },
        sync() { const next = mode(); if (next === current) return; if (current !== null) { letGo(); setBrake(false); } current = next; show(); },
        get active() { return !!finger?.moved; }
    };
}

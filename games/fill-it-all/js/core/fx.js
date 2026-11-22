export const PT = {
    spark: { n: 2, sh: 'sq', c: ['#fde047', '#fff', '#fbbf24'], s: .15, sp: .9, d: 550 },
    bubble: { n: 2, sh: 'ring', c: ['#bae6fd', '#e0f2fe'], s: .3, sp: .5, up: 1, d: 900 },
    snow: { n: 3, sh: '', c: ['#fff', '#e0f2fe'], s: .13, sp: .7, dn: 1, d: 1000 },
    smoke: { n: 2, sh: '', c: ['rgba(205,215,230,.6)'], s: .35, sp: .5, up: 1, d: 1000 },
    confetti: { n: 3, sh: 'sq', c: 0, s: .17, sp: 1.1, d: 750 },
    heart: { n: 1, sh: 'heart', c: ['#fb7185', '#f43f5e', '#fda4af'], s: .5, sp: .5, up: 1, d: 900 },
    star: { n: 2, sh: 'star', c: ['#fde047', '#fff7ae'], s: .3, sp: .9, d: 700 },
    glitter: { n: 3, sh: 'sq', c: ['#fff', '#fde68a', '#a5f3fc'], s: .1, sp: 1, d: 500 },
    flame: { n: 3, sh: '', c: ['#f97316', '#fbbf24', '#ef4444'], s: .22, sp: .4, up: 1.2, d: 650 },
    rainbow: { n: 3, sh: 'star', c: 0, s: .26, sp: .9, d: 750 },
};

export function burst(par, p, x, y, cs, still) {
    for (let i = 0; i < p.n; i++) {
        const el = document.createElement('i'), a = Math.random() * 6.28, r = cs * p.sp * (.4 + Math.random() * .6);
        const v = p.up || p.dn || 0, st = el.style;
        el.className = 'pt ' + p.sh;
        if (p.sh === 'heart') el.textContent = '♥';
        st.setProperty('--pc', p.c ? p.c[(Math.random() * p.c.length) | 0] : 'hsl(' + ((Math.random() * 360) | 0) + ',90%,60%)');
        st.setProperty('--ps', cs * p.s + 'px');
        st.setProperty('--dx', (Math.cos(a) * r * (v ? .5 : 1)).toFixed(1) + 'px');
        st.setProperty('--dy', (v ? (p.up ? -r * p.up : r * p.dn) : Math.sin(a) * r).toFixed(1) + 'px');
        st.setProperty('--r', ((Math.random() * 360 - 180) | 0) + 'deg');
        st.setProperty('--pd', p.d + 'ms');
        st.left = x + 'px';
        st.top = y + 'px';
        if (still) {
            st.animation = 'none';
            st.opacity = '.9';
        } else {
            el.addEventListener('animationend', () => el.remove());
            setTimeout(() => el.remove(), p.d + 400);
        }
        par.append(el);
    }
}

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2;

/* ---------- Menu, project details, back to top ---------- */
const menuButton = $("#menu-button");
const navLinks = $("#nav-links");
const navItems = $$(".nav-link");
const backToTop = $("#back-to-top");

function setMenu(open) {
    navLinks.classList.toggle("open", open);
    menuButton.setAttribute("aria-expanded", open);
    menuButton.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
}
menuButton.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
navItems.forEach((link) => link.addEventListener("click", () => setMenu(false)));

$$(".details-button").forEach((button) => {
    button.addEventListener("click", () => {
        const open = $(`#${button.dataset.project}`).classList.toggle("show");
        button.textContent = open ? "Hide details" : "Details";
        button.setAttribute("aria-expanded", open);
    });
});

backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));

/* ---------- Theme: blend cyber (0) into solar (1) as you scroll ---------- */
const PALETTE = {          // [cyber, solar]
    bg: ["#07060f", "#0b2418"],
    bg2: ["#140b2a", "#123524"],
    ink: ["#e9e7ff", "#fbf3d6"],
    mute: ["#a59fcb", "#b9c9a4"],
    a: ["#00f0ff", "#ffc53d"],   // cyan -> sun gold
    b: ["#ff2bd6", "#6df2a0"],   // magenta -> leaf green
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const stage = $(".stage");
const zone = $("#zone");
let mix = 0;

function applyTheme(m) {
    for (const key in PALETTE) {
        const [from, to] = PALETTE[key].map(hex);
        root.style.setProperty(`--${key}`, `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * m))})`);
    }
    root.style.setProperty("--so", m.toFixed(3));
    root.style.setProperty("--cy", (1 - m).toFixed(3));
    zone.textContent = m < 0.5 ? "cyber grid" : "solar grove";
}

function update() {
    const vh = innerHeight;
    const r = stage.getBoundingClientRect();
    // The blend happens while the orbit crosses the screen
    const k = Math.min(1, Math.max(0, (vh * 0.85 - (r.top + r.height / 2)) / (vh * 0.6)));
    mix = k * k * (3 - 2 * k);
    applyTheme(mix);

    const max = document.documentElement.scrollHeight - vh;
    $("#progress").style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    backToTop.classList.toggle("show", scrollY > 500);

    let current = "home";
    $$("main section[id]").forEach((s) => { if (s.getBoundingClientRect().top <= 150) current = s.id; });
    navItems.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === `#${current}`));
    render();
}

let ticking = false;
addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
}, { passive: true });

/* ---------- Language orbit ---------- */
const cv = $("#orbit");
const ctx = cv.getContext("2d");
const cap = $("#caption");
const chips = $$("#chips button");
const hint = "Hover, tap, or tab to see what each one is for.";
const CY = { a: "0,240,255", b: "255,43,214" };
const SO = { a: "255,197,61", b: "109,242,160" };
const col = (rgb, a) => `rgba(${rgb},${a})`;

const nodes = [];
[["outer", 1, 0.1, 0], ["mid", 0.7, -0.15, 0.3], ["inner", 0.4, 0.2, 0.6]].forEach(([ring, k, sp, off]) => {
    const list = chips.filter((b) => b.dataset.ring === ring);
    list.forEach((b, i) => nodes.push({
        b, k, sp, name: b.textContent.trim(), note: b.dataset.note,
        a0: (i / list.length + off / list.length) * TAU, x: 0, y: 0,
    }));
});
const parts = Array.from({ length: 40 }, () => ({
    x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.05,
    ph: Math.random() * 6, bit: Math.random() < 0.5 ? "0" : "1",
}));

let W = 0, H = 0, dpr = 1, active = null;

function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    render();
}
new ResizeObserver(size).observe(cv);

function setActive(n) {
    if (n === active) return;
    active = n;
    chips.forEach((b) => b.classList.toggle("on", !!n && n.b === b));
    cap.textContent = n ? `${n.name}: ${n.note}` : hint;
    render();
}
cap.textContent = hint;

function pick(e) {
    const r = cv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 60;
    nodes.forEach((n) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n; } });
    setActive(best);
}
cv.addEventListener("pointermove", pick);
cv.addEventListener("pointerdown", pick);
cv.addEventListener("pointerleave", () => setActive(null));
nodes.forEach((n) => {
    ["mouseenter", "focus", "click"].forEach((ev) => n.b.addEventListener(ev, () => setActive(n)));
    ["mouseleave", "blur"].forEach((ev) => n.b.addEventListener(ev, () => setActive(null)));
});

const chamfer = (x, y, w, h, c) => {
    ctx.beginPath();
    ctx.moveTo(x + c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + c); ctx.closePath();
};
const pill = (x, y, w, h) => {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2); else ctx.rect(x, y, w, h);
};
const rings = (cx, cy, rx, ry) => [1, 0.7, 0.4].forEach((k) => {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, TAU); ctx.stroke();
});

/* Cyber layer: circuit traces, data packets, falling bits, chamfered tags */
function cyber(t, cx, cy, rx, ry, al) {
    ctx.globalAlpha = al;
    ctx.font = "12px 'JetBrains Mono', monospace";
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = col(CY.a, 0.35);
    parts.forEach((p) => ctx.fillText(p.bit, p.x * W, ((p.y + t * p.v) % 1) * H));

    ctx.setLineDash([3, 7]); ctx.lineWidth = 1; ctx.strokeStyle = col(CY.a, 0.3);
    rings(cx, cy, rx, ry);
    ctx.setLineDash([]);

    nodes.forEach((n) => {
        const on = n === active;
        ctx.strokeStyle = col(on ? CY.b : CY.a, on ? 0.9 : 0.4);
        ctx.lineWidth = on ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(n.x, cy); ctx.lineTo(n.x, n.y); ctx.stroke();
        const l1 = Math.abs(n.x - cx), l2 = Math.abs(n.y - cy);
        const d = ((t * 0.35 + n.a0) % 1) * (l1 + l2);
        const px = d < l1 ? cx + Math.sign(n.x - cx) * d : n.x;
        const py = d < l1 ? cy : cy + Math.sign(n.y - cy) * (d - l1);
        ctx.fillStyle = col(CY.b, 1); ctx.fillRect(px - 2, py - 2, 4, 4);
    });

    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(t * 0.5);
    ctx.shadowColor = col(CY.b, 1); ctx.shadowBlur = 16; ctx.lineWidth = 2;
    ctx.strokeStyle = col(CY.b, 1); ctx.strokeRect(-18, -18, 36, 36);
    ctx.rotate(Math.PI / 4); ctx.strokeStyle = col(CY.a, 1); ctx.strokeRect(-14, -14, 28, 28);
    ctx.restore();

    ctx.font = "700 13px 'JetBrains Mono', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    nodes.forEach((n) => {
        const on = n === active, w = ctx.measureText(n.name).width + 26, h = 30;
        chamfer(n.x - w / 2, n.y - h / 2, w, h, 8);
        ctx.fillStyle = col("7,6,15", 0.92); ctx.fill();
        ctx.strokeStyle = col(on ? CY.b : CY.a, 1); ctx.lineWidth = on ? 2.5 : 1.5;
        ctx.shadowColor = col(on ? CY.b : CY.a, 1); ctx.shadowBlur = on ? 18 : 8;
        ctx.stroke(); ctx.shadowBlur = 0;
        if (on) { // RGB-split glitch on the active label
            ctx.fillStyle = col(CY.b, 0.8); ctx.fillText(n.name, n.x - 2, n.y);
            ctx.fillStyle = col(CY.a, 0.8); ctx.fillText(n.name, n.x + 2, n.y);
        }
        ctx.fillStyle = on ? "#fff" : "#e9e7ff"; ctx.fillText(n.name, n.x, n.y);
    });
    ctx.globalAlpha = 1;
}

/* Solar layer: rising pollen, curling vines with leaves, a sun core, pill tags with sprouts */
function solar(t, cx, cy, rx, ry, al) {
    ctx.globalAlpha = al;
    parts.forEach((p) => {
        const y = H - ((p.y + t * p.v) % 1) * H, x = p.x * W + Math.sin(t + p.ph) * 12;
        ctx.fillStyle = col(p.ph > 3 ? SO.a : SO.b, 0.6);
        ctx.beginPath(); ctx.arc(x, y, 1.8 + p.v * 20, 0, TAU); ctx.fill();
    });

    ctx.lineWidth = 1.5; ctx.strokeStyle = col(SO.a, 0.3);
    rings(cx, cy, rx, ry);

    nodes.forEach((n) => {
        const on = n === active;
        const qx = (cx + n.x) / 2 + (n.y - cy) * 0.25;
        const qy = (cy + n.y) / 2 - (n.x - cx) * 0.25 + Math.sin(t * 1.2 + n.a0) * 8;
        ctx.strokeStyle = col(SO.b, on ? 1 : 0.55); ctx.lineWidth = on ? 3 : 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(qx, qy, n.x, n.y); ctx.stroke();
        [0.3, 0.55, 0.8].forEach((u, j) => {
            const x = (1 - u) ** 2 * cx + 2 * (1 - u) * u * qx + u * u * n.x;
            const y = (1 - u) ** 2 * cy + 2 * (1 - u) * u * qy + u * u * n.y;
            ctx.fillStyle = col(SO.b, 0.9);
            ctx.beginPath(); ctx.ellipse(x, y, 7, 3.5, (j % 2 ? 1 : -1) * 0.8 + Math.sin(t + j) * 0.2, 0, TAU); ctx.fill();
        });
    });

    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(t * 0.3);
    ctx.strokeStyle = col(SO.a, 0.9); ctx.lineWidth = 3; ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(42 + (i % 2) * 6, 0); ctx.stroke();
    }
    ctx.restore();
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
    g.addColorStop(0, "#fff6c8"); g.addColorStop(1, col(SO.a, 1));
    ctx.shadowColor = col(SO.a, 1); ctx.shadowBlur = 30; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;

    ctx.font = "600 15px Outfit, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    nodes.forEach((n) => {
        const on = n === active, w = ctx.measureText(n.name).width + 30, h = 34;
        pill(n.x - w / 2, n.y - h / 2, w, h);
        ctx.fillStyle = col("11,36,24", 0.92); ctx.fill();
        ctx.strokeStyle = col(on ? SO.b : SO.a, 1); ctx.lineWidth = on ? 3 : 2;
        ctx.shadowColor = col(on ? SO.b : SO.a, 1); ctx.shadowBlur = on ? 22 : 10;
        ctx.stroke(); ctx.shadowBlur = 0;
        ctx.fillStyle = "#fbf3d6"; ctx.fillText(n.name, n.x, n.y + 1);
        ctx.fillStyle = col(SO.b, 1);
        ctx.beginPath(); ctx.ellipse(n.x + w / 2 - 14, n.y - h / 2 - 3, 6, 3, -0.7, 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
}

function frame(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    const rx = Math.min(W / 2 - 55, 360), ry = H / 2 - 50;
    nodes.forEach((n) => {
        const a = n.a0 + t * n.sp;
        n.x = cx + Math.cos(a) * rx * n.k;
        n.y = cy + Math.sin(a) * ry * n.k;
    });
    if (mix < 0.99) cyber(t, cx, cy, rx, ry, 1 - mix);
    if (mix > 0.01) solar(t, cx, cy, rx, ry, mix);
}

// Animated normally; with reduced motion it draws a still frame whenever something changes
let visible = false, raf = 0;
const render = () => { if (reduce && W) frame(0); };
function loop(ms) {
    frame(ms / 1000);
    raf = visible ? requestAnimationFrame(loop) : 0;
}
new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !reduce && !raf) raf = requestAnimationFrame(loop);
}).observe(cv);

update();

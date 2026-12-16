// Sugar Rush çizimleri: şeker diyarı arka planı, şeker sembolleri, çarpan noktaları ve kare çizimi.
const { createCanvas } = require('canvas');
const { COLS, ROWS, CELLS } = require('./SugarRushEngine');

const W = 620, H = 740;
const INFO_H = 100;
const CELL = 66, GAP = 4;
const BOARD = CELL * COLS + GAP * (COLS - 1);
const BX = Math.floor((W - BOARD) / 2), BY = 100;

const roundRect = (ctx, x, y, w, h, r) => {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
};

const cellPos = (idx) => ({ x: BX + (idx % COLS) * (CELL + GAP), y: BY + Math.floor(idx / COLS) * (CELL + GAP) });

// ───────────────────────── ARKA PLAN ─────────────────────────

function drawCloud(ctx, cx, cy, s, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, cy - s, 0, cy + s * 0.6);
    g.addColorStop(0, "#FFFFFF"); g.addColorStop(1, "#E4E8FF");
    ctx.fillStyle = g;
    for (const [dx, dy, r] of [[0, 0, 1], [-0.9, 0.25, 0.7], [0.95, 0.2, 0.75], [-0.4, 0.35, 0.8], [0.45, 0.35, 0.8]]) {
        ctx.beginPath(); ctx.arc(cx + dx * s, cy + dy * s, r * s * 0.62, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
}

function drawLollipop(ctx, x, y, r, stick, c1, c2) {
    ctx.fillStyle = "#FFF6FA";
    ctx.fillRect(x - r * 0.09, y, r * 0.18, stick);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = c1; ctx.fill();
    ctx.clip();
    ctx.strokeStyle = c2; ctx.lineWidth = r * 0.28;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 7; a += 0.12) {
        const rr = (a / (Math.PI * 7)) * r;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
    const gl = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 1, -r * 0.2, -r * 0.2, r);
    gl.addColorStop(0, "rgba(255,255,255,0.75)"); gl.addColorStop(0.4, "rgba(255,255,255,0.1)"); gl.addColorStop(1, "rgba(120,0,80,0.25)");
    ctx.fillStyle = gl; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
}

function drawCandyPole(ctx, x, top, bottom, w) {
    ctx.save();
    ctx.beginPath(); roundRect(ctx, x - w / 2, top, w, bottom - top, w / 2); ctx.clip();
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(x - w / 2, top, w, bottom - top);
    ctx.strokeStyle = "#F56FAE"; ctx.lineWidth = w * 0.45;
    for (let yy = top - w * 2; yy < bottom + w; yy += w * 1.4) {
        ctx.beginPath(); ctx.moveTo(x - w, yy + w); ctx.lineTo(x + w, yy - w); ctx.stroke();
    }
    const sh = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    sh.addColorStop(0, "rgba(255,255,255,0.4)"); sh.addColorStop(0.6, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(150,40,110,0.3)");
    ctx.fillStyle = sh; ctx.fillRect(x - w / 2, top, w, bottom - top);
    ctx.restore();
    ctx.fillStyle = "#FFE1F0";
    ctx.beginPath(); ctx.arc(x, top, w * 0.75, 0, Math.PI * 2); ctx.fill();
}

function drawCandyTower(ctx, x, baseY, w, h, c1, c2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY);
    ctx.quadraticCurveTo(x - w * 0.55, baseY - h * 0.6, x, baseY - h);
    ctx.quadraticCurveTo(x + w * 0.55, baseY - h * 0.6, x + w / 2, baseY);
    ctx.closePath();
    ctx.fillStyle = c1; ctx.fill();
    ctx.clip();
    ctx.strokeStyle = c2; ctx.lineWidth = h * 0.07;
    for (let i = 1; i < 9; i++) {
        const yy = baseY - (h * i) / 9;
        ctx.beginPath(); ctx.ellipse(x, yy, w * 0.7, h * 0.05, -0.15, 0, Math.PI); ctx.stroke();
    }
    const sh = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    sh.addColorStop(0, "rgba(255,255,255,0.35)"); sh.addColorStop(0.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(120,30,90,0.3)");
    ctx.fillStyle = sh; ctx.fillRect(x - w, baseY - h, w * 2, h);
    ctx.restore();
}

function drawPeppermint(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.55);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#E8304A";
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.arc(0, 0, r * 0.92, a, a + Math.PI / 6); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "rgba(160,30,60,0.4)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.2, r * 0.25, r * 0.1, -0.3, 0, Math.PI * 2); ctx.fill();
}

function drawJellyBean(ctx, x, y, s, rot, color) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath(); roundRect(ctx, -s, -s * 0.45, s * 2, s * 0.9, s * 0.45); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath(); ctx.ellipse(-s * 0.3, -s * 0.18, s * 0.45, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function drawBackground(ctx) {
    // Gökyüzü: mavi → lavanta → pembe
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    sky.addColorStop(0, "#3F8FEA");
    sky.addColorStop(0.35, "#7FB6F6");
    sky.addColorStop(0.7, "#C7B6F2");
    sky.addColorStop(1, "#F2B8E4");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    drawCloud(ctx, 70, 40, 46, 0.95); drawCloud(ctx, 540, 30, 52, 0.95);
    drawCloud(ctx, 300, 120, 60, 0.85); drawCloud(ctx, 200, 70, 22, 0.8);
    drawCloud(ctx, 580, 150, 30, 0.75); drawCloud(ctx, 30, 190, 26, 0.7);

    // Uzak şeker dağları (puslu)
    ctx.fillStyle = "rgba(214,160,224,0.65)";
    ctx.beginPath(); ctx.moveTo(0, 360);
    for (const [px, py] of [[60, 300], [120, 330], [190, 280], [260, 320], [330, 290], [400, 330], [470, 285], [540, 320], [620, 300]]) ctx.lineTo(px, py);
    ctx.lineTo(W, 420); ctx.lineTo(0, 420); ctx.closePath(); ctx.fill();

    // Yan şeker kuleleri ve direkler
    drawCandyTower(ctx, 26, 400, 70, 190, "#F9B6C8", "#FFFFFF");
    drawCandyTower(ctx, 596, 410, 74, 220, "#FBD0DA", "#F48FB1");
    drawCandyPole(ctx, 52, 160, 420, 10);
    drawCandyPole(ctx, 575, 150, 430, 10);
    drawLollipop(ctx, 22, 230, 22, 120, "#6CD38A", "#FFFFFF");
    drawLollipop(ctx, 600, 240, 20, 120, "#FFB347", "#FFFFFF");

    // Pembe krema tepeleri
    const hill = (y0, c1, c2, wav) => {
        const g = ctx.createLinearGradient(0, y0 - 40, 0, H);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, y0);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y0 + Math.sin(x / 90 + wav) * 22);
        ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 20) { const yy = y0 + 6 + Math.sin(x / 90 + wav) * 22; x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
        ctx.stroke();
    };
    hill(430, "#F7A8D8", "#E070B8", 0.5);
    hill(520, "#FF8FCB", "#D9479A", 2.2);

    // Sarmal şeker yol
    ctx.save();
    ctx.translate(W / 2, 640); ctx.scale(1, 0.32);
    for (let i = 7; i > 0; i--) {
        ctx.fillStyle = i % 2 ? "#FF6FB5" : "#FFC2E2";
        ctx.beginPath(); ctx.arc(0, 0, i * 38, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Ön plan şekerleri
    drawPeppermint(ctx, 30, 610, 26); drawPeppermint(ctx, 592, 600, 24);
    drawPeppermint(ctx, 70, 680, 20); drawPeppermint(ctx, 555, 690, 22);
    const beans = [[18, 560, "#FFD54F"], [44, 520, "#81D4FA"], [600, 520, "#AED581"], [578, 560, "#FF8A65"], [96, 620, "#BA68C8"], [520, 640, "#4DD0E1"]];
    beans.forEach(([x, y, c], i) => drawJellyBean(ctx, x, y, 9, i * 0.9, c));

    // Şeker serpintisi
    const sprinkle = ["#FFFFFF", "#FFEB3B", "#4FC3F7", "#81C784", "#FF8A80"];
    for (let i = 0; i < 70; i++) {
        const x = (i * 97) % W, y = 470 + ((i * 53) % 240);
        ctx.save(); ctx.translate(x, y); ctx.rotate(i);
        ctx.fillStyle = sprinkle[i % sprinkle.length];
        ctx.fillRect(-4, -1.5, 8, 3);
        ctx.restore();
    }
}

// ───────────────────────── SEMBOLLER ─────────────────────────

function glossy(ctx, path, light, mid, dark, outline, lw) {
    ctx.save();
    ctx.shadowColor = "rgba(90,0,60,0.45)"; ctx.shadowBlur = lw * 3; ctx.shadowOffsetY = lw;
    const g = ctx.createRadialGradient(-12, -14, 2, 0, 0, 36);
    g.addColorStop(0, light); g.addColorStop(0.45, mid); g.addColorStop(1, dark);
    ctx.fillStyle = g;
    path(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = outline; ctx.lineWidth = lw;
    path(); ctx.stroke();
}

function shine(ctx, x, y, rx, ry, rot = -0.5, a = 0.8) {
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
}

// Tüm semboller 64x64'lük bir alanda (merkez 0,0, yarıçap ~30) çizilir, sonra ölçeklenir.
const SYMBOL_DRAWERS = {
    Bear(ctx) {
        const path = () => {
            ctx.beginPath();
            ctx.arc(-11, -21, 6.5, 0, Math.PI * 2);
            ctx.moveTo(17.5, -21); ctx.arc(11, -21, 6.5, 0, Math.PI * 2);
            ctx.moveTo(13, -13); ctx.arc(0, -13, 13, 0, Math.PI * 2);
            ctx.moveTo(15, 10); ctx.ellipse(0, 10, 15, 17, 0, 0, Math.PI * 2);
            ctx.moveTo(-10, 2); ctx.ellipse(-17, 2, 6, 8, 0.5, 0, Math.PI * 2);
            ctx.moveTo(24, 2); ctx.ellipse(17, 2, 6, 8, -0.5, 0, Math.PI * 2);
            ctx.moveTo(-3, 25); ctx.ellipse(-10, 25, 7.5, 6, 0, 0, Math.PI * 2);
            ctx.moveTo(17.5, 25); ctx.ellipse(10, 25, 7.5, 6, 0, 0, Math.PI * 2);
        };
        glossy(ctx, path, "#FFB3B3", "#F0283C", "#8A0016", "#7A0012", 2.2);
        ctx.fillStyle = "rgba(90,0,15,0.7)";
        ctx.beginPath(); ctx.arc(-5, -15, 2, 0, Math.PI * 2); ctx.arc(5, -15, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, -9, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
        shine(ctx, -6, -20, 5, 2.5); shine(ctx, -7, 4, 3.5, 8, 0.2, 0.45);
    },
    Heart(ctx) {
        const path = () => {
            ctx.beginPath();
            ctx.moveTo(0, 26);
            ctx.bezierCurveTo(-30, 6, -30, -24, -14, -25);
            ctx.bezierCurveTo(-6, -26, -1, -20, 0, -14);
            ctx.bezierCurveTo(1, -20, 6, -26, 14, -25);
            ctx.bezierCurveTo(30, -24, 30, 6, 0, 26);
            ctx.closePath();
        };
        glossy(ctx, path, "#FFD0E8", "#FF4F9A", "#A3105A", "#8C0A4C", 2.4);
        ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 16); ctx.bezierCurveTo(-18, 4, -18, -14, -9, -15); ctx.stroke();
        shine(ctx, -12, -15, 6, 3.5);
    },
    Star(ctx) {
        const path = () => {
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
                const r = i % 2 ? 12 : 27, a = (i * Math.PI) / 5 - Math.PI / 2;
                const px = Math.cos(a) * r, py = Math.sin(a) * r + 2;
                i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
            }
            ctx.closePath();
        };
        ctx.lineJoin = "round";
        glossy(ctx, path, "#F0D2FF", "#A445F0", "#4E0C8A", "#3E0670", 3);
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.beginPath(); ctx.arc(0, 2, 9, 0, Math.PI * 2); ctx.fill();
        shine(ctx, -6, -9, 4, 2.2);
    },
    Wrapped(ctx) {
        const twist = (s) => () => {
            ctx.beginPath();
            ctx.moveTo(s * 13, 0); ctx.lineTo(s * 29, -13); ctx.quadraticCurveTo(s * 25, 0, s * 29, 13); ctx.closePath();
        };
        glossy(ctx, twist(-1), "#D9FFD0", "#3CC85A", "#0F6E25", "#0D5E1F", 2);
        glossy(ctx, twist(1), "#D9FFD0", "#3CC85A", "#0F6E25", "#0D5E1F", 2);
        const body = () => { ctx.beginPath(); ctx.ellipse(0, 0, 16, 14, 0, 0, Math.PI * 2); };
        glossy(ctx, body, "#E5FFDA", "#52DB6E", "#127A2B", "#0D5E1F", 2.2);
        ctx.save(); body(); ctx.clip();
        ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 3.5;
        for (const dx of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(dx - 6, 14); ctx.lineTo(dx + 6, -14); ctx.stroke(); }
        ctx.restore();
        shine(ctx, -6, -7, 5, 2.4);
    },
    Gumdrop(ctx) {
        const path = () => {
            ctx.beginPath();
            ctx.moveTo(-24, 20);
            ctx.bezierCurveTo(-26, -6, -14, -26, 0, -26);
            ctx.bezierCurveTo(14, -26, 26, -6, 24, 20);
            ctx.quadraticCurveTo(0, 27, -24, 20);
            ctx.closePath();
        };
        glossy(ctx, path, "#D2EEFF", "#2F95F5", "#0A3E9E", "#08327F", 2.2);
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        for (const [x, y] of [[-12, -8], [6, -14], [14, 2], [-4, 6], [-16, 10], [8, 14], [0, -4], [-8, -18]]) {
            ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
        }
        shine(ctx, -10, -14, 5, 3);
    },
    Bean(ctx) {
        const path = () => {
            ctx.beginPath();
            ctx.moveTo(-24, -4);
            ctx.bezierCurveTo(-26, -20, -6, -22, 0, -12);
            ctx.bezierCurveTo(6, -4, 12, -20, 22, -10);
            ctx.bezierCurveTo(32, 2, 18, 22, 0, 20);
            ctx.bezierCurveTo(-16, 19, -22, 10, -24, -4);
            ctx.closePath();
        };
        ctx.save(); ctx.rotate(-0.25);
        glossy(ctx, path, "#FFE3C2", "#FF8A1E", "#A84200", "#8E3800", 2.2);
        shine(ctx, -12, -8, 6, 2.5, -0.3);
        ctx.restore();
    },
    Button(ctx) {
        const path = () => { ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); };
        glossy(ctx, path, "#FFFBD6", "#FFD52E", "#B58500", "#946C00", 2.4);
        ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#FF6F91"; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4; a += 0.15) { const r = 2 + a * 1.1; const px = Math.cos(a) * r, py = Math.sin(a) * r; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
        shine(ctx, -9, -12, 6, 3);
    },
    Scatter(ctx) {
        const aura = ctx.createRadialGradient(0, 0, 18, 0, 0, 33);
        aura.addColorStop(0, "rgba(255,120,210,0.7)"); aura.addColorStop(1, "rgba(255,120,210,0)");
        ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, 33, 0, Math.PI * 2); ctx.fill();
        const path = () => { ctx.beginPath(); ctx.arc(0, -2, 25, 0, Math.PI * 2); };
        glossy(ctx, path, "#FFFFFF", "#FF7BC8", "#B0157A", "#FFFFFF", 2.6);
        ctx.save(); path(); ctx.clip();
        ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 5;
        for (const a of [0, 2.1, 4.2]) { ctx.beginPath(); ctx.arc(Math.cos(a) * 30, Math.sin(a) * 30 - 2, 24, 0, Math.PI * 2); ctx.stroke(); }
        ctx.restore();
        ctx.fillStyle = "#7A0C55";
        ctx.beginPath(); roundRect(ctx, -29, 8, 58, 15, 7); ctx.fill();
        ctx.strokeStyle = "#FFD6F0"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#FFFFFF"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("SCATTER", 0, 16);
        shine(ctx, -9, -15, 7, 3.5);
    },
};

const spriteCache = new Map();
function getSprite(name, size) {
    const key = `${name}_${size}`;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const c = createCanvas(size, size), ctx = c.getContext('2d');
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / 64, size / 64);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    SYMBOL_DRAWERS[name](ctx);
    spriteCache.set(key, c);
    return c;
}

let bgCache = null;
function getBackground() {
    if (bgCache) return bgCache;
    const c = createCanvas(W, H), ctx = c.getContext('2d');
    drawBackground(ctx);
    // Başlık
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "bold 40px Arial";
    ctx.lineWidth = 9; ctx.strokeStyle = "#8A1260"; ctx.lineJoin = "round";
    ctx.strokeText("SUGAR RUSH", W / 2, 34);
    const tg = ctx.createLinearGradient(0, 14, 0, 54);
    tg.addColorStop(0, "#FFFFFF"); tg.addColorStop(0.5, "#FFC1E6"); tg.addColorStop(1, "#FF5FB4");
    ctx.fillStyle = tg; ctx.fillText("SUGAR RUSH", W / 2, 34);
    // Tahta çerçevesi
    const fp = 10;
    ctx.fillStyle = "rgba(120,30,110,0.45)";
    roundRect(ctx, BX - fp, BY - fp, BOARD + fp * 2, BOARD + fp * 2, 20); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = "#FF8FD0";
    roundRect(ctx, BX - fp, BY - fp, BOARD + fp * 2, BOARD + fp * 2, 20); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = "#FFFFFF";
    roundRect(ctx, BX - fp + 4, BY - fp + 4, BOARD + fp * 2 - 8, BOARD + fp * 2 - 8, 17); ctx.stroke();
    bgCache = c;
    return c;
}

// ───────────────────────── KARE ÇİZİMİ ─────────────────────────

function drawSpotCell(ctx, x, y, spot) {
    if (spot >= 2) {
        const g = ctx.createLinearGradient(x, y, x, y + CELL);
        g.addColorStop(0, "rgba(255,90,190,0.85)"); g.addColorStop(1, "rgba(200,20,140,0.85)");
        ctx.fillStyle = g;
    } else if (spot === 1) {
        ctx.fillStyle = "rgba(255,150,215,0.6)";
    } else {
        ctx.fillStyle = "rgba(255,240,252,0.28)";
    }
    roundRect(ctx, x, y, CELL, CELL, 12); ctx.fill();
    ctx.strokeStyle = spot >= 2 ? "#FFE3F5" : spot === 1 ? "rgba(255,210,240,0.9)" : "rgba(255,255,255,0.35)";
    ctx.lineWidth = spot >= 1 ? 2.5 : 1.2;
    roundRect(ctx, x + 1, y + 1, CELL - 2, CELL - 2, 11); ctx.stroke();
}

function drawSpotBadge(ctx, x, y, spot, big = false) {
    if (spot < 2) return;
    const t = `x${spot}`;
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (big) {
        ctx.font = "bold 28px Arial";
        ctx.lineWidth = 6; ctx.strokeStyle = "#6A0045"; ctx.strokeText(t, x + CELL / 2, y + CELL / 2);
        ctx.fillStyle = "#FFFFFF"; ctx.fillText(t, x + CELL / 2, y + CELL / 2);
    } else {
        ctx.font = "bold 14px Arial";
        const bw = ctx.measureText(t).width + 10;
        ctx.fillStyle = "#6A0045";
        roundRect(ctx, x + CELL - bw - 2, y + CELL - 19, bw, 17, 8); ctx.fill();
        ctx.fillStyle = "#FFE066"; ctx.fillText(t, x + CELL - bw / 2 - 2, y + CELL - 10);
    }
    ctx.restore();
}

function outlinedText(ctx, text, x, y, font, fill, stroke, lw) {
    ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineJoin = "round"; ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y);
    ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

/**
 * opts: { grid, spots, highlight:Set<idx>, scatterFlash, dropProgress, labels:[{idx,text}], banner:{title,amount}, header, info:{left1,left2,right1,right2,netPositive,spinWin} }
 */
function drawFrame(ctx, opts) {
    const { grid, spots, highlight = null, scatterFlash = false, dropProgress = 1, labels = [], banner = null, header = null, info } = opts;
    ctx.drawImage(getBackground(), 0, 0);

    if (header) {
        ctx.save();
        ctx.fillStyle = "rgba(122,12,85,0.85)";
        roundRect(ctx, W / 2 - 115, 60, 230, 26, 13); ctx.fill();
        outlinedText(ctx, header, W / 2, 73, "bold 15px Arial", "#FFE066", "#4A0030", 3);
        ctx.restore();
    }

    // Hücre zeminleri ve çarpan noktaları
    for (let i = 0; i < CELLS; i++) {
        const { x, y } = cellPos(i);
        drawSpotCell(ctx, x, y, spots[i]);
    }

    // Semboller
    ctx.save();
    ctx.beginPath(); ctx.rect(BX, BY, BOARD, BOARD); ctx.clip();
    const slide = dropProgress < 1 ? Math.floor((1 - dropProgress) * (BOARD + CELL)) : 0;
    for (let i = 0; i < CELLS; i++) {
        const sym = grid[i];
        const { x, y } = cellPos(i);
        if (!sym) { drawSpotBadge(ctx, x, y, spots[i], true); continue; }
        const yy = y - slide;
        if (yy + CELL < BY) continue;
        const lit = (highlight && highlight.has(i)) || (scatterFlash && sym.name === "Scatter");
        if (lit) {
            ctx.save();
            ctx.shadowColor = sym.name === "Scatter" ? "#FF4FD8" : "#FFF59D";
            ctx.shadowBlur = 22;
            ctx.strokeStyle = sym.name === "Scatter" ? "#FFB3F0" : "#FFF59D";
            ctx.lineWidth = 3.5;
            roundRect(ctx, x + 2, yy + 2, CELL - 4, CELL - 4, 11); ctx.stroke();
            const rg = ctx.createRadialGradient(x + CELL / 2, yy + CELL / 2, 4, x + CELL / 2, yy + CELL / 2, CELL * 0.7);
            rg.addColorStop(0, "rgba(255,255,220,0.6)"); rg.addColorStop(1, "rgba(255,255,200,0)");
            ctx.fillStyle = rg; ctx.fillRect(x, yy, CELL, CELL);
            ctx.restore();
        }
        const size = lit ? 62 : 56;
        ctx.drawImage(getSprite(sym.name, size), x + (CELL - size) / 2, yy + (CELL - size) / 2);
        if (!slide) drawSpotBadge(ctx, x, yy, spots[i]);
    }
    ctx.restore();

    // Küme kazanç etiketleri
    for (const { idx, text } of labels) {
        const { x, y } = cellPos(idx);
        outlinedText(ctx, text, x + CELL / 2, y + CELL / 2, "bold 22px Arial", "#FFFFFF", "#A0106E", 6);
    }

    // Büyük kazanç paneli
    if (banner) {
        ctx.save();
        ctx.fillStyle = "rgba(60,0,50,0.45)";
        ctx.fillRect(BX - 10, BY - 10, BOARD + 20, BOARD + 20);
        const pw = 440, ph = 150, px = (W - pw) / 2, py = BY + BOARD / 2 - ph / 2;
        const pg = ctx.createLinearGradient(0, py, 0, py + ph);
        pg.addColorStop(0, "#FF8AD4"); pg.addColorStop(1, "#C2187E");
        ctx.fillStyle = pg; roundRect(ctx, px, py, pw, ph, 28); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = "#FFFFFF"; roundRect(ctx, px, py, pw, ph, 28); ctx.stroke();
        outlinedText(ctx, banner.title, W / 2, py + 42, "bold 40px Arial", "#FFE066", "#6A0045", 8);
        outlinedText(ctx, banner.amount, W / 2, py + 102, "bold 50px Arial", "#FFFFFF", "#6A0045", 8);
        ctx.restore();
    }

    // Bilgi çubuğu
    const iy = H - INFO_H;
    const ig = ctx.createLinearGradient(0, iy, 0, H);
    ig.addColorStop(0, "rgba(90,10,70,0.92)"); ig.addColorStop(1, "rgba(40,0,35,0.96)");
    ctx.fillStyle = ig; ctx.fillRect(0, iy, W, INFO_H);
    ctx.fillStyle = "#FF8FD0"; ctx.fillRect(0, iy, W, 3);
    ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
    const rc = Math.floor(W * 0.56);
    ctx.font = "bold 20px Arial"; ctx.fillStyle = "#FFFFFF";
    ctx.fillText(info.left1, 22, iy + 40);
    ctx.font = "bold 17px Arial"; ctx.fillStyle = info.netPositive ? "#8DFF9A" : "#FF9AA8";
    ctx.fillText(info.left2, 22, iy + 74);
    ctx.font = "bold 20px Arial"; ctx.fillStyle = info.spinWin ? "#FFE066" : "#FFFFFF";
    ctx.fillText(info.right1, rc, iy + 40);
    ctx.font = "bold 17px Arial"; ctx.fillStyle = "#FFD1EC";
    ctx.fillText(info.right2, rc, iy + 74);
}

module.exports = { W, H, CELL, drawFrame, getBackground, getSprite, cellPos };

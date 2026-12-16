const { join } = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const FONT_DIR = join(__dirname, "../../../Server/Voucher/Assets/fonts");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Bold.ttf"), "ShipBold");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Medium.ttf"), "ShipMedium");
GlobalFonts.registerFromPath(join(FONT_DIR, "LuckiestGuy-Regular.ttf"), "ShipDisplay");

const W = 900;
const H = 400;

const THEMES = [
    { name: "Şeker", bg: ["#fff1f5", "#ffe0ea"], frame: "#fffaf7", stroke: "#f3c9d5", fill: ["#ff7aa2", "#ff3d6e"], ink: "#3a2430", soft: "#b07a8c", dot: "#ffffff" },
    { name: "Vanilya", bg: ["#fff8e8", "#ffe9cc"], frame: "#fffdf6", stroke: "#f1d4a2", fill: ["#ffcf5c", "#ff8f6b"], ink: "#3d2f1f", soft: "#a88a62", dot: "#ffffff" },
    { name: "Lavanta", bg: ["#f6f0ff", "#e8dcff"], frame: "#fdfbff", stroke: "#d6c4ff", fill: ["#b388ff", "#ff8fd0"], ink: "#2f2540", soft: "#8c7ab0", dot: "#ffffff" },
    { name: "Mint", bg: ["#ecfff6", "#d2f7e8"], frame: "#fbfffd", stroke: "#b5e6d1", fill: ["#5fe3b0", "#2fc4c4"], ink: "#1f3a33", soft: "#6f9f91", dot: "#ffffff" },
    { name: "Gece", bg: ["#1d1630", "#120d22"], frame: "#f5f1ff", stroke: "#3c3160", fill: ["#ff5f8f", "#9b5cff"], ink: "#f3edff", soft: "#a99ccc", dot: "#ffffff" },
];

// Avatar önbelleği: tema/yer değiştirmede aynı avatar tekrar indirilmez (URL avatar hash'i içerir)
const AVATAR_CACHE_LIMIT = 200;
const AVATAR_TTL_MS = 15 * 60 * 1000;
const avatarCache = new Map();

async function loadAvatar(url) {
    const cached = avatarCache.get(url);
    if (cached && Date.now() - cached.at < AVATAR_TTL_MS) return cached.img;
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;
        const img = await loadImage(Buffer.from(await res.arrayBuffer()));
        avatarCache.delete(url);
        avatarCache.set(url, { img, at: Date.now() });
        if (avatarCache.size > AVATAR_CACHE_LIMIT) avatarCache.delete(avatarCache.keys().next().value);
        return img;
    } catch {
        return null;
    }
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

/** Kalp şekli: (cx, cy) merkez, size genişlik. */
function heartPath(ctx, cx, cy, size) {
    const s = size / 130;
    const ox = cx - 65 * s;
    const oy = cy - 68 * s;
    ctx.beginPath();
    ctx.moveTo(ox + 65 * s, oy + 130 * s);
    ctx.bezierCurveTo(ox + 32.5 * s, oy + 112 * s, ox, oy + 80 * s, ox, oy + 42 * s);
    ctx.bezierCurveTo(ox, oy + 8 * s, ox + 34 * s, oy - 6 * s, ox + 65 * s, oy + 30 * s);
    ctx.bezierCurveTo(ox + 96 * s, oy - 6 * s, ox + 130 * s, oy + 8 * s, ox + 130 * s, oy + 42 * s);
    ctx.bezierCurveTo(ox + 130 * s, oy + 80 * s, ox + 97.5 * s, oy + 112 * s, ox + 65 * s, oy + 130 * s);
    ctx.closePath();
}

function fitText(ctx, text, maxWidth, font) {
    ctx.font = font;
    if (ctx.measureText(text).width <= maxWidth) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}...`).width > maxWidth) t = t.slice(0, -1);
    return `${t}...`;
}

function initials(name) {
    const clean = String(name || "?").replace(/[^\p{L}\p{N}]/gu, "");
    return (clean.slice(0, 2) || "?").toUpperCase();
}

function drawPolaroid(ctx, { x, y, tilt, img, name, theme }) {
    const cw = 210, ch = 252, pad = 12, photo = 186;
    ctx.save();
    ctx.translate(x + cw / 2, y + ch / 2);
    ctx.rotate((tilt * Math.PI) / 180);
    ctx.translate(-cw / 2, -ch / 2);

    // Gölge + çerçeve
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.18)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    roundRect(ctx, 0, 0, cw, ch, 6);
    ctx.fillStyle = theme.frame;
    ctx.fill();
    ctx.restore();
    roundRect(ctx, 0, 0, cw, ch, 6);
    ctx.strokeStyle = theme.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Fotoğraf
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, photo, photo);
    ctx.clip();
    if (img) {
        ctx.drawImage(img, pad, pad, photo, photo);
    } else {
        const g = ctx.createLinearGradient(pad, pad, pad + photo, pad + photo);
        g.addColorStop(0, theme.fill[0]);
        g.addColorStop(1, theme.fill[1]);
        ctx.fillStyle = g;
        ctx.fillRect(pad, pad, photo, photo);
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.font = "64px ShipDisplay";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(initials(name), pad + photo / 2, pad + photo / 2 + 4);
    }
    ctx.restore();

    // İsim (polaroidin alt boşluğu)
    ctx.fillStyle = "#3b3b3b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fitText(ctx, name, cw - 28, "20px ShipMedium"), cw / 2, pad + photo + (ch - pad - photo) / 2);

    // Bant
    ctx.save();
    ctx.translate(cw / 2, 2);
    ctx.rotate((-tilt * 0.6 * Math.PI) / 180);
    ctx.fillStyle = "rgba(255, 233, 200, 0.88)";
    ctx.fillRect(-46, -11, 92, 22);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-46, -11, 92, 4);
    ctx.restore();

    ctx.restore();
}

/**
 * Ship kartını çizer ve PNG Buffer döner (kodlama ana iş parçacığını bloklamaz).
 * @param {{ percent:number, themeIndex:number, left:{name:string, avatarURL:string}, right:{name:string, avatarURL:string}, shipName:string, comment:string }} opts
 */
async function renderShipCard({ percent, themeIndex, left, right, shipName, comment }) {
    const theme = THEMES[((themeIndex % THEMES.length) + THEMES.length) % THEMES.length];
    const value = Math.max(0, Math.min(100, Math.round(percent)));
    const level = value / 100;
    const [imgA, imgB] = await Promise.all([loadAvatar(left.avatarURL), loadAvatar(right.avatarURL)]);

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    // Arka plan
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, theme.bg[0]);
    bg.addColorStop(1, theme.bg[1]);
    roundRect(ctx, 0, 0, W, H, 28);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.save();
    roundRect(ctx, 0, 0, W, H, 28);
    ctx.clip();

    // Dekor: yumuşak noktalar ve küçük kalpler
    ctx.fillStyle = theme.dot;
    for (const [dx, dy, r, a] of [[70, 60, 10, 0.35], [250, 34, 6, 0.3], [830, 330, 14, 0.3], [700, 372, 7, 0.25], [600, 40, 5, 0.3], [40, 330, 8, 0.25], [860, 90, 6, 0.3]]) {
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = theme.fill[0];
    for (const [hx, hy, hs, a] of [[300, 80, 18, 0.18], [610, 300, 22, 0.16], [285, 330, 14, 0.14], [620, 95, 12, 0.14]]) {
        ctx.globalAlpha = a;
        heartPath(ctx, hx, hy, hs);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Polaroidler
    drawPolaroid(ctx, { x: 38, y: 74, tilt: -6, img: imgA, name: left.name, theme });
    drawPolaroid(ctx, { x: W - 38 - 210, y: 74, tilt: 6, img: imgB, name: right.name, theme });

    // Başlık
    ctx.fillStyle = theme.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = "22px ShipDisplay";
    ctx.fillText("AŞK UYUMU", W / 2, 52);

    // Dairesel ilerleme halkası
    const cx = W / 2, cy = 196, ring = 112;
    ctx.lineCap = "round";
    ctx.lineWidth = 12;
    ctx.strokeStyle = theme.stroke;
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.stroke();
    if (level > 0) {
        const ringGrad = ctx.createLinearGradient(cx - ring, cy - ring, cx + ring, cy + ring);
        ringGrad.addColorStop(0, theme.fill[0]);
        ringGrad.addColorStop(1, theme.fill[1]);
        ctx.strokeStyle = ringGrad;
        ctx.beginPath();
        // Tam doluda başlangıç = bitiş olur ve yay çizilmez; tam daire çiz
        if (level >= 1) ctx.arc(cx, cy, ring, 0, Math.PI * 2);
        else ctx.arc(cx, cy, ring, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * level);
        ctx.stroke();
    }

    // Kalp: yüzdeye göre alttan dolar
    const hs = 150;
    heartPath(ctx, cx, cy, hs);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.save();
    heartPath(ctx, cx, cy, hs);
    ctx.clip();
    const top = cy - hs * 0.53;
    const bottom = cy + hs * 0.48;
    const fillTop = bottom - (bottom - top) * level;
    const heartGrad = ctx.createLinearGradient(0, top, 0, bottom);
    heartGrad.addColorStop(0, theme.fill[0]);
    heartGrad.addColorStop(1, theme.fill[1]);
    ctx.fillStyle = heartGrad;
    ctx.fillRect(cx - hs, fillTop, hs * 2, bottom - fillTop + 4);
    if (level > 0 && level < 1) {
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.fillRect(cx - hs, fillTop, hs * 2, 3);
    }
    ctx.restore();
    heartPath(ctx, cx, cy, hs);
    ctx.strokeStyle = theme.stroke;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Yüzde: her doluluk seviyesinde okunabilsin diye konturlu
    ctx.font = "50px ShipDisplay";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.strokeText(`%${value}`, cx, cy + 4);
    ctx.fillStyle = "#2b2230";
    ctx.fillText(`%${value}`, cx, cy + 4);

    // Ship adı rozeti
    const tag = fitText(ctx, `#${shipName}`, 240, "20px ShipBold");
    const tagW = Math.min(280, ctx.measureText(tag).width + 36);
    roundRect(ctx, cx - tagW / 2, 324, tagW, 34, 17);
    ctx.fillStyle = theme.fill[1];
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, cx, 341);

    // Yorum
    ctx.fillStyle = theme.soft;
    ctx.fillText(fitText(ctx, comment, 300, "17px ShipMedium"), cx, 377);

    // Tema
    ctx.textAlign = "right";
    ctx.font = "13px ShipMedium";
    ctx.globalAlpha = 0.75;
    ctx.fillText(`Tema: ${theme.name}`, W - 26, H - 18);
    ctx.globalAlpha = 1;

    ctx.restore();
    return canvas.encode("png");
}

module.exports = { renderShipCard, THEMES };

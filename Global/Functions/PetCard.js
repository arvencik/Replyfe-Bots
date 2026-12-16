const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');

const fontsDir = path.join(__dirname, '../../Server/Voucher/_commands/Economy/_fonts');
const assetsDir = path.join(__dirname, '../../Server/Voucher/Assets');

try {
    registerFont(path.join(fontsDir, 'Outfit-Black.ttf'),     { family: 'Outfit', weight: '900' });
    registerFont(path.join(fontsDir, 'Outfit-ExtraBold.ttf'), { family: 'Outfit', weight: '800' });
    registerFont(path.join(fontsDir, 'Outfit-SemiBold.ttf'),  { family: 'Outfit', weight: '600' });
    registerFont(path.join(fontsDir, 'Outfit-Regular.ttf'),   { family: 'Outfit', weight: '400' });
} catch (_) {}

try {
    registerFont(path.join(assetsDir, 'fonts/NotoEmoji-Regular.ttf'), { family: 'NotoEmoji' });
} catch (_) {}

const W = 900, H = 460;
const LEFT_W = 270;
const PAD = 22;

const PET_CONFIG = {
    cat:     { color: '#ff6b8a', dark: '#3a0814', label: 'Kedi',       emoji: '🐱' },
    dog:     { color: '#8b5cf6', dark: '#170d2a', label: 'Köpek',      emoji: '🐶' },
    rabbit:  { color: '#38bdf8', dark: '#091b2e', label: 'Tavşan',     emoji: '🐰' },
    hamster: { color: '#fbbf24', dark: '#2a1a08', label: 'Hamster',    emoji: '🐹' },
    parrot:  { color: '#10b981', dark: '#092a1a', label: 'Papağan',    emoji: '🦜' },
    turtle:  { color: '#34d399', dark: '#08251a', label: 'Kaplumbağa', emoji: '🐢' },
};

// EXP_TABLE[i] = total EXP required to reach level i  (index 0 unused)
const EXP_TABLE = [0, 0, 100, 300, 600, 1000, 1500, 2200, 3100, 4300, 6000];

function getLevelFromExp(exp) {
    let level = 1;
    for (let i = 2; i < EXP_TABLE.length; i++) {
        if (exp >= EXP_TABLE[i]) level = i; else break;
    }
    return Math.min(level, 10);
}

function getExpForNextLevel(level) {
    return level >= 10 ? EXP_TABLE[10] : EXP_TABLE[level + 1];
}

function computeLiveStats(pet) {
    const now = Date.now();
    const hungerLost    = Math.floor(Math.max(0, now - new Date(pet.lastFed).getTime())    / (2 * 60 * 60 * 1000));
    const happinessLost = Math.floor(Math.max(0, now - new Date(pet.lastPlayed).getTime()) / (3 * 60 * 60 * 1000));
    const hunger        = Math.max(0, pet.hunger - hungerLost);
    const happiness     = Math.max(0, pet.happiness - happinessLost);
    let healthLost = 0;
    if (hunger === 0) {
        healthLost = Math.floor(Math.max(0, now - new Date(pet.lastVet).getTime()) / (4 * 60 * 60 * 1000));
    }
    const health = Math.max(0, pet.health - healthLost);
    return { hunger, happiness, health };
}

/* ─── Helpers ──────────────────────────────────────────────── */
function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function hexToRgb(hex) {
    return {
        r: parseInt(hex.slice(1, 3), 16),
        g: parseInt(hex.slice(3, 5), 16),
        b: parseInt(hex.slice(5, 7), 16),
    };
}

function statColor(v) {
    if (v >= 60) return '#22c55e';
    if (v >= 30) return '#f59e0b';
    return '#ef4444';
}

function makeFallbackAvatar() {
    const c = createCanvas(80, 80), cx = c.getContext('2d');
    cx.fillStyle = '#5865F2';
    cx.beginPath(); cx.arc(40, 40, 40, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#fff'; cx.font = '800 28px Outfit';
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('?', 40, 40);
    return loadImage(c.toBuffer('image/png'));
}

async function safeLoadImage(url) {
    if (!url) return makeFallbackAvatar();
    // Force PNG — Canvas cannot decode WebP
    const pngUrl = url
        .replace(/\.webp(\?|$)/gi, '.png$1')
        .replace(/format=webp/gi, 'format=png');
    try { return await loadImage(pngUrl); } catch (_) {
        return makeFallbackAvatar();
    }
}

function drawCircleAvatar(ctx, img, cx, cy, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
}

function drawBar(ctx, x, y, bw, bh, value, color) {
    const r = bh / 2;
    // bg
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, y, bw, bh, r); ctx.fill();
    // fill
    const fillW = Math.max(r * 2, (Math.min(value, 100) / 100) * bw);
    ctx.fillStyle = color;
    roundRect(ctx, x, y, fillW, bh, r); ctx.fill();
    // soft glow
    ctx.save();
    ctx.globalAlpha = 0.25;
    roundRect(ctx, x, y - 2, fillW, bh + 4, r + 2); ctx.fill();
    ctx.restore();
}

/* ─── Main Export ──────────────────────────────────────────── */
/**
 * @param {{
 *   ownerUsername: string, ownerAvatarURL: string,
 *   partnerUsername: string, partnerAvatarURL: string,
 *   petName: string, petType: string,
 *   exp: number,
 *   hunger: number, happiness: number, health: number,
 *   food: {basic:number, premium:number, candy:number, toy:number, medicine:number},
 *   adoptedAt: Date,
 *   emojiURLs?: {hunger?:string, happiness?:string, health?:string, basic?:string, premium?:string, candy?:string, toy?:string, medicine?:string, heart?:string}
 * }} opts
 */
async function createPetCard(opts) {
    const {
        ownerUsername, ownerAvatarURL,
        partnerUsername, partnerAvatarURL,
        petName, petType,
        exp, hunger, happiness, health,
        food, adoptedAt,
        emojiURLs = {}
    } = opts;

    // Pre-load all custom emoji images in parallel
    const emojiImgs = {};
    await Promise.all(Object.entries(emojiURLs).map(async ([k, url]) => {
        if (!url) return;
        try { emojiImgs[k] = await loadImage(url.replace(/\.webp(\?|$)/gi, '.png$1')); } catch (_) {}
    }));

    const cfg   = PET_CONFIG[petType] || PET_CONFIG['cat'];
    const rgb   = hexToRgb(cfg.color);
    const level = getLevelFromExp(exp);
    const prevExp   = EXP_TABLE[level] || 0;
    const nextExp   = getExpForNextLevel(level);
    const expProgress = level >= 10 ? 1 : (exp - prevExp) / Math.max(1, nextExp - prevExp);

    const canvas = createCanvas(W, H);
    const ctx    = canvas.getContext('2d');

    /* ── Full Background ── */
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#090b16');
    bg.addColorStop(0.6, '#0d1020');
    bg.addColorStop(1, '#070910');
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, 20); ctx.fill();

    // Ambient pet-color glow (left)
    const glowL = ctx.createRadialGradient(LEFT_W / 2, H / 2, 10, LEFT_W / 2, H / 2, 320);
    glowL.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.22)`);
    glowL.addColorStop(1, 'transparent');
    ctx.fillStyle = glowL; ctx.fillRect(0, 0, W, H);

    // Soft right glow
    const glowR = ctx.createRadialGradient(W * 0.75, H * 0.4, 0, W * 0.75, H * 0.4, 350);
    glowR.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.06)`);
    glowR.addColorStop(1, 'transparent');
    ctx.fillStyle = glowR; ctx.fillRect(0, 0, W, H);

    /* ── Left Panel ── */
    ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.09)`;
    roundRect(ctx, 12, 12, LEFT_W - 16, H - 24, 14); ctx.fill();
    ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.28)`;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 12, 12, LEFT_W - 16, H - 24, 14); ctx.stroke();

    /* ── Pet Emoji Circle ── */
    const CIRC_X = LEFT_W / 2, CIRC_Y = 152, CIRC_R = 74;

    // Glow halo
    const halo = ctx.createRadialGradient(CIRC_X, CIRC_Y, CIRC_R * 0.6, CIRC_X, CIRC_Y, CIRC_R * 2.0);
    halo.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.22)`);
    halo.addColorStop(1, 'transparent');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(CIRC_X, CIRC_Y, CIRC_R * 2.0, 0, Math.PI * 2); ctx.fill();

    // Circle fill
    ctx.fillStyle = cfg.dark;
    ctx.beginPath(); ctx.arc(CIRC_X, CIRC_Y, CIRC_R, 0, Math.PI * 2); ctx.fill();
    // Circle border
    ctx.strokeStyle = cfg.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CIRC_X, CIRC_Y, CIRC_R, 0, Math.PI * 2); ctx.stroke();

    // Pet emoji (NotoEmoji) or fallback
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    try {
        ctx.font = '82px NotoEmoji'; ctx.fillStyle = '#fff';
        ctx.fillText(cfg.emoji, CIRC_X, CIRC_Y + 5);
    } catch (_) {
        ctx.font = '900 52px Outfit'; ctx.fillStyle = cfg.color;
        ctx.fillText(cfg.label[0], CIRC_X, CIRC_Y + 4);
    }
    ctx.restore();

    // Level badge (top-right of circle)
    const BX = CIRC_X + Math.round(CIRC_R * 0.71), BY = CIRC_Y - Math.round(CIRC_R * 0.71);
    ctx.fillStyle = '#08090f';
    ctx.beginPath(); ctx.arc(BX, BY, 23, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cfg.color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(BX, BY, 23, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '800 12px Outfit'; ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`LV${level}`, BX, BY);

    /* ── Pet Name (left panel, auto-size to fit) ── */
    const LEFT_NAME_MAX_W = LEFT_W - 36;
    let nameFontSize = 21;
    ctx.font = `800 ${nameFontSize}px Outfit`;
    while (ctx.measureText(petName).width > LEFT_NAME_MAX_W && nameFontSize > 11) {
        nameFontSize--;
        ctx.font = `800 ${nameFontSize}px Outfit`;
    }
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(petName, CIRC_X, CIRC_Y + CIRC_R + 14);

    // Type badge pill
    ctx.font = '700 12px Outfit';
    const typeText = cfg.label.toUpperCase();
    const pillW = ctx.measureText(typeText).width + 22;
    const pillX = CIRC_X - pillW / 2, pillY = CIRC_Y + CIRC_R + 44;
    ctx.fillStyle = cfg.color;
    roundRect(ctx, pillX, pillY, pillW, 22, 11); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(typeText, CIRC_X, pillY + 11);

    /* ── EXP bar (bottom left panel) ── */
    const EX = 24, EY = H - 58, EW = LEFT_W - 38, EH = 10;
    ctx.font = '600 11px Outfit'; ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(level >= 10 ? 'MAKS SEVİYE' : `EXP ${exp - prevExp} / ${nextExp - prevExp}`, EX, EY - 5);
    // bar bg
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, EX, EY, EW, EH, 5); ctx.fill();
    // bar fill
    ctx.fillStyle = cfg.color;
    roundRect(ctx, EX, EY, Math.max(10, expProgress * EW), EH, 5); ctx.fill();

    // Adoption date (very bottom)
    const adoptedDays = Math.floor((Date.now() - new Date(adoptedAt).getTime()) / (86400000));
    ctx.font = '400 11px Outfit'; ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(adoptedDays === 0 ? 'Bugün sahiplenildi' : `${adoptedDays} gün önce sahiplenildi`, CIRC_X, H - 14);

    /* ── Vertical divider ── */
    ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.22)`;
    ctx.lineWidth = 1; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(LEFT_W + 2, 24); ctx.lineTo(LEFT_W + 2, H - 24); ctx.stroke();
    ctx.setLineDash([]);

    /* ── Right Panel ── */
    const RX = LEFT_W + PAD, RW = W - RX - PAD;
    let ry = 28;

    // Load owner avatars
    const [ownerImg, partnerImg] = await Promise.all([
        safeLoadImage(ownerAvatarURL),
        safeLoadImage(partnerAvatarURL),
    ]);

    // Avatars + names row
    const AVR = 24;
    const av1X = RX + AVR, av1Y = ry + AVR;
    const av2X = RX + AVR * 2 + 24 + AVR, av2Y = ry + AVR;

    ctx.strokeStyle = cfg.color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(av1X, av1Y, AVR + 2, 0, Math.PI * 2); ctx.stroke();
    drawCircleAvatar(ctx, ownerImg, av1X, av1Y, AVR);

    // Heart between avatars
    if (emojiImgs.heart) {
        ctx.drawImage(emojiImgs.heart, RX + AVR * 2 + 1, av1Y - 10, 20, 20);
    } else {
        ctx.font = '800 18px Outfit'; ctx.fillStyle = '#ff6b8a';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('♥', RX + AVR * 2 + 12, av1Y);
    }

    ctx.strokeStyle = cfg.color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(av2X, av2Y, AVR + 2, 0, Math.PI * 2); ctx.stroke();
    drawCircleAvatar(ctx, partnerImg, av2X, av2Y, AVR);

    // Names text (right of avatars)
    const namesX = av2X + AVR + 14;
    const shorten = (s, n = 11) => s.length > n ? s.slice(0, n - 1) + '…' : s;
    ctx.font = '700 13px Outfit'; ctx.fillStyle = '#fff';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(`${shorten(ownerUsername)} & ${shorten(partnerUsername)}`, namesX, ry + 6);
    ctx.font = '400 12px Outfit'; ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.9)`;
    ctx.fillText(`${cfg.label} Sahibi`, namesX, ry + 24);

    ry += AVR * 2 + 20;

    // Divider
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(RX, ry); ctx.lineTo(W - PAD, ry); ctx.stroke();
    ry += 16;

    /* ── Pet Name (right panel, auto-size) ── */
    let bigNameSize = 34;
    ctx.font = `900 ${bigNameSize}px Outfit`;
    while (ctx.measureText(petName).width > RW - 10 && bigNameSize > 16) {
        bigNameSize--;
        ctx.font = `900 ${bigNameSize}px Outfit`;
    }
    ctx.fillStyle = cfg.color;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(petName, RX, ry);
    ry += 50;

    /* ── Stat Bars ── */
    const BARS = [
        { label: 'AÇLIK',    value: hunger,    imgKey: 'hunger',    dotColor: '#f97316' },
        { label: 'MUTLULUK', value: happiness, imgKey: 'happiness', dotColor: '#ec4899' },
        { label: 'SAĞLIK',   value: health,    imgKey: 'health',    dotColor: '#06b6d4' },
    ];
    const BAR_W = RW, BAR_H = 16, BAR_STEP = 44;
    const ICON_SIZE = 18;

    for (const bar of BARS) {
        const bColor = statColor(bar.value);
        const iconY = ry + BAR_H / 2;
        // Icon: custom emoji image or colored dot fallback
        if (emojiImgs[bar.imgKey]) {
            ctx.drawImage(emojiImgs[bar.imgKey], RX, iconY - ICON_SIZE / 2, ICON_SIZE, ICON_SIZE);
        } else {
            ctx.fillStyle = bar.dotColor;
            ctx.beginPath(); ctx.arc(RX + ICON_SIZE / 2, iconY, ICON_SIZE / 2, 0, Math.PI * 2); ctx.fill();
        }
        // Label
        ctx.font = '600 12px Outfit'; ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(bar.label, RX + ICON_SIZE + 6, iconY);
        // Value (right)
        ctx.font = '700 12px Outfit'; ctx.fillStyle = bColor;
        ctx.textAlign = 'right';
        ctx.fillText(`${bar.value}/100`, RX + BAR_W, iconY);
        // Bar
        drawBar(ctx, RX, ry + 20, BAR_W, BAR_H, bar.value, bColor);
        ry += BAR_STEP;
    }

    ry += 6;

    // Divider
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(RX, ry); ctx.lineTo(W - PAD, ry); ctx.stroke();
    ry += 14;

    /* ── Food Inventory ── */
    const FOODS = [
        { key: 'basic',    name: 'Mama'    },
        { key: 'premium',  name: 'P.Mama'  },
        { key: 'candy',    name: 'Şeker'   },
        { key: 'toy',      name: 'Oyuncak' },
        { key: 'medicine', name: 'İlaç'    },
    ];
    let fx = RX;
    const SLOT_W = 92, SLOT_H = 38;
    const INV_ICON = 18;
    for (const fi of FOODS) {
        if (fx + SLOT_W > W - PAD + 5) break;
        const count = (food && food[fi.key]) || 0;
        ctx.fillStyle = count > 0
            ? `rgba(${rgb.r},${rgb.g},${rgb.b},0.14)`
            : 'rgba(255,255,255,0.04)';
        roundRect(ctx, fx, ry, SLOT_W, SLOT_H, 8); ctx.fill();
        if (count > 0) {
            ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.30)`; ctx.lineWidth = 1;
            roundRect(ctx, fx, ry, SLOT_W, SLOT_H, 8); ctx.stroke();
        }
        // Icon: custom emoji or colored dot
        const slotIconY = ry + SLOT_H / 2 - 6;
        if (emojiImgs[fi.key]) {
            ctx.drawImage(emojiImgs[fi.key], fx + 7, slotIconY, INV_ICON, INV_ICON);
        } else {
            ctx.fillStyle = count > 0 ? cfg.color : 'rgba(255,255,255,0.2)';
            ctx.beginPath(); ctx.arc(fx + 7 + INV_ICON / 2, slotIconY + INV_ICON / 2, INV_ICON / 2, 0, Math.PI * 2); ctx.fill();
        }
        // Count
        ctx.font = '700 13px Outfit';
        ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.28)';
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(`×${count}`, fx + 30, ry + 5);
        // Name label
        ctx.font = '400 10px Outfit'; ctx.fillStyle = 'rgba(255,255,255,0.40)';
        ctx.fillText(fi.name, fx + 30, ry + 21);
        fx += SLOT_W + 6;
    }

    return canvas.toBuffer('image/png');
}

module.exports = { createPetCard, PET_CONFIG, EXP_TABLE, getLevelFromExp, getExpForNextLevel, computeLiveStats };

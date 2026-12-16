const { join } = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const FONT_DIR = join(__dirname, "../../../Server/Voucher/Assets/fonts");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Bold.ttf"), "WcBold");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Medium.ttf"), "WcMedium");
GlobalFonts.registerFromPath(join(FONT_DIR, "NotoEmoji-Regular.ttf"), "WcEmoji");

// Roboto'da olmayan karakterler (emoji, süslü harfler) yedek yazı tiplerinden çizilir
const BOLD = (px) => `${px}px WcBold, WcEmoji, DejaVu Sans, sans-serif`;
const MEDIUM = (px) => `${px}px WcMedium, WcEmoji, DejaVu Sans, sans-serif`;

const W = 1200;
const H = 460;
const DEFAULT_ACCENT = [124, 108, 255];

const imageCache = new Map();
async function loadRemote(url, ttl) {
    if (!url) return null;
    const hit = imageCache.get(url);
    if (hit && Date.now() - hit.at < ttl) return hit.img;
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;
        const img = await loadImage(Buffer.from(await res.arrayBuffer()));
        imageCache.set(url, { img, at: Date.now() });
        if (imageCache.size > 30) imageCache.delete(imageCache.keys().next().value);
        return img;
    } catch {
        return null;
    }
}

/** Süslü Unicode harfleri (𝓢𝓪𝓻𝓪, ｗｏｒｔｅｘ vb.) düz harflere çevirir; yazı tipinde olmayan kutucukları önler. */
function clean(text) {
    return String(text || "").normalize("NFKC").replace(/[\u200B-\u200F\u2060\uFEFF]/g, "").trim();
}

function rr(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function fit(ctx, text, maxWidth, font) {
    ctx.font = font;
    const str = String(text);
    if (ctx.measureText(str).width <= maxWidth) return str;
    const chars = [...str];
    while (chars.length > 1 && ctx.measureText(`${chars.join("")}...`).width > maxWidth) chars.pop();
    return `${chars.join("")}...`;
}

/** Avatarın baskın canlı rengini bulur; çok koyu/soluk sonuçları okunur bir tona çeker. */
function accentFrom(img) {
    if (!img) return DEFAULT_ACCENT;
    try {
        const s = 32;
        const c = createCanvas(s, s);
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0, s, s);
        const d = x.getImageData(0, 0, s, s).data;
        let r = 0, g = 0, b = 0, wsum = 0;
        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 128) continue;
            const max = Math.max(d[i], d[i + 1], d[i + 2]), min = Math.min(d[i], d[i + 1], d[i + 2]);
            const sat = max === 0 ? 0 : (max - min) / max;
            const weight = sat * sat * (max / 255) + 0.002;
            r += d[i] * weight; g += d[i + 1] * weight; b += d[i + 2] * weight; wsum += weight;
        }
        if (!wsum) return DEFAULT_ACCENT;
        let rgb = [r / wsum, g / wsum, b / wsum];
        const max = Math.max(...rgb), min = Math.min(...rgb);
        if (max - min < 25) return DEFAULT_ACCENT; // Gri tonlu avatar
        const scale = max < 170 ? 170 / max : 1; // Koyu renkleri aydınlat
        rgb = rgb.map((v) => Math.min(255, Math.round(v * scale)));
        return rgb;
    } catch {
        return DEFAULT_ACCENT;
    }
}

const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;

function drawCover(ctx, img, x, y, w, h) {
    const ratio = Math.max(w / img.width, h / img.height);
    const dw = img.width * ratio, dh = img.height * ratio;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function chip(ctx, x, y, label, value, accent) {
    ctx.font = MEDIUM(17);
    const lw = ctx.measureText(label).width;
    ctx.font = BOLD(17);
    const vw = ctx.measureText(value).width;
    const w = lw + vw + 40, h = 44;
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(236,238,248,0.60)";
    ctx.font = MEDIUM(17);
    ctx.fillText(label, x + 16, y + h / 2 + 1);
    ctx.fillStyle = accent ? rgba(accent, 1) : "#f4f5fb";
    ctx.font = BOLD(17);
    ctx.fillText(value, x + 24 + lw, y + h / 2 + 1);
    return w;
}

function accountAge(createdTimestamp) {
    const days = Math.max(0, Math.floor((Date.now() - createdTimestamp) / 86400000));
    if (days < 1) return "Bugün açıldı";
    if (days < 30) return `${days} gün`;
    const months = Math.floor(days / 30.44);
    if (months < 12) return `${months} ay`;
    const years = Math.floor(days / 365.25), rest = Math.floor((days - years * 365.25) / 30.44);
    return rest ? `${years} yıl ${rest} ay` : `${years} yıl`;
}

/**
 * Hoşgeldin kartını çizer.
 * @param {{ displayName: string, username: string, avatarURL: string, memberCount: number,
 *   createdTimestamp: number, joinedTimestamp?: number, inviterName?: string, guildName: string, guildIconURL?: string, bannerURL?: string }} d
 * @returns {Promise<{ image: Buffer, accent: number }>} PNG ve avatardan çıkarılan vurgu rengi
 */
async function renderWelcomeCard(d) {
    const [avatar, banner, icon] = await Promise.all([
        loadRemote(d.avatarURL, 5 * 60 * 1000),
        loadRemote(d.bannerURL, 60 * 60 * 1000),
        loadRemote(d.guildIconURL, 60 * 60 * 1000),
    ]);
    const accent = accentFrom(avatar);
    const displayName = clean(d.displayName) || clean(d.username) || "Yeni Üye";
    const guildName = clean(d.guildName);

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    // ── Arka plan: sunucu bannerı (karartılmış) veya avatar renginden degrade ──
    ctx.save();
    rr(ctx, 0, 0, W, H, 32);
    ctx.clip();
    ctx.fillStyle = "#0c0d14";
    ctx.fillRect(0, 0, W, H);
    if (banner) {
        ctx.filter = "blur(6px)";
        drawCover(ctx, banner, -20, -20, W + 40, H + 40);
        ctx.filter = "none";
        ctx.fillStyle = "rgba(9,10,16,0.62)";
        ctx.fillRect(0, 0, W, H);
    }
    const shade = ctx.createLinearGradient(0, 0, W, 0);
    shade.addColorStop(0, "rgba(9,10,16,0.88)");
    shade.addColorStop(0.55, "rgba(9,10,16,0.55)");
    shade.addColorStop(1, "rgba(9,10,16,0.30)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    const glowA = ctx.createRadialGradient(230, H / 2, 0, 230, H / 2, 420);
    glowA.addColorStop(0, rgba(accent, 0.34));
    glowA.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, W, H);
    const glowB = ctx.createRadialGradient(W, 0, 0, W, 0, 520);
    glowB.addColorStop(0, rgba(accent, 0.16));
    glowB.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, W, H);

    // İnce nokta deseni
    ctx.fillStyle = "rgba(255,255,255,0.035)";
    for (let y = 18; y < H; y += 26) for (let x = 600; x < W; x += 26) { ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill(); }

    // ── Avatar ──
    const ax = 230, ay = H / 2, ar = 128;
    const ring = ctx.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar);
    ring.addColorStop(0, rgba(accent, 1));
    ring.addColorStop(1, "rgba(255,255,255,0.85)");
    ctx.beginPath(); ctx.arc(ax, ay, ar + 12, 0, Math.PI * 2);
    ctx.fillStyle = ring; ctx.fill();
    ctx.beginPath(); ctx.arc(ax, ay, ar + 5, 0, Math.PI * 2);
    ctx.fillStyle = "#0c0d14"; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
    if (avatar) ctx.drawImage(avatar, ax - ar, ay - ar, ar * 2, ar * 2);
    else {
        ctx.fillStyle = rgba(accent, 1);
        ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
        ctx.fillStyle = "#fff";
        ctx.font = BOLD(96);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText((displayName.match(/[\p{L}\p{N}]/u)?.[0] || "?").toLocaleUpperCase("tr-TR"), ax, ay + 4);
    }
    ctx.restore();

    // Üye sırası rozeti (avatarın altında)
    const badge = `#${Number(d.memberCount || 0).toLocaleString("tr-TR")}`;
    ctx.font = BOLD(20);
    const bw = ctx.measureText(badge).width + 34, bh = 40;
    const bx = ax - bw / 2, by = ay + ar - 8;
    rr(ctx, bx, by, bw, bh, 20);
    ctx.fillStyle = rgba(accent, 1); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "#0c0d14"; ctx.stroke();
    ctx.fillStyle = "#0c0d14";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badge, ax, by + bh / 2 + 1);

    // ── Metinler ──
    const tx = 430, maxW = W - tx - 60;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = rgba(accent, 1);
    ctx.font = BOLD(20);
    ctx.letterSpacing = "6px";
    ctx.fillText("HOŞ GELDİN", tx, 130);
    ctx.letterSpacing = "0px";

    ctx.fillStyle = "#ffffff";
    ctx.fillText(fit(ctx, displayName, maxW, BOLD(66)), tx, 206);

    ctx.fillStyle = "rgba(236,238,248,0.62)";
    ctx.fillText(fit(ctx, `@${d.username}`, maxW, MEDIUM(24)), tx, 246);

    // Ayraç
    const sep = ctx.createLinearGradient(tx, 0, tx + maxW, 0);
    sep.addColorStop(0, rgba(accent, 0.9));
    sep.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = sep;
    ctx.fillRect(tx, 274, maxW, 2);

    // Bilgi kutucukları
    let cx = tx;
    const isNew = Date.now() - d.createdTimestamp < 7 * 86400000;
    const joined = new Date(d.joinedTimestamp || Date.now()).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "long", year: "numeric" });
    cx += chip(ctx, cx, 300, "Hesap Yaşı", accountAge(d.createdTimestamp), isNew ? [255, 92, 122] : null) + 12;
    cx += chip(ctx, cx, 300, "Katılım", joined, accent) + 12;
    const inviter = clean(d.inviterName);
    if (inviter) {
        // Kalan genişliğe sığdır; yer yoksa alt satıra geç
        ctx.font = MEDIUM(17);
        const labelW = ctx.measureText("Davet").width + 40;
        let ix = cx, iy = 300, room = tx + maxW - cx - labelW;
        if (room < 90) { ix = tx; iy = 356; room = maxW - labelW; }
        chip(ctx, ix, iy, "Davet", fit(ctx, inviter, Math.min(room, 260), BOLD(17)), null);
    }

    // Sunucu imzası (sağ alt)
    const footY = H - 46;
    ctx.font = BOLD(18);
    const gname = fit(ctx, guildName, 330, BOLD(18));
    const gw = ctx.measureText(gname).width;
    const iconS = 30;
    let gx = W - 48 - gw;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(236,238,248,0.80)";
    ctx.fillText(gname, gx, footY);
    if (icon) {
        gx -= iconS + 12;
        ctx.save();
        rr(ctx, gx, footY - iconS / 2, iconS, iconS, 9);
        ctx.clip();
        ctx.drawImage(icon, gx, footY - iconS / 2, iconS, iconS);
        ctx.restore();
    }

    ctx.restore();
    // Dış çerçeve
    rr(ctx, 0.5, 0.5, W - 1, H - 1, 32);
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 1;
    ctx.stroke();

    return { image: await canvas.encode("png"), accent: (accent[0] << 16) | (accent[1] << 8) | accent[2] };
}

module.exports = { renderWelcomeCard };

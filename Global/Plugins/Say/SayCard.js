const { join } = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const FONT_DIR = join(__dirname, "../../../Server/Voucher/Assets/fonts");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Bold.ttf"), "SayBold");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Medium.ttf"), "SayMedium");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto.ttf"), "SayRegular");

const W = 1400;
const H = 880;

const C = {
    bg0: "#0b0d17", bg1: "#11101f", panel: "rgba(255,255,255,0.035)", panelBorder: "rgba(255,255,255,0.07)",
    text: "#f4f5fb", sub: "rgba(232,234,246,0.55)", faint: "rgba(232,234,246,0.30)", track: "rgba(255,255,255,0.07)",
    blue: "#5b7cff", green: "#35d39a", yellow: "#ffc145", red: "#ff5c7a", gray: "#6b7085",
    pink: "#ff6ec7", purple: "#9b7bff", cyan: "#3cc8f0", orange: "#ff9a4d",
};

const BOOST_TIERS = [0, 2, 7, 14];

const iconCache = new Map();
async function loadIcon(url) {
    if (!url) return null;
    const hit = iconCache.get(url);
    if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.img;
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;
        const img = await loadImage(Buffer.from(await res.arrayBuffer()));
        iconCache.set(url, { img, at: Date.now() });
        if (iconCache.size > 20) iconCache.delete(iconCache.keys().next().value);
        return img;
    } catch {
        return null;
    }
}

const fmt = (v) => Number(v || 0).toLocaleString("tr-TR");
const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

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
    let t = str;
    while (t.length > 1 && ctx.measureText(`${t}...`).width > maxWidth) t = t.slice(0, -1);
    return `${t}...`;
}

function panel(ctx, x, y, w, h, title, accent) {
    rr(ctx, x, y, w, h, 22);
    ctx.fillStyle = C.panel;
    ctx.fill();
    ctx.strokeStyle = C.panelBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (title) {
        ctx.fillStyle = accent;
        rr(ctx, x + 26, y + 30, 4, 18, 2);
        ctx.fill();
        ctx.fillStyle = C.text;
        ctx.font = "19px SayBold";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(title, x + 40, y + 39);
    }
}

function bar(ctx, x, y, w, h, ratio, color) {
    rr(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = C.track;
    ctx.fill();
    const fw = Math.max(0, Math.min(1, ratio)) * w;
    if (fw > 0) {
        rr(ctx, x, y, Math.max(fw, h), h, h / 2);
        ctx.fillStyle = color;
        ctx.fill();
    }
}

function glow(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function kpi(ctx, x, y, w, h, { label, value, sub, accent, ratio }) {
    rr(ctx, x, y, w, h, 22);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "rgba(255,255,255,0.055)");
    g.addColorStop(1, "rgba(255,255,255,0.02)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = C.panelBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    rr(ctx, x, y, w, h, 22);
    ctx.clip();
    glow(ctx, x + w - 30, y + 20, 120, accent + "33");
    ctx.restore();

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.sub;
    ctx.font = "15px SayMedium";
    ctx.fillText(label.toUpperCase(), x + 26, y + 38);

    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, value, w - 52, "48px SayBold"), x + 24, y + 96);

    ctx.fillStyle = accent;
    ctx.font = "15px SayMedium";
    ctx.fillText(fit(ctx, sub, w - 52, "15px SayMedium"), x + 26, y + 124);

    bar(ctx, x + 26, y + h - 26, w - 52, 6, ratio, accent);
}

function donut(ctx, cx, cy, r, thickness, segments, total) {
    ctx.lineWidth = thickness;
    ctx.lineCap = "butt";
    ctx.strokeStyle = C.track;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    if (total <= 0) return;
    let start = -Math.PI / 2;
    const gap = segments.filter((s) => s.value > 0).length > 1 ? 0.025 : 0;
    for (const s of segments) {
        if (s.value <= 0) continue;
        const sweep = (s.value / total) * Math.PI * 2;
        ctx.strokeStyle = s.color;
        ctx.beginPath();
        if (sweep >= Math.PI * 2 - 0.0001) ctx.arc(cx, cy, r, 0, Math.PI * 2);
        else ctx.arc(cx, cy, r, start + gap / 2, start + Math.max(sweep - gap / 2, gap / 2 + 0.001));
        ctx.stroke();
        start += sweep;
    }
}

function chip(ctx, x, y, label, value, color) {
    ctx.font = "15px SayMedium";
    const lw = ctx.measureText(label).width;
    ctx.font = "15px SayBold";
    const vw = ctx.measureText(value).width;
    const w = lw + vw + 46;
    rr(ctx, x, y, w, 36, 18);
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.fill();
    ctx.strokeStyle = C.panelBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 18, y + 18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = C.sub;
    ctx.font = "15px SayMedium";
    ctx.fillText(label, x + 30, y + 19);
    ctx.fillStyle = C.text;
    ctx.font = "15px SayBold";
    ctx.fillText(value, x + 36 + lw, y + 19);
    return w;
}

/**
 * Sunucu istatistik panelini çizer, PNG Buffer döner (kodlama ana iş parçacığını bloklamaz).
 * @param {object} s collectStats() çıktısı
 */
async function renderSayCard(s) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    const icon = await loadIcon(s.iconURL);

    // Arka plan
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, C.bg0);
    bg.addColorStop(1, C.bg1);
    rr(ctx, 0, 0, W, H, 34);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.save();
    rr(ctx, 0, 0, W, H, 34);
    ctx.clip();
    glow(ctx, 140, 60, 420, "rgba(91,124,255,0.10)");
    glow(ctx, W - 120, H - 80, 460, "rgba(255,110,199,0.07)");
    glow(ctx, W / 2, H / 2, 600, "rgba(53,211,154,0.03)");

    // ── Üst bant ──
    const P = 36;
    const iconS = 76;
    rr(ctx, P, 32, iconS, iconS, 22);
    ctx.save();
    ctx.clip();
    if (icon) ctx.drawImage(icon, P, 32, iconS, iconS);
    else {
        const ig = ctx.createLinearGradient(P, 32, P + iconS, 32 + iconS);
        ig.addColorStop(0, C.blue);
        ig.addColorStop(1, C.purple);
        ctx.fillStyle = ig;
        ctx.fillRect(P, 32, iconS, iconS);
        ctx.fillStyle = "#fff";
        ctx.font = "34px SayBold";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText((s.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2) || "S").toUpperCase(), P + iconS / 2, 32 + iconS / 2 + 2);
    }
    ctx.restore();

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, s.name, 640, "34px SayBold"), P + iconS + 22, 66);
    ctx.fillStyle = C.sub;
    ctx.font = "17px SayMedium";
    ctx.fillText("Sunucu İstatistikleri", P + iconS + 22, 98);

    // Sağ üst: saat ve son 24 saat
    ctx.textAlign = "right";
    ctx.fillStyle = C.text;
    ctx.font = "30px SayBold";
    ctx.fillText(s.time, W - P, 66);
    ctx.fillStyle = C.sub;
    ctx.font = "16px SayMedium";
    ctx.fillText(s.date, W - P, 96);

    // ── KPI kartları ──
    const top1 = 138, kh = 160, kg = 22;
    const kw = (W - P * 2 - kg * 3) / 4;
    const nextTier = BOOST_TIERS.find((t) => t > s.boostCount);
    kpi(ctx, P, top1, kw, kh, { label: "Toplam Üye", value: fmt(s.memberCount), sub: `+${fmt(s.joined24h)} son 24 saatte`, accent: C.blue, ratio: s.memberCount ? s.humans / s.memberCount : 0 });
    kpi(ctx, P + (kw + kg), top1, kw, kh, { label: "Çevrimiçi", value: fmt(s.online), sub: `Üyelerin %${pct(s.online, s.humans)}'i aktif`, accent: C.green, ratio: s.humans ? s.online / s.humans : 0 });
    kpi(ctx, P + (kw + kg) * 2, top1, kw, kh, { label: "Seste", value: fmt(s.voice), sub: `${fmt(s.voiceChannelsActive)} kanalda sohbet var`, accent: C.pink, ratio: s.online ? s.voice / s.online : 0 });
    kpi(ctx, P + (kw + kg) * 3, top1, kw, kh, {
        label: "Boost", value: fmt(s.boostCount), sub: `Seviye ${s.boostTier} · ${fmt(s.boosters)} booster`, accent: C.yellow,
        ratio: nextTier ? s.boostCount / nextTier : 1
    });

    // ── Paneller ──
    const top2 = top1 + kh + 24;
    const ph = 400;
    const pw = (W - P * 2 - kg * 2) / 3;

    // 1) Durum dağılımı
    const x1 = P;
    panel(ctx, x1, top2, pw, ph, "Durum Dağılımı", C.green);
    const statusSeg = [
        { label: "Çevrimiçi", value: s.status.online, color: C.green },
        { label: "Boşta", value: s.status.idle, color: C.yellow },
        { label: "Rahatsız Etmeyin", value: s.status.dnd, color: C.red },
        { label: "Çevrimdışı", value: s.status.offline, color: C.gray },
    ];
    const dcx = x1 + 120, dcy = top2 + 200;
    donut(ctx, dcx, dcy, 72, 22, statusSeg, s.humans);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.text;
    ctx.font = "30px SayBold";
    ctx.fillText(`%${pct(s.online, s.humans)}`, dcx, dcy + 6);
    ctx.fillStyle = C.sub;
    ctx.font = "13px SayMedium";
    ctx.fillText("aktif", dcx, dcy + 28);

    let ly = top2 + 128;
    for (const seg of statusSeg) {
        ctx.fillStyle = seg.color;
        rr(ctx, x1 + 228, ly - 7, 12, 12, 4);
        ctx.fill();
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = C.sub;
        ctx.font = "14px SayMedium";
        ctx.fillText(seg.label, x1 + 250, ly);
        ctx.textAlign = "right";
        ctx.fillStyle = C.text;
        ctx.font = "16px SayBold";
        ctx.fillText(fmt(seg.value), x1 + pw - 28, ly);
        ly += 38;
    }

    // Platformlar
    const platY = top2 + ph - 92;
    ctx.lineWidth = 1;
    ctx.strokeStyle = C.panelBorder;
    ctx.beginPath();
    ctx.moveTo(x1 + 26, platY - 18);
    ctx.lineTo(x1 + pw - 26, platY - 18);
    ctx.stroke();
    const plat = [["Masaüstü", s.platform.desktop, C.blue], ["Mobil", s.platform.mobile, C.purple], ["Tarayıcı", s.platform.web, C.cyan]];
    const platW = (pw - 52) / 3;
    plat.forEach(([label, value, color], i) => {
        const px = x1 + 26 + i * platW;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = C.text;
        ctx.font = "24px SayBold";
        ctx.fillText(fmt(value), px, platY + 18);
        ctx.fillStyle = C.sub;
        ctx.font = "13px SayMedium";
        ctx.fillText(label, px, platY + 40);
        bar(ctx, px, platY + 52, platW - 18, 5, s.online ? value / s.online : 0, color);
    });

    // 2) Ses aktivitesi
    const x2 = P + pw + kg;
    panel(ctx, x2, top2, pw, ph, "Ses Aktivitesi", C.pink);
    const voiceRows = [
        ["Yayında", s.voiceStats.streaming, C.purple],
        ["Kamerada", s.voiceStats.camera, C.cyan],
        ["Mikrofonu Kapalı", s.voiceStats.muted, C.orange],
        ["Kulaklığı Kapalı", s.voiceStats.deafened, C.red],
        ["AFK", s.voiceStats.afk, C.gray],
    ];
    let vy = top2 + 82;
    for (const [label, value, color] of voiceRows) {
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = C.sub;
        ctx.font = "14px SayMedium";
        ctx.fillText(label, x2 + 28, vy);
        ctx.textAlign = "right";
        ctx.fillStyle = C.text;
        ctx.font = "15px SayBold";
        ctx.fillText(fmt(value), x2 + pw - 28, vy);
        bar(ctx, x2 + 28, vy + 13, pw - 56, 5, s.voice ? value / s.voice : 0, color);
        vy += 36;
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = C.panelBorder;
    ctx.beginPath();
    ctx.moveTo(x2 + 26, vy - 4);
    ctx.lineTo(x2 + pw - 26, vy - 4);
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.fillStyle = C.faint;
    ctx.font = "13px SayBold";
    ctx.fillText("EN KALABALIK KANALLAR", x2 + 28, vy + 18);
    let ty = vy + 46;
    if (!s.topChannels.length) {
        ctx.fillStyle = C.sub;
        ctx.font = "14px SayMedium";
        ctx.fillText("Şu anda seste kimse yok.", x2 + 28, ty);
    }
    s.topChannels.slice(0, 3).forEach((ch, i) => {
        ctx.textAlign = "left";
        ctx.fillStyle = C.pink;
        ctx.font = "14px SayBold";
        ctx.fillText(`${i + 1}`, x2 + 28, ty);
        ctx.fillStyle = C.text;
        ctx.fillText(fit(ctx, ch.name, pw - 140, "15px SayMedium"), x2 + 48, ty);
        ctx.textAlign = "right";
        ctx.fillStyle = C.sub;
        ctx.font = "14px SayMedium";
        ctx.fillText(`${fmt(ch.count)} kişi`, x2 + pw - 28, ty);
        ty += 28;
    });

    // 3) Kayıt ve topluluk
    const x3 = P + (pw + kg) * 2;
    panel(ctx, x3, top2, pw, ph, "Kayıt ve Topluluk", C.blue);
    const reg = [
        ["Erkek", s.registration.male, C.blue],
        ["Kadın", s.registration.female, C.pink],
        ["Kayıtsız", s.registration.unregistered, C.gray],
    ];
    const regTotal = reg.reduce((a, [, v]) => a + v, 0);
    // Yığılmış çubuk
    const sbx = x3 + 28, sby = top2 + 84, sbw = pw - 56, sbh = 14;
    rr(ctx, sbx, sby, sbw, sbh, 7);
    ctx.fillStyle = C.track;
    ctx.fill();
    if (regTotal > 0) {
        ctx.save();
        rr(ctx, sbx, sby, sbw, sbh, 7);
        ctx.clip();
        let ox = sbx;
        for (const [, v, color] of reg) {
            const w = (v / regTotal) * sbw;
            ctx.fillStyle = color;
            ctx.fillRect(ox, sby, w, sbh);
            ox += w;
        }
        ctx.restore();
    }
    const colW = sbw / 3;
    reg.forEach(([label, v, color], i) => {
        const cx = sbx + i * colW;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = C.text;
        ctx.font = "26px SayBold";
        ctx.fillText(fmt(v), cx, sby + 58);
        ctx.fillStyle = color;
        ctx.font = "13px SayMedium";
        ctx.fillText(`${label} · %${pct(v, regTotal)}`, cx, sby + 80);
    });

    const rows = [
        ["Yetkili", s.staff.total, `${fmt(s.staff.voice)} seste`, C.purple],
        ["Taglı Üye", s.tagged, s.tagged === null ? "Tag ayarlı değil" : `%${pct(s.tagged || 0, s.humans)} oranında`, C.yellow],
        ["Bot", s.bots, `${fmt(s.humans)} gerçek üye`, C.cyan],
    ];
    let ry = sby + 112;
    for (const [label, value, sub, color] of rows) {
        rr(ctx, x3 + 26, ry, pw - 52, 52, 14);
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fill();
        ctx.fillStyle = color;
        rr(ctx, x3 + 26, ry, 4, 52, 2);
        ctx.fill();
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = C.text;
        ctx.font = "16px SayBold";
        ctx.fillText(label, x3 + 44, ry + 18);
        ctx.fillStyle = C.sub;
        ctx.font = "13px SayMedium";
        ctx.fillText(sub, x3 + 44, ry + 37);
        ctx.textAlign = "right";
        ctx.fillStyle = C.text;
        ctx.font = "24px SayBold";
        ctx.fillText(value === null ? "-" : fmt(value), x3 + pw - 44, ry + 27);
        ry += 60;
    }

    // ── Alt bant: boost ilerlemesi ve sunucu bilgileri ──
    const top3 = top2 + ph + 24;
    const bh = H - top3 - 34;
    panel(ctx, P, top3, W - P * 2, bh, null, null);
    const boostLabel = nextTier ? `Seviye ${s.boostTier + 1} için ${fmt(nextTier - s.boostCount)} boost kaldı` : "Maksimum boost seviyesine ulaşıldı";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = C.text;
    ctx.font = "16px SayBold";
    ctx.fillText("Boost İlerlemesi", P + 28, top3 + 30);
    ctx.fillStyle = C.sub;
    ctx.font = "14px SayMedium";
    ctx.fillText(boostLabel, P + 28, top3 + 54);
    bar(ctx, P + 28, top3 + 72, 420, 8, nextTier ? s.boostCount / nextTier : 1, C.yellow);

    let chipX = P + 500;
    const chipY = top3 + (bh - 36) / 2;
    for (const [label, value, color] of [
        ["Metin", fmt(s.channels.text), C.blue],
        ["Ses", fmt(s.channels.voice), C.pink],
        ["Rol", fmt(s.roles), C.purple],
        ["Emoji", fmt(s.emojis), C.yellow],
        ["Kuruluş", s.createdAt, C.green],
    ]) {
        chipX += chip(ctx, chipX, chipY, label, value, color) + 12;
    }

    ctx.restore();
    return canvas.encode("png");
}

module.exports = { renderSayCard };

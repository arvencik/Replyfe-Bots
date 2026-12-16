const Canvas = require('canvas');
const path = require('path');

try {
    const fonts = path.join(__dirname, '../../../Assets/fonts');
    Canvas.registerFont(path.join(fonts, 'Roboto.ttf'), { family: "BankSans" });
    Canvas.registerFont(path.join(fonts, 'Roboto-Medium.ttf'), { family: "BankSans", weight: "500" });
    Canvas.registerFont(path.join(fonts, 'Roboto-Bold.ttf'), { family: "BankSans", weight: "bold" });
} catch (err) {
    console.error('[BankCard] Font kayıt hatası:', err);
}

const W = 1200, H = 640;
const FONT = '"BankSans", "DejaVu Sans", sans-serif';
const C = {
    bg: "#eceef3",
    card: "#ffffff",
    text: "#1f2430",
    muted: "#8a909c",
    line: "#e1e4ea",
    navy: "#1d2b4f",
    blue: "#1e8ff0",
    yellow: "#f5b812",
    green: "#2fb24c",
    red: "#e30a17",
    pill: "#5d6270",
};

const font = (size, weight = "normal") => `${weight} ${size}px ${FONT}`;
const fmt = (n) => Math.floor(Number(n) || 0).toLocaleString('tr-TR');

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function fitText(ctx, text, size, maxWidth, weight) {
    let s = size;
    ctx.font = font(s, weight);
    while (ctx.measureText(text).width > maxWidth && s > 12) ctx.font = font(--s, weight);
    return s;
}

/** Hesap numarası: DC + Discord ID (4'lü gruplar halinde). Gerçek IBAN formatına bilerek benzemez. */
function accountNo(userId) {
    return `DC ${String(userId).replace(/(.{4})/g, '$1 ').trim()}`;
}

function drawBackground(ctx) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    // Banka uygulamalarındaki açılı, yarı saydam beyaz şekiller
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    const shapes = [
        [[-80, 120], [260, -60], [420, 60], [80, 300]],
        [[700, 640], [980, 300], [1260, 380], [1100, 700]],
        [[380, 700], [620, 420], [760, 520], [560, 760]],
        [[860, -40], [1240, -40], [1240, 160], [1020, 220]],
    ];
    for (const pts of shapes) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

function drawCircleImage(ctx, img, cx, cy, r, ring) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = C.navy;
    ctx.fill();
    ctx.clip();
    if (img) ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    else {
        // Varsayılan kişi ikonu
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.18, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy + r * 0.78, r * 0.62, Math.PI, 0);
        ctx.fill();
    }
    ctx.restore();
    if (ring) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = ring;
        ctx.stroke();
    }
}

function drawHeader(ctx, { serverName, serverIcon, avatar }) {
    // Sol üst: sunucu logosu
    if (serverIcon) drawCircleImage(ctx, serverIcon, 64, 52, 26, C.red);
    else {
        ctx.fillStyle = C.red;
        ctx.font = font(30, "bold");
        ctx.textAlign = "center";
        ctx.fillText(serverName.charAt(0).toUpperCase(), 64, 63);
    }

    // Başlık + sayfa noktaları
    ctx.textAlign = "center";
    ctx.fillStyle = C.text;
    ctx.font = font(30, "500");
    ctx.fillText("Varlıklarım / Borçlarım", W / 2, 62);
    const dots = 7, active = 1, dw = 22, gap = 9;
    let dx = W / 2 - (dots * dw + (dots - 1) * gap) / 2;
    for (let i = 0; i < dots; i++) {
        roundRect(ctx, dx, 84, dw, 5, 2.5);
        ctx.fillStyle = i === active ? C.text : "#9aa0ab";
        ctx.fill();
        dx += dw + gap;
    }

    // Sağ üst: kullanıcı avatarı
    drawCircleImage(ctx, avatar, W - 64, 52, 26, C.navy);
}

function drawTabs(ctx) {
    const y = 112, h = 62;
    roundRect(ctx, 32, y, W - 64, h + 20, 18);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fill();
    roundRect(ctx, 32, y, (W - 64) / 2, h, 18);
    ctx.fillStyle = C.card;
    ctx.fill();

    ctx.textAlign = "center";
    ctx.font = font(24, "500");
    ctx.fillStyle = C.text;
    ctx.fillText("Varlıklar", 32 + (W - 64) / 4, y + 40);
    ctx.font = font(24);
    ctx.fillStyle = "#a3a8b2";
    ctx.fillText("Borçlar", 32 + (W - 64) * 3 / 4, y + 40);

    ctx.fillStyle = C.line;
    ctx.fillRect(32, y + h + 18, W - 64, 2);
}

function drawPills(ctx, x, y, currency) {
    const pills = [{ t: "TL" }, { t: currency, active: true }, { t: "ALTIN" }];
    ctx.textAlign = "center";
    pills.forEach((p, i) => {
        const py = y + i * 64;
        roundRect(ctx, x, py, 92, 42, 21);
        ctx.fillStyle = p.active ? C.card : C.pill;
        ctx.fill();
        ctx.font = font(17, "bold");
        ctx.fillStyle = p.active ? C.text : "#ffffff";
        ctx.fillText(p.t, x + 46, py + 27);
    });

    // Göz ikonu
    const ey = y + 3 * 64 + 40;
    roundRect(ctx, x, ey, 92, 46, 23);
    ctx.fillStyle = C.pill;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x + 46, ey + 23, 20, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 46, ey + 23, 6, 0, Math.PI * 2);
    ctx.stroke();
}

function drawDonut(ctx, cx, cy, r, { paraValue, goldValue, total, currency }) {
    const lw = 44;
    // Boş halka
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = lw;
    ctx.strokeStyle = "#dfe3ea";
    ctx.stroke();

    const start = -Math.PI / 2;
    if (total > 0) {
        const paraAngle = (paraValue / total) * Math.PI * 2;
        ctx.lineCap = "butt";
        if (paraValue > 0) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, start, start + paraAngle);
            ctx.strokeStyle = C.blue;
            ctx.stroke();
        }
        if (goldValue > 0) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, start + paraAngle, start + Math.PI * 2);
            ctx.strokeStyle = C.yellow;
            ctx.stroke();
        }
    }

    // İç beyaz disk
    ctx.beginPath();
    ctx.arc(cx, cy, r - lw / 2, 0, Math.PI * 2);
    ctx.fillStyle = C.card;
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = C.muted;
    ctx.font = font(22, "500");
    ctx.fillText("TOPLAM", cx, cy - 16);
    ctx.fillStyle = C.text;
    const amount = `${fmt(total)} ${currency}`;
    fitText(ctx, amount, 34, (r - lw / 2) * 2 - 30, "bold");
    ctx.fillText(amount, cx, cy + 26);
}

function drawRows(ctx, x, y, w, rows) {
    const rh = 92;
    rows.forEach((row, i) => {
        const ry = y + i * rh;
        // Rozet
        roundRect(ctx, x, ry + 26, 38, 38, 4);
        ctx.fillStyle = row.color;
        ctx.fill();
        ctx.textAlign = "center";
        ctx.fillStyle = row.color === C.yellow ? C.text : "#ffffff";
        ctx.font = font(18, "bold");
        ctx.fillText(row.badge, x + 19, ry + 52);

        // Başlık + alt satır
        ctx.textAlign = "left";
        ctx.fillStyle = C.text;
        ctx.font = font(26);
        ctx.fillText(row.label, x + 62, row.sub ? ry + 46 : ry + 55);
        if (row.sub) {
            ctx.fillStyle = C.muted;
            ctx.font = font(17);
            ctx.fillText(row.sub, x + 62, ry + 72);
        }

        // Tutar
        ctx.textAlign = "right";
        ctx.fillStyle = C.text;
        const maxW = w - 62 - 230;
        fitText(ctx, row.value, 28, Math.max(220, maxW), "bold");
        ctx.fillText(row.value, x + w - (row.chevron ? 26 : 0), ry + 56);
        if (row.chevron) {
            ctx.beginPath();
            ctx.moveTo(x + w - 14, ry + 44);
            ctx.lineTo(x + w - 2, ry + 44);
            ctx.lineTo(x + w - 8, ry + 52);
            ctx.closePath();
            ctx.fillStyle = C.text;
            ctx.fill();
        }

        if (i < rows.length - 1) {
            ctx.fillStyle = C.line;
            ctx.fillRect(x - 10, ry + rh - 1, w + 20, 2);
        }
    });
}

/**
 * @param {Object} o
 * @param {string} o.serverName
 * @param {string} o.username
 * @param {string} o.userId
 * @param {number} o.para
 * @param {number} o.altin
 * @param {number} o.kur       1 altının para karşılığı
 * @param {string} [o.avatarUrl]
 * @param {string} [o.serverIconUrl]
 * @returns {Promise<Buffer>}
 */
async function renderBankCard(o) {
    const canvas = Canvas.createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    ctx.textBaseline = "alphabetic";

    const [avatar, serverIcon] = await Promise.all([
        o.avatarUrl ? Canvas.loadImage(o.avatarUrl).catch(() => null) : null,
        o.serverIconUrl ? Canvas.loadImage(o.serverIconUrl).catch(() => null) : null,
    ]);

    const para = Math.max(0, Number(o.para) || 0);
    const altin = Math.max(0, Number(o.altin) || 0);
    const kur = Math.max(0, Number(o.kur) || 0);
    const goldValue = altin * kur;
    const total = para + goldValue;
    const currency = (o.currency || o.serverName.slice(0, 3)).toUpperCase();

    // Kartın dış köşelerini yuvarla
    roundRect(ctx, 0, 0, W, H, 28);
    ctx.clip();

    drawBackground(ctx);
    drawHeader(ctx, { serverName: o.serverName, serverIcon, avatar });
    drawTabs(ctx);

    const bodyY = 212;
    drawPills(ctx, 48, bodyY + 28, currency);
    drawDonut(ctx, 360, bodyY + 200, 168, { paraValue: para, goldValue, total, currency });

    // Sağ panel
    const rx = 610, rw = W - rx - 56;
    ctx.textAlign = "left";
    ctx.fillStyle = C.muted;
    ctx.font = font(16, "500");
    ctx.fillText("HESAP SAHİBİ", rx, bodyY + 30);
    ctx.fillStyle = C.text;
    fitText(ctx, o.username, 26, rw - 10, "500");
    ctx.fillText(o.username, rx, bodyY + 62);
    ctx.fillStyle = C.muted;
    ctx.font = font(18);
    ctx.fillText(accountNo(o.userId), rx, bodyY + 90);

    drawRows(ctx, rx, bodyY + 104, rw, [
        { badge: "1", color: C.blue, label: "Vadesiz Hesap", sub: `${o.serverName} Parası`, value: `${fmt(para)} ${currency}`, chevron: true },
        { badge: String(altin > 0 ? 1 : 0), color: C.yellow, label: "Altın Hesabı", sub: `${fmt(altin)} Altın`, value: `${fmt(goldValue)} ${currency}` },
        { badge: "%", color: C.green, label: "Döviz Kuru", sub: "1 Altın karşılığı", value: `${fmt(kur)} ${currency}` },
    ]);

    return canvas.toBuffer("image/png");
}

module.exports = { renderBankCard };

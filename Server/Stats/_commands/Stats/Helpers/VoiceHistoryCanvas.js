const { createCanvas, loadImage, registerFont } = require("canvas");
const { join } = require("path");
const moment = require("moment");

const fontPath = join(__dirname, "../../../../Voucher/Assets/fonts/theboldfont.ttf");
try {
    registerFont(fontPath, { family: "StatBold" });
} catch (_) { }

function drawRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
}

function drawGlassPanel(ctx, x, y, w, h, r) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "rgba(255,255,255,0.08)");
    g.addColorStop(0.5, "rgba(255,255,255,0.03)");
    g.addColorStop(1, "rgba(0,0,0,0.14)");
    ctx.beginPath();
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 1;
    ctx.stroke();
}

function paintBackdrop(ctx, W, H) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#030712");
    bg.addColorStop(0.45, "#0a0f1a");
    bg.addColorStop(1, "#020617");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const orb1 = ctx.createRadialGradient(W * 0.15, H * 0.1, 0, W * 0.15, H * 0.1, 460);
    orb1.addColorStop(0, "rgba(56, 189, 248, 0.22)");
    orb1.addColorStop(1, "transparent");
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, W, H * 0.7);

    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.9);
    vignette.addColorStop(0, "transparent");
    vignette.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
}

function fmtDur(ms) {
    if (!ms || ms < 1000) return "0 dk";
    const totalMin = Math.round(ms / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0) return `${h}s ${m}dk`;
    return `${m} dk`;
}

/**
 * @param {{guild, member, dailyTotals: number[], dayLabels: string[], topChannels: {name:string, ms:number}[], totalMs: number}} opts
 */
async function drawVoiceHistoryCanvas({ guild, member, dailyTotals, dayLabels, topChannels, totalMs }) {
    const W = 1040, H = 560;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    paintBackdrop(ctx, W, H);

    let avImg = null;
    try { avImg = await loadImage(member.displayAvatarURL({ extension: "png", size: 128 })); } catch (_) { }

    const pad = 26;
    if (avImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(pad + 30, pad + 30, 30, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(avImg, pad, pad, 60, 60);
        ctx.restore();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pad + 30, pad + 30, 31, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.fillStyle = "#64748b";
    ctx.font = "11px StatBold, sans-serif";
    ctx.fillText("SES KANALI GEÇMİŞİ", pad + 76, pad + 20);
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "bold 24px StatBold, sans-serif";
    ctx.fillText(member.displayName.slice(0, 28), pad + 76, pad + 50);

    ctx.textAlign = "right";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 20px StatBold, sans-serif";
    ctx.fillText(fmtDur(totalMs), W - pad, pad + 32);
    ctx.fillStyle = "#64748b";
    ctx.font = "11px StatBold, sans-serif";
    ctx.fillText(`SON ${dailyTotals.length} GÜN TOPLAM`, W - pad, pad + 50);
    ctx.textAlign = "left";

    // Günlük bar grafik
    const chartX = pad, chartY = 130, chartW = W - pad * 2, chartH = 220;
    drawGlassPanel(ctx, chartX, chartY, chartW, chartH, 18);

    const maxVal = Math.max(1, ...dailyTotals);
    const n = dailyTotals.length;
    const innerPad = 24;
    const barAreaW = chartW - innerPad * 2;
    const barGap = 8;
    const barW = Math.max(6, (barAreaW - barGap * (n - 1)) / n);
    const baseY = chartY + chartH - 34;
    const maxBarH = chartH - 70;

    for (let i = 0; i < n; i++) {
        const val = dailyTotals[i];
        const h = Math.max(2, (val / maxVal) * maxBarH);
        const x = chartX + innerPad + i * (barW + barGap);
        const y = baseY - h;
        const isToday = i === n - 1;
        const g = ctx.createLinearGradient(x, y, x, baseY);
        g.addColorStop(0, isToday ? "#38bdf8" : "#6366f1");
        g.addColorStop(1, isToday ? "#0ea5e9aa" : "#6366f1aa");
        ctx.beginPath();
        drawRoundRect(ctx, x, y, barW, h, Math.min(6, barW / 2));
        ctx.fillStyle = g;
        ctx.fill();

        if (n <= 16) {
            ctx.fillStyle = "#64748b";
            ctx.font = "9px StatBold, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(dayLabels[i], x + barW / 2, baseY + 16);
            ctx.textAlign = "left";
        }
    }

    // En çok zaman geçirilen kanallar
    const listY = chartY + chartH + 24;
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px StatBold, sans-serif";
    ctx.fillText("EN ÇOK KULLANILAN KANALLAR", pad, listY);

    const rowH = 42;
    const maxChTime = Math.max(1, ...topChannels.map(c => c.ms));
    for (let i = 0; i < Math.min(5, topChannels.length); i++) {
        const y = listY + 16 + i * rowH;
        const ch = topChannels[i];
        drawGlassPanel(ctx, pad, y, W - pad * 2, rowH - 8, 10);

        const fillW = Math.max(4, (W - pad * 2 - 200) * (ch.ms / maxChTime));
        ctx.save();
        ctx.beginPath();
        drawRoundRect(ctx, pad, y, fillW + 8, rowH - 8, 10);
        ctx.clip();
        ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
        ctx.fillRect(pad, y, fillW + 8, rowH - 8);
        ctx.restore();

        ctx.fillStyle = "#f1f5f9";
        ctx.font = "13px StatBold, sans-serif";
        ctx.fillText(`${i + 1}. ${ch.name}`.slice(0, 40), pad + 16, y + (rowH - 8) / 2 + 5);
        ctx.textAlign = "right";
        ctx.fillStyle = "#38bdf8";
        ctx.fillText(fmtDur(ch.ms), W - pad - 16, y + (rowH - 8) / 2 + 5);
        ctx.textAlign = "left";
    }

    if (topChannels.length === 0) {
        ctx.fillStyle = "#64748b";
        ctx.font = "13px StatBold, sans-serif";
        ctx.fillText("Bu dönemde ses kanalı kaydı bulunamadı.", pad, listY + 40);
    }

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
    ctx.font = "10px StatBold, sans-serif";
    ctx.fillText(`${guild.name} · ${moment().format("DD.MM.YYYY HH:mm")}`, W - pad, H - 18);
    ctx.textAlign = "left";

    return canvas.toBuffer("image/png");
}

module.exports = { drawVoiceHistoryCanvas };

const { createCanvas, loadImage, registerFont } = require("canvas");
const { join } = require("path");
const moment = require("moment");
require("moment-timezone");

const fontPath = join(__dirname, "../../../Assets/fonts/theboldfont.ttf");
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

function paintBackdrop(ctx, W, H, accentColor) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0b0611");
    bg.addColorStop(0.5, "#120a1a");
    bg.addColorStop(1, "#050308");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const orb = ctx.createRadialGradient(W / 2, H * 0.15, 0, W / 2, H * 0.15, W * 0.6);
    orb.addColorStop(0, `${accentColor}30`);
    orb.addColorStop(1, "transparent");
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, W, H);

    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.85);
    vignette.addColorStop(0, "transparent");
    vignette.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
}

function drawAvatarCircle(ctx, img, cx, cy, r, ringColor) {
    ctx.save();
    ctx.shadowColor = ringColor;
    ctx.shadowBlur = 26;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = `${ringColor}30`;
    ctx.fill();
    ctx.restore();

    if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
    }

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.stroke();
}

function drawHeart(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    const topCurveHeight = size * 0.3;
    ctx.moveTo(cx, cy + topCurveHeight);
    ctx.bezierCurveTo(cx, cy, cx - size / 2, cy, cx - size / 2, cy + topCurveHeight);
    ctx.bezierCurveTo(cx - size / 2, cy + (size + topCurveHeight) / 2, cx, cy + (size + topCurveHeight) / 2, cx, cy + size);
    ctx.bezierCurveTo(cx, cy + (size + topCurveHeight) / 2, cx + size / 2, cy + (size + topCurveHeight) / 2, cx + size / 2, cy + topCurveHeight);
    ctx.bezierCurveTo(cx + size / 2, cy, cx, cy, cx, cy + topCurveHeight);
    ctx.fill();
    ctx.restore();
}

/**
 * Evlilik kartı çizer.
 * @param {{guild, memberA, memberB, marriedAt, loveLevel, ringItemName}} opts
 */
async function drawMarriageCard({ guild, memberA, memberB, marriedAt, loveLevel, ringItemName }) {
    const W = 1000, H = 480;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    const accent = "#f472b6";
    paintBackdrop(ctx, W, H, accent);

    let imgA = null, imgB = null;
    try { imgA = await loadImage(memberA.displayAvatarURL({ extension: "png", size: 256 })); } catch (_) { }
    try { imgB = await loadImage(memberB.displayAvatarURL({ extension: "png", size: 256 })); } catch (_) { }

    ctx.textAlign = "center";
    ctx.fillStyle = "#64748b";
    ctx.font = "12px StatBold, sans-serif";
    ctx.fillText("EVLİLİK KARTI", W / 2, 46);

    const avR = 96;
    const cyAv = 190;
    drawAvatarCircle(ctx, imgA, W / 2 - 180, cyAv, avR, "#a78bfa");
    drawAvatarCircle(ctx, imgB, W / 2 + 180, cyAv, avR, accent);
    drawHeart(ctx, W / 2, cyAv, 46, accent);

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "bold 22px StatBold, sans-serif";
    ctx.fillText(memberA.displayName.slice(0, 18), W / 2 - 180, cyAv + avR + 38);
    ctx.fillText(memberB.displayName.slice(0, 18), W / 2 + 180, cyAv + avR + 38);

    const panelY = 340, panelH = 100;
    drawGlassPanel(ctx, 60, panelY, W - 120, panelH, 20);

    const daysMarried = Math.max(0, Math.floor((Date.now() - new Date(marriedAt).getTime()) / 86400000));
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px StatBold, sans-serif";
    ctx.fillText("EVLİLİK TARİHİ", W / 2 - 260, panelY + 34);
    ctx.fillText("BİRLİKTELİK", W / 2, panelY + 34);
    ctx.fillText("AŞK SEVİYESİ", W / 2 + 260, panelY + 34);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 16px StatBold, sans-serif";
    ctx.fillText(moment(marriedAt).format("DD.MM.YYYY"), W / 2 - 260, panelY + 62);
    ctx.fillText(`${daysMarried} gün`, W / 2, panelY + 62);
    ctx.fillStyle = accent;
    ctx.fillText(`❤ ${loveLevel || 0}`, W / 2 + 260, panelY + 62);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
    ctx.font = "10px StatBold, sans-serif";
    ctx.fillText(`${guild.name} · ${ringItemName || "Yüzük"}`, W - 40, H - 24);
    ctx.textAlign = "left";

    return canvas.toBuffer("image/png");
}

/**
 * Klan kartı çizer.
 * @param {{guild, clan, owner, topMembers}} opts
 */
async function drawClanCard({ guild, clan, owner, topMembers }) {
    const W = 1000, H = 480;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    const accent = "#38bdf8";
    paintBackdrop(ctx, W, H, accent);

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "12px StatBold, sans-serif";
    ctx.fillText("KLAN KARTI", 48, 46);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 40px StatBold, sans-serif";
    ctx.fillText(`[${clan.tag}] ${clan.name}`.slice(0, 34), 48, 92);

    let ownerImg = null;
    try { ownerImg = await loadImage(owner.displayAvatarURL({ extension: "png", size: 128 })); } catch (_) { }
    if (ownerImg) drawAvatarCircle(ctx, ownerImg, W - 90, 70, 44, accent);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px StatBold, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LİDER", W - 90, 128);
    ctx.fillText(owner.displayName.slice(0, 14), W - 90, 142);
    ctx.textAlign = "left";

    const statsY = 150, statsH = 90;
    drawGlassPanel(ctx, 48, statsY, W - 96, statsH, 18);
    const colW = (W - 96) / 3;
    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px StatBold, sans-serif";
    ctx.fillText("ÜYE SAYISI", 48 + colW * 0.5, statsY + 32);
    ctx.fillText("KASA (TREASURY)", 48 + colW * 1.5, statsY + 32);
    ctx.fillText("KURULUŞ", 48 + colW * 2.5, statsY + 32);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 22px StatBold, sans-serif";
    ctx.fillText(String(clan.members.length), 48 + colW * 0.5, statsY + 64);
    ctx.fillStyle = accent;
    ctx.fillText(String(clan.treasury || 0), 48 + colW * 1.5, statsY + 64);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 16px StatBold, sans-serif";
    ctx.fillText(moment(clan.createdAt).format("DD.MM.YYYY"), 48 + colW * 2.5, statsY + 62);

    // En aktif üyeler
    const listY = statsY + statsH + 24;
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px StatBold, sans-serif";
    ctx.fillText("EN AKTİF ÜYELER", 48, listY);

    const rowH = 46;
    for (let i = 0; i < Math.min(5, topMembers.length); i++) {
        const y = listY + 20 + i * rowH;
        drawGlassPanel(ctx, 48, y, W - 96, rowH - 8, 12);
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "bold 14px StatBold, sans-serif";
        ctx.fillText(`${i + 1}. ${topMembers[i].name}`, 66, y + (rowH - 8) / 2 + 5);
        ctx.textAlign = "right";
        ctx.fillStyle = accent;
        ctx.fillText(topMembers[i].valueText, W - 66, y + (rowH - 8) / 2 + 5);
        ctx.textAlign = "left";
    }

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
    ctx.font = "10px StatBold, sans-serif";
    ctx.fillText(`${guild.name} · ${moment().format("DD.MM.YYYY HH:mm")}`, W - 48, H - 20);
    ctx.textAlign = "left";

    return canvas.toBuffer("image/png");
}

module.exports = { drawMarriageCard, drawClanCard };

const { createCanvas, loadImage, registerFont } = require("canvas");
const { join } = require("path");
const moment = require("moment");

const Stats = require("../../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const Punitives = require("../../../../../Global/Databases/Schemas/Global.Punitives");
const JoinedAt = require("../../../../../Global/Databases/Schemas/Others/Users.JoinedAt");
const RiskRecord = require("../../../../../Global/Databases/Schemas/Guards/Guild.RiskScore.Records");
const RiskSettings = require("../../../../../Global/Databases/Schemas/Guards/Guild.RiskScore.Settings");
const tm = require("../../../../../Global/Plugins/Stats/Time.Manager");
const { sumMapDays } = require("./UserStatCanvas");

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

function drawSubtleGrid(ctx, W, H) {
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = 0; x <= W; x += step) {
        ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
    }
}

function paintBackdrop(ctx, W, H, accentColor) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#030712");
    bg.addColorStop(0.45, "#0a0f1a");
    bg.addColorStop(1, "#020617");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const orb1 = ctx.createRadialGradient(W * 0.1, H * 0.1, 0, W * 0.1, H * 0.1, 460);
    orb1.addColorStop(0, `${accentColor}33`);
    orb1.addColorStop(1, "transparent");
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, W, H * 0.7);

    const orb2 = ctx.createRadialGradient(W * 0.9, H * 0.9, 0, W * 0.9, H * 0.9, 420);
    orb2.addColorStop(0, "rgba(99, 102, 241, 0.16)");
    orb2.addColorStop(1, "transparent");
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, W, H);

    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.9);
    vignette.addColorStop(0, "transparent");
    vignette.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    drawSubtleGrid(ctx, W, H);
}

function drawGauge(ctx, cx, cy, radius, ratio, color) {
    const start = -Math.PI / 2;
    const end = start + Math.PI * 2 * ratio;

    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "#ffffff");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, end);
    ctx.stroke();
    ctx.restore();
}

function drawMetricBar(ctx, x, y, w, h, label, ratio, valueText, color) {
    ctx.beginPath();
    drawRoundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();

    const fillW = Math.max(h, w * Math.max(0, Math.min(1, ratio)));
    ctx.save();
    ctx.beginPath();
    drawRoundRect(ctx, x, y, w, h, h / 2);
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x + fillW, y);
    g.addColorStop(0, color);
    g.addColorStop(1, `${color}aa`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, fillW, h);
    ctx.restore();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "13px StatBold, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x, y - 8);
    ctx.textAlign = "right";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(valueText, x + w, y - 8);
    ctx.textAlign = "left";
}

/**
 * Sunucunun genel sağlık skorunu (0-100) ve alt metriklerini hesaplar.
 * @param {import('discord.js').Guild} guild
 */
async function computeServerHealth(guild) {
    const since7 = Date.now() - 7 * 86400000;
    const day = await tm.getDay(guild.id);
    const memberCount = guild.memberCount || guild.members.cache.size || 1;

    const statsRows = await Stats.find({ guildID: guild.id }).lean().limit(8000);
    let activeUsers = 0, totalMsg7 = 0, totalVoice7 = 0;
    for (const row of statsRows) {
        const msg = sumMapDays(row.allMessage, day, 7);
        const voice = sumMapDays(row.allVoice, day, 7);
        totalMsg7 += msg;
        totalVoice7 += voice;
        if ((msg > 0 || voice > 0) && guild.members.cache.has(row.userID)) activeUsers++;
    }
    const activityRatio = Math.min(1, activeUsers / memberCount);

    const memberIds = [...guild.members.cache.keys()];
    const recentJoins = await JoinedAt.countDocuments({ date: { $gte: since7 }, _id: { $in: memberIds } }).catch(() => 0);
    const growthRatio = Math.min(1, recentJoins / Math.max(10, memberCount * 0.02));

    const boostTier = guild.premiumTier || 0;
    const boostCount = guild.premiumSubscriptionCount || 0;
    const boostFactor = Math.min(1, boostTier / 3);

    const recentPunitives = await Punitives.countDocuments({ Date: { $gte: new Date(since7) } }).catch(() => 0);
    const moderationLoadRatio = Math.min(1, recentPunitives / Math.max(10, memberCount * 0.05));

    let criticalCount = 0, riskRatio = 0, riskEnabled = false;
    try {
        const riskSettings = await RiskSettings.findOne({ _id: guild.id }).lean();
        if (riskSettings?.enabled) {
            riskEnabled = true;
            const agg = await RiskRecord.aggregate([
                { $match: { guildID: guild.id, expiresAt: { $gt: new Date() } } },
                { $group: { _id: "$userID", total: { $sum: "$points" } } }
            ]);
            const criticalThreshold = riskSettings.levels?.critical ?? 81;
            criticalCount = agg.filter(a => a.total >= criticalThreshold).length;
            riskRatio = Math.min(1, criticalCount / Math.max(10, memberCount * 0.02));
        }
    } catch (_) { }

    const rawScore = 40 * activityRatio + 20 * growthRatio + 15 * boostFactor + 15 * (1 - moderationLoadRatio) + 10 * (1 - riskRatio);
    const score = Math.max(0, Math.min(100, Math.round(rawScore)));
    const label = score >= 80 ? "Mükemmel" : score >= 60 ? "İyi" : score >= 40 ? "Orta" : score >= 20 ? "Zayıf" : "Kritik";
    const color = score >= 80 ? "#22c55e" : score >= 60 ? "#84cc16" : score >= 40 ? "#eab308" : score >= 20 ? "#f97316" : "#ef4444";

    return {
        score, label, color,
        memberCount, activeUsers, activityRatio,
        recentJoins, growthRatio,
        boostCount, boostTier, boostFactor,
        recentPunitives, moderationLoadRatio,
        criticalCount, riskRatio, riskEnabled,
        totalMsg7, totalVoice7,
    };
}

/**
 * Sunucu sağlık skorunu canvas görseli olarak çizer.
 * @param {{guild: import('discord.js').Guild, metrics: Object}} opts
 */
async function drawServerHealthCanvas({ guild, metrics: m }) {
    const W = 1000, H = 620;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    paintBackdrop(ctx, W, H, m.color);

    let iconImg = null;
    try {
        const url = guild.iconURL({ extension: "png", size: 128 });
        if (url) iconImg = await loadImage(url);
    } catch (_) { }

    const pad = 28;
    if (iconImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(pad + 30, pad + 30, 30, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(iconImg, pad, pad, 60, 60);
        ctx.restore();
    }

    ctx.fillStyle = "#64748b";
    ctx.font = "11px StatBold, sans-serif";
    ctx.fillText("SUNUCU SAĞLIK SKORU", pad + 76, pad + 20);
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "bold 26px StatBold, sans-serif";
    ctx.fillText(guild.name.slice(0, 32), pad + 76, pad + 50);

    // Gauge
    const cx = 190, cy = 320, radius = 118;
    drawGauge(ctx, cx, cy, radius, m.score / 100, m.color);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 64px StatBold, sans-serif";
    ctx.fillText(String(m.score), cx, cy + 14);
    ctx.fillStyle = "#64748b";
    ctx.font = "bold 16px StatBold, sans-serif";
    ctx.fillText("/ 100", cx, cy + 34);
    ctx.fillStyle = m.color;
    ctx.font = "bold 18px StatBold, sans-serif";
    ctx.fillText(m.label.toUpperCase(), cx, cy + 64);
    ctx.textAlign = "left";

    // Sağ panel — metrik çubukları
    const panelX = 400, panelY = 150, panelW = W - panelX - pad, panelH = 340;
    drawGlassPanel(ctx, panelX, panelY, panelW, panelH, 20);

    const barX = panelX + 26, barW = panelW - 52;
    let by = panelY + 46;
    const gap = 62;

    drawMetricBar(ctx, barX, by, barW, 14, "AKTİF ÜYE ORANI (7 GÜN)", m.activityRatio, `${m.activeUsers}/${m.memberCount}`, "#38bdf8");
    by += gap;
    drawMetricBar(ctx, barX, by, barW, 14, "BÜYÜME (YENİ KATILIM)", m.growthRatio, `+${m.recentJoins}`, "#a78bfa");
    by += gap;
    drawMetricBar(ctx, barX, by, barW, 14, "BOOST SEVİYESİ", m.boostFactor, `Tier ${m.boostTier} · ${m.boostCount} boost`, "#f472b6");
    by += gap;
    drawMetricBar(ctx, barX, by, barW, 14, "MODERASYON YÜKÜ (7 GÜN)", m.moderationLoadRatio, `${m.recentPunitives} işlem`, "#fb923c");
    by += gap;
    drawMetricBar(ctx, barX, by, barW, 14, "KRİTİK RİSK ORANI", m.riskEnabled ? m.riskRatio : 0, m.riskEnabled ? `${m.criticalCount} üye` : "Sistem kapalı", "#ef4444");

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
    ctx.font = "10px StatBold, sans-serif";
    ctx.fillText(`${guild.name}  ·  ${moment().format("DD.MM.YYYY HH:mm")}`, W - pad, H - 20);
    ctx.textAlign = "left";

    return canvas.toBuffer("image/png");
}

module.exports = { computeServerHealth, drawServerHealthCanvas };

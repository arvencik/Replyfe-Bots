const { createCanvas, loadImage, registerFont } = require("canvas");
const { join } = require("path");
const moment = require("moment");
require("moment-duration-format");

const Stats = require("../../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const Users = require("../../../../../Global/Databases/Schemas/Client.Users");
const Camera = require("../../../../../Global/Databases/Schemas/Camera");

const fontPath = join(__dirname, "../../../../Voucher/Assets/fonts/theboldfont.ttf");
try {
  registerFont(fontPath, { family: "StatBold" });
} catch (_) {}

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

function sumMapDays(mapObj, currentDay, daysLimit) {
  let total = 0;
  if (!mapObj) return 0;
  for (let i = 0; i < daysLimit; i++) {
    const dayKey = String(currentDay - i);
    const dayData = mapObj[dayKey];
    if (dayData && typeof dayData === "object") {
      Object.values(dayData).forEach((val) => {
        total += Number(val) || 0;
      });
    }
  }
  return total;
}

function sumStreaming(streams, sinceMs) {
  let total = 0;
  if (!streams || !Array.isArray(streams)) return 0;
  streams.forEach((s) => {
    const start = Number(s.Start);
    const end = s.End && s.End !== 0 ? Number(s.End) : Date.now();
    if (end > sinceMs) {
      const overlapStart = Math.max(start, sinceMs);
      total += Math.max(0, end - overlapStart);
    }
  });
  return total;
}

function sumCameraSessions(sessions, sinceMs) {
  let total = 0;
  if (!sessions || !Array.isArray(sessions)) return 0;
  sessions.forEach((s) => {
    const start = Number(s.Start);
    const end = s.End && s.End !== 0 ? Number(s.End) : Date.now();
    if (end > sinceMs) {
      const overlapStart = Math.max(start, sinceMs);
      total += Math.max(0, end - overlapStart);
    }
  });
  return total;
}

function fmtDur(ms, short = true) {
  if (!ms || ms < 1000) return short ? "0 sn" : "0 saniye";
  const d = moment.duration(ms);
  const days = Math.floor(d.asDays());
  const h = d.hours();
  const m = d.minutes();
  const s = d.seconds();
  if (days > 0) return `${days}g ${h}s ${m}dk`;
  if (h > 0) return `${h}s ${m}dk`;
  if (m > 0) return `${m}dk ${s}sn`;
  return `${s} sn`;
}

function fmtRank(n) {
  if (n == null || n < 1) return "—";
  return `${n}. sırada`;
}

/**
 * Son N gün için ses/mesaj sıralaması (sunucu içi, üyeler filtreli)
 */
async function computeRanks(guild, userId, currentDay, daysLimit) {
  const since = Date.now() - daysLimit * 24 * 60 * 60 * 1000;
  const statsData = await Stats.find({ guildID: guild.id }).lean().limit(8000);

  const voiceRows = statsData
    .map((u) => ({
      id: u.userID,
      t: sumMapDays(u.allVoice, currentDay, daysLimit),
    }))
    .filter((x) => x.t > 0 && guild.members.cache.has(x.id))
    .sort((a, b) => b.t - a.t);

  const msgRows = statsData
    .map((u) => ({
      id: u.userID,
      t: sumMapDays(u.allMessage, currentDay, daysLimit),
    }))
    .filter((x) => x.t > 0 && guild.members.cache.has(x.id))
    .sort((a, b) => b.t - a.t);

  const vi = voiceRows.findIndex((x) => x.id === userId);
  const mi = msgRows.findIndex((x) => x.id === userId);
  const rankVoice = vi >= 0 ? vi + 1 : null;
  const rankMsg = mi >= 0 ? mi + 1 : null;

  const usersData = await Users.find({ Streaming: { $exists: true, $ne: [] } }).lean().limit(8000);
  const streamRows = usersData
    .map((u) => ({
      id: u._id,
      t: sumStreaming(u.Streaming, since),
    }))
    .filter((x) => x.t > 0 && guild.members.cache.has(x.id))
    .sort((a, b) => b.t - a.t);
  const si = streamRows.findIndex((x) => x.id === userId);
  const rankStream = si >= 0 ? si + 1 : null;

  const camData = await Camera.find({ sessions: { $exists: true, $ne: [] } }).lean().limit(8000);
  const camRows = camData
    .map((u) => ({
      id: u.userID,
      t: sumCameraSessions(u.sessions, since),
    }))
    .filter((x) => x.t > 0 && guild.members.cache.has(x.id))
    .sort((a, b) => b.t - a.t);
  const ci = camRows.findIndex((x) => x.id === userId);
  const rankCam = ci >= 0 ? ci + 1 : null;

  return { rankVoice, rankMsg, rankStream, rankCam };
}

function drawGlassPanel(ctx, x, y, w, h, r, tint) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, "rgba(255,255,255,0.09)");
  g.addColorStop(0.5, "rgba(255,255,255,0.03)");
  g.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.beginPath();
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();
  if (tint) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    drawRoundRect(ctx, x + 3, y + 10, 3, h - 20, 2);
    ctx.fill();
  }
}

function drawDataRow(ctx, x, y, w, h, label, value, valueColor, accentBar) {
  const r = Math.min(14, Math.max(8, Math.floor(h / 4)));
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, "rgba(255,255,255,0.07)");
  g.addColorStop(1, "rgba(15, 23, 42, 0.35)");
  ctx.beginPath();
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.stroke();
  const barPad = Math.max(6, Math.floor(h * 0.14));
  if (accentBar) {
    ctx.beginPath();
    ctx.fillStyle = accentBar;
    drawRoundRect(ctx, x + 4, y + barPad, 3, h - barPad * 2, 2);
    ctx.fill();
  }
  const labelPx = Math.min(14, Math.max(10, Math.floor(h * 0.28)));
  const valuePx = Math.min(16, Math.max(11, Math.floor(h * 0.32)));
  const mid = y + h / 2;
  ctx.fillStyle = "rgba(148, 163, 184, 0.98)";
  ctx.font = `${labelPx}px StatBold, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(label, x + (accentBar ? 18 : 14), mid + labelPx * 0.32);
  ctx.fillStyle = valueColor || "#f1f5f9";
  ctx.font = `bold ${valuePx}px StatBold, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(String(value), x + w - 12, mid + valuePx * 0.32);
  ctx.textAlign = "left";
}

function drawSubtleGrid(ctx, W, H) {
  ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
  ctx.lineWidth = 1;
  const step = 48;
  for (let x = 0; x <= W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
}

function drawNoiseTexture(ctx, W, H) {
  ctx.fillStyle = "rgba(255,255,255,0.012)";
  for (let i = 0; i < 280; i++) {
    const px = ((i * 131) ^ (i * 17)) % W;
    const py = ((i * 97) ^ (i * 23)) % H;
    ctx.fillRect(px, py, 1, 1);
  }
}

function paintStatBackdrop(ctx, W, H) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#030712");
  bg.addColorStop(0.4, "#0a0f1a");
  bg.addColorStop(1, "#020617");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const orb1 = ctx.createRadialGradient(W * 0.12, H * 0.08, 0, W * 0.12, H * 0.08, 520);
  orb1.addColorStop(0, "rgba(79, 70, 229, 0.35)");
  orb1.addColorStop(0.55, "rgba(79, 70, 229, 0.08)");
  orb1.addColorStop(1, "transparent");
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, W, H * 0.65);

  const orb2 = ctx.createRadialGradient(W * 0.88, H * 0.92, 0, W * 0.88, H * 0.92, 480);
  orb2.addColorStop(0, "rgba(217, 70, 239, 0.18)");
  orb2.addColorStop(1, "transparent");
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, W, H);

  const orb3 = ctx.createRadialGradient(W * 0.55, H * 0.35, 0, W * 0.55, H * 0.35, 380);
  orb3.addColorStop(0, "rgba(14, 165, 233, 0.1)");
  orb3.addColorStop(1, "transparent");
  ctx.fillStyle = orb3;
  ctx.fillRect(0, 0, W, H);

  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.85);
  vignette.addColorStop(0, "transparent");
  vignette.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  drawSubtleGrid(ctx, W, H);
  drawNoiseTexture(ctx, W, H);
}

async function drawUserStatCanvas({
  guild,
  member,
  displayName,
  snapshot,
  ranks,
  topTextCh,
  topVoiceCh,
  friendMsgName,
  friendVoiceName,
}) {
  const W = 1240;
  const H = 780;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  paintStatBackdrop(ctx, W, H);

  let avImg = null;
  try {
    const url = member.displayAvatarURL({ extension: "png", size: 256, forceStatic: true });
    avImg = await loadImage(url);
  } catch (_) {
    try {
      avImg = await loadImage("https://cdn.discordapp.com/embed/avatars/0.png");
    } catch (_) {}
  }

  const pad = 22;
  const footerReserve = 30;
  const colGap = 14;
  const blockGap = 12;
  const headerY = pad;
  const avR = 54;
  const headerTextDepth = 92;
  const headerBlockBottom = headerY + Math.max(2 * avR + 6, headerTextDepth);
  const cardY = headerBlockBottom + blockGap;
  const usableBottom = H - footerReserve;
  const availPair = usableBottom - cardY - blockGap;
  const mainH = Math.floor(availPair * 0.575);
  const bottomH = availPair - mainH;
  const colW = (W - pad * 2 - colGap * 2) / 3;
  const colTitleH = 38;
  const rowGap = Math.max(7, Math.min(12, Math.floor(mainH / 28)));
  const innerRowsH = mainH - colTitleH - 12;
  const rowH = Math.max(36, Math.floor((innerRowsH - rowGap * 3) / 4));
  const bottomY = cardY + mainH + blockGap;
  const halfW = (W - pad * 2 - colGap) / 2;
  const rCard = Math.min(22, Math.floor(Math.min(mainH, bottomH) / 12));

  if (avImg) {
    ctx.save();
    ctx.shadowColor = "rgba(129, 140, 248, 0.55)";
    ctx.shadowBlur = 28;
    ctx.beginPath();
    ctx.arc(pad + avR, headerY + avR, avR + 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(99, 102, 241, 0.25)";
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pad + avR, headerY + avR, avR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avImg, pad, headerY, avR * 2, avR * 2);
    ctx.restore();

    const ringG = ctx.createLinearGradient(pad, headerY, pad + avR * 2, headerY + avR * 2);
    ringG.addColorStop(0, "#a5b4fc");
    ringG.addColorStop(0.5, "#6366f1");
    ringG.addColorStop(1, "#c084fc");
    ctx.strokeStyle = ringG;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pad + avR, headerY + avR, avR + 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  const titleX = pad + avR * 2 + 26;
  ctx.fillStyle = "#64748b";
  ctx.font = "10px StatBold, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("İSTATİSTİK KARTI", titleX, headerY + 16);

  ctx.fillStyle = "#f1f5f9";
  ctx.font = "bold 32px StatBold, sans-serif";
  ctx.fillText(displayName.slice(0, 26), titleX, headerY + 52);

  ctx.fillStyle = "rgba(148, 163, 184, 0.92)";
  ctx.font = "13px StatBold, sans-serif";
  ctx.fillText(`@${member.user.username}`, titleX, headerY + 76);

  const underlineEnd = W - pad - 8;
  const titleUnderline = ctx.createLinearGradient(titleX, 0, underlineEnd, 0);
  titleUnderline.addColorStop(0, "rgba(99, 102, 241, 0.9)");
  titleUnderline.addColorStop(0.55, "rgba(99, 102, 241, 0.25)");
  titleUnderline.addColorStop(1, "transparent");
  ctx.strokeStyle = titleUnderline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(titleX, headerY + 86);
  ctx.lineTo(underlineEnd, headerY + 86);
  ctx.stroke();

  const cols = [
    { title: "SIRALAMA", num: "01", tint: "rgba(251, 191, 36, 0.95)", accent: "#fbbf24" },
    { title: "MESAJ", num: "02", tint: "rgba(52, 211, 153, 0.9)", accent: "#34d399" },
    { title: "SES", num: "03", tint: "rgba(56, 189, 248, 0.9)", accent: "#38bdf8" },
  ];

  cols.forEach((c, idx) => {
    const x = pad + idx * (colW + colGap);
    drawGlassPanel(ctx, x, cardY, colW, mainH, rCard, c.tint);
    ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
    ctx.font = "bold 10px StatBold, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(c.num, x + 18, cardY + 24);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px StatBold, sans-serif";
    ctx.fillText(c.title, x + 42, cardY + 24);
    const lineG = ctx.createLinearGradient(x + 18, 0, x + Math.min(160, colW * 0.45), 0);
    lineG.addColorStop(0, c.accent);
    lineG.addColorStop(1, "transparent");
    ctx.strokeStyle = lineG;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 18, cardY + 34);
    ctx.lineTo(x + Math.min(150, colW * 0.42), cardY + 34);
    ctx.stroke();
  });

  const rowsRank = [
    ["SES", fmtRank(ranks.rankVoice), "#fb923c"],
    ["MESAJ", fmtRank(ranks.rankMsg), "#fbbf24"],
    ["YAYIN", fmtRank(ranks.rankStream), "#60a5fa"],
    ["KAMERA", fmtRank(ranks.rankCam), "#a78bfa"],
  ];
  const row0 = cardY + 46;
  const cellInset = 16;
  const cellW = colW - cellInset * 2;
  rowsRank.forEach(([label, val, col], i) => {
    const ry = row0 + i * (rowH + rowGap);
    drawDataRow(ctx, pad + cellInset, ry, cellW, rowH, label, val, col, col);
  });

  const msgRows = [
    ["TOPLAM", `${snapshot.toplamMesaj} mesaj`, "#6ee7b7"],
    ["BUGÜN", `${snapshot.gunlukMesaj} mesaj`, "#a7f3d0"],
    ["BU HAFTA", `${snapshot.haftaMesaj} mesaj`, "#6ee7b7"],
    ["BU AY", `${snapshot.ayMesaj} mesaj`, "#34d399"],
  ];
  msgRows.forEach(([label, val, col], i) => {
    const ry = row0 + i * (rowH + rowGap);
    const x0 = pad + colW + colGap;
    drawDataRow(ctx, x0 + cellInset, ry, cellW, rowH, label, val, col, "rgba(52, 211, 153, 0.75)");
  });

  const sesRows = [
    ["TOPLAM", fmtDur(snapshot.toplamSes), "#7dd3fc"],
    ["BUGÜN", fmtDur(snapshot.gunlukSes), "#bae6fd"],
    ["BU HAFTA", fmtDur(snapshot.haftaSes), "#7dd3fc"],
    ["BU AY", fmtDur(snapshot.aySes), "#38bdf8"],
  ];
  sesRows.forEach(([label, val, col], i) => {
    const ry = row0 + i * (rowH + rowGap);
    const x0 = pad + (colW + colGap) * 2;
    drawDataRow(ctx, x0 + cellInset, ry, cellW, rowH, label, val, col, "rgba(56, 189, 248, 0.75)");
  });

  const bh = bottomH;
  const by0 = bottomY;
  const bTitle = Math.min(13, Math.max(11, Math.floor(bh * 0.048)));
  const bSub = Math.min(13, Math.max(11, Math.floor(bh * 0.045)));
  const bName = Math.min(18, Math.max(14, Math.floor(bh * 0.078)));

  drawGlassPanel(ctx, pad, bottomY, halfW, bottomH, rCard, "rgba(148, 163, 184, 0.5)");
  drawGlassPanel(ctx, pad + halfW + colGap, bottomY, halfW, bottomH, rCard, "rgba(244, 114, 182, 0.45)");

  ctx.fillStyle = "#e2e8f0";
  ctx.font = `bold ${bTitle}px StatBold, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("EN AKTİF KANALLAR", pad + 18, by0 + 24);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad + 18, by0 + 34);
  ctx.lineTo(pad + Math.min(200, halfW * 0.55), by0 + 34);
  ctx.stroke();

  ctx.fillStyle = "#e2e8f0";
  ctx.font = `bold ${bTitle}px StatBold, sans-serif`;
  ctx.fillText("ARKADAŞ", pad + halfW + colGap + 18, by0 + 24);
  ctx.strokeStyle = "#f472b6";
  ctx.beginPath();
  ctx.moveTo(pad + halfW + colGap + 18, by0 + 34);
  ctx.lineTo(pad + halfW + colGap + 110, by0 + 34);
  ctx.stroke();

  const truncate = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s || "—");
  const chLim = Math.floor((halfW - 40) / 9);

  ctx.fillStyle = "#f1f5f9";
  ctx.font = `bold ${bName}px StatBold, sans-serif`;
  ctx.fillText(truncate(topTextCh.name, chLim), pad + 18, by0 + bh * 0.28);
  ctx.fillStyle = "#94a3b8";
  ctx.font = `${bSub}px StatBold, sans-serif`;
  ctx.fillText(`${topTextCh.count} mesaj`, pad + 18, by0 + bh * 0.38);

  ctx.fillStyle = "#f1f5f9";
  ctx.font = `bold ${bName}px StatBold, sans-serif`;
  ctx.fillText(truncate(topVoiceCh.name, chLim), pad + 18, by0 + bh * 0.54);
  ctx.fillStyle = "#94a3b8";
  ctx.font = `${bSub}px StatBold, sans-serif`;
  ctx.fillText(fmtDur(topVoiceCh.ms, true), pad + 18, by0 + bh * 0.64);

  const fx = pad + halfW + colGap + 18;
  ctx.fillStyle = "#94a3b8";
  ctx.font = `${bSub}px StatBold, sans-serif`;
  ctx.fillText("MESAJ ARKADAŞI", fx, by0 + bh * 0.2);
  ctx.fillStyle = "#f8fafc";
  ctx.font = `bold ${bName}px StatBold, sans-serif`;
  ctx.fillText(truncate(friendMsgName, Math.min(32, chLim)), fx, by0 + bh * 0.32);

  ctx.fillStyle = "#94a3b8";
  ctx.font = `${bSub}px StatBold, sans-serif`;
  ctx.fillText("SES ARKADAŞI", fx, by0 + bh * 0.48);
  ctx.fillStyle = "#f8fafc";
  ctx.font = `bold ${bName}px StatBold, sans-serif`;
  ctx.fillText(truncate(friendVoiceName, Math.min(32, chLim)), fx, by0 + bh * 0.6);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
  ctx.font = "10px StatBold, sans-serif";
  const stamp = moment().format("DD.MM.YYYY HH:mm");
  ctx.fillText(`${guild.name}  ·  ${stamp}`, W - pad, H - 22);

  return canvas.toBuffer("image/png");
}

module.exports = { computeRanks, drawUserStatCanvas, sumMapDays, fmtDur };

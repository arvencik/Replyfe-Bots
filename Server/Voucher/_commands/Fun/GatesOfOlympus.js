const {
    AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, MessageFlags
} = require("discord.js");
const { replyCard, editCard, stripControls } = require('./Helpers/CV2Card');
const { createCanvas } = require('canvas');
const GIFEncoder = require('gifencoder');
const cmdLuck = require('../../../../Global/Databases/Schemas/Others/Users.Command.Luck');
const cmdBlock = require('../../../../Global/Databases/Schemas/Others/Users.Command.Blocks');
const BPUser = require('../../../../Global/Databases/Schemas/Plugins/BattlePass.Users');

const activeGoUsers = new Set();
const MULTI_SPIN_EMOJI = "restore"; // uygulama emojisi
const SPOIL_CHANCE = 0.6;

function spoilNearWinClusters(gridArr, syms, totalWeight, chance) {
    const idxByName = {};
    gridArr.forEach((s, idx) => {
        if (s && s.name !== "Scatter") {
            (idxByName[s.name] = idxByName[s.name] || []).push(idx);
        }
    });
    for (const name in idxByName) {
        const idxs = idxByName[name];
        if (idxs.length >= 8 && Math.random() < chance) {
            const pick = idxs[Math.floor(Math.random() * idxs.length)];
            let replacement;
            do {
                let r = Math.random() * totalWeight;
                let acc = 0;
                for (const sym of syms) {
                    acc += sym.weight;
                    if (r <= acc) { replacement = sym; break; }
                }
            } while (replacement.name === name || replacement.name === "Scatter");
            gridArr[pick] = replacement;
        }
    }
    return gridArr;
}

const GO_SYMS = [
    { name: "Crown", weight: 4, tier: { 8: 20, 10: 50, 12: 100 } },
    { name: "Artifact", weight: 8, tier: { 8: 5, 10: 20, 12: 50 } },
    { name: "Ring", weight: 12, tier: { 8: 4, 10: 10, 12: 30 } },
    { name: "Goblet", weight: 16, tier: { 8: 3, 10: 4, 12: 24 } },
    { name: "RedGem", weight: 22, tier: { 8: 2, 10: 3, 12: 20 } },
    { name: "PurpleGem", weight: 26, tier: { 8: 1.6, 10: 2.4, 12: 16 } },
    { name: "GoldGem", weight: 30, tier: { 8: 1.0, 10: 2.0, 12: 10 } },
    { name: "GreenGem", weight: 34, tier: { 8: 0.8, 10: 1.8, 12: 8 } },
    { name: "BlueGem", weight: 38, tier: { 8: 0.5, 10: 1.5, 12: 4 } },
    { name: "Scatter", weight: 0.6, tier: { 4: 6, 5: 10, 6: 200 } },
];

function drawBg(ctx, W, H) {
    // Sky: purple-magenta top → golden bottom
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.74);
    sky.addColorStop(0, "#7B2D8B");
    sky.addColorStop(0.18, "#A83090");
    sky.addColorStop(0.40, "#D06080");
    sky.addColorStop(0.62, "#E8A040");
    sky.addColorStop(1, "#F0D080");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H * 0.74);

    // Cloud helper
    const drawCloud = (cx, cy, r, alpha) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#FFF0DC";
        for (const [bx, by, bs] of [[0, 0, 1.0], [-r * .65, r * .25, .82], [r * .68, r * .22, .80], [-r * .30, r * .42, .68], [r * .32, r * .40, .65], [-r * 1.0, r * .42, .58], [r * 1.02, r * .40, .56]]) {
            ctx.beginPath(); ctx.arc(cx + bx, cy + by, r * bs, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.restore();
    };
    drawCloud(W * .10, H * .57, 52, .80); drawCloud(W * .06, H * .67, 44, .70); drawCloud(W * .20, H * .64, 38, .62);
    drawCloud(W * .90, H * .57, 52, .80); drawCloud(W * .94, H * .67, 44, .70); drawCloud(W * .80, H * .64, 38, .62);
    drawCloud(W * .28, H * .60, 42, .40); drawCloud(W * .72, H * .60, 42, .40); drawCloud(W * .50, H * .56, 34, .28);

    // Temple silhouette
    const tCX = W * .50, tBY = H * .64, tW = W * .42, tH = H * .36;
    ctx.fillStyle = "rgba(255,225,185,0.55)";
    ctx.fillRect(tCX - tW * .48, tBY - tH * .72, tW * .96, tH * .72);
    ctx.fillStyle = "rgba(255,215,175,0.60)";
    ctx.beginPath(); ctx.moveTo(tCX - tW * .54, tBY - tH * .72); ctx.lineTo(tCX, tBY - tH); ctx.lineTo(tCX + tW * .54, tBY - tH * .72); ctx.closePath(); ctx.fill();
    for (let si = 0; si < 3; si++) { ctx.fillStyle = `rgba(240,200,155,${.52 - si * .08})`; ctx.fillRect(tCX - tW * .50 - si * 10, tBY + si * 7, tW + si * 20, 8); }
    ctx.fillStyle = "rgba(255,230,195,0.50)";
    for (let ci = 0; ci < 6; ci++) { const cx2 = tCX - tW * .46 + (ci * tW * .185); ctx.fillRect(cx2 - 5, tBY - tH * .72, 10, tH * .72); }
    ctx.fillStyle = "rgba(250,220,180,0.40)";
    ctx.fillRect(tCX - 28, tBY - tH * 1.15, 56, tH * .46);
    ctx.fillRect(tCX - 58, tBY - tH * 1.02, 116, tH * .32);

    // Foreground columns with torches
    const drawCol = (cx, colH, flame) => {
        const cg = ctx.createLinearGradient(cx - 20, 0, cx + 20, 0);
        cg.addColorStop(0, "rgba(200,165,110,0.92)"); cg.addColorStop(.40, "rgba(252,228,178,0.96)"); cg.addColorStop(1, "rgba(190,148,90,0.90)");
        ctx.fillStyle = cg; ctx.fillRect(cx - 18, H * .74 - colH, 36, colH);
        ctx.strokeStyle = "rgba(180,140,80,0.38)"; ctx.lineWidth = 1.5;
        for (let fi = 1; fi < 5; fi++) { ctx.beginPath(); ctx.moveTo(cx - 15 + fi * 6, H * .74 - colH); ctx.lineTo(cx - 15 + fi * 6, H * .74); ctx.stroke(); }
        ctx.fillStyle = "rgba(230,190,120,0.95)"; ctx.fillRect(cx - 24, H * .74 - colH - 14, 48, 14);
        if (flame) {
            ctx.fillStyle = "rgba(130,85,8,0.95)";
            ctx.beginPath(); ctx.moveTo(cx - 10, H * .74 - colH - 14); ctx.lineTo(cx + 10, H * .74 - colH - 14); ctx.lineTo(cx + 7, H * .74 - colH - 32); ctx.lineTo(cx - 7, H * .74 - colH - 32); ctx.closePath(); ctx.fill();
            const flY = H * .74 - colH - 46;
            const fg = ctx.createRadialGradient(cx, flY, 2, cx, flY, 26);
            fg.addColorStop(0, "rgba(255,255,200,0.98)"); fg.addColorStop(.30, "rgba(255,160,20,0.85)"); fg.addColorStop(.70, "rgba(220,60,0,0.55)"); fg.addColorStop(1, "rgba(180,30,0,0)");
            ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(cx, flY, 14, 22, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,180,40,0.10)"; ctx.beginPath(); ctx.arc(cx, flY, 40, 0, Math.PI * 2); ctx.fill();
        }
    };
    drawCol(W * .06, H * .44, true); drawCol(W * .94, H * .44, true);
    drawCol(W * .16, H * .34, true); drawCol(W * .84, H * .34, true);
    drawCol(W * .24, H * .25, false); drawCol(W * .76, H * .25, false);

    // Golden floor
    const floorY = H * 0.74;
    const fg = ctx.createLinearGradient(0, floorY, 0, H);
    fg.addColorStop(0, "#C48818"); fg.addColorStop(.25, "#E8C040"); fg.addColorStop(.65, "#C08018"); fg.addColorStop(1, "#804808");
    ctx.fillStyle = fg; ctx.fillRect(0, floorY, W, H - floorY);
    ctx.strokeStyle = "rgba(255,240,140,0.20)"; ctx.lineWidth = 1.5;
    for (let li = 0; li <= 8; li++) { ctx.beginPath(); ctx.moveTo(W * li / 8, H); ctx.lineTo(W / 2, floorY); ctx.stroke(); }
    ctx.strokeStyle = "rgba(180,120,18,0.28)"; ctx.lineWidth = 1;
    for (let hi = 1; hi < 5; hi++) { const hy = floorY + (H - floorY) * (hi / 5); ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(W, hy); ctx.stroke(); }
    ctx.strokeStyle = "rgba(255,220,100,0.24)"; ctx.lineWidth = 2.5;
    const eX = W / 2, eY = floorY + (H - floorY) * .55;
    ctx.beginPath(); ctx.arc(eX, eY, (H - floorY) * .38, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(eX, eY, (H - floorY) * .18, 0, Math.PI * 2); ctx.stroke();
}

function drawGOSymbol(ctx, symName, cx, cy, size) {
    const r = size * 0.44;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // --- COIN BACKGROUND (dark circle + thick gold rim) ---
    const coin = (c1, c2) => {
        // outer amber glow
        const og = ctx.createRadialGradient(0, 0, r * .55, 0, 0, r * 1.05);
        og.addColorStop(0, "rgba(212,172,13,0.38)"); og.addColorStop(1, "rgba(212,172,13,0)");
        ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2); ctx.fill();
        // coin body
        const bg = ctx.createRadialGradient(-r * .22, -r * .22, r * .04, 0, 0, r * .82);
        bg.addColorStop(0, c1); bg.addColorStop(1, c2);
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, r * .84, 0, Math.PI * 2); ctx.fill();
        // thick gold rim
        ctx.strokeStyle = "#D4AC0D"; ctx.lineWidth = size * .068;
        ctx.beginPath(); ctx.arc(0, 0, r * .84, 0, Math.PI * 2); ctx.stroke();
        // bright highlight arc on rim
        ctx.strokeStyle = "rgba(255,240,130,0.60)"; ctx.lineWidth = size * .020;
        ctx.beginPath(); ctx.arc(0, 0, r * .84, Math.PI * 1.20, Math.PI * 2.10); ctx.stroke();
    };

    // --- GEM SHAPE (filled polygon + gold border + facets) ---
    const gem = (pts, topC, botC, hlC) => {
        const minY = Math.min(...pts.map(p => p[1])), maxY = Math.max(...pts.map(p => p[1]));
        const cx2 = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cy2 = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        // drop shadow
        ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = size * .14;
        ctx.shadowOffsetX = size * .025; ctx.shadowOffsetY = size * .030;
        // base fill
        const g = ctx.createLinearGradient(0, minY, 0, maxY);
        g.addColorStop(0, topC); g.addColorStop(1, botC);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath(); ctx.fill();
        ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        // gold border
        ctx.strokeStyle = "#D4AC0D"; ctx.lineWidth = size * .076;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath(); ctx.stroke();
        // inner facet lines
        ctx.strokeStyle = hlC; ctx.lineWidth = size * .015;
        // line from each vertex toward center
        for (const p of pts) {
            ctx.beginPath(); ctx.moveTo(p[0] * .96, p[1] * .96); ctx.lineTo(cx2 + (p[0] - cx2) * .38, cy2 + (p[1] - cy2) * .38); ctx.stroke();
        }
        // top facet fill (light triangle upper portion)
        const half = pts.slice(0, Math.floor(pts.length / 2) + 1);
        ctx.fillStyle = hlC; ctx.globalAlpha = 0.26;
        ctx.beginPath(); ctx.moveTo(cx2, cy2);
        for (const p of half) ctx.lineTo(p[0] * .58 + cx2 * .42, p[1] * .58 + cy2 * .42);
        ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    };

    // --- PLACEHOLDER for old gemShape (unused now) ---
    const gemShape = (pts, grd, lw) => {
        ctx.fillStyle = grd;
        ctx.strokeStyle = "#D4AC0D";
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    };

    // --- COIN BG (legacy alias) ---
    const coinBg = (c1, c2) => coin(c1, c2);

    switch (symName) {

        // ──────────────────────────────
        // BLUE DIAMOND  (sapphire rhombus)
        // ──────────────────────────────
        case "BlueGem": {
            const d = r * 1.08, dw = r * 0.76;
            gem([[0, -d], [dw, 0], [0, d], [-dw, 0]], "#C0EEFF", "#0438B8", "rgba(200,238,255,0.85)");
            // horizontal middle split line
            ctx.strokeStyle = "rgba(160,220,255,0.45)"; ctx.lineWidth = size * .014;
            ctx.beginPath(); ctx.moveTo(-dw * .96, 0); ctx.lineTo(dw * .96, 0); ctx.stroke();
            // bright top-left glint
            ctx.fillStyle = "rgba(255,255,255,0.85)";
            ctx.beginPath(); ctx.ellipse(-dw * .16, -d * .54, dw * .12, d * .13, -0.42, 0, Math.PI * 2); ctx.fill();
            // tiny corner glint
            ctx.fillStyle = "rgba(255,255,255,0.45)";
            ctx.beginPath(); ctx.arc(dw * .58, -d * .08, r * .04, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // GREEN TRIANGLE  (emerald, ↑)
        // ──────────────────────────────
        case "GreenGem": {
            const th = r * 1.10, tw = r * 1.02;
            gem([[0, -th], [tw, th * .64], [-tw, th * .64]], "#B8FF88", "#087018", "rgba(180,255,130,0.85)");
            // inner divider lines
            ctx.strokeStyle = "rgba(140,255,120,0.42)"; ctx.lineWidth = size * .014;
            ctx.beginPath(); ctx.moveTo(-tw * .50, th * .28); ctx.lineTo(0, -th * .66); ctx.lineTo(tw * .50, th * .28); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-tw * .62, th * .38); ctx.lineTo(tw * .62, th * .38); ctx.stroke();
            // glint
            ctx.fillStyle = "rgba(255,255,255,0.82)";
            ctx.beginPath(); ctx.ellipse(-tw * .12, -th * .50, tw * .16, th * .12, -0.48, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // PURPLE TRIANGLE  (amethyst, ↓)
        // ──────────────────────────────
        case "PurpleGem": {
            const th = r * 1.10, tw = r * 1.02;
            gem([[0, th], [-tw, -th * .64], [tw, -th * .64]], "#D888FF", "#380870", "rgba(210,150,255,0.85)");
            ctx.strokeStyle = "rgba(195,130,255,0.42)"; ctx.lineWidth = size * .014;
            ctx.beginPath(); ctx.moveTo(-tw * .50, -th * .28); ctx.lineTo(0, th * .66); ctx.lineTo(tw * .50, -th * .28); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-tw * .62, -th * .38); ctx.lineTo(tw * .62, -th * .38); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.80)";
            ctx.beginPath(); ctx.ellipse(-tw * .28, -th * .56, tw * .16, th * .10, -0.40, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // RED PENTAGON  (ruby shield)
        // ──────────────────────────────
        case "RedGem": {
            const pg = r * 1.04;
            const pts = Array.from({ length: 5 }, (_, i) => { const a = (i * 2 * Math.PI / 5) - Math.PI / 2; return [Math.cos(a) * pg, Math.sin(a) * pg]; });
            gem(pts, "#FF9898", "#6A0008", "rgba(255,180,160,0.85)");
            // inner star lines
            ctx.strokeStyle = "rgba(255,155,140,0.42)"; ctx.lineWidth = size * .013;
            const inner5 = pts.map(p => [p[0] * .46, p[1] * .46]);
            ctx.beginPath(); ctx.moveTo(inner5[0][0], inner5[0][1]);
            for (let i = 1; i < 5; i++) ctx.lineTo(inner5[i][0], inner5[i][1]);
            ctx.closePath(); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.80)";
            ctx.beginPath(); ctx.ellipse(pts[0][0] * .28, pts[0][1] * .28 - pg * .08, pg * .20, pg * .12, -0.30, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // GOLD DIAMOND  (topaz rhombus)
        // ──────────────────────────────
        case "GoldGem": {
            const d = r * 1.08, dw = r * 0.76;
            gem([[0, -d], [dw, 0], [0, d], [-dw, 0]], "#FFFBD8", "#A05008", "rgba(255,245,180,0.85)");
            ctx.strokeStyle = "rgba(255,238,150,0.45)"; ctx.lineWidth = size * .014;
            ctx.beginPath(); ctx.moveTo(-dw * .96, 0); ctx.lineTo(dw * .96, 0); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.88)";
            ctx.beginPath(); ctx.ellipse(-dw * .16, -d * .54, dw * .12, d * .13, -0.42, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.44)";
            ctx.beginPath(); ctx.arc(dw * .58, -d * .08, r * .04, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // RING  (purple coin + gold bracelet + pink gem)
        // ──────────────────────────────
        case "Ring": {
            coin("#3C0E68", "#0A0018");
            // thick gold bracelet ring
            ctx.strokeStyle = "#B08808"; ctx.lineWidth = size * .118;
            ctx.beginPath(); ctx.arc(0, r * .10, r * .46, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = "#F0D050"; ctx.lineWidth = size * .046;
            ctx.beginPath(); ctx.arc(0, r * .10, r * .46, 0, Math.PI * 2); ctx.stroke();
            // bright highlight band on ring top
            ctx.strokeStyle = "rgba(255,248,160,0.60)"; ctx.lineWidth = size * .018;
            ctx.beginPath(); ctx.arc(0, r * .10, r * .46, Math.PI * 1.25, Math.PI * 2.0); ctx.stroke();
            // pink gem on top of ring
            const grd = ctx.createRadialGradient(-r * .06, -r * .48, r * .02, 0, -r * .44, r * .22);
            grd.addColorStop(0, "#FFB0F2"); grd.addColorStop(.52, "#D020A8"); grd.addColorStop(1, "#58084A");
            ctx.fillStyle = grd; ctx.strokeStyle = "#D4AC0D"; ctx.lineWidth = size * .036;
            ctx.beginPath();
            ctx.moveTo(0, -r * .72); ctx.lineTo(r * .22, -r * .32); ctx.lineTo(r * .16, -r * .10);
            ctx.lineTo(0, -r * .04); ctx.lineTo(-r * .16, -r * .10); ctx.lineTo(-r * .22, -r * .32);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "rgba(255,218,255,0.55)";
            ctx.beginPath(); ctx.ellipse(-r * .08, -r * .56, r * .07, r * .11, -0.28, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // ARTIFACT  (Eye of Zeus coin)
        // ──────────────────────────────
        case "Artifact": {
            coin("#182050", "#030810");
            // decorative inner circle
            ctx.strokeStyle = "rgba(212,172,13,0.56)"; ctx.lineWidth = size * .016;
            ctx.beginPath(); ctx.arc(0, 0, r * .66, 0, Math.PI * 2); ctx.stroke();
            // 8 short tick marks
            ctx.strokeStyle = "rgba(212,172,13,0.40)"; ctx.lineWidth = size * .011;
            for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI * 2 / 8);
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * r * .70, Math.sin(a) * r * .70);
                ctx.lineTo(Math.cos(a) * r * .80, Math.sin(a) * r * .80);
                ctx.stroke();
            }
            // almond eye outline
            ctx.strokeStyle = "#D4AC0D"; ctx.lineWidth = size * .044;
            ctx.beginPath();
            ctx.moveTo(-r * .60, 0);
            ctx.bezierCurveTo(-r * .60, -r * .38, r * .60, -r * .38, r * .60, 0);
            ctx.bezierCurveTo(r * .60, r * .38, -r * .60, r * .38, -r * .60, 0);
            ctx.closePath(); ctx.stroke();
            // iris
            const iris2 = ctx.createRadialGradient(0, 0, r * .02, 0, 0, r * .30);
            iris2.addColorStop(0, "#68CCFF"); iris2.addColorStop(.50, "#0072E0"); iris2.addColorStop(1, "#001A90");
            ctx.fillStyle = iris2; ctx.beginPath(); ctx.arc(0, 0, r * .30, 0, Math.PI * 2); ctx.fill();
            // pupil
            ctx.fillStyle = "#00081A"; ctx.beginPath(); ctx.arc(0, 0, r * .13, 0, Math.PI * 2); ctx.fill();
            // main glint + small glint
            ctx.fillStyle = "rgba(255,255,255,0.88)"; ctx.beginPath(); ctx.arc(-r * .10, -r * .10, r * .076, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.40)"; ctx.beginPath(); ctx.arc(r * .08, r * .08, r * .036, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // GOBLET  (teal chalice on dark coin)
        // ──────────────────────────────
        case "Goblet": {
            coin("#0C4040", "#021010");
            const gw = r * .55, gh = r * .82;
            const gobG = ctx.createLinearGradient(-gw, 0, gw, 0);
            gobG.addColorStop(0, "#0A5050"); gobG.addColorStop(.32, "#28D0B0"); gobG.addColorStop(.68, "#18B090"); gobG.addColorStop(1, "#084848");
            ctx.fillStyle = gobG; ctx.strokeStyle = "#D4AC0D"; ctx.lineWidth = size * .052;
            ctx.beginPath();
            ctx.moveTo(-gw, -gh * .52);
            ctx.bezierCurveTo(-gw * 1.12, -gh * .14, -gw * .44, gh * .08, -gw * .12, gh * .34);
            ctx.lineTo(-gw * .26, gh * .50); ctx.lineTo(gw * .26, gh * .50);
            ctx.lineTo(gw * .12, gh * .34);
            ctx.bezierCurveTo(gw * .44, gh * .08, gw * 1.12, -gh * .14, gw, -gh * .52);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            // rim top
            ctx.fillStyle = "#D4AC0D"; ctx.fillRect(-gw * 1.06, -gh * .58, gw * 2.12, gh * .09);
            // base
            ctx.fillRect(-gw * .54, gh * .50, gw * 1.08, gh * .10);
            // stem
            ctx.fillStyle = "rgba(212,172,13,0.88)"; ctx.fillRect(-gw * .09, gh * .36, gw * .18, gh * .15);
            // liquid shimmer
            ctx.fillStyle = "rgba(160,255,220,0.24)";
            ctx.beginPath(); ctx.ellipse(0, -gh * .12, gw * .56, gh * .24, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.20)";
            ctx.beginPath(); ctx.ellipse(-gw * .20, -gh * .22, gw * .12, gh * .24, -0.2, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // CROWN  (crimson crown on dark coin)
        // ──────────────────────────────
        case "Crown": {
            coin("#580808", "#180002");
            const cw = r * .74, ch = r * .64;
            const crG = ctx.createLinearGradient(0, -ch, 0, ch * .35);
            crG.addColorStop(0, "#FF8848"); crG.addColorStop(.38, "#CC1808"); crG.addColorStop(1, "#600006");
            ctx.fillStyle = crG; ctx.strokeStyle = "#D4AC0D"; ctx.lineWidth = size * .056;
            ctx.beginPath();
            ctx.moveTo(-cw, ch * .32); ctx.lineTo(-cw, -ch * .10);
            ctx.lineTo(-cw * .60, -ch * .78); ctx.lineTo(-cw * .18, -ch * .12);
            ctx.lineTo(0, -ch);
            ctx.lineTo(cw * .18, -ch * .12); ctx.lineTo(cw * .60, -ch * .78);
            ctx.lineTo(cw, -ch * .10); ctx.lineTo(cw, ch * .32);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            // base band
            ctx.fillStyle = "#D4AC0D"; ctx.fillRect(-cw * 1.02, ch * .22, cw * 2.04, ch * .20);
            // tip gems
            for (const [gx, gy, gc] of [[0, -ch, "#FFE040"], [-cw * .60, -ch * .78, "#FF3838"], [cw * .60, -ch * .78, "#FF3838"]]) {
                ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(gx, gy, r * .092, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = "#D4AC0D"; ctx.lineWidth = size * .018; ctx.stroke();
            }
            // inner crown highlight
            ctx.fillStyle = "rgba(255,200,160,0.18)";
            ctx.beginPath(); ctx.ellipse(-cw * .20, -ch * .28, cw * .26, ch * .40, -0.2, 0, Math.PI * 2); ctx.fill();
            break;
        }

        // ──────────────────────────────
        // SCATTER  (Zeus gold coin)
        // ──────────────────────────────
        case "Scatter": {
            // outer amber aura
            const aura = ctx.createRadialGradient(0, 0, r * .50, 0, 0, r * 1.08);
            aura.addColorStop(0, "rgba(255,200,0,0.44)"); aura.addColorStop(1, "rgba(180,100,0,0)");
            ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2); ctx.fill();
            // coin
            const scG = ctx.createRadialGradient(-r * .20, -r * .24, r * .04, 0, 0, r * .84);
            scG.addColorStop(0, "#FFFBE0"); scG.addColorStop(.42, "#D4AC0D"); scG.addColorStop(1, "#784212");
            ctx.fillStyle = scG; ctx.beginPath(); ctx.arc(0, 0, r * .84, 0, Math.PI * 2); ctx.fill();
            // thick gold rim
            ctx.strokeStyle = "#FFFDE7"; ctx.lineWidth = size * .068;
            ctx.beginPath(); ctx.arc(0, 0, r * .84, 0, Math.PI * 2); ctx.stroke();
            // inner gold ring
            ctx.strokeStyle = "rgba(120,60,0,0.45)"; ctx.lineWidth = size * .020;
            ctx.beginPath(); ctx.arc(0, 0, r * .70, 0, Math.PI * 2); ctx.stroke();
            // ZEUS text
            ctx.fillStyle = "#3A0A00";
            ctx.font = `bold ${Math.floor(size * .175)}px Arial`;
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText("ZEUS", 0, -r * .12);
            ctx.font = `bold ${Math.floor(size * .110)}px Arial`;
            ctx.fillText("SCATTER", 0, r * .44);
            ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
            // gold lightning bolt
            const bw = r * .20, bh = r * .32;
            ctx.fillStyle = "#8C5200";
            ctx.beginPath();
            ctx.moveTo(bw * .28, -bh * .50); ctx.lineTo(-bw * .48, bh * .08); ctx.lineTo(bw * .02, bh * .02);
            ctx.lineTo(-bw * .28, bh * .50); ctx.lineTo(bw * .48, -bh * .08); ctx.lineTo(-bw * .02, -bh * .02);
            ctx.closePath(); ctx.fill();
            break;
        }
    }
    ctx.restore();
}

function getSpinBetPackets(client, spins) {
    let currentEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    let emojiObj = currentEmoji ? { id: currentEmoji.id, name: currentEmoji.name } : { name: "⚡" };
    const maxValue = spins * 100;
    const multipliers = [0.10, 0.25, 0.50, 0.75, 1.0];
    return multipliers.map(ratio => {
        const bet = Math.floor(maxValue * ratio);
        return { label: `${bet.toLocaleString()} Coin Seç`, description: `Kasanızdan ${bet.toLocaleString()} coin eksilir.`, value: `${bet}`, emoji: emojiObj };
    });
}

function getLuckPackets(client) {
    let noLuckEmoji = client.emojiGöster(global.emojiler?.wortex_Iptal);
    let luckEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    let megaEmoji = client.emojiGöster(global.emojiler?.Görev?.golds) || luckEmoji;
    let noLuckObj = noLuckEmoji ? { id: noLuckEmoji.id } : { name: "❌" };
    let luckObj = luckEmoji ? { id: luckEmoji.id } : { name: "🍀" };
    let megaObj = megaEmoji ? { id: megaEmoji.id } : { name: "⭐" };
    return [
        { label: "Şans İstemiyorum", description: "Ekstra Maliyet Yok", value: "0:0", emoji: noLuckObj },
        { label: "%25 Ekstra Şans Satın Al", description: "Maliyet: 1,000,000 Coin", value: "0.25:1000000", emoji: luckObj },
        { label: "%35 Ekstra Şans Satın Al", description: "Maliyet: 2,500,000 Coin", value: "0.35:2500000", emoji: luckObj },
        { label: "%50 Ekstra Şans Satın Al", description: "Maliyet: 5,000,000 Coin", value: "0.50:5000000", emoji: luckObj },
        { label: "%100 MEGA Şans Satın Al", description: "Maliyet: 50,000,000 Coin", value: "1.00:50000000", emoji: megaObj }
    ];
}

function getSpeedPackets() {
    return [
        { label: "Orta Spin Hızı", description: "Standart Gates of Olympus Akışı", value: "2500", emoji: { name: "1️⃣" } },
        { label: "Hızlı Spin", description: "Akıcı ve seri dönüş", value: "1000", emoji: { name: "2️⃣" } },
        { label: "Turbo Spin", description: "Aşırı hızlı anında sonuç", value: "250", emoji: { name: "3️⃣" } }
    ];
}

function findRawValue(packet, customId) {
    const search = (comps) => {
        for (const c of comps) {
            if (c.custom_id === customId) return c.value || (c.values ? c.values[0] : null);
            if (c.components) { const f = search(c.components); if (f) return f; }
            if (c.component) { const f = search([c.component]); if (f) return f; }
        }
    };
    return search(packet.data?.components || []);
}

function buildGoControls(userId, client) {
    const goEmoji = client?.emojiGöster?.(global.emojiler?.GatesOfOlympus);
    const goEmojiObj = goEmoji ? { id: goEmoji.id } : { name: "⚡" };
    const singleRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`go_single_${userId}`)
            .setLabel("Hızlı Tekli Spin")
            .setEmoji(goEmojiObj)
            .setStyle(ButtonStyle.Secondary)
    );
    const packRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`go_pack_${userId}`)
            .setPlaceholder("Çoklu Spin Paketi Seç")
            .addOptions(
                { label: "10 Spin Oyna", description: "Oyun peş peşe 10 kere dönecektir.", value: "10", emoji: MULTI_SPIN_EMOJI },
                { label: "20 Spin Oyna", description: "Oyun peş peşe 20 kere dönecektir.", value: "20", emoji: MULTI_SPIN_EMOJI },
                { label: "30 Spin Oyna", description: "Oyun peş peşe 30 kere dönecektir.", value: "30", emoji: MULTI_SPIN_EMOJI },
                { label: "40 Spin Oyna", description: "Oyun peş peşe 40 kere dönecektir.", value: "40", emoji: MULTI_SPIN_EMOJI },
                { label: "50 Spin Oyna", description: "Oyun peş peşe 50 kere dönecektir.", value: "50", emoji: MULTI_SPIN_EMOJI },
                { label: "75 Spin Oyna", description: "Oyun peş peşe 75 kere dönecektir.", value: "75", emoji: MULTI_SPIN_EMOJI },
                { label: "100 Spin Oyna", description: "Oyun peş peşe 100 kere dönecektir.", value: "100", emoji: MULTI_SPIN_EMOJI }
            )
    );
    return [singleRow, packRow];
}

module.exports = {
    Isim: "gatesofolympus",
    Komut: ["dede", "gates", "olympus", "go"],
    Kullanim: "dede <bahis>",
    Aciklama: "Gates of Olympus slot oyunu. 8+ sembol kazandırır, 3+ Scatter 15 bedava spin verir!",
    Kategori: "eco",
    Extend: true,

    onRequest: async function (client, message, args) {
        let blockCheck = await cmdBlock.findById(message.author.id);
        if (blockCheck && blockCheck.lastData && blockCheck.lastData.type === "economy") {
            if (Date.now() < blockCheck.lastData.finish) {
                return message.reply({
                    content: `${message.guild.emojiGöster(global.emojiler?.wortex_Iptal || 'x')} Ekonomi oyunlarından yasaklısınız!\nKalan Süre: <t:${Math.floor(blockCheck.lastData.finish / 1000)}:R>\nSebep: \`${blockCheck.lastData.reason}\``
                });
            } else {
                await cmdBlock.findByIdAndDelete(message.author.id);
            }
        }

        let balance = await client.Economy.viewBalance(message.author.id, 1);
        let betInput = parseInt(args[0]);
        const ekonomiCarpan = (global.ayarlar && typeof global.ayarlar.ekonomiCarpan === "number") ? global.ayarlar.ekonomiCarpan : 100;
        const minSpinBet = Math.max(10, Math.floor(ekonomiCarpan * 0.1));
        const maxSpinBet = Math.max(minSpinBet, Math.floor(ekonomiCarpan * 50));

        if (isNaN(betInput) || betInput < minSpinBet || betInput > maxSpinBet) {
            return message.reply(`Lütfen geçerli bir bahis miktarı belirtin. Mevcut ekonomi çarpanı (**%${ekonomiCarpan}**) ile tekli bahis aralığı **${minSpinBet} - ${maxSpinBet.toLocaleString()}** olmalıdır.`)
                .then(s => setTimeout(() => s.delete().catch(() => { }), 6000));
        }

        if (balance < betInput) {
            return message.reply(`Yetersiz bakiye! Bakiyeniz: \`${balance.toLocaleString()}\``)
                .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        const serverName = global.ayarlar?.serverName || 'Coin';
        const goEmoji = client.emojiGöster(global.emojiler?.GatesOfOlympus);
        const goEmojiStr = goEmoji ? `<:${goEmoji.name}:${goEmoji.id}>` : '⚡';

        let initialMsg = await replyCard(message, {
            title: `${goEmojiStr} Gates of Olympus`,
            body: [
                `**Bahis:** \`${betInput.toLocaleString()}\` ${serverName}`,
                `**Bakiyeniz:** \`${balance.toLocaleString()}\` ${serverName}`,
                '',
                '**Oyun Kuralları:**',
                '- 8+ aynı sembol gelince kazanırsınız.',
                '- 3+ Scatter (Şimşek) gelirse 15 Bedava Spin başlar!',
                '- Zeus\'un çarpanları kazancınızı katlayabilir!'
            ],
            color: 0x6C3483,
            footer: 'Tekli spin için butona, çoklu spin için menüden paket seçin.',
            controls: buildGoControls(message.author.id, client)
        });

        const collector = initialMsg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            idle: 30000,
            time: 1800000
        });

        collector.on('collect', async interaction => {
            if (activeGoUsers.has(interaction.user.id)) {
                return interaction.reply({ content: "Şu anda bir spin işlemi devam ediyor, lütfen bekleyin.", flags: MessageFlags.Ephemeral }).catch(() => { });
            }

            if (interaction.customId.startsWith("go_pack_")) {
                const selectedSpins = parseInt(interaction.values[0]);
                const betOptionsList = getSpinBetPackets(interaction.client, selectedSpins);

                if (betOptionsList.length === 0) {
                    return interaction.reply({ content: `Şu anki ekonomi çarpanıyla geçerli çoklu spin paketi bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                await interaction.client.rest.post(`/interactions/${interaction.id}/${interaction.token}/callback`, {
                    body: {
                        type: 9,
                        data: {
                            title: `${selectedSpins} Spin İçin Seçenekler`,
                            custom_id: `go_spin_modal_${selectedSpins}`,
                            components: [
                                { type: 18, label: "Spin Başı Maliyet Seçimi", component: { type: 3, custom_id: "spin_bet", options: betOptionsList } },
                                { type: 18, label: "Şans Faktörü Seçimi", component: { type: 3, custom_id: "luck_pack", options: getLuckPackets(interaction.client) } },
                                { type: 18, label: "Oyun Hızı", component: { type: 3, custom_id: "spin_speed", options: getSpeedPackets() } }
                            ]
                        }
                    }
                }).catch(() => { });

                let modalRes;
                const promise = new Promise(resolve => { modalRes = resolve; });
                const raw = (p) => {
                    const uid = p.d?.member?.user?.id || p.d?.user?.id;
                    if (p.t === "INTERACTION_CREATE" && p.d.type === 5 && uid === interaction.user.id && p.d.data.custom_id === `go_spin_modal_${selectedSpins}`) {
                        modalRes(p.d);
                        client.off("raw", raw);
                    }
                };
                client.on("raw", raw);
                const timeout = setTimeout(() => { client.off("raw", raw); modalRes(null); }, 60000);
                const data = await promise;
                clearTimeout(timeout);
                if (!data) return;

                const spinBetRaw = findRawValue(data, "spin_bet");
                const luckPackRaw = findRawValue(data, "luck_pack") || "0:0";
                const spinSpeedRaw = findRawValue(data, "spin_speed") || "2500";

                if (!spinBetRaw) {
                    await client.rest.post(`/interactions/${data.id}/${data.token}/callback`, {
                        body: { type: 4, data: { content: `Geçersiz bir bütçe paketi seçtiniz.`, flags: 64 } }
                    }).catch(() => { });
                    return;
                }

                const spins = selectedSpins;
                const perSpinBet = parseInt(spinBetRaw);
                const [luckChanceStr, luckCostStr] = luckPackRaw.split(":");
                const luckChance = parseFloat(luckChanceStr);
                const luckCost = parseInt(luckCostStr);
                const spinSpeed = parseInt(spinSpeedRaw);
                const totalBudget = (perSpinBet * spins) + luckCost;
                const currentBalance = await client.Economy.viewBalance(interaction.user.id, 1);

                if (currentBalance < totalBudget) {
                    await client.rest.post(`/interactions/${data.id}/${data.token}/callback`, {
                        body: { type: 4, data: { content: `Toplam maliyet (\`${totalBudget.toLocaleString()}\`) için yetersiz bakiye!`, flags: 64 } }
                    }).catch(() => { });
                    return;
                }

                await client.rest.post(`/interactions/${data.id}/${data.token}/callback`, { body: { type: 6 } }).catch(() => { });

                collector.resetTimer({ idle: 86400000 });
                activeGoUsers.add(interaction.user.id);
                try {
                    if (luckCost > 0) await client.Economy.updateBalance(interaction.user.id, luckCost, "remove", 1, true);
                    await startGame(client, interaction, initialMsg, perSpinBet, spins, false, {
                        useUpfrontBudget: true, upfrontBudget: perSpinBet * spins,
                        boughtLuckChance: luckChance, luckCost, delayMS: spinSpeed
                    });
                } finally {
                    activeGoUsers.delete(interaction.user.id);
                    collector.resetTimer({ idle: 30000 });
                }
                return;
            }

            if (interaction.customId.startsWith("go_single_")) {
                activeGoUsers.add(interaction.user.id);
                await interaction.deferUpdate().catch(() => { });
                collector.resetTimer({ idle: 86400000 });
                try {
                    await startGame(client, interaction, initialMsg, betInput, 1, true);
                } finally {
                    activeGoUsers.delete(interaction.user.id);
                    collector.resetTimer({ idle: 30000 });
                }
            }
        });

        collector.on('end', () => {
            stripControls(initialMsg).catch(() => { });
        });
    }
};

async function startGame(client, interaction, gameMessage, bet, spins, showControls = false, options = {}) {
    const userId = interaction.user.id;
    const useUpfrontBudget = !!options.useUpfrontBudget;
    const upfrontBudget = Number.isFinite(options.upfrontBudget) ? Math.floor(options.upfrontBudget) : 0;
    const isMultiMode = spins > 1 || useUpfrontBudget;
    const goEmoji = client.emojiGöster(global.emojiler?.GatesOfOlympus);
    const goEmojiStr = goEmoji ? `<:${goEmoji.name}:${goEmoji.id}>` : '⚡';
    const paraEmoji = client.emojiGöster(global.emojiler?.Görev?.Para);
    const paraEmojiStr = paraEmoji ? (paraEmoji.animated ? `<a:${paraEmoji.name}:${paraEmoji.id}>` : `<:${paraEmoji.name}:${paraEmoji.id}>`) : '💰';

    const syms = GO_SYMS;
    const totalWeight = syms.reduce((acc, curr) => acc + curr.weight, 0);

    let freeSpins = 0;
    let currentSpin = 0;
    let totalWin = 0;
    let paidSpinCount = 0;
    let upfrontDeducted = false;
    const serverName = global.ayarlar?.serverName || 'Coin';

    while (currentSpin < spins || freeSpins > 0) {
        currentSpin++;
        const isFreeSpinRound = freeSpins > 0;
        if (isFreeSpinRound) {
            freeSpins--;
        } else {
            // Premium bedava spin kontrolü
            const bpUserDoc = await BPUser.findOne({ userID: userId, isPremium: true }).catch(() => null);
            if (bpUserDoc && (bpUserDoc.premiumFreespins || 0) > 0) {
                await BPUser.findOneAndUpdate({ userID: userId }, { $inc: { premiumFreespins: -1 } });
                // Bu spin bedava — para çekme
            } else {
                const currentBalance = await client.Economy.viewBalance(userId, 1);
                const costNow = useUpfrontBudget ? (upfrontDeducted ? 0 : upfrontBudget) : bet;
                if (currentBalance < costNow) {
                    await editCard(gameMessage, {
                        title: `${goEmojiStr} Gates of Olympus`, color: 0xFF6B6B,
                        body: `Spin durduruldu: Yetersiz bakiye!\nMevcut bakiye: \`${currentBalance.toLocaleString()}\` ${serverName}`,
                        controls: buildGoControls(userId, client)
                    });
                    return;
                }
                if (costNow > 0) await client.Economy.updateBalance(userId, costNow, "remove", 1, true);
                if (useUpfrontBudget) { upfrontDeducted = true; paidSpinCount = spins; }
                else { paidSpinCount++; }
            }
        }

        let grid = [];
        const isLucky = await cmdLuck.findById(userId).catch(() => null);
        const boughtLuckChance = options.boughtLuckChance || 0;
        const applyLuck = isLucky || (boughtLuckChance > 0 && Math.random() < boughtLuckChance);

        if (applyLuck) {
            let guaranteedZeus = Math.floor(Math.random() * 3) + 10;
            for (let i = 0; i < guaranteedZeus; i++) grid.push(syms[0]);
            let addScatters = (freeSpins === 0 && Math.random() < 0.25) ? 4 : Math.floor(Math.random() * 2);
            for (let i = 0; i < addScatters; i++) grid.push(syms[9]);
            let remaining = 30 - guaranteedZeus - addScatters;
            for (let i = 0; i < remaining; i++) {
                let r = Math.random() * totalWeight;
                let accum = 0;
                for (const sym of syms) {
                    accum += sym.weight;
                    if (r <= accum) { grid.push(sym.name === "Scatter" ? syms[1] : sym); break; }
                }
            }
            for (let i = grid.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [grid[i], grid[j]] = [grid[j], grid[i]];
            }
        } else {
            for (let i = 0; i < 30; i++) {
                let r = Math.random() * totalWeight;
                let accum = 0;
                for (const sym of syms) {
                    accum += sym.weight;
                    if (r <= accum) { grid.push(sym); break; }
                }
            }
        }

        grid = spoilNearWinClusters(grid, syms, totalWeight, SPOIL_CHANCE);

        // ---- Cascade loop ----
        const initialSpinGrid = [...grid];
        let spinWin = 0;
        let winners = [];
        let freeSpinTriggered = false;
        const cascadeStates = [];
        let cascadeGrid = [...grid];
        let firstCascade = true;

        for (let cascadeDepth = 0; cascadeDepth < 10; cascadeDepth++) {
            const cCounts = {};
            cascadeGrid.forEach(s => s && (cCounts[s.name] = (cCounts[s.name] || 0) + 1));

            const cascadeWinNames = new Set();
            let cascadeWin = 0;

            for (const name in cCounts) {
                const sym = syms.find(x => x.name === name);
                if (!sym || !sym.tier || name === "Scatter") continue;
                const count = cCounts[name];
                if (count < 8) continue;
                const tierMult = count >= 12 ? sym.tier[12] : count >= 10 ? sym.tier[10] : sym.tier[8];
                if (tierMult > 0) {
                    cascadeWin += bet * tierMult;
                    cascadeWinNames.add(name);
                    winners.push(`${name} x${count}`);
                }
            }

            if (firstCascade && (cCounts["Scatter"] || 0) >= 3) {
                const sc = cCounts["Scatter"];
                const scPay = sc >= 6 ? 200 : sc >= 5 ? 10 : sc >= 4 ? 6 : 0;
                if (scPay > 0) cascadeWin += bet * scPay;
                if (isFreeSpinRound) {
                    freeSpins += 5;
                    winners.push(`SCATTER x${sc} — +5 Bedava Spin Uzatma!`);
                } else {
                    freeSpins += 15;
                    winners.push(`SCATTER x${sc}`);
                }
                cascadeWinNames.add("Scatter");
                freeSpinTriggered = true;
            }

            if (cascadeWinNames.size === 0) break;

            cascadeStates.push({ grid: [...cascadeGrid], winningNames: new Set(cascadeWinNames) });
            spinWin += cascadeWin;

            const COLS = 6, ROWS = 5;
            const nextGrid = cascadeGrid.map(s => (s && cascadeWinNames.has(s.name)) ? null : s);
            for (let col = 0; col < COLS; col++) {
                const remaining = [];
                for (let row = 0; row < ROWS; row++) {
                    const sym = nextGrid[row * COLS + col];
                    if (sym) remaining.push(sym);
                }
                while (remaining.length < ROWS) {
                    let r = Math.random() * totalWeight;
                    let acc = 0;
                    for (const s of syms) {
                        acc += s.weight;
                        if (r <= acc) { remaining.unshift(s); break; }
                    }
                }
                for (let row = 0; row < ROWS; row++) nextGrid[row * COLS + col] = remaining[row];
            }
            cascadeGrid = spoilNearWinClusters(nextGrid, syms, totalWeight, SPOIL_CHANCE);
            firstCascade = false;
        }

        grid = cascadeGrid;

        const betFactor = Math.max(0, Math.min(0.02, (bet / 5000) * 0.02));
        const targetWinChance = (isMultiMode ? 0.145 : 0.1375) + betFactor;
        if (spinWin <= 0 && Math.random() < targetWinChance) {
            const consolationRate = isMultiMode ? (0.22 + (Math.random() * 0.48)) : (0.16 + (Math.random() * 0.34));
            spinWin = bet * consolationRate;
            winners.push(`BONUS x${consolationRate.toFixed(2)}`);
        }

        const multiplierIcons = [];
        let totalMultiplier = 0;
        let multiplierActivated = false;
        const baseMultiplierChance = isFreeSpinRound ? 0.32 : (isMultiMode ? 0.16 : 0.10);

        const rollRandomMultiplier = () => {
            const r = Math.random();
            if (r < 0.40) return 2;
            if (r < 0.65) return 3;
            if (r < 0.83) return 5;
            if (r < 0.91) return 10;
            if (r < 0.95) return 15;
            if (r < 0.975) return 20;
            if (r < 0.990) return 50;
            if (r < 0.997) return 100;
            return 1000;
        };

        if (spinWin > 0 && Math.random() < baseMultiplierChance) {
            const iconCount = freeSpins > 0
                ? (Math.random() < 0.70 ? 1 : (Math.random() < 0.93 ? 2 : 3))
                : (Math.random() < 0.86 ? 1 : 2);
            for (let i = 0; i < iconCount; i++) {
                const mult = rollRandomMultiplier();
                multiplierIcons.push(mult);
                totalMultiplier += mult;
            }
            multiplierActivated = Math.random() < (freeSpins > 0 ? 0.76 : 0.68);
            if (multiplierActivated) {
                spinWin *= totalMultiplier;
                winners.push(`ZEUS ÇARPANI PATLADI x${totalMultiplier.toFixed(2)}`);
            } else {
                winners.push(`ÇARPAN GELDİ AMA PATLAMADI x${totalMultiplier.toFixed(2)}`);
            }
        }

        const baseCap = bet * (freeSpins > 0 ? (isMultiMode ? 5 : 4) : (isMultiMode ? 1.6 : 1.2));
        const capWithMultiplier = (multiplierIcons.length > 0 && multiplierActivated) ? baseCap * Math.max(1, totalMultiplier * 0.80) : baseCap;
        spinWin = Math.min(spinWin, Math.floor(Math.min(bet * 500, capWithMultiplier)));

        if (options.boughtLuckChance === 1.0) {
            const rand = Math.random();
            const perSpinLuckAmortization = 50000000 / spins;
            if (rand < 0.20) { spinWin = 0; winners = []; }
            else if (rand < 0.85) { spinWin = bet + perSpinLuckAmortization + (Math.random() * 3000) - 1000; winners.push(`MEGA ŞANS KAZANCI`); multiplierActivated = true; }
            else { spinWin = bet + perSpinLuckAmortization + 100000 + (Math.random() * 100000); winners.push(`MEGA JACKPOT!`); multiplierActivated = true; totalMultiplier = spinWin / bet; }
        }

        if (spinWin > 0 && spinWin < 1) spinWin = 1;
        spinWin = Math.floor(spinWin);

        // --- GIF Render ---
        const canvasW = 700;
        const canvasH = 560;
        const cols = 6, rows = 5;
        const infoBarH = 100;
        const outerPadX = 48, outerPadY = 46;
        const gridGap = 8;

        const gridAreaW = canvasW - (outerPadX * 2);
        const gridAreaH = (canvasH - infoBarH) - (outerPadY * 2);
        const boxW = Math.floor((gridAreaW - ((cols - 1) * gridGap)) / cols);
        const boxH = Math.floor((gridAreaH - ((rows - 1) * gridGap)) / rows);
        const boardW = (boxW * cols) + ((cols - 1) * gridGap);
        const boardH = (boxH * rows) + ((rows - 1) * gridGap);
        const startX = Math.floor((canvasW - boardW) / 2);
        const startY = Math.floor(((canvasH - infoBarH) - boardH) / 2);

        const finalCounts = {};
        grid.forEach(s => s && (finalCounts[s.name] = (finalCounts[s.name] || 0) + 1));
        const winningSymbolNames = new Set();
        Object.keys(finalCounts).forEach(name => { if (finalCounts[name] >= 8) winningSymbolNames.add(name); });
        if ((finalCounts["Scatter"] || 0) >= 3) winningSymbolNames.add("Scatter");

        const luckCost = options.luckCost || 0;
        const totalBetSpent = (useUpfrontBudget ? upfrontBudget : (paidSpinCount * bet)) + luckCost;
        const projectedTotalWin = totalWin + (spinWin > 0 ? spinWin : 0);
        const projectedNet = projectedTotalWin - totalBetSpent;
        const netPrefix = projectedNet >= 0 ? "+" : "-";

        // Multiplier spots
        const multSpots = [];
        if (multiplierIcons.length > 0) {
            const usedSpots = new Set();
            for (const mult of multiplierIcons) {
                let guard = 0, spot = { px: startX + boardW / 2, py: startY + boardH / 2 };
                while (guard < 40) {
                    const r = Math.floor(Math.random() * rows);
                    const c = Math.floor(Math.random() * cols);
                    const key = `${r}_${c}`;
                    if (!usedSpots.has(key)) {
                        usedSpots.add(key);
                        spot = { px: startX + (c * (boxW + gridGap)) + (boxW / 2), py: startY + (r * (boxH + gridGap)) + (boxH / 2) };
                        break;
                    }
                    guard++;
                }
                multSpots.push({ ...spot, mult });
            }
        }

        const drawFrame = (ctx, frameOpts = {}) => {
            const {
                spinProgress = 1.0,
                winGlowOn = true,
                scatterFlash = false,
                multScale = 1.0,
                showMultPanel = true,
                overrideGrid = null,
                overrideWinningNames = null,
            } = frameOpts;

            const displayGrid = overrideGrid || grid;
            const displayWinNames = overrideWinningNames || winningSymbolNames;

            // Background
            drawBg(ctx, canvasW, canvasH);

            const drawRoundedRect = (x, y, w, h, r) => {
                const radius = Math.min(r, w / 2, h / 2);
                ctx.beginPath();
                ctx.moveTo(x + radius, y);
                ctx.lineTo(x + w - radius, y);
                ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
                ctx.lineTo(x + w, y + h - radius);
                ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
                ctx.lineTo(x + radius, y + h);
                ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
                ctx.lineTo(x, y + radius);
                ctx.quadraticCurveTo(x, y, x + radius, y);
                ctx.closePath();
            };

            // Board frame — gold/purple
            ctx.save();
            const framePad = 12;
            const frameX = startX - framePad, frameY = startY - framePad;
            const frameW = boardW + (framePad * 2), frameH = boardH + (framePad * 2);
            const frameGrad = ctx.createLinearGradient(frameX, frameY, frameX, frameY + frameH);
            frameGrad.addColorStop(0, "rgba(212,172,13,0.85)");
            frameGrad.addColorStop(0.5, "rgba(160,100,0,0.60)");
            frameGrad.addColorStop(1, "rgba(212,172,13,0.85)");
            ctx.fillStyle = "rgba(10,6,30,0.70)";
            drawRoundedRect(frameX, frameY, frameW, frameH, 18);
            ctx.fill();
            ctx.strokeStyle = frameGrad;
            ctx.lineWidth = 5;
            drawRoundedRect(frameX, frameY, frameW, frameH, 18);
            ctx.stroke();
            ctx.restore();

            // Clip board area for scroll
            ctx.save();
            ctx.beginPath();
            ctx.rect(startX, startY, boardW, boardH);
            ctx.clip();

            for (let idx = 0; idx < 30; idx++) {
                const sym = displayGrid[idx];
                if (!sym) continue;
                const row = Math.floor(idx / cols);
                const col = idx % cols;
                const x = startX + (col * (boxW + gridGap));
                const slideOffset = spinProgress < 1.0 ? Math.floor((1.0 - spinProgress) * (boardH + boxH)) : 0;
                const y = startY + (row * (boxH + gridGap)) - slideOffset;
                if (y + boxH < startY) continue;

                const isWinningCell = displayWinNames.has(sym.name);
                const isScatterCell = sym.name === "Scatter";

                // Cell background
                ctx.fillStyle = "rgba(6, 4, 24, 0.78)";
                ctx.strokeStyle = "rgba(180,130,20,0.50)";
                ctx.lineWidth = 1.5;
                drawRoundedRect(x, y, boxW, boxH, 10);
                ctx.fill();
                ctx.stroke();

                // Glow
                const shouldGlow = (isWinningCell && winGlowOn) || (isScatterCell && scatterFlash);
                if (shouldGlow) {
                    ctx.save();
                    const glowColor = isScatterCell && scatterFlash
                        ? "rgba(120,255,220,0.98)"
                        : "rgba(255,215,0,0.98)";
                    ctx.shadowBlur = 38;
                    ctx.shadowColor = glowColor;
                    ctx.strokeStyle = glowColor;
                    ctx.lineWidth = 3;
                    drawRoundedRect(x + 1, y + 1, boxW - 2, boxH - 2, 10);
                    ctx.stroke();
                    const cxC = x + boxW / 2, cyC = y + boxH / 2;
                    const glow = ctx.createRadialGradient(cxC, cyC, 6, cxC, cyC, Math.max(boxW, boxH) * 0.75);
                    if (isScatterCell && scatterFlash) {
                        glow.addColorStop(0, "rgba(120,255,220,0.45)");
                        glow.addColorStop(0.5, "rgba(60,200,160,0.22)");
                        glow.addColorStop(1, "rgba(40,180,140,0)");
                    } else {
                        glow.addColorStop(0, "rgba(255,220,60,0.42)");
                        glow.addColorStop(0.45, "rgba(220,170,30,0.20)");
                        glow.addColorStop(1, "rgba(200,140,0,0)");
                    }
                    ctx.fillStyle = glow;
                    drawRoundedRect(x + 2, y + 2, boxW - 4, boxH - 4, 10);
                    ctx.fill();
                    ctx.restore();
                }

                const symSize = Math.min(boxW, boxH) * 0.82;
                drawGOSymbol(ctx, sym.name, x + boxW / 2, y + boxH / 2, symSize);
            }

            ctx.restore(); // unclip

            // Multiplier icons (gold coins with lightning)
            if (multSpots.length > 0 && multScale > 0) {
                for (const { px, py, mult } of multSpots) {
                    const radius = 42 * multScale;
                    const burstR = 90 * multScale;
                    // Lightning burst
                    const burst = ctx.createRadialGradient(px, py, 4 * multScale, px, py, burstR);
                    burst.addColorStop(0, "rgba(255,255,200,0.95)");
                    burst.addColorStop(0.3, "rgba(255,220,60,0.65)");
                    burst.addColorStop(0.7, "rgba(160,100,0,0.18)");
                    burst.addColorStop(1, "rgba(100,60,0,0)");
                    ctx.fillStyle = burst;
                    ctx.beginPath();
                    ctx.arc(px, py, burstR, 0, Math.PI * 2);
                    ctx.fill();

                    // Gold circle
                    ctx.save();
                    ctx.shadowBlur = 28;
                    ctx.shadowColor = "rgba(255,200,0,0.95)";
                    const coinGrd = ctx.createRadialGradient(px - radius * 0.3, py - radius * 0.3, 2, px, py, radius);
                    coinGrd.addColorStop(0, "#FFF8DC");
                    coinGrd.addColorStop(0.5, "#D4AC0D");
                    coinGrd.addColorStop(1, "#7D5A00");
                    ctx.fillStyle = coinGrd;
                    ctx.strokeStyle = "rgba(255,240,120,0.95)";
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(px, py, radius, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();

                    // Multiplier text
                    const mText = `x${mult.toFixed(2).replace(/\.00$/, "")}`;
                    ctx.save();
                    ctx.translate(px, py + 1);
                    ctx.scale(multScale, multScale);
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.lineWidth = 7;
                    ctx.strokeStyle = "rgba(10,6,0,0.98)";
                    ctx.fillStyle = "#FFFDE7";
                    ctx.font = `bold 40px Arial`;
                    ctx.strokeText(mText, 0, 0);
                    ctx.fillText(mText, 0, 0);
                    ctx.restore();
                }
                ctx.textAlign = "start";
                ctx.textBaseline = "alphabetic";

                // Zeus! win panel
                if (spinWin > 0 && multiplierActivated && showMultPanel) {
                    const panelW = 520, panelH = 170;
                    const panelX = (canvasW - panelW) / 2;
                    const panelY = (canvasH - infoBarH - panelH) / 2 + 30;
                    ctx.save();
                    ctx.fillStyle = "rgba(10,4,40,0.42)";
                    ctx.fillRect(0, 0, canvasW, canvasH - infoBarH);
                    const panelGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
                    panelGrad.addColorStop(0, "rgba(180,120,0,0.98)");
                    panelGrad.addColorStop(1, "rgba(100,60,0,0.98)");
                    ctx.fillStyle = panelGrad;
                    ctx.strokeStyle = "rgba(255,230,80,0.95)";
                    ctx.lineWidth = 5;
                    drawRoundedRect(panelX, panelY, panelW, panelH, 26);
                    ctx.fill();
                    ctx.stroke();
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.lineWidth = 8;
                    ctx.strokeStyle = "rgba(30,10,0,0.95)";
                    ctx.fillStyle = "#FFFDE7";
                    ctx.font = "bold 72px Arial";
                    ctx.strokeText("ZEUS!", panelX + panelW / 2, panelY - 38);
                    ctx.fillText("ZEUS!", panelX + panelW / 2, panelY - 38);
                    ctx.lineWidth = 6;
                    ctx.strokeStyle = "rgba(80,40,0,0.95)";
                    ctx.fillStyle = "#FFF8DC";
                    ctx.font = "bold 62px Arial";
                    ctx.strokeText(`${Math.floor(spinWin).toLocaleString()}`, panelX + panelW / 2, panelY + panelH / 2 + 6);
                    ctx.fillText(`${Math.floor(spinWin).toLocaleString()}`, panelX + panelW / 2, panelY + panelH / 2 + 6);
                    ctx.font = "bold 32px Arial";
                    ctx.fillStyle = "#FFE880";
                    ctx.strokeStyle = "rgba(30,14,0,0.95)";
                    ctx.lineWidth = 5;
                    ctx.strokeText(`x${totalMultiplier.toFixed(2)}`, panelX + panelW - 82, panelY + 28);
                    ctx.fillText(`x${totalMultiplier.toFixed(2)}`, panelX + panelW - 82, panelY + 28);
                    ctx.restore();
                }
            }

            // Info bar
            ctx.fillStyle = "rgba(0,0,0,0.92)";
            ctx.fillRect(0, canvasH - infoBarH, canvasW, infoBarH);
            const rightCol = Math.floor(canvasW * 0.58);
            ctx.fillStyle = "#fff";
            ctx.font = "bold 22px Arial";
            ctx.fillText(`Bahis: ${bet} | Spin: ${currentSpin}/${spins + (freeSpins > 0 ? freeSpins + 15 : 0)}`, 24, canvasH - 58);
            ctx.font = "bold 18px Arial";
            ctx.fillStyle = projectedNet >= 0 ? "#8DFF9A" : "#FF8F8F";
            ctx.fillText(`Net: ${netPrefix}${Math.abs(Math.floor(projectedNet)).toLocaleString()} $`, 24, canvasH - 26);
            ctx.fillStyle = spinWin > 0 ? "#FFD700" : "#fff";
            ctx.font = "bold 22px Arial";
            ctx.fillText(`Spin: ${Math.floor(spinWin).toLocaleString()}`, rightCol, canvasH - 58);
            ctx.font = "bold 18px Arial";
            ctx.fillStyle = "#FFE89A";
            ctx.fillText(`Toplam: ${Math.floor(projectedTotalWin).toLocaleString()}`, rightCol, canvasH - 26);
        };

        // ---- GIF Assembly ----
        const encoder = new GIFEncoder(canvasW, canvasH);
        const gifStream = encoder.createReadStream();
        const gifChunks = [];
        gifStream.on('data', chunk => gifChunks.push(chunk));
        const gifDone = new Promise(resolve => gifStream.on('end', resolve));

        encoder.start();
        encoder.setRepeat(-1);
        encoder.setQuality(10);

        const frameCanvas = createCanvas(canvasW, canvasH);
        const fctx = frameCanvas.getContext('2d');

        // Phase 1: Spin scroll
        for (const prog of [0.40, 0.75, 1.0]) {
            encoder.setDelay(prog === 1.0 ? 100 : 70);
            drawFrame(fctx, { spinProgress: prog, winGlowOn: false, multScale: 0, showMultPanel: false, overrideGrid: initialSpinGrid, overrideWinningNames: new Set() });
            encoder.addFrame(fctx);
        }

        // Phase 2: Cascade frames
        for (let ci = 0; ci < cascadeStates.length; ci++) {
            const cs = cascadeStates[ci];
            const settledGrid = ci + 1 < cascadeStates.length ? cascadeStates[ci + 1].grid : grid;
            encoder.setDelay(240);
            drawFrame(fctx, { spinProgress: 1.0, winGlowOn: true, scatterFlash: freeSpinTriggered && cs.winningNames.has('Scatter'), multScale: 0, showMultPanel: false, overrideGrid: cs.grid, overrideWinningNames: cs.winningNames });
            encoder.addFrame(fctx);
            encoder.setDelay(60);
            drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: 0, showMultPanel: false, overrideGrid: cs.grid, overrideWinningNames: new Set() });
            encoder.addFrame(fctx);
            encoder.setDelay(140);
            drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: 0, showMultPanel: false, overrideGrid: settledGrid, overrideWinningNames: new Set() });
            encoder.addFrame(fctx);
        }

        // Phase 3: Multiplier pop-in
        if (multSpots.length > 0) {
            for (const scale of [0.55, 1.0]) {
                encoder.setDelay(scale === 1.0 ? 180 : 80);
                drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: scale, showMultPanel: scale === 1.0 });
                encoder.addFrame(fctx);
            }
        }

        // Phase 4: Scatter flash
        if (freeSpinTriggered) {
            const scatterWinNames = cascadeStates.length > 0 ? cascadeStates[0].winningNames : winningSymbolNames;
            for (let i = 0; i < 2; i++) {
                encoder.setDelay(200);
                drawFrame(fctx, { spinProgress: 1.0, winGlowOn: i % 2 === 0, scatterFlash: i % 2 === 0, multScale: multSpots.length > 0 ? 1.0 : 0, showMultPanel: false, overrideWinningNames: scatterWinNames });
                encoder.addFrame(fctx);
            }
        }

        // Final frame
        encoder.setDelay(2000);
        drawFrame(fctx, { spinProgress: 1.0, winGlowOn: false, multScale: multSpots.length > 0 ? 1.0 : 0, showMultPanel: multiplierActivated });
        encoder.addFrame(fctx);

        encoder.finish();
        await gifDone;

        const gifBuffer = Buffer.concat(gifChunks);
        const attachmentName = `go_${Date.now()}.gif`;
        const attachment = new AttachmentBuilder(gifBuffer, { name: attachmentName });

        const descLines = [];
        if (spinWin > 0) {
            descLines.push(`${paraEmojiStr} **Bu Spin Kazancı:** \`${Math.floor(spinWin).toLocaleString()}\` $`);
            descLines.push(`\`\`\`${winners.join(', ')}\`\`\``);
            if (multiplierIcons.length > 0) descLines.push(`${goEmojiStr} **Çarpan ${multiplierActivated ? "PATLADI" : "Patlamadı"}:** x${totalMultiplier.toFixed(2)}`);
        } else {
            descLines.push(`Bu spin kazanç vermedi.`);
            if (multiplierIcons.length > 0) descLines.push(`${goEmojiStr} **Çarpan Patlamadı:** x${totalMultiplier.toFixed(2)}`);
        }
        if (freeSpinTriggered) descLines.push(`\n**3+ Scatter geldi — 15 Bedava Spin başladı!**`);
        if (freeSpins > 0) descLines.push(`Kalan Bedava Spin: **${freeSpins}**`);

        const resultCard = {
            title: `${goEmojiStr} Gates of Olympus`,
            body: descLines,
            color: spinWin > 0 ? 0xFFD700 : 0x6C3483,
            footer: `Spin ${currentSpin}/${spins} | Net: ${netPrefix}${Math.abs(Math.floor(projectedNet)).toLocaleString()} $`
        };


        const isLastSpin = (currentSpin >= spins && freeSpins === 0);
        const showControlsNow = showControls || isLastSpin;

        if (spinWin > 0) {
            totalWin += spinWin;
            await client.Economy.updateBalance(userId, spinWin, "add", 1, true);
        }

        await editCard(gameMessage, {
            ...resultCard,
            controls: showControlsNow ? buildGoControls(userId, client) : []
        }, attachment);

        if (freeSpins > 0 || currentSpin < spins) {
            await new Promise(r => setTimeout(r, options.delayMS || 2500));
        }
    }
}

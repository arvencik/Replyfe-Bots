const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');

const fontsDir = path.join(__dirname, '../../Server/Voucher/_commands/Economy/_fonts');
try {
    registerFont(path.join(fontsDir, 'Outfit-Black.ttf'),     { family: 'Outfit', weight: '900' });
    registerFont(path.join(fontsDir, 'Outfit-ExtraBold.ttf'), { family: 'Outfit', weight: '800' });
    registerFont(path.join(fontsDir, 'Outfit-SemiBold.ttf'),  { family: 'Outfit', weight: '600' });
    registerFont(path.join(fontsDir, 'Outfit-Regular.ttf'),   { family: 'Outfit', weight: '400' });
} catch {}

const W = 900, H = 400;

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

function drawCircleClip(ctx, img, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    ctx.restore();
}

async function safeLoadImage(url) {
    try { return await loadImage(url); } catch {
        const c = createCanvas(128, 128), cx = c.getContext('2d');
        cx.fillStyle = '#5865F2';
        cx.beginPath(); cx.arc(64, 64, 64, 0, Math.PI * 2); cx.fill();
        cx.fillStyle = '#fff'; cx.font = '800 48px Outfit';
        cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('?', 64, 64);
        return await loadImage(c.toBuffer('image/png'));
    }
}

function truncate(str, max) {
    return str && str.length > max ? str.slice(0, max - 1) + '…' : (str || '—');
}

/* ─── Main Export ──────────────────────────────────────────── */
/**
 * @param {object} opts
 * @param {string}  opts.username
 * @param {string}  opts.avatarURL
 * @param {number}  opts.level
 * @param {number}  opts.xp
 * @param {number}  opts.xpPerLevel
 * @param {number}  opts.maxLevel
 * @param {string}  opts.seasonName
 * @param {Date|null} opts.endDate
 * @param {number}  opts.claimedRewards
 * @param {number}  opts.totalRewards
 * @param {number|null} opts.rank
 * @param {{ checkin, ses, mesaj, invite, kamera, tepki }} opts.tasks
 */
async function createBattlePassCard(opts) {
    const {
        username, avatarURL, level, xp, xpPerLevel, maxLevel,
        seasonName, endDate, claimedRewards, totalRewards, rank,
        tasks = {}
    } = opts;

    const canvas = createCanvas(W, H);
    const ctx    = canvas.getContext('2d');

    /* ── Arka Plan ── */
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0,   '#07071a');
    bg.addColorStop(0.5, '#0e0820');
    bg.addColorStop(1,   '#07101a');
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, 0);
    ctx.fill();

    // Izgara
    ctx.strokeStyle = 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 50) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (let gy = 0; gy < H; gy += 50) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // Sol panel glow
    const leftGlow = ctx.createRadialGradient(140, 200, 0, 140, 200, 210);
    leftGlow.addColorStop(0, 'rgba(88,101,242,0.18)');
    leftGlow.addColorStop(1, 'rgba(88,101,242,0)');
    ctx.fillStyle = leftGlow;
    ctx.fillRect(0, 0, 290, H);

    // Sol panel arka panel
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    roundRect(ctx, 14, 14, 256, H - 28, 16);
    ctx.fill();

    // Dikey ayraç
    const divGrad = ctx.createLinearGradient(284, 0, 284, H);
    divGrad.addColorStop(0,   'rgba(255,255,255,0)');
    divGrad.addColorStop(0.3, 'rgba(255,255,255,0.1)');
    divGrad.addColorStop(0.7, 'rgba(255,255,255,0.1)');
    divGrad.addColorStop(1,   'rgba(255,255,255,0)');
    ctx.strokeStyle = divGrad;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(284, 20); ctx.lineTo(284, H - 20); ctx.stroke();

    /* ── Avatar ── */
    const avatar = await safeLoadImage(avatarURL + '?size=256');

    // Dış parlama halkası
    ctx.save();
    ctx.shadowColor = '#5865F2';
    ctx.shadowBlur  = 24;
    ctx.strokeStyle = '#5865F2';
    ctx.lineWidth   = 3;
    ctx.beginPath();
    ctx.arc(142, 160, 75, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawCircleClip(ctx, avatar, 142, 160, 72);

    /* ── Sıralama Rozeti ── */
    if (rank && rank <= 10) {
        const rankColors = { 1: '#FFD700', 2: '#C0C0C0', 3: '#CD7F32' };
        const bc = rankColors[rank] || '#5865F2';

        ctx.save();
        ctx.shadowColor = bc;
        ctx.shadowBlur  = 14;
        ctx.fillStyle   = bc;
        ctx.beginPath();
        ctx.arc(203, 220, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = rank <= 3 ? '#111' : '#fff';
        ctx.font = '900 13px Outfit';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${rank}`, 203, 220);
    }

    /* ── İsim & Seviye ── */
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';

    ctx.fillStyle = '#ffffff';
    ctx.font      = '800 21px Outfit';
    ctx.fillText(truncate(username, 16), 142, 248);

    ctx.fillStyle = 'rgba(180,180,210,0.8)';
    ctx.font      = '600 14px Outfit';
    ctx.fillText(`Seviye ${level} / ${maxLevel}`, 142, 273);

    // BP rozeti
    const badgeGrad = ctx.createLinearGradient(90, 300, 195, 300);
    badgeGrad.addColorStop(0, '#5865F2');
    badgeGrad.addColorStop(1, '#eb459e');
    ctx.fillStyle = badgeGrad;
    roundRect(ctx, 88, 300, 108, 26, 13);
    ctx.fill();

    ctx.fillStyle    = '#fff';
    ctx.font         = '700 12px Outfit';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚔  BATTLE PASS', 142, 313);

    /* ── Sağ Panel ── */
    const RX = 306;
    const RW = W - RX - 24;

    // Sezon başlığı
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';

    ctx.fillStyle = 'rgba(180,180,220,0.55)';
    ctx.font      = '600 12px Outfit';
    ctx.fillText('BATTLE PASS', RX, 28);

    ctx.fillStyle = '#ffffff';
    ctx.font      = '900 30px Outfit';
    ctx.fillText(truncate(seasonName, 24), RX, 44);

    if (endDate) {
        const eStr = new Date(endDate).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font      = '500 13px Outfit';
        ctx.fillText(`Bitiş: ${eStr}`, RX, 80);
    }

    /* ── XP Progress Bar ── */
    const barY  = 116;
    const barH  = 22;
    const onLvl = xp - level * xpPerLevel;
    const prog  = Math.min(onLvl / xpPerLevel, 1);

    // Etiketler
    ctx.fillStyle    = 'rgba(255,255,255,0.6)';
    ctx.font         = '600 13px Outfit';
    ctx.textBaseline = 'middle';
    ctx.textAlign    = 'left';
    ctx.fillText('XP İlerlemesi', RX, barY - 10);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font      = '700 13px Outfit';
    ctx.fillText(`${onLvl.toLocaleString('tr-TR')} / ${xpPerLevel.toLocaleString('tr-TR')} XP`, RX + RW, barY - 10);

    // Bar gövdesi
    ctx.textBaseline = 'top';
    ctx.fillStyle    = 'rgba(255,255,255,0.07)';
    roundRect(ctx, RX, barY, RW, barH, barH / 2);
    ctx.fill();

    // Bar dolgu
    if (prog > 0) {
        const fillW   = Math.max(RW * prog, barH);
        const barFill = ctx.createLinearGradient(RX, 0, RX + fillW, 0);
        barFill.addColorStop(0, '#5865F2');
        barFill.addColorStop(1, '#eb459e');
        ctx.fillStyle = barFill;
        roundRect(ctx, RX, barY, fillW, barH, barH / 2);
        ctx.fill();

        // Uç nokta parlaması
        ctx.save();
        ctx.shadowColor = '#eb459e';
        ctx.shadowBlur  = 18;
        ctx.fillStyle   = '#eb459e';
        ctx.beginPath();
        ctx.arc(RX + fillW, barY + barH / 2, barH / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Toplam XP alt yazı
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font      = '500 12px Outfit';
    ctx.textAlign = 'left';
    ctx.fillText(`Toplam XP: ${xp.toLocaleString('tr-TR')}`, RX, barY + barH + 6);

    /* ── Stat Kutucukları ── */
    const statsY = barY + barH + 34;
    const bw     = Math.floor((RW - 16) / 3);

    function statBox(sx, label, value, accent) {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        roundRect(ctx, sx, statsY, bw, 62, 10);
        ctx.fill();

        // Üst accent çizgisi
        const lineG = ctx.createLinearGradient(sx, statsY, sx + bw, statsY);
        lineG.addColorStop(0, accent + '00');
        lineG.addColorStop(0.5, accent);
        lineG.addColorStop(1, accent + '00');
        ctx.strokeStyle = lineG;
        ctx.lineWidth   = 2;
        ctx.beginPath();
        ctx.moveTo(sx + 10, statsY + 1);
        ctx.lineTo(sx + bw - 10, statsY + 1);
        ctx.stroke();

        ctx.fillStyle    = 'rgba(255,255,255,0.38)';
        ctx.font         = '600 11px Outfit';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(label.toUpperCase(), sx + bw / 2, statsY + 10);

        ctx.fillStyle = '#ffffff';
        ctx.font      = '900 22px Outfit';
        ctx.fillText(value, sx + bw / 2, statsY + 27);
    }

    statBox(RX,            'Seviye',  String(level),                         '#5865F2');
    statBox(RX + bw + 8,   'Ödüller', `${claimedRewards}/${totalRewards}`,   '#57F287');
    statBox(RX + (bw + 8) * 2, 'Sıralama', rank ? `#${rank}` : '—',         '#FFD700');

    /* ── Günlük Görevler ── */
    const taskY = statsY + 76;

    ctx.fillStyle    = 'rgba(255,255,255,0.38)';
    ctx.font         = '600 11px Outfit';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('GÜNLÜK GÖREVLER', RX, taskY);

    const taskDefs = [
        { key: 'checkin', label: 'Giriş'  },
        { key: 'ses',     label: 'Ses'    },
        { key: 'mesaj',   label: 'Mesaj'  },
        { key: 'invite',  label: 'Davet'  },
        { key: 'kamera',  label: 'Kamera' },
        { key: 'tepki',   label: 'Tepki'  },
    ];

    const dotR     = 11;
    const taskW    = RW / taskDefs.length;

    taskDefs.forEach((t, i) => {
        const tx   = RX + i * taskW + taskW / 2;
        const ty   = taskY + 18 + dotR;
        const done = !!tasks[t.key];

        // Daire
        ctx.save();
        if (done) {
            ctx.shadowColor = '#57F287';
            ctx.shadowBlur  = 10;
            ctx.fillStyle   = '#57F287';
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
        }
        ctx.beginPath();
        ctx.arc(tx, ty, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // İçerik
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        if (done) {
            ctx.fillStyle = '#111';
            ctx.font      = '700 10px Outfit';
            ctx.fillText('✓', tx, ty);
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.font      = '700 10px Outfit';
            ctx.fillText('○', tx, ty);
        }

        // Etiket
        ctx.fillStyle    = done ? 'rgba(87,242,135,0.8)' : 'rgba(255,255,255,0.3)';
        ctx.font         = '500 10px Outfit';
        ctx.textBaseline = 'top';
        ctx.fillText(t.label, tx, ty + dotR + 4);
    });

    return canvas.toBuffer('image/png');
}

/* ═══════════════════════════════════════════════════════════
   REWARDS CARD  —  900 × 500
   ═══════════════════════════════════════════════════════════ */
/**
 * @param {{ seasonName, rewards: Array<{level,description,type}>, userLevel, xpPerLevel }} opts
 */
async function createRewardsCard({ seasonName, rewards, userLevel, xpPerLevel }) {
    const CW = 900, CH = 500;
    const canvas = createCanvas(CW, CH);
    const ctx    = canvas.getContext('2d');

    // Arka plan
    const bg = ctx.createLinearGradient(0, 0, CW, CH);
    bg.addColorStop(0, '#07071a'); bg.addColorStop(1, '#0b0b22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // Izgara
    ctx.strokeStyle = 'rgba(255,255,255,0.025)'; ctx.lineWidth = 1;
    for (let x = 0; x < CW; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); }
    for (let y = 0; y < CH; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }

    // Başlık
    ctx.fillStyle    = 'rgba(180,180,220,0.55)';
    ctx.font         = '600 12px Outfit';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('ÖDÜL TABLOSU', 32, 28);

    ctx.fillStyle = '#ffffff';
    ctx.font      = '900 30px Outfit';
    ctx.fillText(truncate(seasonName, 26), 32, 44);

    // Ayraç
    const divG = ctx.createLinearGradient(32, 0, CW - 32, 0);
    divG.addColorStop(0, '#5865F2'); divG.addColorStop(1, '#eb459e');
    ctx.strokeStyle = divG; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(32, 90); ctx.lineTo(CW - 32, 90); ctx.stroke();

    const sorted = [...rewards].sort((a, b) => a.level - b.level).slice(0, 10);
    if (sorted.length === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '600 18px Outfit';
        ctx.textAlign = 'center';
        ctx.fillText('Henüz ödül eklenmemiş.', CW / 2, CH / 2);
    } else {
        const colCount = Math.min(sorted.length, 5);
        const rows     = Math.ceil(sorted.length / colCount);
        const cellW    = (CW - 64) / colCount;
        const cellH    = (CH - 110) / rows;

        sorted.forEach((r, idx) => {
            const col  = idx % colCount;
            const row  = Math.floor(idx / colCount);
            const cx   = 32 + col * cellW;
            const cy   = 102 + row * cellH;
            const done = userLevel >= r.level;
            const isNext = r.level === sorted.find(x => x.level > userLevel)?.level;

            // Kart arka planı
            const cardAlpha = done ? 0.14 : isNext ? 0.09 : 0.04;
            ctx.fillStyle = `rgba(255,255,255,${cardAlpha})`;
            roundRect(ctx, cx + 4, cy + 4, cellW - 8, cellH - 8, 12);
            ctx.fill();

            // Üst accent
            const acc = done ? '#57F287' : isNext ? '#FFD700' : 'rgba(255,255,255,0.15)';
            ctx.strokeStyle = acc; ctx.lineWidth = done ? 2 : 1;
            ctx.beginPath();
            ctx.moveTo(cx + 24, cy + 5);
            ctx.lineTo(cx + cellW - 24, cy + 5);
            ctx.stroke();

            // Seviye rozeti
            const bx = cx + cellW / 2, by = cy + 28;
            ctx.save();
            if (done) { ctx.shadowColor = '#57F287'; ctx.shadowBlur = 12; }
            else if (isNext) { ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 8; }
            ctx.fillStyle = done ? '#57F287' : isNext ? '#FFD700' : 'rgba(255,255,255,0.08)';
            ctx.beginPath(); ctx.arc(bx, by, 22, 0, Math.PI * 2); ctx.fill();
            ctx.restore();

            ctx.fillStyle    = done ? '#111' : isNext ? '#111' : 'rgba(255,255,255,0.35)';
            ctx.font         = '900 14px Outfit';
            ctx.textAlign    = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${r.level}`, bx, by);

            // İsim
            ctx.fillStyle    = done ? '#fff' : isNext ? 'rgba(255,215,0,0.9)' : 'rgba(255,255,255,0.4)';
            ctx.font         = '700 12px Outfit';
            ctx.textBaseline = 'top';
            ctx.fillText(truncate(r.description, 14), bx, cy + 56);

            // XP gereksinim
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.font      = '500 10px Outfit';
            ctx.fillText(`${(r.level * xpPerLevel).toLocaleString('tr-TR')} XP`, bx, cy + 72);

            // Durum
            const stLabel = done ? '✓ ALINDI' : isNext ? 'SIRA' : '🔒';
            ctx.fillStyle = done ? '#57F287' : isNext ? '#FFD700' : 'rgba(255,255,255,0.2)';
            ctx.font      = '700 9px Outfit';
            ctx.fillText(stLabel, bx, cy + cellH - 22);
        });
    }

    return canvas.toBuffer('image/png');
}

/* ═══════════════════════════════════════════════════════════
   LEADERBOARD CARD  —  900 × 520
   ═══════════════════════════════════════════════════════════ */
/**
 * @param {{ seasonNumber, entries: Array<{rank,name,level,xp,avatarURL}> }} opts
 */
async function createLeaderboardCard({ seasonNumber, entries }) {
    const CW = 900, CH = 520;
    const canvas = createCanvas(CW, CH);
    const ctx    = canvas.getContext('2d');

    // Arka plan
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#08061a'); bg.addColorStop(1, '#0b0a1e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = 'rgba(255,255,255,0.025)'; ctx.lineWidth = 1;
    for (let x = 0; x < CW; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); }
    for (let y = 0; y < CH; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }

    // Başlık
    ctx.fillStyle = 'rgba(180,180,220,0.55)'; ctx.font = '600 12px Outfit';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('SIRALAMASI', 32, 28);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Outfit';
    ctx.fillText(`Sezon ${seasonNumber} — Liderler`, 32, 44);

    // Ayraç
    const divG = ctx.createLinearGradient(32, 0, CW - 32, 0);
    divG.addColorStop(0, '#FFD700'); divG.addColorStop(1, '#FF8C00');
    ctx.strokeStyle = divG; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(32, 90); ctx.lineTo(CW - 32, 90); ctx.stroke();

    if (entries.length === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '600 18px Outfit';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('Henüz kimse XP kazanmamış.', CW / 2, CH / 2);
    } else {
        const rowH  = 40;
        const padY  = 102;

        const rankColors  = ['#FFD700', '#C0C0C0', '#CD7F32'];
        const rankGlows   = ['rgba(255,215,0,0.3)', 'rgba(192,192,192,0.2)', 'rgba(205,127,50,0.2)'];

        for (let i = 0; i < entries.length; i++) {
            const e    = entries[i];
            const ry   = padY + i * rowH;
            const isTop3 = i < 3;

            // Satır arka planı
            ctx.fillStyle = i === 0
                ? 'rgba(255,215,0,0.07)'
                : 'rgba(255,255,255,0.03)';
            roundRect(ctx, 32, ry, CW - 64, rowH - 4, 8);
            ctx.fill();

            // Sol glow (ilk 3)
            if (isTop3) {
                const rg = ctx.createLinearGradient(32, ry, 200, ry);
                rg.addColorStop(0, rankGlows[i]);
                rg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = rg;
                roundRect(ctx, 32, ry, CW - 64, rowH - 4, 8);
                ctx.fill();
            }

            // Sıra numarası
            ctx.textAlign    = 'center';
            ctx.textBaseline = 'middle';
            ctx.font         = '900 15px Outfit';
            ctx.fillStyle    = isTop3 ? rankColors[i] : 'rgba(255,255,255,0.35)';
            ctx.fillText(`${e.rank}`, 64, ry + (rowH - 4) / 2);

            // Avatar dairesi
            const avX = 98, avY = ry + (rowH - 4) / 2, avR = 13;
            if (e.avatarURL) {
                try {
                    const avImg = await safeLoadImage(e.avatarURL + '?size=64');
                    if (isTop3) {
                        ctx.save(); ctx.shadowColor = rankColors[i]; ctx.shadowBlur = 8;
                        ctx.strokeStyle = rankColors[i]; ctx.lineWidth = 1.5;
                        ctx.beginPath(); ctx.arc(avX, avY, avR + 1, 0, Math.PI * 2); ctx.stroke();
                        ctx.restore();
                    }
                    drawCircleClip(ctx, avImg, avX, avY, avR);
                } catch {}
            } else {
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.beginPath(); ctx.arc(avX, avY, avR, 0, Math.PI * 2); ctx.fill();
            }

            // İsim
            ctx.textAlign    = 'left';
            ctx.fillStyle    = isTop3 ? '#fff' : 'rgba(255,255,255,0.75)';
            ctx.font         = isTop3 ? '700 15px Outfit' : '600 14px Outfit';
            ctx.fillText(truncate(e.name, 24), 120, ry + (rowH - 4) / 2);

            // XP
            ctx.textAlign = 'right';
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.font      = '600 12px Outfit';
            ctx.fillText(`${e.xp.toLocaleString('tr-TR')} XP`, CW - 120, ry + (rowH - 4) / 2);

            // Seviye
            ctx.fillStyle = isTop3 ? rankColors[i] : 'rgba(255,255,255,0.5)';
            ctx.font      = '700 13px Outfit';
            ctx.fillText(`Sv. ${e.level}`, CW - 52, ry + (rowH - 4) / 2);
        }
    }

    return canvas.toBuffer('image/png');
}

/* ═══════════════════════════════════════════════════════════
   TASKS CARD  —  900 × 460
   ═══════════════════════════════════════════════════════════ */
/**
 * @param {{ tasks: Array<{label, current, max, xp, done, claimed}> }} opts
 */
async function createTasksCard({ tasks: taskList, title, subtitle, weekly = false }) {
    const CW = 900, CH = 460;
    const canvas = createCanvas(CW, CH);
    const ctx    = canvas.getContext('2d');

    // Renk şeması: haftalık = mor/indigo, günlük = yeşil
    const accentColor1 = weekly ? '#eb459e' : '#57F287';
    const accentColor2 = weekly ? '#5865F2' : '#3BA55D';
    const headerColor  = weekly ? 'rgba(235,69,158,0.7)' : 'rgba(87,242,135,0.6)';
    const bgColor1     = weekly ? '#0a0610' : '#06100a';
    const bgColor2     = weekly ? '#07071a' : '#07071a';

    const bg = ctx.createLinearGradient(0, 0, CW, CH);
    bg.addColorStop(0, bgColor1); bg.addColorStop(1, bgColor2);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = 'rgba(255,255,255,0.025)'; ctx.lineWidth = 1;
    for (let x = 0; x < CW; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); }
    for (let y = 0; y < CH; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }

    // Başlık
    ctx.fillStyle = headerColor; ctx.font = '600 12px Outfit';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(title || (weekly ? 'HAFTALIK GÖREVLER' : 'GÜNLÜK GÖREVLER'), 32, 28);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Outfit';
    ctx.fillText(subtitle || (weekly ? 'Bu hafta ne yaptın?' : 'Bugün ne yaptın?'), 32, 44);

    const divG = ctx.createLinearGradient(32, 0, CW - 32, 0);
    divG.addColorStop(0, accentColor1); divG.addColorStop(1, accentColor2);
    ctx.strokeStyle = divG; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(32, 90); ctx.lineTo(CW - 32, 90); ctx.stroke();

    const colCount = Math.min(taskList.length, 3);
    const rows     = Math.ceil(taskList.length / colCount);
    const cellW    = (CW - 64) / colCount;
    const cellH    = (CH - 110) / rows;

    for (let i = 0; i < taskList.length; i++) {
        const t   = taskList[i];
        const col = i % colCount;
        const row = Math.floor(i / colCount);
        const cx  = 32 + col * cellW;
        const cy  = 102 + row * cellH;

        const accent = t.claimed ? accentColor1 : t.done ? '#FFD700' : 'rgba(255,255,255,0.15)';

        // Kart
        ctx.fillStyle = t.claimed
            ? (weekly ? 'rgba(235,69,158,0.08)' : 'rgba(87,242,135,0.08)')
            : t.done
                ? 'rgba(255,215,0,0.08)'
                : 'rgba(255,255,255,0.04)';
        roundRect(ctx, cx + 6, cy + 4, cellW - 12, cellH - 8, 14);
        ctx.fill();

        // Üst çizgi
        ctx.strokeStyle = accent; ctx.lineWidth = t.claimed || t.done ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + 28, cy + 5);
        ctx.lineTo(cx + cellW - 28, cy + 5);
        ctx.stroke();

        // İkon daire
        const icX = cx + cellW / 2, icY = cy + 36;
        ctx.save();
        if (t.claimed) { ctx.shadowColor = accentColor1; ctx.shadowBlur = 14; }
        else if (t.done) { ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 10; }
        ctx.fillStyle = t.claimed ? accentColor1 : t.done ? '#FFD700' : 'rgba(255,255,255,0.08)';
        ctx.beginPath(); ctx.arc(icX, icY, 24, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        ctx.fillStyle    = t.claimed || t.done ? '#111' : 'rgba(255,255,255,0.25)';
        ctx.font         = '700 16px Outfit';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.claimed ? '✓' : t.done ? '!' : '○', icX, icY);

        // Görev adı
        ctx.fillStyle    = t.claimed
            ? (weekly ? 'rgba(235,69,158,0.9)' : 'rgba(87,242,135,0.9)')
            : t.done ? 'rgba(255,215,0,0.9)' : 'rgba(255,255,255,0.6)';
        ctx.font         = '700 13px Outfit';
        ctx.textBaseline = 'top';
        ctx.fillText(truncate(t.label, 14), icX, cy + 68);

        // Progress bar
        const barX = cx + 14, barY = cy + 90, barW = cellW - 28, barH = 8;
        const prog = t.max > 0 ? Math.min(t.current / t.max, 1) : (t.done ? 1 : 0);

        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        roundRect(ctx, barX, barY, barW, barH, 4); ctx.fill();

        if (prog > 0) {
            const fg = ctx.createLinearGradient(barX, 0, barX + barW * prog, 0);
            fg.addColorStop(0, t.claimed ? accentColor2 : t.done ? '#B8860B' : '#5865F2');
            fg.addColorStop(1, t.claimed ? accentColor1 : t.done ? '#FFD700' : '#eb459e');
            ctx.fillStyle = fg;
            roundRect(ctx, barX, barY, Math.max(barW * prog, 8), barH, 4); ctx.fill();
        }

        // İlerleme sayıları
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '500 10px Outfit';
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const progText = t.claimed ? 'Ödül alındı' : t.done ? 'Ödül bekliyor!' : `${t.current} / ${t.max}`;
        ctx.fillText(progText, icX, barY + barH + 5);

        // XP ödülü
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '700 11px Outfit';
        ctx.fillText(`+${t.xp} XP`, icX, cy + cellH - 22);
    }

    return canvas.toBuffer('image/png');
}

module.exports = { createBattlePassCard, createRewardsCard, createLeaderboardCard, createTasksCard };

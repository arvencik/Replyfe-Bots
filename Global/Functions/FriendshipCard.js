const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');

// Register fonts
const fontsDir = path.join(__dirname, '../../Server/Voucher/_commands/Economy/_fonts');
registerFont(path.join(fontsDir, 'Outfit-ExtraBold.ttf'), { family: 'Outfit', weight: '800' });
registerFont(path.join(fontsDir, 'Outfit-SemiBold.ttf'), { family: 'Outfit', weight: '600' });
registerFont(path.join(fontsDir, 'Outfit-Regular.ttf'), { family: 'Outfit', weight: '400' });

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

function drawCircleAvatar(ctx, img, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    ctx.restore();
}

async function loadAvatarSafe(url) {
    try { return await loadImage(url); } catch {
        const c = createCanvas(128, 128), cx = c.getContext('2d');
        cx.fillStyle = '#5865F2';
        cx.beginPath(); cx.arc(64, 64, 64, 0, Math.PI * 2); cx.fill();
        cx.fillStyle = '#fff'; cx.font = '800 48px Outfit';
        cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('?', 64, 64);
        return await loadImage(c.toBuffer('image/png'));
    }
}

function shortName(name, max = 14) {
    return name.length > max ? name.slice(0, max - 1) + '...' : name;
}

function truncateToWidth(ctx, text, maxWidth) {
    let out = String(text ?? '');
    if (ctx.measureText(out).width <= maxWidth) {
        return out;
    }

    while (out.length > 0 && ctx.measureText(out + '...').width > maxWidth) {
        out = out.slice(0, -1);
    }

    return (out || '').trim() + '...';
}

function wrapTextToLines(ctx, text, maxWidth, maxLines = 2) {
    const clean = String(text ?? '').trim();
    if (!clean) {
        return ['-'];
    }

    const words = clean.split(/\s+/);
    const lines = [];
    let i = 0;

    while (i < words.length && lines.length < maxLines) {
        if (lines.length === maxLines - 1) {
            const rest = words.slice(i).join(' ');
            lines.push(truncateToWidth(ctx, rest, maxWidth));
            break;
        }

        let line = words[i];
        i++;

        while (i < words.length) {
            const candidate = line + ' ' + words[i];
            if (ctx.measureText(candidate).width > maxWidth) {
                break;
            }
            line = candidate;
            i++;
        }

        if (ctx.measureText(line).width > maxWidth) {
            line = truncateToWidth(ctx, line, maxWidth);
        }

        lines.push(line);
    }

    return lines.length ? lines : ['-'];
}

function getFittedStatValue(ctx, text, maxWidth, maxLines = 2, startSize = 28, minSize = 14) {
    for (let size = startSize; size >= minSize; size -= 2) {
        ctx.font = `800 ${size}px Outfit`;
        const lines = wrapTextToLines(ctx, text, maxWidth, maxLines);
        const widest = Math.max(...lines.map(line => ctx.measureText(line).width));

        if (widest <= maxWidth) {
            return { fontSize: size, lines };
        }
    }

    ctx.font = `800 ${minSize}px Outfit`;
    return {
        fontSize: minSize,
        lines: wrapTextToLines(ctx, text, maxWidth, maxLines)
    };
}

// Gender-based color themes - brighter version
function getTheme(userGender, bffGender) {
    const male = {
        primary: '#6c9fff', glow: '#4d8aff', accent: '#a8c8ff', text: '#e0ecff',
        bg1: '#0e1528', bg2: '#162040', ring: '#5a92ff'
    };
    const female = {
        primary: '#ff7eb8', glow: '#ff5da0', accent: '#ffb0d5', text: '#ffe4f0',
        bg1: '#1c0e18', bg2: '#2e1530', ring: '#ff6bab'
    };
    const mixed = {
        primary: '#b88aff', glow: '#9d6bff', accent: '#d4b8ff', text: '#eee0ff',
        bg1: '#140e22', bg2: '#201538', ring: '#a87bef'
    };

    if (userGender === 'Erkek' && bffGender === 'Erkek') return { left: male, right: male, card: male };
    if (userGender === 'Kadın' && bffGender === 'Kadın') return { left: female, right: female, card: female };
    if (userGender === 'Erkek' && bffGender === 'Kadın') return { left: male, right: female, card: mixed };
    if (userGender === 'Kadın' && bffGender === 'Erkek') return { left: female, right: male, card: mixed };
    return { left: mixed, right: mixed, card: mixed };
}

// Level configs
function getLevelInfo(level) {
    const map = {
        'En Iyi Dost': { color: '#fbbf24', icon: '*', tag: 'EN IYI DOST' },
        'Yakin Arkadas': { color: '#a78bfa', icon: '+', tag: 'YAKIN ARKADAS' },
        'Arkadas': { color: '#60a5fa', icon: '~', tag: 'ARKADAS' },
        'Tanidik': { color: '#94a3b8', icon: '-', tag: 'TANIDIK' },
        'Yeni': { color: '#7dd3fc', icon: '.', tag: 'YENI' }
    };
    // Normalize Turkish chars for matching
    const normalized = level.replace(/İ/g, 'I').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/Ş/g, 'S').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ç/g, 'c').replace(/ğ/g, 'g');
    for (const [key, val] of Object.entries(map)) {
        if (normalized.toLowerCase().includes(key.toLowerCase())) return { ...val, label: level };
    }
    return { color: '#7dd3fc', icon: '.', tag: level.toUpperCase(), label: level };
}

async function createFriendshipCard(opts) {
    const W = 820, H = 400;
    const SCALE = 1.0;
    const canvas = createCanvas(Math.round(W * SCALE), Math.round(H * SCALE));
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    const theme = getTheme(opts.user.gender, opts.bff.gender);
    const lvl = getLevelInfo(opts.level);

    // ─── Background with gradient ───
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, theme.card.bg1);
    bg.addColorStop(0.4, theme.card.bg2);
    bg.addColorStop(1, theme.card.bg1);
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, 18);
    ctx.fill();

    // Ambient glow orbs (brighter)
    const drawOrb = (x, y, r, color, opacity = '25') => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color + opacity);
        g.addColorStop(0.6, color + '10');
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    drawOrb(160, 120, 200, theme.left.glow, '28');
    drawOrb(W - 160, 120, 200, theme.right.glow, '28');
    drawOrb(W / 2, 110, 120, lvl.color, '15');

    // Subtle grid pattern
    ctx.strokeStyle = 'rgba(255,255,255,0.015)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < W; i += 40) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
    }
    for (let i = 0; i < H; i += 40) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke();
    }

    // ─── Top accent bar ───
    const topG = ctx.createLinearGradient(0, 0, W, 0);
    topG.addColorStop(0, 'transparent');
    topG.addColorStop(0.15, theme.left.primary + '80');
    topG.addColorStop(0.5, lvl.color);
    topG.addColorStop(0.85, theme.right.primary + '80');
    topG.addColorStop(1, 'transparent');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, W, 3);

    // ─── Header: Title + Level badge ───
    ctx.font = '600 12px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.40)';
    ctx.textAlign = 'left';
    ctx.letterSpacing = '2px';
    ctx.fillText('ARKADASLIK KARTI', 30, 30);
    ctx.letterSpacing = '0px';

    // Level badge (pill shape) top-right
    const badgeText = lvl.tag;
    ctx.font = '800 11px Outfit';
    const badgeW = ctx.measureText(badgeText).width + 20;
    const badgeX = W - 28 - badgeW;
    const badgeY = 16;
    const badgeH = 22;

    ctx.fillStyle = lvl.color + '20';
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 11);
    ctx.fill();
    ctx.strokeStyle = lvl.color + '60';
    ctx.lineWidth = 1;
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 11);
    ctx.stroke();

    ctx.fillStyle = lvl.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2);
    ctx.textBaseline = 'alphabetic';

    // ─── Avatars ───
    const [userImg, bffImg] = await Promise.all([
        loadAvatarSafe(opts.user.avatarURL),
        loadAvatarSafe(opts.bff.avatarURL)
    ]);

    const avY = 120, avR = 50;
    const userX = 160, bffX = W - 160;

    // Avatar outer glow ring
    const drawAvatarGlow = (x, y, r, color) => {
        ctx.save();
        // Outer soft glow
        ctx.shadowColor = color;
        ctx.shadowBlur = 25;
        ctx.beginPath();
        ctx.arc(x, y, r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = color + 'cc';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();

        // Inner subtle ring
        ctx.beginPath();
        ctx.arc(x, y, r + 1, 0, Math.PI * 2);
        ctx.strokeStyle = color + '40';
        ctx.lineWidth = 1;
        ctx.stroke();
    };

    drawAvatarGlow(userX, avY, avR, theme.left.ring);
    drawCircleAvatar(ctx, userImg, userX, avY, avR);

    drawAvatarGlow(bffX, avY, avR, theme.right.ring);
    drawCircleAvatar(ctx, bffImg, bffX, avY, avR);

    // Usernames
    ctx.font = '600 16px Outfit';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(shortName(opts.user.displayName), userX, avY + avR + 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(shortName(opts.bff.displayName), bffX, avY + avR + 22);

    // ─── Connection line ───
    const lineY = avY;
    const lineL = userX + avR + 20;
    const lineR = bffX - avR - 20;

    // Gradient dashed line
    const lineG = ctx.createLinearGradient(lineL, 0, lineR, 0);
    lineG.addColorStop(0, theme.left.primary + '80');
    lineG.addColorStop(0.5, lvl.color + 'cc');
    lineG.addColorStop(1, theme.right.primary + '80');
    ctx.strokeStyle = lineG;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(lineL, lineY);
    ctx.lineTo(lineR, lineY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center badge circle
    const cx2 = W / 2;
    ctx.save();
    ctx.shadowColor = lvl.color;
    ctx.shadowBlur = 22;

    // Fill bg
    const badgeBg = ctx.createRadialGradient(cx2, lineY, 0, cx2, lineY, 26);
    badgeBg.addColorStop(0, theme.card.bg2);
    badgeBg.addColorStop(1, theme.card.bg1);
    ctx.fillStyle = badgeBg;
    ctx.beginPath();
    ctx.arc(cx2, lineY, 26, 0, Math.PI * 2);
    ctx.fill();

    // Border
    ctx.strokeStyle = lvl.color + '90';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx2, lineY, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Badge text
    ctx.font = '800 15px Outfit';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = lvl.color;
    ctx.fillText('BFF', cx2, lineY);
    ctx.textBaseline = 'alphabetic';

    // ─── Stats area ───
    const statsY = 210;
    const statsH = 110;

    // Glass effect background
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    roundRect(ctx, 50, statsY, W - 100, statsH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    roundRect(ctx, 50, statsY, W - 100, statsH, 16);
    ctx.stroke();

    const statItems = [
        { label: 'MESAJ', value: opts.messages.toLocaleString('tr-TR'), color: theme.left.primary, sub: 'mesaj' },
        { label: 'SES', value: opts.voiceText || '0s', color: theme.right.primary, sub: 'birlikte' },
        { label: 'SERI', value: opts.streak > 0 ? `${opts.streak}` : '-', color: '#fbbf24', sub: opts.streak > 0 ? 'gun' : '' },
        { label: 'REKOR', value: opts.bestStreak > 0 ? `${opts.bestStreak}` : '-', color: '#f472b6', sub: opts.bestStreak > 0 ? 'gun' : '' }
    ];

    const colW = (W - 100) / statItems.length;
    for (let i = 0; i < statItems.length; i++) {
        const sx = 50 + colW * i + colW / 2;
        const sy = statsY + 18;
        const maxValueWidth = colW - 24;
        const fittedValue = getFittedStatValue(ctx, statItems[i].value, maxValueWidth, 2, 28, 14);
        const valueLineHeight = fittedValue.fontSize + 2;
        const valueBaseY = fittedValue.lines.length > 1 ? sy + 18 : sy + 30;

        // Value - fit-to-column (prevents overflow)
        ctx.font = `800 ${fittedValue.fontSize}px Outfit`;
        ctx.textAlign = 'center';
        ctx.fillStyle = statItems[i].color;
        fittedValue.lines.forEach((line, lineIndex) => {
            ctx.fillText(line, sx, valueBaseY + (lineIndex * valueLineHeight));
        });

        // Sub label
        if (statItems[i].sub) {
            ctx.font = '400 12px Outfit';
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fillText(statItems[i].sub, sx, sy + 58);
        }

        // Category label at bottom
        ctx.font = '600 10px Outfit';
        ctx.fillStyle = statItems[i].color + '70';
        ctx.fillText(statItems[i].label, sx, sy + 76);

        // Divider line between columns
        if (i < statItems.length - 1) {
            const dx = 50 + colW * (i + 1);
            const dg = ctx.createLinearGradient(0, statsY + 15, 0, statsY + statsH - 15);
            dg.addColorStop(0, 'transparent');
            dg.addColorStop(0.5, 'rgba(255,255,255,0.08)');
            dg.addColorStop(1, 'transparent');
            ctx.strokeStyle = dg;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(dx, statsY + 15);
            ctx.lineTo(dx, statsY + statsH - 15);
            ctx.stroke();
        }
    }

    // ─── Footer ───
    const footY = H - 50;

    // Footer separator line
    const footDivG = ctx.createLinearGradient(70, 0, W - 70, 0);
    footDivG.addColorStop(0, 'transparent');
    footDivG.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    footDivG.addColorStop(1, 'transparent');
    ctx.strokeStyle = footDivG;
    ctx.beginPath();
    ctx.moveTo(70, footY);
    ctx.lineTo(W - 70, footY);
    ctx.stroke();

    // First interaction date (left)
    ctx.font = '400 12px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.textAlign = 'left';
    if (opts.firstDate) {
        ctx.fillText('Ilk etkilesim: ' + opts.firstDate, 60, footY + 25);
    }

    // Server name (right)
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = '400 12px Outfit';
    ctx.fillText(opts.serverName || '', W - 60, footY + 25);

    // ─── Bottom accent bar ───
    const botG = ctx.createLinearGradient(0, 0, W, 0);
    botG.addColorStop(0, 'transparent');
    botG.addColorStop(0.15, theme.left.primary + '60');
    botG.addColorStop(0.5, lvl.color + '90');
    botG.addColorStop(0.85, theme.right.primary + '60');
    botG.addColorStop(1, 'transparent');
    ctx.fillStyle = botG;
    ctx.fillRect(0, H - 3, W, 3);

    return canvas.toBuffer('image/png');
}

module.exports = { createFriendshipCard };

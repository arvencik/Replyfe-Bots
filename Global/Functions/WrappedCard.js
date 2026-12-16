const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');

const fontsDir = path.join(__dirname, '../../Server/Voucher/_commands/Economy/_fonts');
try {
    registerFont(path.join(fontsDir, 'Outfit-Black.ttf'), { family: 'Outfit', weight: '900' });
    registerFont(path.join(fontsDir, 'Outfit-ExtraBold.ttf'), { family: 'Outfit', weight: '800' });
    registerFont(path.join(fontsDir, 'Outfit-SemiBold.ttf'), { family: 'Outfit', weight: '600' });
    registerFont(path.join(fontsDir, 'Outfit-Regular.ttf'), { family: 'Outfit', weight: '400' });
} catch {}

const W = 600, H = 900;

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

function drawCircleImage(ctx, img, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    ctx.restore();
}

function truncate(text, max) {
    return text && text.length > max ? text.slice(0, max - 1) + '…' : (text || '—');
}

function formatMs(ms) {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    if (h > 0) return `${h}s ${m}dk`;
    return `${m}dk`;
}

async function safeLoadImage(url) {
    try { return await loadImage(url); } catch {
        const c = createCanvas(128, 128), cx = c.getContext('2d');
        cx.fillStyle = '#5865F2';
        cx.beginPath(); cx.arc(64, 64, 64, 0, Math.PI * 2); cx.fill();
        return await loadImage(c.toBuffer('image/png'));
    }
}

function drawBackground(ctx, accent1, accent2) {
    // Deep dark gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#080810');
    bg.addColorStop(0.5, '#0d0d1c');
    bg.addColorStop(1, '#080810');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Glow blobs
    const g1 = ctx.createRadialGradient(W * 0.2, H * 0.15, 0, W * 0.2, H * 0.15, 280);
    g1.addColorStop(0, accent1 + '30');
    g1.addColorStop(1, 'transparent');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W * 0.8, H * 0.75, 0, W * 0.8, H * 0.75, 250);
    g2.addColorStop(0, accent2 + '28');
    g2.addColorStop(1, 'transparent');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.022)';
    ctx.lineWidth = 1;
    for (let i = 0; i < W; i += 40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke(); }
    for (let i = 0; i < H; i += 40) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke(); }
}

function drawSlideIndicator(ctx, current, total) {
    const dotR = 4, gap = 14, startX = W / 2 - ((total - 1) * gap) / 2;
    for (let i = 0; i < total; i++) {
        ctx.beginPath();
        ctx.arc(startX + i * gap, H - 28, dotR, 0, Math.PI * 2);
        ctx.fillStyle = i === current ? '#ffffff' : 'rgba(255,255,255,0.25)';
        ctx.fill();
    }
}

function drawWatermark(ctx, serverName) {
    ctx.font = '400 13px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.textAlign = 'center';
    ctx.fillText(`${serverName} • Wrapped`, W / 2, H - 52);
}

// ───────────────────────────────────────────────────────────────────────────
// SLIDE 1 — KAPAK
// ───────────────────────────────────────────────────────────────────────────
async function drawSlide1({ avatarURL, displayName, month, year, totalSlides }) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    drawBackground(ctx, '#a855f7', '#3b82f6');

    // Avatar (büyük, ortalı)
    const avatar = await safeLoadImage(avatarURL);
    const AVATAR_R = 90;
    const avatarX = W / 2, avatarY = 260;

    // Glow ring
    const ringGrad = ctx.createRadialGradient(avatarX, avatarY, AVATAR_R - 10, avatarX, avatarY, AVATAR_R + 20);
    ringGrad.addColorStop(0, '#a855f760');
    ringGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = ringGrad;
    ctx.beginPath(); ctx.arc(avatarX, avatarY, AVATAR_R + 30, 0, Math.PI * 2); ctx.fill();

    // Avatar border
    ctx.save();
    ctx.beginPath(); ctx.arc(avatarX, avatarY, AVATAR_R + 4, 0, Math.PI * 2);
    const border = ctx.createLinearGradient(avatarX - AVATAR_R, avatarY - AVATAR_R, avatarX + AVATAR_R, avatarY + AVATAR_R);
    border.addColorStop(0, '#a855f7');
    border.addColorStop(1, '#3b82f6');
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    drawCircleImage(ctx, avatar, avatarX, avatarY, AVATAR_R);

    // WRAPPED başlık
    ctx.font = '900 64px Outfit';
    ctx.textAlign = 'center';
    const titleGrad = ctx.createLinearGradient(50, 0, W - 50, 0);
    titleGrad.addColorStop(0, '#c084fc');
    titleGrad.addColorStop(1, '#93c5fd');
    ctx.fillStyle = titleGrad;
    ctx.fillText('WRAPPED', W / 2, 147);

    // Yıldız süsü
    ctx.font = '400 22px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillText('* * *', W / 2, 185);

    // Kullanıcı adı
    ctx.font = '600 28px Outfit';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(truncate(displayName, 20), W / 2, avatarY + AVATAR_R + 48);

    // Ay & yıl
    ctx.font = '400 18px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(`${month} ${year} Raporu`, W / 2, avatarY + AVATAR_R + 78);

    // Alt açıklama
    ctx.font = '400 15px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillText('Bu ay seni neler bekledi? Kaydır ve keşfet.', W / 2, avatarY + AVATAR_R + 480 - 280);

    drawSlideIndicator(ctx, 0, totalSlides);
    return canvas.toBuffer('image/png');
}

// ───────────────────────────────────────────────────────────────────────────
// SLIDE 2 — MÜZİK
// ───────────────────────────────────────────────────────────────────────────
async function drawSlide2({ songs, totalSlides, serverName }) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    drawBackground(ctx, '#10b981', '#1db954');

    // Başlık
    ctx.font = '900 42px Outfit';
    ctx.textAlign = 'center';
    const tg = ctx.createLinearGradient(0, 0, W, 0);
    tg.addColorStop(0, '#34d399');
    tg.addColorStop(1, '#6ee7b7');
    ctx.fillStyle = tg;
    ctx.fillText('MUZiK', W / 2, 90);

    ctx.font = '400 17px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText('Son dinlediklerin', W / 2, 120);

    // Spotify logo badge
    ctx.fillStyle = '#1db95422';
    roundRect(ctx, W / 2 - 70, 138, 140, 32, 16);
    ctx.fill();
    ctx.font = '600 14px Outfit';
    ctx.fillStyle = '#1db954';
    ctx.fillText('♫ Spotify Geçmişi', W / 2, 158);

    const startY = 210;
    const rowH = 100;

    for (let i = 0; i < Math.min(songs.length, 5); i++) {
        const song = songs[i];
        const y = startY + i * rowH;

        // Card bg
        ctx.fillStyle = i === 0 ? 'rgba(29,185,84,0.14)' : 'rgba(255,255,255,0.04)';
        roundRect(ctx, 40, y, W - 80, rowH - 10, 16);
        ctx.fill();

        if (i === 0) {
            ctx.strokeStyle = '#1db95440';
            ctx.lineWidth = 1.5;
            roundRect(ctx, 40, y, W - 80, rowH - 10, 16);
            ctx.stroke();
        }

        // Sıra numarası
        ctx.font = '800 22px Outfit';
        ctx.textAlign = 'left';
        ctx.fillStyle = i === 0 ? '#1db954' : 'rgba(255,255,255,0.25)';
        ctx.fillText(`${i + 1}`, 58, y + 36);

        // Şarkı adı
        ctx.font = '600 17px Outfit';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(truncate(song.name, 26), 86, y + 33);

        // Sanatçı
        ctx.font = '400 13px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillText(truncate(song.artist, 30), 86, y + 54);

        // Tarih
        if (song.date) {
            const d = new Date(song.date);
            const dateStr = `${d.getDate()}.${(d.getMonth() + 1).toString().padStart(2, '0')}`;
            ctx.font = '400 12px Outfit';
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            ctx.textAlign = 'right';
            ctx.fillText(dateStr, W - 58, y + 54);
            ctx.textAlign = 'left';
        }
    }

    if (songs.length === 0) {
        ctx.font = '400 16px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.textAlign = 'center';
        ctx.fillText('Bu dönem Spotify geçmişi yok.', W / 2, 430);
        ctx.font = '400 13px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillText('.spo komutuyla Spotify dinlerken kaydedersin.', W / 2, 460);
    }

    drawWatermark(ctx, serverName);
    drawSlideIndicator(ctx, 1, totalSlides);
    return canvas.toBuffer('image/png');
}

// ───────────────────────────────────────────────────────────────────────────
// SLIDE 3 — SES & AKTİVİTE
// ───────────────────────────────────────────────────────────────────────────
async function drawSlide3({ totalVoiceMs, totalMessages, topChannels, serverName, totalSlides, guild }) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    drawBackground(ctx, '#6366f1', '#8b5cf6');

    ctx.font = '900 42px Outfit';
    ctx.textAlign = 'center';
    const tg = ctx.createLinearGradient(0, 0, W, 0);
    tg.addColorStop(0, '#818cf8');
    tg.addColorStop(1, '#c4b5fd');
    ctx.fillStyle = tg;
    ctx.fillText('AKTiViTE', W / 2, 90);

    ctx.font = '400 17px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText('Tüm zamanların istatistikleri', W / 2, 120);

    // Büyük stat kartları
    const drawBigStat = (label, value, x, y, w, h, color) => {
        ctx.fillStyle = color + '18';
        roundRect(ctx, x, y, w, h, 20);
        ctx.fill();
        ctx.strokeStyle = color + '40';
        ctx.lineWidth = 1.5;
        roundRect(ctx, x, y, w, h, 20);
        ctx.stroke();

        ctx.font = '800 28px Outfit';
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.fillText(value, x + w / 2, y + 44);

        ctx.font = '400 13px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText(label, x + w / 2, y + 64);
    };

    const halfW = (W - 100) / 2;
    drawBigStat('Toplam Ses', formatMs(totalVoiceMs), 40, 148, halfW, 84, '#818cf8');
    drawBigStat('Toplam Mesaj', totalMessages.toLocaleString('tr-TR'), 60 + halfW, 148, halfW, 84, '#c084fc');

    // En çok vakit geçirilen kanallar
    ctx.font = '600 17px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'left';
    ctx.fillText('En Cok Gittigin Kanallar', 40, 284);

    const channelColors = ['#818cf8', '#a78bfa', '#c4b5fd'];
    for (let i = 0; i < Math.min(topChannels.length, 5); i++) {
        const ch = topChannels[i];
        const y = 308 + i * 82;

        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        roundRect(ctx, 40, y, W - 80, 72, 14);
        ctx.fill();

        // Bar
        const maxMs = topChannels[0]?.ms || 1;
        const barW = Math.max(4, ((ch.ms / maxMs) * (W - 160)));
        const barColor = channelColors[i] || '#ffffff40';

        ctx.fillStyle = barColor + '22';
        roundRect(ctx, 56, y + 42, W - 112, 12, 6);
        ctx.fill();

        ctx.fillStyle = barColor;
        roundRect(ctx, 56, y + 42, barW, 12, 6);
        ctx.fill();

        ctx.font = '600 15px Outfit';
        ctx.fillStyle = channelColors[i] || '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(`${i + 1}. ${truncate(ch.name, 28)}`, 56, y + 28);

        ctx.font = '400 12px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.textAlign = 'right';
        ctx.fillText(formatMs(ch.ms), W - 56, y + 28);
        ctx.textAlign = 'left';
    }

    if (topChannels.length === 0) {
        ctx.font = '400 15px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.textAlign = 'center';
        ctx.fillText('Henüz kanal verisi yok.', W / 2, 400);
    }

    drawWatermark(ctx, serverName);
    drawSlideIndicator(ctx, 2, totalSlides);
    return canvas.toBuffer('image/png');
}

// ───────────────────────────────────────────────────────────────────────────
// SLIDE 4 — ARKADAŞLAR
// ───────────────────────────────────────────────────────────────────────────
async function drawSlide4({ topFriends, serverName, totalSlides }) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    drawBackground(ctx, '#f43f5e', '#ec4899');

    ctx.font = '900 42px Outfit';
    ctx.textAlign = 'center';
    const tg = ctx.createLinearGradient(0, 0, W, 0);
    tg.addColorStop(0, '#fb7185');
    tg.addColorStop(1, '#f9a8d4');
    ctx.fillStyle = tg;
    ctx.fillText('ARKADASLAR', W / 2, 90);

    ctx.font = '400 17px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText('Bu ay en çok etkileşimde olduğun kişiler', W / 2, 120);

    const medals = ['1.', '2.', '3.', '4.', '5.'];
    const colors = ['#fbbf24', '#94a3b8', '#b97333', '#c084fc', '#60a5fa'];

    if (topFriends.length === 0) {
        ctx.font = '400 16px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.textAlign = 'center';
        ctx.fillText('Bu ay henüz etkileşim verisi yok.', W / 2, 430);
    }

    for (let i = 0; i < Math.min(topFriends.length, 5); i++) {
        const f = topFriends[i];
        const y = 160 + i * 122;

        // Card
        ctx.fillStyle = i === 0 ? 'rgba(251,191,36,0.08)' : 'rgba(255,255,255,0.04)';
        roundRect(ctx, 40, y, W - 80, 110, 18);
        ctx.fill();
        if (i === 0) {
            ctx.strokeStyle = '#fbbf2440';
            ctx.lineWidth = 1.5;
            roundRect(ctx, 40, y, W - 80, 110, 18);
            ctx.stroke();
        }

        // Avatar
        const avatarSize = 54;
        if (f.avatarImg) {
            // Glow
            ctx.save();
            ctx.shadowColor = colors[i];
            ctx.shadowBlur = 14;
            drawCircleImage(ctx, f.avatarImg, 80, y + 55, avatarSize / 2);
            ctx.restore();
            drawCircleImage(ctx, f.avatarImg, 80, y + 55, avatarSize / 2);
        } else {
            ctx.fillStyle = colors[i] + '33';
            ctx.beginPath(); ctx.arc(80, y + 55, avatarSize / 2, 0, Math.PI * 2); ctx.fill();
            ctx.font = '800 20px Outfit';
            ctx.fillStyle = colors[i];
            ctx.textAlign = 'center';
            ctx.fillText((f.name || '?')[0].toUpperCase(), 80, y + 62);
        }

        // Madalya
        ctx.font = '22px Outfit';
        ctx.textAlign = 'left';
        ctx.fillText(medals[i] || `${i + 1}.`, 116, y + 36);

        // İsim
        ctx.font = '600 17px Outfit';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(truncate(f.name || 'Bilinmiyor', 22), 148, y + 38);

        // Stats
        const statParts = [];
        if (f.messages > 0) statParts.push(`${f.messages} mesaj`);
        if (f.voiceMs > 0) statParts.push(formatMs(f.voiceMs));
        ctx.font = '400 13px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText(statParts.join('  •  ') || 'Etkileşim verisi yok', 148, y + 62);

        // Toplam skor badge
        const score = f.messages + Math.floor(f.voiceMs / 60000);
        ctx.fillStyle = colors[i] + '20';
        roundRect(ctx, W - 130, y + 36, 86, 28, 14);
        ctx.fill();
        ctx.font = '600 13px Outfit';
        ctx.fillStyle = colors[i];
        ctx.textAlign = 'center';
        ctx.fillText(`${score} puan`, W - 87, y + 54);
        ctx.textAlign = 'left';
    }

    drawWatermark(ctx, serverName);
    drawSlideIndicator(ctx, 3, totalSlides);
    return canvas.toBuffer('image/png');
}

// ───────────────────────────────────────────────────────────────────────────
// SLIDE 5 — KİŞİLİK & ÖZET
// ───────────────────────────────────────────────────────────────────────────
async function drawSlide5({ personality, coin, voiceMs, messages, serverName, totalSlides }) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    drawBackground(ctx, '#f59e0b', '#ef4444');

    ctx.font = '900 42px Outfit';
    ctx.textAlign = 'center';
    const tg = ctx.createLinearGradient(0, 0, W, 0);
    tg.addColorStop(0, '#fbbf24');
    tg.addColorStop(1, '#f87171');
    ctx.fillStyle = tg;
    ctx.fillText('PROFiLiN', W / 2, 90);

    ctx.font = '400 17px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText('Kişilik tipin & özet', W / 2, 120);

    // Kişilik tipi kartı
    ctx.fillStyle = 'rgba(251,191,36,0.1)';
    roundRect(ctx, 40, 148, W - 80, 160, 22);
    ctx.fill();
    ctx.strokeStyle = '#fbbf2440';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 40, 148, W - 80, 160, 22);
    ctx.stroke();

    ctx.font = '800 48px Outfit';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(personality.title[0], W / 2, 215);

    ctx.font = '700 22px Outfit';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(personality.title, W / 2, 254);

    ctx.font = '400 14px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(personality.desc, W / 2, 283);

    // Özet istatistikler (2x2 grid)
    const stats = [
        { label: 'Ses Suresi', value: formatMs(voiceMs || 0) },
        { label: 'Mesaj', value: (messages || 0).toLocaleString('tr-TR') },
        { label: 'Coin', value: (coin || 0).toLocaleString('tr-TR') },
        { label: 'Ay', value: new Date().toLocaleDateString('tr-TR', { month: 'long' }) }
    ];

    const statW = (W - 100) / 2;
    const statH = 86;
    const statStartY = 336;

    for (let i = 0; i < stats.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 40 + col * (statW + 20);
        const y = statStartY + row * (statH + 12);

        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        roundRect(ctx, x, y, statW, statH, 16);
        ctx.fill();

        ctx.font = '700 22px Outfit';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(stats[i].value, x + statW / 2, y + 40);

        ctx.font = '400 12px Outfit';
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillText(stats[i].label, x + statW / 2, y + 62);
    }

    // Alt kapanış
    ctx.font = '600 16px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.fillText('Herkese iyi eglenceler dileriz!', W / 2, 566);

    ctx.font = '400 13px Outfit';
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillText('Bir sonraki rapor gelecek ay paylaşılacak.', W / 2, 590);

    drawWatermark(ctx, serverName);
    drawSlideIndicator(ctx, 4, totalSlides);
    return canvas.toBuffer('image/png');
}

// ───────────────────────────────────────────────────────────────────────────
// Kişilik hesapla
// ───────────────────────────────────────────────────────────────────────────
function getPersonality(voiceMs, messages) {
    const voiceH = voiceMs / 3600000;
    const ratio = messages > 0 ? voiceH / messages : voiceH;

    if (voiceH > 50 && messages > 500) return { emoji: '🦁', title: 'Sosyal Aslan', desc: 'Hem seste hem chatte efsanesin.' };
    if (voiceH > 50) return { emoji: '🎙️', title: 'Ses Canavarı', desc: 'Kanalları kapatmazsın.' };
    if (messages > 500) return { emoji: '⌨️', title: 'Klavye Delikanlısı', desc: 'Mesaj hızın rakipsiz.' };
    if (voiceH > 10 && messages < 50) return { emoji: '🦉', title: 'Sessiz Gözlemci', desc: 'Seste durur, ya azcık konuşursun.' };
    if (voiceH < 2 && messages < 20) return { emoji: '👻', title: 'Hayalet Üye', desc: 'Bu ay sessiz geçirdik...' };
    if (voiceH > 20) return { emoji: '🎮', title: 'Kanal Solucanı', desc: 'Vakit varsa kanaltasın.' };
    return { emoji: '⭐', title: 'Dengeli Üye', desc: 'Hem yazdın hem konuştun.' };
}

// ───────────────────────────────────────────────────────────────────────────
// ANA FONKSİYON
// ───────────────────────────────────────────────────────────────────────────
async function generateWrapped({ member, guild, userData, statsData, friendData, coin }) {
    const TOTAL_SLIDES = 5;
    const serverName = guild.name;
    const displayName = member.displayName || member.user.username;
    const avatarURL = member.user.displayAvatarURL({ extension: 'png', size: 256 });

    const now = new Date();
    const monthNames = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
        'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    // Geçen ay
    const reportMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const reportYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const monthName = monthNames[reportMonth];

    // SpotifyHistory - en yeni önce
    const songs = [...(userData.SpotifyHistory || [])].reverse().slice(0, 5);

    // En çok vakit geçirilen kanallar — allVoice: {dayKey: {channelId: ms}}
    const allVoice = statsData?.allVoice || {};
    const channelTotals = {};
    for (const dayData of Object.values(allVoice)) {
        for (const [channelId, ms] of Object.entries(dayData || {})) {
            channelTotals[channelId] = (channelTotals[channelId] || 0) + ms;
        }
    }
    const topChannels = Object.entries(channelTotals)
        .map(([id, ms]) => {
            const ch = guild.channels.cache.get(id);
            return { name: ch ? ch.name : `Kanal (${id.slice(-4)})`, ms: ms || 0 };
        })
        .filter(c => c.ms > 0)
        .sort((a, b) => b.ms - a.ms)
        .slice(0, 5);

    // Ses ve mesaj (all-time)
    const totalVoiceMs = statsData?.lifeTotalVoiceStats || 0;
    const totalMessages = statsData?.lifeTotalChatStats || 0;

    // Aylık arkadaşlar (.lean() ile Map → plain object olarak gelir)
    const toPlain = (val) => {
        if (!val) return {};
        if (val instanceof Map) return Object.fromEntries(val);
        if (typeof val === 'object') return val;
        return {};
    };
    const replyMap = toPlain(friendData?.monthlyReplyStats);
    const voiceMap = toPlain(friendData?.monthlyVoiceStats);

    const allUIDs = new Set([...Object.keys(replyMap), ...Object.keys(voiceMap)]);
    const friendScores = [];
    for (const uid of allUIDs) {
        friendScores.push({
            uid,
            messages: replyMap[uid] || 0,
            voiceMs: voiceMap[uid] || 0,
            score: (replyMap[uid] || 0) + Math.floor((voiceMap[uid] || 0) / 60000)
        });
    }
    friendScores.sort((a, b) => b.score - a.score);

    // Arkadaş avatarlarını yükle (en fazla 5)
    const topFriends = [];
    for (const f of friendScores.slice(0, 5)) {
        let avatarImg = null;
        try {
            const u = await guild.members.fetch(f.uid).catch(() => null);
            const url = u ? u.user.displayAvatarURL({ extension: 'png', size: 64 }) : null;
            if (url) avatarImg = await loadImage(url).catch(() => null);
            topFriends.push({
                name: u ? (u.displayName || u.user.username) : f.uid.slice(0, 8),
                messages: f.messages,
                voiceMs: f.voiceMs,
                score: f.score,
                avatarImg
            });
        } catch {}
    }

    const personality = getPersonality(totalVoiceMs, totalMessages);

    // Canvas üret
    const [slide1, slide2, slide3, slide4, slide5] = await Promise.all([
        drawSlide1({ avatarURL, displayName, month: monthName, year: reportYear, totalSlides: TOTAL_SLIDES }),
        drawSlide2({ songs, totalSlides: TOTAL_SLIDES, serverName }),
        drawSlide3({ totalVoiceMs, totalMessages, topChannels, serverName, totalSlides: TOTAL_SLIDES, guild }),
        drawSlide4({ topFriends, serverName, totalSlides: TOTAL_SLIDES }),
        drawSlide5({ personality, coin, voiceMs: totalVoiceMs, messages: totalMessages, serverName, totalSlides: TOTAL_SLIDES })
    ]);

    return [slide1, slide2, slide3, slide4, slide5];
}

module.exports = { generateWrapped };

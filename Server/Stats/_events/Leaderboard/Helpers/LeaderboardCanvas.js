const { createCanvas, loadImage, registerFont } = require('canvas');
const { AttachmentBuilder } = require('discord.js');
const { join } = require('path');
const moment = require('moment');
require('moment-duration-format');

registerFont(join(__dirname, "../../../../Voucher/Assets/fonts/theboldfont.ttf"), { family: "TheBoldFont" });

const avatarCache = new Map();

function formatDuration(ms) {
    if (isNaN(ms) || ms < 1000) return "0 dk.";
    return moment.duration(ms).format('d [gün] h [saat] m [dk.]');
}

async function createLeaderboardCanvas(guild, stats, days = 1) {
    const canvas = createCanvas(1200, 520);
    const ctx = canvas.getContext('2d');

    const avatarMap = new Map();
    const allUsers = [];
    Object.values(stats).forEach(catData => {
        if (catData) allUsers.push(...catData.slice(0, 3));
    });

    const DEFAULT_AVATAR = "https://cdn.discordapp.com/embed/avatars/0.png";

    await Promise.all(allUsers.map(async u => {
        const member = guild.members.cache.get(u.userID);
        // forceStatic: true ile .webp yerine .png gelir, canvas uyumlu olur
        const url = member ? member.displayAvatarURL({ extension: 'png', size: 128, forceStatic: true }) : DEFAULT_AVATAR;

        if (avatarCache.has(url)) {
            avatarMap.set(u.userID, avatarCache.get(url));
        } else {
            try {
                const img = await loadImage(url);
                avatarCache.set(url, img);
                avatarMap.set(u.userID, img);
            } catch (e) {
                // İlk URL başarısız olursa default avatar'ı dene
                try {
                    const fallback = await loadImage(DEFAULT_AVATAR);
                    avatarCache.set(url, fallback);
                    avatarMap.set(u.userID, fallback);
                } catch (e2) { }
            }
        }
    }));

    ctx.fillStyle = '#030303';
    ctx.fillRect(0, 0, 1200, 520);

    const glowColors = ['#5865F222', '#eb459e22', '#00ff8711'];
    glowColors.forEach((color, i) => {
        const x = i * 400 + 200;
        const y = 260;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, 600);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1200, 520);
    });

    ctx.globalAlpha = 0.02;
    for (let i = 0; i < 520; i += 3) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, i, 1200, 1);
    }
    ctx.globalAlpha = 1.0;

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px TheBoldFont';
    ctx.textAlign = 'left';
    ctx.fillText(`${days.toString()} GÜNLÜK LEADERBOARD ANALİZİ`, 40, 50);

    const headerLine = ctx.createLinearGradient(40, 65, 400, 65);
    headerLine.addColorStop(0, '#ffffff55');
    headerLine.addColorStop(1, 'transparent');
    ctx.fillStyle = headerLine;
    ctx.fillRect(40, 65, 1120, 1);

    const categories = [
        { name: 'MESAJ', data: stats.message, color: '#ff4b2b' },
        { name: 'SES', data: stats.voice, color: '#00d2ff' },
        { name: 'STREAM', data: stats.stream, color: '#a800ff' },
        { name: 'KAMERA', data: stats.camera, color: '#00ff87' },
        { name: 'DAVET', data: stats.invite, color: '#f9d423' }
    ];

    const colWidth = 224;
    const colGap = 8;
    const startX = 22;
    const startY = 110;

    for (let i = 0; i < categories.length; i++) {
        const cat = categories[i];
        const x = startX + (i * (colWidth + colGap));

        ctx.save();
        ctx.shadowColor = cat.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = cat.color;
        ctx.font = 'bold 16px TheBoldFont';
        ctx.textAlign = 'center';
        ctx.fillText(cat.name, x + colWidth / 2, startY - 20);
        ctx.restore();

        const top3 = (cat.data || []).slice(0, 3);

        for (let j = 0; j < 3; j++) {
            const rowY = startY + (j * 125);
            ctx.save();
            const cardGrad = ctx.createLinearGradient(x, rowY, x, rowY + 115);
            cardGrad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
            cardGrad.addColorStop(1, 'rgba(255, 255, 255, 0.01)');
            ctx.fillStyle = cardGrad;
            drawRoundedRect(ctx, x, rowY, colWidth, 115, 14);
            ctx.fill();

            ctx.fillStyle = cat.color;
            ctx.globalAlpha = 0.6;
            drawCustomShape(ctx, x, rowY + 10, 3, 95, 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();

            if (top3[j]) {
                const u = top3[j];
                const member = guild.members.cache.get(u.userID);
                const name = member ? member.displayName : "Bilinmiyor";
                const avatar = avatarMap.get(u.userID);

                if (avatar) {
                    ctx.save();
                    const avSize = 54;
                    const avX = x + 15;
                    const avY = rowY + 15;
                    ctx.beginPath();
                    drawRoundedRect(ctx, avX, avY, avSize, avSize, 12);
                    ctx.clip();
                    ctx.drawImage(avatar, avX, avY, avSize, avSize);
                    ctx.restore();

                    ctx.strokeStyle = cat.color + '66';
                    ctx.lineWidth = 2;
                    drawRoundedRect(ctx, avX, avY, avSize, avSize, 12);
                    ctx.stroke();
                } else {
                    ctx.fillStyle = 'rgba(255,255,255,0.05)';
                    drawRoundedRect(ctx, x + 15, rowY + 15, 54, 54, 12);
                    ctx.fill();
                }

                ctx.save();
                ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                drawRoundedRect(ctx, x + colWidth - 30, rowY + 10, 22, 22, 6);
                ctx.fill();
                ctx.fillStyle = cat.color;
                ctx.font = 'bold 12px TheBoldFont';
                ctx.textAlign = 'center';
                ctx.fillText(j + 1, x + colWidth - 19, rowY + 26);
                ctx.restore();

                ctx.textAlign = 'left';
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 14px TheBoldFont';
                ctx.fillText(name.length > 18 ? name.substring(0, 16) + "." : name, x + 18, rowY + 86);
                ctx.fillStyle = cat.color;
                ctx.font = 'bold 12px TheBoldFont';
                if (cat.name === 'MESAJ') {
                    ctx.fillText(`${u.total} Mesaj`, x + 18, rowY + 103);
                } else if (cat.name === 'DAVET') {
                    ctx.fillText(`${u.total} Davet`, x + 18, rowY + 103);
                } else {
                    ctx.fillText(formatDuration(u.total), x + 18, rowY + 103);
                }
            } else {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
                ctx.font = 'italic 12px TheBoldFont';
                ctx.textAlign = 'center';
                ctx.fillText("- VERİ YOK -", x + colWidth / 2, rowY + 60);
            }
        }
    }

    const footY = 480;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(40, footY, 1120, 1);
    ctx.textAlign = 'left';
    ctx.textAlign = 'right';
    ctx.globalAlpha = 0.8;
    ctx.font = 'bold 18px TheBoldFont';
    ctx.fillText("made by bgul", 1155, footY + 28);
    ctx.globalAlpha = 1.0;

    return new AttachmentBuilder(canvas.toBuffer(), { name: 'leaderboard.png' });
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function drawCustomShape(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width, y);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

module.exports = { createLeaderboardCanvas };

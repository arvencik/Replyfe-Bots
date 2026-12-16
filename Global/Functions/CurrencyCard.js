const { createCanvas, loadImage } = require('canvas');
const { AttachmentBuilder } = require('discord.js');
const moment = require('moment');
const Users = require('../Databases/Schemas/Client.Users');

async function createCurrencyCard(oldPrice, newPrice, serverName = "SUNUCU", guild = null) {
    try {
        const width = 850;
        const height = 500;
        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');

        const totalUsers = guild ? guild.memberCount : await Users.countDocuments();
        const aggregate = await Users.aggregate([
            {
                $match: {
                    Coin: { $ne: Infinity },
                    Gold: { $ne: Infinity }
                }
            },
            {
                $group: {
                    _id: null,
                    totalCoin: { $sum: { $ifNull: ["$Coin", 0] } },
                    totalGold: { $sum: { $ifNull: ["$Gold", 0] } }
                }
            }
        ]);

        const marketCapData = aggregate[0] || { totalCoin: 0, totalGold: 0 };
        const marketCap = global.formatNumber(marketCapData.totalCoin || 0);
        const totalLiquidity = global.formatNumber(marketCapData.totalGold || 0);



        // Manual Round Rect function
        const roundRect = (ctx, x, y, width, height, radius) => {
            if (typeof radius === 'undefined') radius = 0;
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
        };

        // --- BACKGROUND ---
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, '#0a0a12');
        gradient.addColorStop(0.5, '#13132e');
        gradient.addColorStop(1, '#0c0c1d');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        const isRising = newPrice > oldPrice;
        const mainColor = isRising ? '#00ffa3' : '#ff3e3e';

        // Glow Effect
        ctx.save();
        const radialGrad = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, 600);
        radialGrad.addColorStop(0, mainColor + '10');
        radialGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = radialGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();

        // Grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.lineWidth = 1;
        for (let i = 0; i < width; i += 40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, height); ctx.stroke(); }
        for (let i = 0; i < height; i += 40) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(width, i); ctx.stroke(); }

        // --- HEADER ---
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(0, 0, width, 80);

        ctx.font = 'bold 32px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(`${serverName.toUpperCase()} PİYASA ENDEKSİ`, 40, 48);

        ctx.font = '14px sans-serif';
        ctx.fillStyle = mainColor;
        ctx.fillText('• CANLI EKONOMİ VERİLERİ', 40, 68);

        // --- REALISTIC CHART (Candlestick style or smooth wave) ---
        const graphX = 40, graphY = 260, graphW = 450, graphH = 160;

        // Chart Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        roundRect(ctx, graphX, graphY, graphW, graphH, 10);
        ctx.fill();

        // Generate realistic points based on trend
        const points = [];
        const segments = 12;
        const step = graphW / segments;
        let lastY = graphH / 2;
        for (let i = 0; i <= segments; i++) {
            let volatility = Math.random() * 40 - 20;
            // Force final trend
            if (i > segments - 3) volatility += isRising ? -10 : 10;
            lastY = Math.max(20, Math.min(graphH - 20, lastY + volatility));
            points.push({ x: graphX + (i * step), y: graphY + lastY });
        }

        // Draw Line
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            const xc = (points[i].x + points[i - 1].x) / 2;
            const yc = (points[i].y + points[i - 1].y) / 2;
            ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, xc, yc);
        }
        ctx.shadowBlur = 15;
        ctx.shadowColor = mainColor;
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Area Fill
        ctx.lineTo(graphX + graphW, graphY + graphH);
        ctx.lineTo(graphX, graphY + graphH);
        const fillGrad = ctx.createLinearGradient(0, graphY, 0, graphY + graphH);
        fillGrad.addColorStop(0, mainColor + '40');
        fillGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // --- DATA BLOCKS ---
        const drawBlock = (x, y, w, h, label, value, color, desc) => {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
            roundRect(ctx, x, y, w, h, 15);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.stroke();

            ctx.font = '15px sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.fillText(label, x + 20, y + 35);

            ctx.font = 'bold 40px sans-serif';
            ctx.fillStyle = color || '#ffffff';
            ctx.fillText(value, x + 20, y + 80);

            ctx.font = '13px sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.fillText(desc, x + 20, y + 105);
            ctx.restore();
        };

        drawBlock(40, 110, 370, 130, "ÖNCEKİ KAPANIŞ", `${oldPrice} CP`, '#94a3b8', "Gece 00:00 borsa verisi");
        drawBlock(435, 110, 370, 130, "GÜNCEL DEĞER", `${newPrice} CP`, mainColor, isRising ? "▲ Piyasada Yükseliş Hakim" : "▼ Piyasa Satış Baskısında");

        // --- MARKET STATS (Side Panel) ---
        const statX = 520, statY = 280;
        ctx.font = 'bold 18px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('PİYASA İSTATİSTİKLERİ', statX, statY);

        const diff = oldPrice === 0 ? 100 : ((newPrice - oldPrice) / oldPrice * 100).toFixed(2);

        const drawRow = (label, value, yOffset, valColor) => {
            const yy = statY + yOffset;
            ctx.font = '15px sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.fillText(label, statX, yy);
            ctx.textAlign = 'right';
            ctx.fillStyle = valColor || '#fff';
            ctx.fillText(value, width - 45, yy);
            ctx.textAlign = 'left';
            // Small Divider
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.beginPath(); ctx.moveTo(statX, yy + 10); ctx.lineTo(width - 45, yy + 10); ctx.stroke();
        };

        drawRow("Toplam Kullanıcı", `${totalUsers} Kişi`, 40);
        drawRow("Piyasa Değeri (Cap)", `${marketCap} CP`, 75, '#eab308');
        drawRow("24 Saatlik Değişim", `%${isRising ? '+' : ''}${diff}`, 110, mainColor);
        drawRow("Likidite (Altın)", `${totalLiquidity} Gold`, 145, '#4ade80');

        // --- FOOTER ---
        ctx.fillStyle = '#00000040';
        ctx.fillRect(0, height - 45, width, 45);
        ctx.font = '13px sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.textAlign = 'center';
        ctx.fillText(`VERİ TABANI: Bgul Data Sunar | SON GÜNCELLEME: ${moment().format('DD.MM.YYYY HH:mm:ss')}`, width / 2, height - 18);

        return new AttachmentBuilder(canvas.toBuffer(), { name: 'piyasa-analizi.png' });
    } catch (err) {
        console.error("CurrencyCard Error:", err);
        throw err;
    }
}

module.exports = { createCurrencyCard };

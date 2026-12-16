const { MessageFlags } = require("discord.js");
const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const { createCanvas } = require("canvas");

const Beklet = new Set();

function generateCrashPoint() {
    const r = Math.random();
    if (r < 0.04) return 1.0;
    const crash = 1 / (1 - r);
    return Math.min(Math.round(crash * 100) / 100, 100);
}

function getZone(multiplier) {
    if (multiplier < 1.5) return { color: "#2ECC71" };
    if (multiplier < 3.0) return { color: "#F1C40F" };
    if (multiplier < 5.0) return { color: "#E67E22" };
    return { color: "#E74C3C" };
}

function drawPlane(ctx, x, y, angle, scale, crashed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    if (crashed) {
        // Explosion
        const explGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 35);
        explGrad.addColorStop(0, "rgba(255, 200, 50, 1)");
        explGrad.addColorStop(0.3, "rgba(255, 100, 30, 0.8)");
        explGrad.addColorStop(0.6, "rgba(200, 30, 10, 0.4)");
        explGrad.addColorStop(1, "rgba(150, 0, 0, 0)");
        ctx.fillStyle = explGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 35, 0, Math.PI * 2);
        ctx.fill();

        // Explosion particles
        ctx.fillStyle = "#ff6633";
        for (let i = 0; i < 8; i++) {
            const a = (Math.PI * 2 / 8) * i + 0.3;
            const r = 18 + Math.random() * 12;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        // Plane body - sleek design
        ctx.fillStyle = "#e74c3c";
        ctx.shadowColor = "#ff4444";
        ctx.shadowBlur = 15;

        // Fuselage
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(8, -4);
        ctx.lineTo(-15, -3);
        ctx.lineTo(-20, -1);
        ctx.lineTo(-20, 1);
        ctx.lineTo(-15, 3);
        ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fill();

        // Wings
        ctx.fillStyle = "#c0392b";
        ctx.beginPath();
        ctx.moveTo(5, -3);
        ctx.lineTo(-2, -14);
        ctx.lineTo(-8, -14);
        ctx.lineTo(-5, -3);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(5, 3);
        ctx.lineTo(-2, 14);
        ctx.lineTo(-8, 14);
        ctx.lineTo(-5, 3);
        ctx.closePath();
        ctx.fill();

        // Tail
        ctx.fillStyle = "#c0392b";
        ctx.beginPath();
        ctx.moveTo(-16, -2);
        ctx.lineTo(-22, -9);
        ctx.lineTo(-25, -8);
        ctx.lineTo(-20, -1);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;

        // Cockpit window
        ctx.fillStyle = "#3498db";
        ctx.beginPath();
        ctx.ellipse(12, 0, 4, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Engine trail
        ctx.shadowBlur = 0;
        for (let i = 1; i <= 5; i++) {
            const alpha = 0.5 - i * 0.09;
            const trailW = 6 + i * 3;
            ctx.fillStyle = `rgba(255, 100, 50, ${alpha})`;
            ctx.beginPath();
            ctx.ellipse(-20 - i * 8, 0, 4, trailW / 3, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.restore();
}

function renderGraph(points, currentMultiplier, crashed, cashedOut) {
    const W = 650, H = 320;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    // Background - pure dark like real aviator
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#0a0a0a");
    bgGrad.addColorStop(0.5, "#111111");
    bgGrad.addColorStop(1, "#0d0d0d");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle horizontal lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
        const y = (H / 6) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }

    // Graph area
    const padLeft = 15;
    const padRight = 40;
    const padTop = 55;
    const padBottom = 25;
    const graphLeft = padLeft;
    const graphRight = W - padRight;
    const graphTop = padTop;
    const graphBottom = H - padBottom;
    const graphW = graphRight - graphLeft;
    const graphH = graphBottom - graphTop;

    const maxY = Math.max(currentMultiplier * 1.4, 2.0);

    const toX = (i) => graphLeft + (i / Math.max(points.length - 1, 1)) * graphW;
    const toY = (val) => graphBottom - ((val - 1.0) / (maxY - 1.0 + 0.01)) * graphH;

    if (points.length >= 2) {
        // Red gradient fill under curve - like real Aviator
        const fillGrad = ctx.createLinearGradient(0, graphTop, 0, graphBottom);
        if (crashed && !cashedOut) {
            fillGrad.addColorStop(0, "rgba(180, 30, 30, 0.6)");
            fillGrad.addColorStop(0.5, "rgba(120, 20, 20, 0.3)");
            fillGrad.addColorStop(1, "rgba(80, 10, 10, 0.05)");
        } else if (cashedOut) {
            fillGrad.addColorStop(0, "rgba(46, 204, 113, 0.5)");
            fillGrad.addColorStop(0.5, "rgba(46, 204, 113, 0.2)");
            fillGrad.addColorStop(1, "rgba(46, 204, 113, 0.02)");
        } else {
            fillGrad.addColorStop(0, "rgba(220, 50, 50, 0.55)");
            fillGrad.addColorStop(0.4, "rgba(180, 30, 30, 0.3)");
            fillGrad.addColorStop(1, "rgba(100, 10, 10, 0.03)");
        }

        // Build curve path
        ctx.beginPath();
        ctx.moveTo(toX(0), graphBottom);
        for (let i = 0; i < points.length; i++) {
            if (i === 0) {
                ctx.lineTo(toX(i), toY(points[i]));
            } else {
                const prevX = toX(i - 1), prevY = toY(points[i - 1]);
                const currX = toX(i), currY = toY(points[i]);
                const cpX = (prevX + currX) / 2;
                ctx.bezierCurveTo(cpX, prevY, cpX, currY, currX, currY);
            }
        }
        ctx.lineTo(toX(points.length - 1), graphBottom);
        ctx.closePath();
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // Main curve line - bold red
        let lineColor = crashed && !cashedOut ? "#aa2222" : cashedOut ? "#2ecc71" : "#e74c3c";

        ctx.beginPath();
        ctx.moveTo(toX(0), toY(points[0]));
        for (let i = 1; i < points.length; i++) {
            const prevX = toX(i - 1), prevY = toY(points[i - 1]);
            const currX = toX(i), currY = toY(points[i]);
            const cpX = (prevX + currX) / 2;
            ctx.bezierCurveTo(cpX, prevY, cpX, currY, currX, currY);
        }
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 3.5;
        ctx.shadowColor = lineColor;
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Dotted line from curve top to right edge (Y level)
        const lastX = toX(points.length - 1);
        const lastY = toY(points[points.length - 1]);

        if (!crashed) {
            ctx.setLineDash([4, 6]);
            ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(lastX, lastY);
            ctx.lineTo(graphRight, lastY);
            ctx.stroke();
            ctx.setLineDash([]);

            // Y-level label on right
            ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
            ctx.font = "bold 10px Arial";
            ctx.textAlign = "left";
            ctx.fillText(`${currentMultiplier.toFixed(2)}x`, graphRight + 4, lastY + 4);
        }

        // Plane at the tip of the curve
        const planeAngle = points.length >= 2
            ? -Math.atan2(
                toY(points[points.length - 1]) - toY(points[Math.max(0, points.length - 2)]),
                toX(points.length - 1) - toX(Math.max(0, points.length - 2))
            )
            : -Math.PI / 4;

        drawPlane(ctx, lastX, lastY, planeAngle, crashed ? 1.0 : 1.2, crashed && !cashedOut);

        if (cashedOut && !crashed) {
            // Green checkmark circle at plane position
            ctx.fillStyle = "rgba(46, 204, 113, 0.3)";
            ctx.beginPath();
            ctx.arc(lastX, lastY, 20, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Bottom line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(graphLeft, graphBottom);
    ctx.lineTo(graphRight, graphBottom);
    ctx.stroke();

    // Multiplier text - big, centered, like real Aviator
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const textCenterX = W / 2;
    const textCenterY = H / 2 - 10;

    if (crashed && !cashedOut) {
        // Crashed - red text
        ctx.font = "bold 60px Arial";
        ctx.fillStyle = "#e74c3c";
        ctx.shadowColor = "#ff0000";
        ctx.shadowBlur = 30;
        ctx.fillText(`${currentMultiplier.toFixed(2)}x`, textCenterX, textCenterY);
        ctx.shadowBlur = 0;

        ctx.font = "bold 20px Arial";
        ctx.fillStyle = "#ff6666";
        ctx.fillText("FLEW AWAY!", textCenterX, textCenterY + 42);

    } else if (cashedOut) {
        // Cashed out - green text
        ctx.font = "bold 60px Arial";
        ctx.fillStyle = "#2ecc71";
        ctx.shadowColor = "#2ecc71";
        ctx.shadowBlur = 30;
        ctx.fillText(`${currentMultiplier.toFixed(2)}x`, textCenterX, textCenterY);
        ctx.shadowBlur = 0;

        ctx.font = "bold 20px Arial";
        ctx.fillStyle = "#5dff8f";
        ctx.fillText("CASHED OUT!", textCenterX, textCenterY + 42);

    } else {
        // In flight - white text with glow
        ctx.font = "bold 64px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "rgba(255, 255, 255, 0.5)";
        ctx.shadowBlur = 20;
        ctx.fillText(`${currentMultiplier.toFixed(2)}x`, textCenterX, textCenterY);
        ctx.shadowBlur = 0;
    }

    // "Aviator" branding top-left
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "italic bold 22px Arial";
    ctx.fillStyle = "#e74c3c";
    ctx.shadowColor = "#e74c3c";
    ctx.shadowBlur = 10;
    ctx.fillText("Aviator", 15, 12);
    ctx.shadowBlur = 0;

    // Small plane icon next to branding
    ctx.font = "18px Arial";
    ctx.fillText("✈", 105, 14);

    // Top bar - recent multiplier history dots
    const barY = 42;
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(0, barY, W, 1);

    return canvas.toBuffer("image/png");
}

module.exports = {
    Isim: "aviator",
    Komut: ["aviator", "avi"],
    Kullanim: "aviator <100-250000-all>",
    Aciklama: "Aviator oyunu! Uçak düşmeden parayı çek.",
    Kategori: "eco",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {},

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String|Number>} args
    * @returns {Promise<void>}
    */
    onRequest: async function (client, message, args) {
        let uye = message.guild.members.cache.get(message.member.id);
        if (!uye) return;

        if (Beklet.has(message.author.id)) {
            return message.reply(`${cevaplar.prefix} Zaten bir aviator oyunu oynuyorsunuz. Lütfen bekleyin.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }

        if (!args[0]) {
            return message.reply(`${cevaplar.prefix} Lütfen bahis miktarını belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}aviator 1000\` veya \`${sistem.botSettings.Prefixs[0]}aviator all\`)`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }

        let balance = await client.Economy.viewBalance(uye.id, 1);
        if (!balance || balance <= 0) {
            return message.reply(`${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }

        let betAmount = 0;
        if (args[0].toLowerCase() === "all" || args[0].toLowerCase() === "tümü" || args[0].toLowerCase() === "hepsi") {
            betAmount = Math.min(balance, 250000);
        } else {
            betAmount = Number(args[0]);
            if (isNaN(betAmount) || betAmount <= 0) {
                return message.reply(`${cevaplar.prefix} Geçerli bir bahis miktarı girin. (100-250000 arası veya "all")`).then(x => {
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                    setTimeout(() => x.delete().catch(() => {}), 7500);
                });
            }
        }

        if (betAmount < 100) {
            return message.reply(`${cevaplar.prefix} Minimum bahis miktarı **100** ${ayarlar.serverName} Parasıdır.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }
        if (betAmount > 250000) {
            return message.reply(`${cevaplar.prefix} Maksimum bahis miktarı **250.000** ${ayarlar.serverName} Parasıdır.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }
        if (betAmount > balance) {
            return message.reply(`${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor. Bakiyeniz: \`${balance.toLocaleString()}\``).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }

        await client.Economy.updateBalance(uye.id, betAmount, "remove", 1);
        Beklet.add(message.author.id);

        const crashPoint = generateCrashPoint();
        let currentMultiplier = 1.0;
        let cashedOut = false;
        let crashed = false;
        let tickCount = 0;
        const multiplierHistory = [1.0];

        const cashOutBtn = new ButtonBuilder()
            .setCustomId(`aviator_cashout_${message.author.id}`)
            .setLabel("💰 Parayı Çek!")
            .setStyle(ButtonStyle.Success);

        const row = new ActionRowBuilder().addComponents(cashOutBtn);

        const buildMessage = () => {
            const zone = getZone(currentMultiplier);
            const potential = Math.floor(betAmount * currentMultiplier);
            const graphBuffer = renderGraph(multiplierHistory, currentMultiplier, crashed, cashedOut);
            const attachment = new AttachmentBuilder(graphBuffer, { name: "aviator.png" });

            let embed;

            if (crashed && !cashedOut) {
                embed = new genEmbed()
                    .setColor("#FF0000")
                    .setDescription(
                        `${message.guild.emojiGöster(emojiler.Iptal)} **AVIATOR** — 💥 UÇAK DÜŞTÜ!\n\n` +
                        `> Uçak **${currentMultiplier.toFixed(2)}x** çarpanında düştü!\n\n` +
                        `**Bahis:** \`${betAmount.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `**Kayıp:** \`-${betAmount.toLocaleString()}\` ${ayarlar.serverName} Parası`
                    )
                    .setImage("attachment://aviator.png");

            } else if (cashedOut) {
                const winAmount = Math.floor(betAmount * currentMultiplier);
                const profit = winAmount - betAmount;
                embed = new genEmbed()
                    .setColor("#00FF00")
                    .setDescription(
                        `${message.guild.emojiGöster(emojiler.Onay)} **AVIATOR** — Parayı Çektiniz!\n\n` +
                        `> **${currentMultiplier.toFixed(2)}x** çarpanında başarıyla çektiniz!\n\n` +
                        `**Bahis:** \`${betAmount.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `**Kazanç:** \`${winAmount.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `**Kâr:** \`+${profit.toLocaleString()}\` ${ayarlar.serverName} Parası`
                    )
                    .setImage("attachment://aviator.png");

            } else {
                embed = new genEmbed()
                    .setColor(zone.color)
                    .setDescription(
                        `${message.guild.emojiGöster(emojiler.Icon)} **AVIATOR**\n\n` +
                        `**Bahis:** \`${betAmount.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `**Potansiyel:** \`${potential.toLocaleString()}\` ${ayarlar.serverName} Parası\n\n` +
                        `*Düşmeden önce parayı çek!*`
                    )
                    .setImage("attachment://aviator.png");
            }

            return { embed, attachment };
        };

        const { embed: initEmbed, attachment: initAttach } = buildMessage();
        const msg = await message.channel.send({ embeds: [initEmbed], files: [initAttach], components: [row] });

        const filter = (i) => {
            if (i.customId !== `aviator_cashout_${message.author.id}`) return false;
            if (i.user.id !== message.author.id) {
                i.reply({ content: "Bu oyun size ait değil! Sadece komutu yazan kişi kullanabilir.", flags: MessageFlags.Ephemeral }).catch(() => {});
                return false;
            }
            return true;
        };

        const collector = msg.createMessageComponentCollector({ filter, max: 1, time: 30000 });

        collector.on('collect', async (interaction) => {
            if (!crashed && !cashedOut) {
                cashedOut = true;
                const winAmount = Math.floor(betAmount * currentMultiplier);
                await client.Economy.updateBalance(uye.id, winAmount, "add", 1);
                await interaction.deferUpdate();
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => {});
            }
        });

        const interval = setInterval(async () => {
            if (cashedOut || crashed) {
                clearInterval(interval);
                return;
            }

            tickCount++;
            const baseIncrement = 0.05 + Math.random() * 0.15;
            const speedBonus = tickCount > 10 ? 0.05 : tickCount > 20 ? 0.1 : 0;
            const increment = baseIncrement + speedBonus;
            currentMultiplier = Math.round((currentMultiplier + increment) * 100) / 100;
            multiplierHistory.push(currentMultiplier);

            if (currentMultiplier >= crashPoint) {
                crashed = true;
                currentMultiplier = crashPoint;
                multiplierHistory[multiplierHistory.length - 1] = crashPoint;
                clearInterval(interval);
                Beklet.delete(message.author.id);
                collector.stop();

                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
                const { embed, attachment } = buildMessage();
                await msg.edit({ embeds: [embed], files: [attachment], components: [] }).catch(() => {});
                setTimeout(() => msg.delete().catch(() => {}), 15000);
                return;
            }

            const { embed, attachment } = buildMessage();
            await msg.edit({ embeds: [embed], files: [attachment], components: [row] }).catch(() => {});
        }, 1500);

        collector.on('end', async () => {
            clearInterval(interval);
            Beklet.delete(message.author.id);

            if (!cashedOut && !crashed) {
                cashedOut = true;
                const winAmount = Math.floor(betAmount * currentMultiplier);
                await client.Economy.updateBalance(uye.id, winAmount, "add", 1);
            }

            const { embed, attachment } = buildMessage();
            await msg.edit({ embeds: [embed], files: [attachment], components: [] }).catch(() => {});
            setTimeout(() => msg.delete().catch(() => {}), 15000);
        });
    }
};

const {
    AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle
} = require("discord.js");
const { replyCard, editCard } = require('./Helpers/CV2Card');
const { createCanvas } = require('canvas');
const GIFEncoder = require('gifencoder');

const activeUsers = new Set();
const TOTAL_SHOTS = 5;

// Returns how much to ADD BACK (bet already deducted)
function calcPayout(goals, bet) {
    if (goals === 5) return { win: bet * 4, label: 'Mukemmel! 5/5 Gol!' };
    if (goals === 4) return { win: bet * 3, label: 'Harika! 4/5 Gol!' };
    if (goals === 3) return { win: bet * 2, label: 'Iyi is! 3/5 Gol.' };
    if (goals === 2) return { win: bet,     label: '2/5 Gol — Bahis Iade Edildi.' };
    if (goals === 1) return { win: 0,       label: '1/5 Gol — Bahis Kaybedildi.' };
    return { win: 0, label: '0/5 Gol — Bahis Kaybedildi.' };
}

function drawPenaltyCanvas(ctx, cW, cH, opts) {
    const { ballProgress, ballDir, keeperProgress, keeperDir, showResult, shotNum, goals } = opts;

    // === Pitch background ===
    const bg = ctx.createLinearGradient(0, 0, 0, cH);
    bg.addColorStop(0, '#164d16');
    bg.addColorStop(0.45, '#236623');
    bg.addColorStop(1, '#357035');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cW, cH);

    // Stripes
    const stripeH = Math.ceil(cH / 8);
    for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.03)';
        ctx.fillRect(0, i * stripeH, cW, stripeH);
    }

    // === Goal ===
    const goalW = 360, goalH = 155, postW = 14;
    const goalX = (cW - goalW) / 2;
    const goalY = 28;

    // Net fill
    ctx.fillStyle = 'rgba(155,155,155,0.18)';
    ctx.fillRect(goalX + postW, goalY + postW, goalW - postW * 2, goalH - postW);

    // Net grid
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let x = goalX + postW; x <= goalX + goalW - postW; x += 22) {
        ctx.beginPath(); ctx.moveTo(x, goalY + postW); ctx.lineTo(x, goalY + goalH); ctx.stroke();
    }
    for (let y = goalY + postW; y <= goalY + goalH; y += 18) {
        ctx.beginPath(); ctx.moveTo(goalX + postW, y); ctx.lineTo(goalX + goalW - postW, y); ctx.stroke();
    }

    // Posts + crossbar (white)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(goalX, goalY, postW, goalH + postW);               // left post
    ctx.fillRect(goalX + goalW - postW, goalY, postW, goalH + postW); // right post
    ctx.fillRect(goalX, goalY, goalW, postW);                       // crossbar

    // Post inner shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(goalX + postW, goalY + postW, 5, goalH);
    ctx.fillRect(goalX + goalW - postW - 5, goalY + postW, 5, goalH);

    // === Field lines ===
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    // Goal line
    ctx.beginPath();
    ctx.moveTo(goalX, goalY + goalH + postW);
    ctx.lineTo(goalX + goalW, goalY + goalH + postW);
    ctx.stroke();
    // 6-yard box
    ctx.strokeRect(goalX - 48, goalY + goalH + postW, goalW + 96, 72);
    // Penalty area
    ctx.strokeRect(goalX - 108, goalY + goalH + postW, goalW + 216, 152);
    // Penalty spot
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(cW / 2, cH - 68, 5, 0, Math.PI * 2);
    ctx.fill();

    // === Goalkeeper ===
    const keeperW = 50, keeperH = 85;
    let targetKX = cW / 2;
    if (keeperDir === 'left')  targetKX = goalX + goalW * 0.20;
    if (keeperDir === 'right') targetKX = goalX + goalW * 0.80;
    const kp = Math.min(keeperProgress, 1);
    const kCenterX = cW / 2 + (targetKX - cW / 2) * kp;
    const kTopY = goalY + goalH - keeperH + postW;

    ctx.save();
    ctx.translate(kCenterX, kTopY + keeperH / 2);
    let lean = 0;
    if (keeperDir === 'left')  lean = -kp * 0.38;
    if (keeperDir === 'right') lean =  kp * 0.38;
    ctx.rotate(lean);

    // Jersey (red)
    const jg = ctx.createLinearGradient(-keeperW / 2, -keeperH / 2, keeperW / 2, 0);
    jg.addColorStop(0, '#c0392b');
    jg.addColorStop(1, '#922b21');
    ctx.fillStyle = jg;
    const bH = keeperH * 0.55;
    ctx.beginPath();
    ctx.roundRect(-keeperW / 2, -keeperH / 2, keeperW, bH, 7);
    ctx.fill();
    // Shorts
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(-keeperW / 2, -keeperH / 2 + bH, keeperW, keeperH * 0.22);
    // Legs
    ctx.fillStyle = '#f5cba7';
    const lW = keeperW / 2 - 6;
    ctx.fillRect(-keeperW / 2 + 3, -keeperH / 2 + bH + keeperH * 0.22, lW, keeperH * 0.28);
    ctx.fillRect(3,                 -keeperH / 2 + bH + keeperH * 0.22, lW, keeperH * 0.28);
    // Gloves (yellow)
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.arc(-keeperW / 2 - 9, -keeperH / 2 + bH * 0.45, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(keeperW / 2 + 9,  -keeperH / 2 + bH * 0.45, 12, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -keeperH / 2 - 18, 21, 0, Math.PI * 2);
    ctx.fill();
    // Hair
    ctx.fillStyle = '#4a2e0a';
    ctx.beginPath();
    ctx.ellipse(0, -keeperH / 2 - 27, 21, 9, 0, Math.PI, 0);
    ctx.fill();

    ctx.restore();

    // === Ball ===
    if (ballDir !== null && ballProgress > 0) {
        const gIX = goalX + postW;
        const gIW = goalW - postW * 2;
        let tX, tY;
        if (ballDir === 'left')   { tX = gIX + gIW * 0.18; tY = goalY + goalH * 0.65; }
        else if (ballDir === 'right') { tX = gIX + gIW * 0.82; tY = goalY + goalH * 0.65; }
        else                      { tX = cW / 2;            tY = goalY + goalH * 0.28; }

        const sX = cW / 2, sY = cH - 68;
        const t = ballProgress;
        const et = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
        const bX = sX + (tX - sX) * et;
        const bY = sY + (tY - sY) * et;
        const bR = Math.max(7, 20 - et * 13);

        ctx.save();
        ctx.shadowBlur = 16;
        ctx.shadowColor = 'rgba(255,255,255,0.5)';
        ctx.fillStyle = '#f5f5f5';
        ctx.beginPath();
        ctx.arc(bX, bY, bR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#1a1a1a';
        const spots = [[0, 0], [-0.28, -0.28], [0.28, -0.22], [-0.22, 0.28], [0.28, 0.24]];
        for (const [dx, dy] of spots) {
            ctx.beginPath();
            ctx.arc(bX + dx * bR, bY + dy * bR, bR * 0.21, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // === Result overlay ===
    if (showResult) {
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.fillRect(0, 0, cW, cH - 58);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (showResult === 'goal') {
            ctx.font = 'bold 86px Arial';
            ctx.strokeStyle = '#7B3F00';
            ctx.lineWidth = 12;
            ctx.strokeText('GOL!', cW / 2, (cH - 58) / 2);
            ctx.fillStyle = '#FFD700';
            ctx.fillText('GOL!', cW / 2, (cH - 58) / 2);
        } else {
            ctx.font = 'bold 64px Arial';
            ctx.strokeStyle = '#3d0000';
            ctx.lineWidth = 12;
            ctx.strokeText('KURTARMA!', cW / 2, (cH - 58) / 2);
            ctx.fillStyle = '#FF4040';
            ctx.fillText('KURTARMA!', cW / 2, (cH - 58) / 2);
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
    }

    // === Info bar ===
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.fillRect(0, cH - 58, cW, 58);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`Penalti: ${shotNum}/${TOTAL_SHOTS}`, 20, cH - 30);
    ctx.font = 'bold 18px Arial';
    ctx.fillStyle = '#FFD700';
    ctx.fillText(`Gol: ${goals}`, 20, cH - 8);

    // Keeper pos indicator (right side)
    ctx.textAlign = 'right';
    ctx.fillStyle = '#aaaaaa';
    ctx.font = '15px Arial';
    const kLabel = keeperDir === 'left' ? '\u2190 Kaleci Sol' : keeperDir === 'right' ? 'Kaleci Sa\u011F \u2192' : 'Kaleci Orta';
    if (keeperProgress > 0) ctx.fillText(kLabel, cW - 20, cH - 8);
    ctx.textAlign = 'left';
}

async function renderShotGif(shotNum, goals, ballDir, keeperDir, isGoal) {
    const cW = 700, cH = 420;
    const encoder = new GIFEncoder(cW, cH);
    const stream = encoder.createReadStream();
    const chunks = [];
    stream.on('data', c => chunks.push(c));
    const done = new Promise(r => stream.on('end', r));

    encoder.start();
    encoder.setRepeat(-1); // no loop
    encoder.setQuality(10);

    const canvas = createCanvas(cW, cH);
    const ctx = canvas.getContext('2d');

    // Frame 1: idle, ball at spot
    encoder.setDelay(300);
    drawPenaltyCanvas(ctx, cW, cH, {
        ballProgress: 0, ballDir: null, keeperProgress: 0,
        keeperDir: 'center', showResult: null, shotNum, goals
    });
    encoder.addFrame(ctx);

    // Frame 2: ball mid-flight, keeper starting dive
    encoder.setDelay(80);
    drawPenaltyCanvas(ctx, cW, cH, {
        ballProgress: 0.5, ballDir, keeperProgress: 0.35,
        keeperDir, showResult: null, shotNum, goals
    });
    encoder.addFrame(ctx);

    // Frame 3: ball at goal, keeper fully dived
    encoder.setDelay(130);
    drawPenaltyCanvas(ctx, cW, cH, {
        ballProgress: 1.0, ballDir, keeperProgress: 1.0,
        keeperDir, showResult: null, shotNum, goals
    });
    encoder.addFrame(ctx);

    // Frame 4: result
    const newGoals = isGoal ? goals + 1 : goals;
    encoder.setDelay(1900);
    drawPenaltyCanvas(ctx, cW, cH, {
        ballProgress: 1.0, ballDir, keeperProgress: 1.0,
        keeperDir, showResult: isGoal ? 'goal' : 'saved', shotNum, goals: newGoals
    });
    encoder.addFrame(ctx);

    encoder.finish();
    await done;
    return Buffer.concat(chunks);
}

module.exports = {
    Isim: "penaltı",
    Komut: ["penaltı", "penalti", "penalty"],
    Kullanim: "penaltı <bahis>",
    Aciklama: "5 Penaltı at, gol sayına göre ödül kazan!",
    Kategori: "eco",
    Extend: true,

    onRequest: async function (client, message, args) {
        const userId = message.author.id;

        const paraEmoji  = client.emojiGöster(global.emojiler?.Görev?.Para);
        const leftEmoji  = client.emojiGöster(global.emojiler?.geri);
        const rightEmoji = client.emojiGöster(global.emojiler?.SagArrow);
        const infoEmoji  = client.emojiGöster(global.emojiler?.info);

        const paraEmojiStr   = paraEmoji  ? (paraEmoji.animated  ? `<a:${paraEmoji.name}:${paraEmoji.id}>` : `<:${paraEmoji.name}:${paraEmoji.id}>`) : '';
        const leftEmojiObj   = leftEmoji  ? { id: leftEmoji.id }  : { name: '\u2b05\ufe0f' };
        const rightEmojiObj  = rightEmoji ? { id: rightEmoji.id } : { name: '\u27a1\ufe0f' };
        const centerEmojiObj = infoEmoji  ? { id: infoEmoji.id }  : { name: '\u23fa\ufe0f' };

        if (activeUsers.has(userId)) {
            return message.reply('Zaten aktif bir penaltı oyununuz var!');
        }

        const balance = await client.Economy.viewBalance(userId, 1);
        const bet = parseInt(args[0]);

        if (!bet || isNaN(bet) || bet < 100) {
            return message.reply(`${paraEmojiStr} Geçerli bir bahis girin! (Min: \`100\`)`);
        }
        if (balance < bet) {
            return message.reply(`Yetersiz bakiye! Bakiyeniz: \`${balance.toLocaleString()}\``);
        }

        await client.Economy.updateBalance(userId, bet, 'remove', 1, true);
        activeUsers.add(userId);

        let goals = 0;
        let shotNum = 0;

        const buildDirRow = (disabled = false) => new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`pt_left_${userId}`)
                .setLabel('Sol')
                .setEmoji(leftEmojiObj)
                .setStyle(ButtonStyle.Primary)
                .setDisabled(disabled),
            new ButtonBuilder()
                .setCustomId(`pt_center_${userId}`)
                .setLabel('Orta')
                .setEmoji(centerEmojiObj)
                .setStyle(ButtonStyle.Primary)
                .setDisabled(disabled),
            new ButtonBuilder()
                .setCustomId(`pt_right_${userId}`)
                .setLabel('Sağ')
                .setEmoji(rightEmojiObj)
                .setStyle(ButtonStyle.Primary)
                .setDisabled(disabled)
        );

        const gameMsg = await replyCard(message, {
            color: 0x00bb44,
            title: 'Penalti Atisi!',
            body: [
                `${paraEmojiStr} **Bahis:** \`${bet.toLocaleString()}\` $`,
                '',
                '**Kural:** Ilk kacirdiginda oyun biter!',
                '',
                '**Odul Tablosu:**',
                '`5/5 Gol` → **x4 geri** *(+x3 kar)*',
                '`4/5 Gol` → **x3 geri** *(+x2 kar)*',
                '`3/5 Gol` → **x2 geri** *(+x1 kar)*',
                '`2/5 Gol` → **x1 iade** *(break-even)*',
                '`0-1/5 Gol` → **Bahis Kaybi**',
                '',
                '**Yonu secin ve penalti atin!**'
            ],
            footer: `Penalti 1/${TOTAL_SHOTS} | Gol: 0`,
            controls: [buildDirRow()]
        });

        const collector = gameMsg.createMessageComponentCollector({
            filter: i => i.user.id === userId,
            time: 90_000
        });

        collector.on('collect', async (interaction) => {
            await interaction.deferUpdate();

            const cid = interaction.customId;
            let playerDir;
            if      (cid === `pt_left_${userId}`)    playerDir = 'left';
            else if (cid === `pt_center_${userId}`)  playerDir = 'center';
            else if (cid === `pt_right_${userId}`)   playerDir = 'right';
            else return;

            shotNum++;
            await editCard(gameMsg, { ...gameMsg._cv2Card, controls: [buildDirRow(true)] });

            // Keeper reads the shooter 2/3 of the time (save rate ~66.7%, goal rate ~33.3%)
            const dirs = ['left', 'center', 'right'];
            let keeperDir;
            if (Math.random() < (2 / 3)) {
                keeperDir = playerDir;
            } else {
                const otherDirs = dirs.filter(d => d !== playerDir);
                keeperDir = otherDirs[Math.floor(Math.random() * otherDirs.length)];
            }
            const isGoal = playerDir !== keeperDir;
            if (isGoal) goals++;

            const gifBuffer = await renderShotGif(shotNum, isGoal ? goals - 1 : goals, playerDir, keeperDir, isGoal);
            const attachment = new AttachmentBuilder(gifBuffer, { name: `penalty_${shotNum}.gif` });

            const dirLabel = d => d === 'left' ? 'Sol' : d === 'right' ? 'Sag' : 'Orta';

            const gameOver = !isGoal || shotNum >= TOTAL_SHOTS;

            if (!gameOver) {
                // Gol, devam
                await editCard(gameMsg, {
                    color: 0xFFD700,
                    title: 'GOL!',
                    body: [
                        `**Atis:** ${dirLabel(playerDir)} | **Kaleci:** ${dirLabel(keeperDir)}`,
                        `**Gol: ${goals}/${shotNum}**`,
                        '',
                        `Sonraki penalti icin yon secin!`
                    ],
                    footer: `Penalti ${shotNum + 1}/${TOTAL_SHOTS} | Gol: ${goals}`,
                    controls: [buildDirRow(false)]
                }, attachment);
            } else {
                // Kacirdi veya 5. atis tamamlandi
                collector.stop('done');

                const { win, label } = calcPayout(goals, bet);
                if (win > 0) await client.Economy.updateBalance(userId, win, 'add', 1, true);

                const newBalance = await client.Economy.viewBalance(userId, 1);
                const net = win - bet;
                const netPrefix = net >= 0 ? '+' : '';
                await editCard(gameMsg, {
                    color: win > 0 ? 0xFFD700 : 0xFF4040,
                    title: !isGoal ? 'Kurtarildi — Oyun Bitti!' : 'Penalti Tamamlandi!',
                    body: [
                        label,
                        '',
                        `**Toplam Gol:** ${goals}/${shotNum}`,
                        `${paraEmojiStr} **Bahis:** \`${bet.toLocaleString()}\` $`,
                        `${paraEmojiStr} **Kazanc:** \`${win.toLocaleString()}\` $`,
                        `**Net:** \`${netPrefix}${net.toLocaleString()}\` $`,
                        '',
                        `**Bakiye:** \`${newBalance.toLocaleString()}\` $`
                    ],
                    footer: 'Penalti Tamamlandi'
                }, attachment);
            }
        });

        collector.on('end', async (_, reason) => {
            activeUsers.delete(userId);

            if (reason === 'time') {
                // Süre dolarsa mevcut gol sayısına göre ödeme yap, iade yok
                const { win, label } = calcPayout(goals, bet);
                if (win > 0) await client.Economy.updateBalance(userId, win, 'add', 1, true);
                const net = win - bet;
                const netPrefix = net >= 0 ? '+' : '';
                await editCard(gameMsg, {
                    image: gameMsg._cv2Card?.image,
                    color: 0x888888,
                    title: 'Sure Doldu!',
                    body: [
                        `Penalti oyunu sure asimi nedeniyle sona erdi.`,
                        '',
                        `**Toplam Gol:** ${goals}/${TOTAL_SHOTS}`,
                        label,
                        `${paraEmojiStr} **Kazanc:** \`${win.toLocaleString()}\` $`,
                        `**Net:** \`${netPrefix}${net.toLocaleString()}\` $`
                    ]
                });
            }
        });
    }
};

const {
    Client, Message,
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    EmbedBuilder, MessageFlags, AttachmentBuilder
} = require('discord.js');

const { Chess } = require('chess.js');
const { createCanvas, registerFont } = require('canvas');
const path = require('path');
const emojiler = require('../../../../Global/Settings/_emojis.json');

/* ─── Font ───────────────────────────────────────────────── */
const FONT_DIR = path.join(__dirname, '../Economy/_fonts');
try { registerFont(path.join(FONT_DIR, 'Outfit-SemiBold.ttf'), { family: 'Outfit', weight: '600' }); } catch {}
try { registerFont(path.join(FONT_DIR, 'Outfit-Black.ttf'),    { family: 'Outfit', weight: '900' }); } catch {}

/* ─── Sabitler ────────────────────────────────────────────── */

const PIECE_TR = { p: 'Piyon', n: 'At', b: 'Fil', r: 'Kale', q: 'Vezir', k: 'Şah' };
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const cooldown = new Map();

/* ─── Canvas Tahta Render ─────────────────────────────────── */

const PIECE_UNICODE = {
    P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔',
    p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚'
};

function renderBoardCanvas(chess, flipped = false, lastMoveSan = null, selectedFrom = null) {
    const CELL  = 72;
    const LABEL = 28;
    const W = CELL * 8 + LABEL * 2;
    const H = CELL * 8 + LABEL * 2;

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // Arka plan
    ctx.fillStyle = '#1e1e2e';
    ctx.fillRect(0, 0, W, H);

    // Tahta renkleri
    const LIGHT = '#f0d9b5';
    const DARK  = '#b58863';
    const HIGHLIGHT_FROM   = 'rgba(255, 220, 0, 0.55)';
    const HIGHLIGHT_MOVE   = 'rgba(255, 220, 0, 0.35)';
    const HIGHLIGHT_SELECT = 'rgba(100, 200, 255, 0.45)';

    const board = chess.board();
    const rankIdxs = flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const fileIdxs = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];

    // Son hamledeki kareler
    let lastFromSq = null, lastToSq = null;
    if (lastMoveSan) {
        const hist = chess.history({ verbose: true });
        if (hist.length) {
            const lm = hist[hist.length - 1];
            lastFromSq = lm.from;
            lastToSq   = lm.to;
        }
    }

    // Seçili taşın gidebileceği kareler
    const validDests = new Set();
    if (selectedFrom) {
        chess.moves({ verbose: true, square: selectedFrom }).forEach(m => validDests.add(m.to));
    }

    for (let rowI = 0; rowI < 8; rowI++) {
        for (let colI = 0; colI < 8; colI++) {
            const ri = rankIdxs[rowI];
            const fi = fileIdxs[colI];
            const file = 'abcdefgh'[fi];
            const rank = (ri + 1).toString();
            const sq   = file + rank;

            const x = LABEL + colI * CELL;
            const y = LABEL + rowI * CELL;

            // Kare rengi
            const isLight = (ri + fi) % 2 === 0;
            ctx.fillStyle = isLight ? LIGHT : DARK;
            ctx.fillRect(x, y, CELL, CELL);

            // Son hamle vurgusu
            if (sq === lastFromSq || sq === lastToSq) {
                ctx.fillStyle = HIGHLIGHT_MOVE;
                ctx.fillRect(x, y, CELL, CELL);
            }

            // Seçili taş vurgusu
            if (sq === selectedFrom) {
                ctx.fillStyle = HIGHLIGHT_SELECT;
                ctx.fillRect(x, y, CELL, CELL);
            }

            // Geçerli hamle noktası
            if (validDests.has(sq)) {
                const piece = board[ri][fi];
                if (piece) {
                    // Üstünde taş varsa köşe halkası
                    ctx.strokeStyle = 'rgba(100, 200, 255, 0.7)';
                    ctx.lineWidth = 4;
                    ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
                } else {
                    // Boşsa nokta
                    ctx.fillStyle = 'rgba(100, 200, 255, 0.6)';
                    ctx.beginPath();
                    ctx.arc(x + CELL / 2, y + CELL / 2, CELL * 0.18, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Taş
            const piece = board[ri][fi];
            if (piece) {
                const key = piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
                const symbol = PIECE_UNICODE[key];
                const isWhitePiece = piece.color === 'w';

                ctx.font = `${CELL * 0.72}px serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                // Gölge
                ctx.fillStyle = isWhitePiece ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.15)';
                ctx.fillText(symbol, x + CELL / 2 + 2, y + CELL / 2 + 2);

                ctx.fillStyle = isWhitePiece ? '#ffffff' : '#1a1a1a';
                ctx.fillText(symbol, x + CELL / 2, y + CELL / 2);
            }
        }
    }

    // Koordinat etiketleri
    ctx.font = '600 13px Outfit';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const FILES_LABEL = flipped ? 'hgfedcba' : 'abcdefgh';
    const RANKS_LABEL = flipped ? '12345678' : '87654321';

    for (let i = 0; i < 8; i++) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        // Dosya harfleri (alt ve üst)
        ctx.fillText(FILES_LABEL[i], LABEL + i * CELL + CELL / 2, LABEL / 2);
        ctx.fillText(FILES_LABEL[i], LABEL + i * CELL + CELL / 2, H - LABEL / 2);
        // Rank numaraları (sol ve sağ)
        ctx.fillText(RANKS_LABEL[i], LABEL / 2, LABEL + i * CELL + CELL / 2);
        ctx.fillText(RANKS_LABEL[i], W - LABEL / 2, LABEL + i * CELL + CELL / 2);
    }

    // Kenar çerçevesi
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(LABEL, LABEL, CELL * 8, CELL * 8);

    return canvas.toBuffer('image/png');
}


/* ─── Hamle Yardımcıları ──────────────────────────────────── */

function getMovablePieces(chess) {
    const moves = chess.moves({ verbose: true });
    const board = chess.board();
    const seen = new Map();

    for (const move of moves) {
        if (seen.has(move.from)) continue;
        const fi = FILES.indexOf(move.from[0]);
        const ri = 8 - parseInt(move.from[1]); // rank '2' → ri=6
        const sq = board[ri]?.[fi];
        if (!sq) continue;
        const pieceIcon = PIECE_UNICODE[sq.color === 'w' ? sq.type.toUpperCase() : sq.type];
        seen.set(move.from, {
            label: `${pieceIcon} ${PIECE_TR[sq.type]} — ${move.from}`,
            value: move.from,
            description: `${move.from} karesindeki ${PIECE_TR[sq.type]} için hamle seç`
        });
    }
    return [...seen.values()].slice(0, 25);
}

function getDestinations(chess, from) {
    const moves = chess.moves({ verbose: true, square: from });
    return moves.map(m => {
        let suffix = '';
        if (m.flags.includes('c') || m.flags.includes('e')) suffix += ' ⚔️';
        if (m.flags.includes('k') || m.flags.includes('q')) suffix += ' 🏰';
        if (m.flags.includes('p')) suffix += ' ⭐';
        return {
            label: `→ ${m.to}${suffix}`.slice(0, 100),
            value: m.to,
            description: `${m.from} → ${m.to}${m.promotion ? ' (Vezir\'e terfi)' : ''}`
        };
    }).slice(0, 25);
}

/* ─── Component Builders ──────────────────────────────────── */

/**
 * Oyun panelini oluşturur.
 * selectedFrom verilmişse "hedef kare" menüsü, verilmemişse "taş seç" menüsü gösterilir.
 */
function buildGameContainer(chess, gameId, whitePlayer, blackPlayer, lastMove, selectedFrom = null) {
    const turn = chess.turn();
    const currentPlayer = turn === 'w' ? whitePlayer : blackPlayer;
    const flipped = turn === 'b';

    const statusParts = [
        `**Sıra:** ${currentPlayer} · ${turn === 'w' ? '♙ Beyaz' : '♟ Siyah'}`,
        lastMove ? `**Son Hamle:** \`${lastMove}\`` : null,
        chess.inCheck() ? `⚠️ **Şah!** ${currentPlayer} şah altında.` : null,
    ].filter(Boolean).join('\n');

    const embed = new EmbedBuilder()
        .setTitle(`♟ Satranç — ${whitePlayer.displayName} vs ${blackPlayer.displayName}`)
        .setDescription(statusParts)
        .setImage('attachment://chess_board.png')
        .setColor(turn === 'w' ? 0xf0d9b5 : 0x23272a);

    const boardBuf = renderBoardCanvas(chess, flipped, lastMove, selectedFrom);
    const attachment = new AttachmentBuilder(boardBuf, { name: 'chess_board.png' });

    const rows = [];

    if (!selectedFrom) {
        const pieces = getMovablePieces(chess);
        const menu = new StringSelectMenuBuilder()
            .setCustomId(`chess_from_${gameId}`)
            .setPlaceholder(`♟ Hareket ettirilecek taşı seç (${turn === 'w' ? 'Beyaz' : 'Siyah'} sırası)`)
            .addOptions(pieces.map(p =>
                new StringSelectMenuOptionBuilder()
                    .setLabel(p.label)
                    .setValue(p.value)
                    .setDescription(p.description)
            ));
        rows.push(new ActionRowBuilder().addComponents(menu));
    } else {
        const dests = getDestinations(chess, selectedFrom);
        const destMenu = new StringSelectMenuBuilder()
            .setCustomId(`chess_to_${gameId}_${selectedFrom}`)
            .setPlaceholder(`🎯 Hedef kareyi seç (${selectedFrom} taşı)`)
            .addOptions(dests.map(d =>
                new StringSelectMenuOptionBuilder()
                    .setLabel(d.label)
                    .setValue(d.value)
                    .setDescription(d.description)
            ));
        const backBtn = new ButtonBuilder()
            .setCustomId(`chess_back_${gameId}`)
            .setLabel('Taş Değiştir')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(appEmoji("geri") || "↩️");
        rows.push(new ActionRowBuilder().addComponents(destMenu));
        rows.push(new ActionRowBuilder().addComponents(backBtn));
    }

    return { embeds: [embed], files: [attachment], attachments: [], components: rows };
}

/* ─── Komut ──────────────────────────────────────────────── */

module.exports = {
    Isim: 'satranç',
    Komut: ['satranc', 'chess', 'satranç', 'sc'],
    Kullanim: 'satranc <@arven> [bahis]',
    Aciklama: 'Bir kullanıcıyla satranç oynayın! ♟',
    Kategori: 'fun',
    Extend: true,

    onLoad(client) {},

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {string[]} args
     */
    async onRequest(client, message, args) {
        const guild = message.guild;
        const iptalEmoji = guild.emojiGöster(emojiler.Iptal);
        const onayEmoji = guild.emojiGöster(emojiler.Onay);

        const sendErr = (txt) => message.reply({ content: `${iptalEmoji} ${txt}`, allowedMentions: { parse: [] } })
            .then(x => setTimeout(() => x.delete().catch(() => {}), 5000));

        if (cooldown.has(message.author.id)) return sendErr('Bu komutu **15** saniyede bir kullanabilirsin.');

        const opponent = message.mentions.members.first() || guild.members.cache.get(args[0]);
        if (!opponent) return sendErr('Oynamak istediğin kişiyi etiketle veya ID gir. `satranc @arven`');
        if (opponent.id === message.author.id) return sendErr('Kendine karşı oynayamazsın!');
        if (opponent.user.bot) return sendErr('Botlarla oynayamazsın!');

        /* Bahis */
        let bet = 0;
        if (args[1]) {
            if (['all', 'tümü'].includes(args[1].toLowerCase())) {
                bet = await client.Economy.viewBalance(message.author.id, 1);
            } else {
                bet = parseInt(args[1]) || 0;
            }
        }
        if (bet < 0) bet = 0;
        if (bet > 1_000_000) return sendErr('Maksimum bahis miktarı **1.000.000** coin\'dir.');

        if (bet > 0) {
            const [aBal, oBal] = await Promise.all([
                client.Economy.viewBalance(message.author.id, 1),
                client.Economy.viewBalance(opponent.id, 1)
            ]);
            if (aBal < bet) return sendErr(`Yeterli bakiyeniz yok! Gereken: \`${bet.toLocaleString('tr-TR')}\` coin`);
            if (oBal < bet) return sendErr(`Rakibinizin yeterli bakiyesi yok! Gereken: \`${bet.toLocaleString('tr-TR')}\` coin`);
        }

        cooldown.set(message.author.id, true);
        setTimeout(() => cooldown.delete(message.author.id), 15_000);

        const gameId = Math.random().toString(36).slice(2, 8);
        const paraEmoji = guild.emojiGöster(emojiler.Görev.Para);

        /* ── Davet Mesajı ── */
        const inviteEmbed = new EmbedBuilder()
            .setTitle('♟ Satranç Meydan Okuması')
            .setDescription([
                `${message.member} seni satranç oynamaya davet ediyor!`,
                bet > 0
                    ? `${paraEmoji} **Bahis:** \`${bet.toLocaleString('tr-TR')}\` coin — kazanan tüm potu alır.`
                    : `🎮 **Bahis:** İddiasız`,
                ``,
                `*Beyaz taşlar: ${message.member} · Siyah taşlar: ${opponent}*`,
                ``,
                `Kabul etmek için aşağıya tıkla!`
            ].join('\n'))
            .setColor(0x57F287);

        const inviteRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`chess_accept_${gameId}`)
                .setLabel('Kabul Et')
                .setStyle(ButtonStyle.Success)
                .setEmoji(appEmoji("check") || "✔️"),
            new ButtonBuilder()
                .setCustomId(`chess_reject_${gameId}`)
                .setLabel('Reddet')
                .setStyle(ButtonStyle.Danger)
                .setEmoji(appEmoji("wortex_Iptal") || "❌")
        );

        const inviteMsg = await message.reply({
            content: `${opponent}`,
            embeds: [inviteEmbed],
            components: [inviteRow],
            allowedMentions: { users: [opponent.id] }
        });

        /* ── Davet Collector ── */
        const inviteCollector = inviteMsg.createMessageComponentCollector({
            filter: i => i.user.id === opponent.id && i.customId.includes(gameId),
            time: 60_000,
            max: 1
        });

        inviteCollector.on('collect', async (i) => {
            /* Reddedildi */
            if (i.customId === `chess_reject_${gameId}`) {
                cooldown.delete(message.author.id);
                const rejEmbed = new EmbedBuilder()
                    .setTitle('❌ Reddedildi')
                    .setDescription(`${opponent} davetini reddetti.`)
                    .setColor(0xED4245);
                return i.update({ content: null, embeds: [rejEmbed], components: [] });
            }

            await i.deferUpdate();

            /* Kabul anında tekrar bakiye kontrolü */
            if (bet > 0) {
                const [aBal, oBal] = await Promise.all([
                    client.Economy.viewBalance(message.author.id, 1),
                    client.Economy.viewBalance(opponent.id, 1)
                ]);
                if (aBal < bet || oBal < bet) {
                    cooldown.delete(message.author.id);
                    const errEmbed = new EmbedBuilder()
                        .setTitle('❌ İptal')
                        .setDescription('Bakiye yetersizliği nedeniyle oyun iptal edildi.')
                        .setColor(0xED4245);
                    return inviteMsg.edit({ content: null, embeds: [errEmbed], components: [] });
                }
                await Promise.all([
                    client.Economy.updateBalance(message.author.id, bet, 'remove', 1),
                    client.Economy.updateBalance(opponent.id, bet, 'remove', 1)
                ]);
            }

            /* ── Oyun Başlıyor ── */
            const chess = new Chess();
            // Beyaz = davet eden, Siyah = rakip
            const players = { w: message.member, b: opponent };
            let lastMove = null;

            const startPanel = buildGameContainer(chess, gameId, message.member, opponent, null, null);
            await inviteMsg.edit({
                content: `**Oyun başladı!** ${message.member} ♙ vs ♟ ${opponent}`,
                ...startPanel
            });

            /* ── Oyun Collector (10 dakika) ── */
            const gameCollector = inviteMsg.createMessageComponentCollector({ time: 10 * 60_000 });

            gameCollector.on('collect', async (gi) => {
                const turn = chess.turn();
                const currentPlayer = players[turn];

                /* Sıra kontrolü */
                if (gi.user.id !== currentPlayer.id) {
                    return gi.reply({
                        content: `${iptalEmoji} Sıra sende değil! Şu an sıra: ${currentPlayer}`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                /* Geri butonu: taş seçimine dön */
                if (gi.customId === `chess_back_${gameId}`) {
                    await gi.deferUpdate();
                    return inviteMsg.edit(buildGameContainer(chess, gameId, message.member, opponent, lastMove, null)).catch(() => {});
                }

                /* Taş seçimi */
                if (gi.customId === `chess_from_${gameId}`) {
                    const from = gi.values[0];
                    await gi.deferUpdate();
                    return inviteMsg.edit(buildGameContainer(chess, gameId, message.member, opponent, lastMove, from)).catch(() => {});
                }

                /* Hedef kare seçimi → hamle yap */
                if (gi.customId.startsWith(`chess_to_${gameId}_`)) {
                    const from = gi.customId.slice(`chess_to_${gameId}_`.length);
                    const to = gi.values[0];
                    await gi.deferUpdate();

                    let moveResult;
                    try {
                        // Terfi durumunda otomatik Vezir
                        moveResult = chess.move({ from, to, promotion: 'q' });
                    } catch {
                        // Geçersiz hamle (teorik olarak olmamalı)
                        return inviteMsg.edit(buildGameContainer(chess, gameId, message.member, opponent, lastMove, null)).catch(() => {});
                    }

                    lastMove = moveResult.san;

                    /* ── Oyun Bitti mi? ── */
                    if (chess.isGameOver()) {
                        gameCollector.stop('gameover');

                        let winner = null;
                        let resultText = '';

                        if (chess.isCheckmate()) {
                            // Son hamleyi yapan kazanır
                            winner = players[turn];
                            const loser = players[turn === 'w' ? 'b' : 'w'];
                            const kupaEmoji = guild.emojiGöster(emojiler.kupaAltin);
                            resultText = [
                                `### ${kupaEmoji} Şah Mat! Oyun Bitti`,
                                ``,
                                `**Kazanan:** ${winner} (${turn === 'w' ? '♙ Beyaz' : '♟ Siyah'})`,
                                `**Kaybeden:** ${loser}`,
                                `**Son Hamle:** \`${lastMove}\``
                            ].join('\n');
                        } else {
                            // Beraberlik (pat, yetersiz materyal, tekrar)
                            resultText = [
                                `### 🤝 Beraberlik! Oyun Bitti`,
                                ``,
                                `${message.member} ve ${opponent} berabere oynadı.`,
                                `**Son Hamle:** \`${lastMove}\``
                            ].join('\n');
                        }

                        if (bet > 0) {
                            if (winner) {
                                const winAmount = bet * 2;
                                await client.Economy.updateBalance(winner.id, winAmount, 'add', 1);
                                resultText += `\n\n${onayEmoji} ${winner} **${winAmount.toLocaleString('tr-TR')}** coin kazandı!`;
                            } else {
                                await Promise.all([
                                    client.Economy.updateBalance(message.author.id, bet, 'add', 1),
                                    client.Economy.updateBalance(opponent.id, bet, 'add', 1)
                                ]);
                                resultText += `\n\n${onayEmoji} Bahisler her iki oyuncuya iade edildi.`;
                            }
                        }

                        // Battle Pass XP
                        try {
                            const { gainXP } = require('./BattlePass');
                            const guildID = guild.id;
                            if (winner) {
                                await gainXP(guildID, winner.id, 120);
                                await gainXP(guildID, (winner.id === message.author.id ? opponent.id : message.author.id), 40);
                            } else {
                                await gainXP(guildID, message.author.id, 60);
                                await gainXP(guildID, opponent.id, 60);
                            }
                        } catch {}

                        cooldown.delete(message.author.id);

                        const finalBoard = chess.ascii();
                        const endEmbed = new EmbedBuilder()
                            .setDescription(`${resultText}\n\n\`\`\`\n${finalBoard}\n\`\`\``)
                            .setColor(winner ? 0xFFD700 : 0x99AAB5);
                        return inviteMsg.edit({
                            content: null,
                            embeds: [endEmbed],
                            components: []
                        }).catch(() => {});
                    }

                    /* Oyun devam ediyor */
                    await inviteMsg.edit(buildGameContainer(chess, gameId, message.member, opponent, lastMove, null)).catch(() => {});
                }
            });

            /* ── Timeout ── */
            gameCollector.on('end', async (collected, reason) => {
                if (reason === 'gameover') return;
                cooldown.delete(message.author.id);
                if (bet > 0) {
                    await Promise.all([
                        client.Economy.updateBalance(message.author.id, bet, 'add', 1),
                        client.Economy.updateBalance(opponent.id, bet, 'add', 1)
                    ]);
                }
                const toEmbed = new EmbedBuilder()
                    .setTitle('⏰ Süre Doldu')
                    .setDescription(`Oyun zaman aşımına uğradı.${bet > 0 ? ' Bahisler iade edildi.' : ''}`)
                    .setColor(0xFEE75C);
                inviteMsg.edit({ content: null, embeds: [toEmbed], components: [] }).catch(() => {});
            });
        });

        /* Davet zaman aşımı */
        inviteCollector.on('end', (collected, reason) => {
            if (reason === 'time' && collected.size === 0) {
                cooldown.delete(message.author.id);
                const toEmbed = new EmbedBuilder()
                    .setTitle('⏰ Davet Süresi Doldu')
                    .setDescription(`${opponent} daveti kabul etmedi.`)
                    .setColor(0xFEE75C);
                inviteMsg.edit({ content: null, embeds: [toEmbed], components: [] }).catch(() => {});
            }
        });
    }
};

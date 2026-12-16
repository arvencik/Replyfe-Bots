const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");

const Beklet = new Set();

module.exports = {
    Isim: "mayın",
    Komut: ["ms", "mayintarlasi", "minesweeper", "mayin-tarlasi", "mayin"],
    Kullanim: "mayin <miktar>",
    Aciklama: "Mayın tarlası oyunu ile bahis oynarsınız.",
    Kategori: "eco",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {
    },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String|Number>} args
    */

    onRequest: async function (client, message, args) {
        let uye = message.guild.members.cache.get(message.member.id);
        if (!uye) return;

        const getEmoji = (name) => {
            let emoji = message.guild.emojiGöster(name);
            if (emoji && emoji !== '#EmojiBulunamadı') return emoji.toString();
            return null;
        };

        const iconEmoji = getEmoji(emojiler.Icon) || getEmoji(emojiler.miniicon) || "";
        const onayEmoji = getEmoji(emojiler.Onay) || "";
        const redEmoji = getEmoji(emojiler.Iptal) || "";
        const coinEmoji = getEmoji(emojiler.Görev?.Para) || getEmoji(emojiler.rubyBit) || "";

        if (Beklet.has(message.author.id)) {
            return message.reply({ content: `${cevaplar.prefix} Zaten devam eden bir oyununuz bulunuyor.`, allowedMentions: { parse: [] } }).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 5000);
            });
        }

        let balance = await client.Economy.viewBalance(uye.id, 1);

        let amount = 0;
        if (args[0] && (args[0].toLowerCase() === "all" || args[0].toLowerCase() === "hepsi" || args[0].toLowerCase() === "tümü")) {
            amount = Math.min(balance, 250000);
        } else {
            amount = parseInt(args[0]);
        }

        if (isNaN(amount) || amount < 500 || amount > balance) {
            return message.reply({ content: `${cevaplar.prefix} Geçerli bir miktar girin! (Min: 500, Bakiye: **${balance.toLocaleString()}** ${ayarlar.serverName} Parası)`, allowedMentions: { parse: [] } });
        }

        if (amount > 250000) {
            return message.reply({ content: `${cevaplar.prefix} Maksimum bahis miktarı **250.000** ${ayarlar.serverName} Parasıdır.`, allowedMentions: { parse: [] } });
        }

        Beklet.add(message.author.id);
        await client.Economy.updateBalance(uye.id, amount, "remove", 1);

        const GRID_SIZE = 5;
        const MINE_COUNT = 5;
        const MAX_MULTIPLIER = 4.0;

        // Mayın yerleştir
        const mines = new Set();
        while (mines.size < MINE_COUNT) {
            mines.add(Math.floor(Math.random() * (GRID_SIZE * GRID_SIZE)));
        }

        const revealed = new Set();
        let gameOver = false;
        let cashedOut = false;
        let safeCount = 0;
        const totalSafe = (GRID_SIZE * GRID_SIZE) - MINE_COUNT;

        const getMultiplier = () => {
            if (safeCount === 0) return 1;
            const risk = safeCount / totalSafe;
            return parseFloat((1 + risk * risk * (MAX_MULTIPLIER - 1) + risk * 1.2).toFixed(2));
        };

        const getCurrentWin = () => Math.floor(amount * getMultiplier());

        const progressBar = (current, max, size = 10) => {
            const startFill = getEmoji(emojiler.Terfi?.başlamaBar) || "**[**";
            const startEmpty = getEmoji(emojiler.Terfi?.başlangıçBar) || "**[**";
            const fill = getEmoji(emojiler.Terfi?.doluBar) || "=";
            const empty = getEmoji(emojiler.Terfi?.boşBar) || "-";
            const endFill = getEmoji(emojiler.Terfi?.doluBitişBar) || "**]**";
            const endEmpty = getEmoji(emojiler.Terfi?.boşBitişBar) || "**]**";

            const progress = Math.round(size * (Math.min(current / max, 1)));
            const emptyCount = size - progress;
            const start = current > 0 ? startFill : startEmpty;
            const end = emptyCount === 0 ? endFill : endEmpty;
            return start + fill.repeat(progress) + empty.repeat(emptyCount) + end;
        };

        const buildGrid = (showAll = false) => {
            const rows = [];
            for (let row = 0; row < GRID_SIZE; row++) {
                const actionRow = new ActionRowBuilder();
                for (let col = 0; col < GRID_SIZE; col++) {
                    const idx = row * GRID_SIZE + col;
                    const isMine = mines.has(idx);
                    const isRevealed = revealed.has(idx);

                    const btn = new ButtonBuilder().setCustomId(`mine_${idx}`);

                    if (showAll) {
                        if (isMine) {
                            btn.setLabel("X").setStyle(ButtonStyle.Danger).setDisabled(true);
                        } else if (isRevealed) {
                            btn.setLabel("+").setStyle(ButtonStyle.Success).setDisabled(true);
                        } else {
                            btn.setLabel("-").setStyle(ButtonStyle.Secondary).setDisabled(true);
                        }
                    } else if (isRevealed) {
                        btn.setLabel("+").setStyle(ButtonStyle.Success).setDisabled(true);
                    } else {
                        btn.setLabel("?").setStyle(ButtonStyle.Secondary).setDisabled(gameOver || cashedOut);
                    }
                    actionRow.addComponents(btn);
                }
                rows.push(actionRow);
            }
            return rows;
        };

        const buildContainer = (status = 'playing') => {
            const container = new ContainerBuilder();
            const pctText = `${((safeCount / totalSafe) * 100).toFixed(0)}%`;

            if (status === 'playing') {
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${iconEmoji} Mayın Tarlası`)
                );
                container.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${coinEmoji} **Bahis:** \`${amount.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `${iconEmoji} **Çarpan:** \`x${getMultiplier()}\`\n` +
                        `${onayEmoji} **Kazanç:** \`${getCurrentWin().toLocaleString()}\`\n` +
                        `\n${progressBar(safeCount, totalSafe, 8)} **${pctText}** (${safeCount}/${totalSafe})\n` +
                        `-# ${MINE_COUNT} mayın | ${totalSafe} güvenli kare | 60s süre`
                    )
                );
            } else if (status === 'boom') {
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${redEmoji} Mayına Bastın!`)
                );
                container.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${coinEmoji} **Bahis:** \`${amount.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `${redEmoji} **Kaybettin!**\n` +
                        `\n-# ${safeCount} kare açtın ama mayına denk geldin.`
                    )
                );
            } else if (status === 'cashout') {
                const win = getCurrentWin();
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${onayEmoji} Kazancını Aldın!`)
                );
                container.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${iconEmoji} **Çarpan:** \`x${getMultiplier()}\`\n` +
                        `${coinEmoji} **Kazanç:** \`${win.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `\n-# ${safeCount} güvenli kare açarak kazancını çektin.`
                    )
                );
            } else if (status === 'allclear') {
                const win = Math.floor(amount * MAX_MULTIPLIER);
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${onayEmoji} Tüm Mayınları Geçtin!`)
                );
                container.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${iconEmoji} **Çarpan:** \`x${MAX_MULTIPLIER}\`\n` +
                        `${coinEmoji} **Kazanç:** \`${win.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `\n-# Tüm güvenli kareleri açarak maksimum ödülü aldın!`
                    )
                );
            } else if (status === 'timeout') {
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${redEmoji} Süre Doldu`)
                );
                container.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${coinEmoji} **Bahis:** \`${amount.toLocaleString()}\` ${ayarlar.serverName} Parası\n` +
                        `${redEmoji} **Süre doldu, bahis kaybedildi.**`
                    )
                );
            }

            container.addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            );

            // Grid rows
            const gridRows = buildGrid(status !== 'playing');
            for (const row of gridRows) {
                container.addActionRowComponents(row);
            }

            // Cashout / disabled row
            if (status === 'playing') {
                const cashoutRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('mine_cashout')
                        .setLabel(`Çek (${getCurrentWin().toLocaleString()})`)
                        .setStyle(ButtonStyle.Success)
                        .setDisabled(safeCount === 0)
                );
                container.addActionRowComponents(cashoutRow);
            } else {
                const disabledRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('mine_cashout')
                        .setLabel('Oyun Bitti')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true)
                );
                container.addActionRowComponents(disabledRow);
            }

            return container;
        };

        const v2Flags = MessageFlags.IsComponentsV2;

        const msg = await message.reply({
            components: [buildContainer('playing')],
            flags: v2Flags
        });

        const collector = msg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            time: 60000
        });

        collector.on('collect', async i => {
            if (i.customId === 'mine_cashout') {
                if (safeCount === 0) {
                    return i.reply({ content: `${redEmoji} Önce en az 1 kare açmalısın!`, flags: MessageFlags.Ephemeral });
                }
                cashedOut = true;
                const winAmount = getCurrentWin();
                await client.Economy.updateBalance(uye.id, winAmount, "add", 1);

                await i.update({
                    components: [buildContainer('cashout')],
                    flags: v2Flags
                });
                collector.stop('cashout');
                return;
            }

            const idx = parseInt(i.customId.replace('mine_', ''));
            if (isNaN(idx) || revealed.has(idx)) return;

            if (mines.has(idx)) {
                gameOver = true;
                revealed.add(idx);

                await i.update({
                    components: [buildContainer('boom')],
                    flags: v2Flags
                });
                collector.stop('boom');
                return;
            }

            revealed.add(idx);
            safeCount++;

            if (safeCount >= totalSafe) {
                cashedOut = true;
                const winAmount = Math.floor(amount * MAX_MULTIPLIER);
                await client.Economy.updateBalance(uye.id, winAmount, "add", 1);

                await i.update({
                    components: [buildContainer('allclear')],
                    flags: v2Flags
                });
                collector.stop('allclear');
                return;
            }

            await i.update({
                components: [buildContainer('playing')],
                flags: v2Flags
            });
        });

        collector.on('end', async (_, reason) => {
            Beklet.delete(message.author.id);
            if (reason === 'time' && !gameOver && !cashedOut) {
                if (safeCount > 0) {
                    cashedOut = true;
                    const winAmount = getCurrentWin();
                    await client.Economy.updateBalance(uye.id, winAmount, "add", 1);
                    await msg.edit({
                        components: [buildContainer('cashout')],
                        flags: v2Flags
                    }).catch(() => { });
                } else {
                    await msg.edit({
                        components: [buildContainer('timeout')],
                        flags: v2Flags
                    }).catch(() => { });
                }
            }
        });
    }
};

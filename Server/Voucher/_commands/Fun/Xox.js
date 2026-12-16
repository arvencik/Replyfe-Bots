const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

let cooldown = new Map();

module.exports = {
    Isim: "xox",
    Komut: ["ttt", "tictactoe", "sos"],
    Kullanim: "xox <@arven> [bahis]",
    Aciklama: "Bir kullanıcı ile XOX oyunu oynarsınız.",
    Kategori: "fun",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */
    onRequest: async function (client, message, args) {
        if (cooldown.get(message.author.id)) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu **10** saniyede bir kullanabilirsiniz.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

        let opponent = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!opponent) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Lütfen oynamak istediğiniz kişiyi etiketleyin veya ID'sini girin.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

        if (opponent.id === message.author.id) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Kendinizle oynayamazsınız!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
        if (opponent.user.bot) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Botlarla oynayamazsınız!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

        // Bahis miktarını hesapla
        let bet = 0;
        if (args[1]) {
            if (args[1].toLowerCase() === "all" || args[1].toLowerCase() === "tümü") {
                bet = await client.Economy.viewBalance(message.author.id, 1);
            } else {
                bet = parseInt(args[1]);
            }
        }
        if (isNaN(bet) || bet < 0) bet = 0;

        if (bet > 0) {
            let authorBalance = await client.Economy.viewBalance(message.author.id, 1);
            let opponentBalance = await client.Economy.viewBalance(opponent.id, 1);

            if (authorBalance < bet) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yeterli bakiyeniz bulunmuyor! Gereken: \`${bet.toLocaleString()}\` ${ayarlar.serverName} Parası`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
            if (opponentBalance < bet) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Rakibinizin yeterli bakiyesi bulunmuyor! Gereken: \`${bet.toLocaleString()}\` ${ayarlar.serverName} Parası`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

            if (bet > 500000) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Maksimum bahis miktarı **500.000** olarak belirlenmiştir.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
        }

        cooldown.set(message.author.id, true);
        setTimeout(() => cooldown.delete(message.author.id), 10000);

        const gameId = Math.random().toString(36).substring(7);
        const inviteEmbed = new genEmbed()
            .setAuthor({ name: "XOX Meydan Okuması", iconURL: message.author.displayAvatarURL({ dynamic: true }) })
            .setDescription(`${message.member} seni XOX (Tic Tac Toe) oynamaya davet ediyor!\n${bet > 0 ? `${message.guild.emojiGöster(emojiler.Görev.Para)} **Bahis:** \`${bet.toLocaleString()}\` ${ayarlar.serverName} Parası\n*(Kazanan toplam potu alır, kaybeden bahsini kaybeder.)*` : "🎁 **Bahis:** İddiasız"}\n\nKabul etmek için aşağıdaki butona tıkla!`)
            .setColor("Blurple")
            .setThumbnail("https://cdn.discordapp.com/attachments/1113222712953933864/1113222744885170226/game.png");

        const inviteRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`xox_accept_${gameId}`).setLabel("Kabul Et").setStyle(ButtonStyle.Success).setEmoji(appEmoji("check") || "✔️"),
            new ButtonBuilder().setCustomId(`xox_reject_${gameId}`).setLabel("Reddet").setStyle(ButtonStyle.Danger).setEmoji(appEmoji("wortex_Iptal") || "❌")
        );

        const inviteMsg = await message.reply({ content: `${opponent}`, embeds: [inviteEmbed], components: [inviteRow] });

        const inviteFilter = (i) => i.user.id === opponent.id && i.customId.includes(gameId);
        const inviteCollector = inviteMsg.createMessageComponentCollector({ filter: inviteFilter, time: 60000, max: 1 });

        inviteCollector.on('collect', async (i) => {
            if (i.customId === `xox_reject_${gameId}`) {
                cooldown.delete(message.author.id);
                return i.update({ content: null, embeds: [inviteEmbed.setDescription(`${opponent} oyun teklifini reddetti.`).setColor("Red").setAuthor({ name: "İptal Edildi", iconURL: opponent.user.displayAvatarURL({ dynamic: true }) })], components: [] });
            }

            await i.deferUpdate();

            // Tekrar bakiye kontrolü (kabul anında)
            if (bet > 0) {
                let authorBalance = await client.Economy.viewBalance(message.author.id, 1);
                let opponentBalance = await client.Economy.viewBalance(opponent.id, 1);

                if (authorBalance < bet || opponentBalance < bet) {
                    cooldown.delete(message.author.id);
                    return inviteMsg.edit({ content: null, embeds: [inviteEmbed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Bakiye yetersizliği nedeniyle oyun iptal edildi.`).setColor("Red")], components: [] });
                }

                // Bakiyeleri düş
                await client.Economy.updateBalance(message.author.id, bet, "remove", 1);
                await client.Economy.updateBalance(opponent.id, bet, "remove", 1);
            }

            // Oyun başlasın
            let board = [
                [null, null, null],
                [null, null, null],
                [null, null, null]
            ];
            let players = [message.author, opponent.user];
            let symbols = ["❌", "⭕"]; // Better visuals for buttons
            let turn = 0; // 0: Player 1, 1: Player 2

            const getBoardComponents = (disabled = false) => {
                let rows = [];
                for (let r = 0; r < 3; r++) {
                    let row = new ActionRowBuilder();
                    for (let c = 0; c < 3; c++) {
                        let btn = new ButtonBuilder()
                            .setCustomId(`xox_${r}_${c}_${gameId}`)
                            .setLabel(board[r][c] ? " " : "​")
                            .setEmoji(board[r][c] || "➖")
                            .setStyle(board[r][c] === "❌" ? ButtonStyle.Primary : (board[r][c] === "⭕" ? ButtonStyle.Danger : ButtonStyle.Secondary))
                            .setDisabled(disabled || board[r][c] !== null);
                        row.addComponents(btn);
                    }
                    rows.push(row);
                }
                return rows;
            };

            const checkWinner = () => {
                // Yatay
                for (let i = 0; i < 3; i++) {
                    if (board[i][0] && board[i][0] === board[i][1] && board[i][0] === board[i][2]) return board[i][0];
                }
                // Dikey
                for (let i = 0; i < 3; i++) {
                    if (board[0][i] && board[0][i] === board[1][i] && board[0][i] === board[2][i]) return board[0][i];
                }
                // Çapraz
                if (board[0][0] && board[0][0] === board[1][1] && board[0][0] === board[2][2]) return board[0][0];
                if (board[0][2] && board[0][2] === board[1][1] && board[0][2] === board[2][0]) return board[0][2];

                // Beraberlik kontrolü
                if (board.every(row => row.every(cell => cell !== null))) return "draw";

                return null;
            };

            const updateEmbed = () => {
                return new genEmbed()
                    .setTitle("🎮 XOX Oyunu Devam Ediyor")
                    .setDescription(`**Hamle Sırası:** ${players[turn]}\n**Sembol:** ${symbols[turn]}\n\n${bet > 0 ? `${message.guild.emojiGöster(emojiler.Görev.Para)} **Bahis:** \`${bet.toLocaleString()}\` ${ayarlar.serverName} Parası` : "🎁 **Bahis:** İddiasız"}`)
                    .setColor("Gold")
                    .setFooter({ text: "Hamle yapmak için aşağıdaki butonlara tıkla!", iconURL: players[turn].displayAvatarURL({ dynamic: true }) });
            };

            await inviteMsg.edit({ content: `Oyun başladı! ${players[0]} vs ${players[1]}`, embeds: [updateEmbed()], components: getBoardComponents() });

            const gameCollector = inviteMsg.createMessageComponentCollector({ time: 60000 });

            gameCollector.on('collect', async (gameInt) => {
                if (gameInt.user.id !== players[turn].id) {
                    return gameInt.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Sıra sende değil! Şu an hamle sırası: ${players[turn].username}`, flags: MessageFlags.Ephemeral });
                }

                const parts = gameInt.customId.split('_');
                const r = parseInt(parts[1]);
                const c = parseInt(parts[2]);

                if (board[r][c] !== null) return gameInt.deferUpdate();

                board[r][c] = symbols[turn];
                const winner = checkWinner();

                if (winner) {
                    gameCollector.stop(winner);
                    await gameInt.deferUpdate().catch(() => { });
                    return;
                }

                turn = 1 - turn;
                await gameInt.update({
                    embeds: [updateEmbed()],
                    components: getBoardComponents()
                }).catch(() => { });
            });

            gameCollector.on('end', async (collected, reason) => {
                let finalEmbed = new genEmbed();
                let resultText = "";

                if (reason === "❌" || reason === "⭕") {
                    const winnerIndex = reason === "❌" ? 0 : 1;
                    const winner = players[winnerIndex];
                    resultText = `Oyun bitti! Kazanan: ${winner} ${message.guild.emojiGöster(emojiler.kupaAltin)}`;

                    if (bet > 0) {
                        const winAmount = bet * 2;
                        await client.Economy.updateBalance(winner.id, winAmount, "add", 1);
                        resultText += `\n\n${message.guild.emojiGöster(emojiler.Onay)} ${winner} toplam \`${winAmount.toLocaleString()}\` ${ayarlar.serverName} Parası kazandı!\n*(Kendi bahsi + Rakibin bahsi)*`;
                    }
                    finalEmbed.setColor("Green");
                } else if (reason === "draw") {
                    resultText = "Oyun berabere bitti! 🤝";
                    if (bet > 0) {
                        await client.Economy.updateBalance(players[0].id, bet, "add", 1);
                        await client.Economy.updateBalance(players[1].id, bet, "add", 1);
                        resultText += `\n\n${message.guild.emojiGöster(emojiler.Onay)} Bahisler iade edildi.`;
                    }
                    finalEmbed.setColor("Grey");
                } else {
                    resultText = `${message.guild.emojiGöster(emojiler.Iptal)} Zaman aşımı nedeniyle oyun sonlandırıldı.`;
                    if (bet > 0) {
                        await client.Economy.updateBalance(players[0].id, bet, "add", 1);
                        await client.Economy.updateBalance(players[1].id, bet, "add", 1);
                        resultText += "\nBahisler iade edildi.";
                    }
                    finalEmbed.setColor("Red");
                }

                finalEmbed.setTitle("🎮 XOX Oyunu Tamamlandı").setDescription(resultText);
                await inviteMsg.edit({ content: null, embeds: [finalEmbed], components: getBoardComponents(true) }).catch(() => { });
            });
        });

        inviteCollector.on('end', (collected, reason) => {
            if (reason === 'time') {
                cooldown.delete(message.author.id);
                inviteMsg.edit({ content: null, embeds: [inviteEmbed.setDescription(`${opponent} oyun davetine cevap vermedi.`).setColor("Grey")], components: [] }).catch(() => { });
            }
        });
    }
};

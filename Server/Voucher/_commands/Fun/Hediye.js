const { MessageFlags } = require("discord.js");
const { Client, Message, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const Shops = require('../../../../Global/Databases/Schemas/Others/Economy.Shop.Items');
const { genEmbed } = require("../../../../Global/Init/Embed");

// Hediye türleri ve ilişki seviyesi artışları
const giftLoveLevels = {
    "Çiçek": 5,
    "Çikolata": 10,
    "Hediye Kutusu": 15,
    "Altın Hediye": 20,
    "Elmas Hediye": 30,
    "Özel Hediye": 25,
    "Aşk Mektubu": 8,
    "Gül Buketi": 12,
    "Pahalı Hediye": 35,
    "Lüks Hediye": 40
};

module.exports = {
    Isim: "hediye",
    Komut: ["hediye", "gift", "present"],
    Kullanim: "hediye <@eş>",
    Aciklama: "Eşinize hediye vererek ilişki seviyenizi artırın!",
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
        // İzinli kanallar kontrolü
        const isShipChannel = message.channel.name.includes("ship");
        const isAllowedChannel = kanallar.izinliKanallar && kanallar.izinliKanallar.some(x => message.channel.id === x);
        const isChatAllowed = ayarlar.chatİzinliler && (ayarlar.chatİzinliler.includes(message.channel.id) || ayarlar.chatİzinliler.some(x => message.member.roles.cache.has(x)));

        if (!isShipChannel && !isAllowedChannel && !isChatAllowed) {
            const allowedChannels = [
                ...(message.guild.channels.cache.filter(x => x.name.includes("ship")).map(x => x) || []),
                ...(kanallar.izinliKanallar ? kanallar.izinliKanallar.map(x => message.guild.channels.cache.get(x)).filter(Boolean) : []),
                ...(ayarlar.chatİzinliler ? ayarlar.chatİzinliler.filter(x => message.guild.channels.cache.get(x)).map(x => message.guild.channels.cache.get(x)) : [])
            ].filter(Boolean);

            return message.reply({ content: `${cevaplar.prefix} Bu komutu sadece ${allowedChannels.length > 0 ? allowedChannels.map(x => x).join(", ") : "izinli kanallarda"} kullanabilirsiniz.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => { x.delete() }, 5000)
            });
        }

        // Evlilik kontrolü
        const marriage = await Marriage.findOne({
            $or: [
                { userID: message.author.id },
                { partnerID: message.author.id }
            ],
            guildID: message.guild.id
        });

        if (!marriage) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evli değilsiniz! Önce evlenmeniz gerekiyor.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        }

        // Eşi bul
        const partnerId = marriage.userID === message.author.id ? marriage.partnerID : marriage.userID;
        const partner = message.guild.members.cache.get(partnerId);

        if (!partner) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Eşiniz bulunamadı!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        }

        // Hediyeleri kontrol et (type: "gift" olanlar)
        const allGifts = await Shops.find({ type: "gift" });
        let userData = await Users.findOne({ _id: message.author.id });
        let userGifts = [];

        if (userData && userData.Inventory) {
            const giftNames = allGifts.map(g => g.name);
            userGifts = userData.Inventory.filter(item => giftNames.includes(item.Name));
        }

        if (userGifts.length === 0) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Envanterinizde hediye bulunmuyor! \`.mağaza\` komutu ile marketten hediye alabilirsiniz.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        }

        // Hediye seçim menüsü
        const giftBoxEmoji = message.guild.emojiGöster(emojiler.Görev?.Sandık) || message.guild.emojiGöster("sandik");
        const heartEmoji = message.guild.emojiGöster(emojiler.Terfi?.arven_heart) || message.guild.emojiGöster("Heart");

        const giftOptions = userGifts.map((gift, index) => {
            const giftShop = allGifts.find(g => g.name === gift.Name);
            const loveIncrease = giftLoveLevels[gift.Name] || giftShop?.loveLevelIncrease || 10;
            let emojiValue = giftBoxEmoji;

            if (giftShop && giftShop.emoji) {
                const emojiStr = String(giftShop.emoji);
                if (/^\d+$/.test(emojiStr) && emojiStr.length >= 17 && emojiStr.length <= 19) {
                    const emojiObj = message.guild.emojiGöster(emojiStr);
                    if (emojiObj && typeof emojiObj !== 'string' && emojiObj.id) {
                        emojiValue = { id: emojiObj.id };
                    } else {
                        emojiValue = giftBoxEmoji;
                    }
                } else {
                    const foundEmoji = message.guild.emojiGöster(emojiStr);
                    if (foundEmoji && typeof foundEmoji !== 'string' && foundEmoji.id) {
                        emojiValue = { id: foundEmoji.id };
                    } else {
                        emojiValue = giftBoxEmoji;
                    }
                }
            }

            return {
                label: gift.Name,
                description: `+${loveIncrease} İlişki Seviyesi`,
                value: `${index}|${gift.Name}`,
                emoji: emojiValue && typeof emojiValue !== 'string' && emojiValue.id ? { id: emojiValue.id } : giftBoxEmoji
            };
        });

        const giftSelectMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`hediye_select_${message.author.id}_${partnerId}`)
                .setPlaceholder("Eşinize vermek istediğiniz hediyeyi seçin...")
                .setMinValues(1)
                .setMaxValues(1)
                .addOptions(giftOptions)
        );

        const giftSelectEmbed = new genEmbed()
            .setTitle(`${giftBoxEmoji && typeof giftBoxEmoji !== 'string' ? giftBoxEmoji : ""} Hediye Verme`)
            .setDescription(`${message.member}, ${partner} eşinize vermek istediğiniz hediyeyi seçin.\n\n${heartEmoji && typeof heartEmoji !== 'string' ? heartEmoji : ""} Hediyeler ilişki seviyenizi artırır!`)
            .setColor("#FF69B4")
            .setTimestamp();

        const giftSelectMsg = await message.reply({ embeds: [giftSelectEmbed], components: [giftSelectMenu], allowedMentions: { parse: [] } });

        const giftFilter = (i) => i.user.id === message.author.id;
        const giftCollector = giftSelectMsg.createMessageComponentCollector({ filter: giftFilter, max: 1, time: 60000 });

        giftCollector.on('collect', async (i) => {
            await i.deferUpdate();

            const selectedValue = i.values[0];
            const selectedGiftName = selectedValue.includes('|')
                ? selectedValue.split('|').slice(1).join('|')
                : selectedValue.split('_').slice(1).join('_');

            // Hediye kontrolü
            let proposerDataCheck = await Users.findOne({ _id: message.author.id });
            let hasGiftCheck = false;
            if (proposerDataCheck && proposerDataCheck.Inventory) {
                const inventoryArray = Array.isArray(proposerDataCheck.Inventory)
                    ? proposerDataCheck.Inventory
                    : Object.values(proposerDataCheck.Inventory || {});

                const userGift = inventoryArray.find(item => {
                    if (!item || typeof item !== 'object') return false;
                    const itemName = item.Name || item.name;
                    return itemName && itemName.toString().toLowerCase() === selectedGiftName.toString().toLowerCase();
                });

                if (userGift) {
                    hasGiftCheck = true;
                }
            }

            if (!hasGiftCheck) {
                return i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Seçtiğiniz hediye (${selectedGiftName}) artık envanterinizde bulunmuyor!`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
            }

            // Hediye değerini hesapla
            const giftShop = allGifts.find(g => g.name === selectedGiftName);
            const loveIncrease = giftLoveLevels[selectedGiftName] || giftShop?.loveLevelIncrease || 10;

            // İlişki seviyesini hesapla (decay uygula)
            let currentLoveLevel = marriage.loveLevel || 0;
            const lastInteraction = marriage.lastInteraction ? new Date(marriage.lastInteraction) : (marriage.marriedAt ? new Date(marriage.marriedAt) : new Date());
            const nowTime = new Date();

            // Her 4 saatte 1 puan düşer (Günde 6 puan) - Evlilik.js ile aynı mantık
            const decayRate = 1 / (4 * 60 * 60 * 1000);
            const millisecondsPassed = Math.max(0, nowTime - lastInteraction);
            const decay = millisecondsPassed * decayRate;

            currentLoveLevel = Math.max(0, Math.floor(currentLoveLevel - decay));

            // Yeni seviyeyi hesapla ve 100 ile sınırla
            const newLoveLevel = Math.min(100, currentLoveLevel + loveIncrease);
            const currentTime = Date.now();

            await Marriage.updateOne(
                { _id: marriage._id },
                { $set: { loveLevel: newLoveLevel, lastInteraction: currentTime } }
            );

            // Hediyeyi envanterden kaldır
            await Users.updateOne(
                { _id: message.author.id },
                { $pull: { Inventory: { Name: selectedGiftName } } }
            );

            // Progress bar fonksiyonu
            function createLoveProgressBar(value, maxValue, size = 10) {
                const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
                const emptyProgress = size - progress > 0 ? size - progress : 0;
                let progressStart;

                if (value <= 0) {
                    progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlangıçBar) || ""}`;
                } else {
                    progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlamaBar) || ""}`;
                }

                const progressText = `${message.guild.emojiGöster(emojiler.Terfi.doluBar) || "█"}`.repeat(progress);
                const emptyProgressText = `${message.guild.emojiGöster(emojiler.Terfi.boşBar) || "░"}`.repeat(emptyProgress);
                const progressEnd = emptyProgress == 0
                    ? `${message.guild.emojiGöster(emojiler.Terfi.doluBitişBar) || ""}`
                    : `${message.guild.emojiGöster(emojiler.Terfi.boşBitişBar) || ""}`;

                return progressStart + progressText + emptyProgressText + progressEnd;
            }

            // Başarı mesajı
            const loveEmoji = message.guild.emojiGöster(emojiler.Terfi?.arven_heart) || message.guild.emojiGöster("Heart");
            const giftBoxEmoji = message.guild.emojiGöster(emojiler.Görev?.Sandık) || message.guild.emojiGöster("sandik");
            const maxLoveLevel = 100;
            let loveText = "Yeni Başlangıç";
            if (newLoveLevel >= 100) {
                loveText = "Aşk Dolu";
            } else if (newLoveLevel >= 50) {
                loveText = "Sevgi Dolu";
            } else if (newLoveLevel >= 25) {
                loveText = "İyi Gidiyor";
            } else if (newLoveLevel >= 10) {
                loveText = "Başlangıç";
            }

            // Eski ve yeni bar
            const oldProgressBar = currentLoveLevel > 0 ? createLoveProgressBar(currentLoveLevel, maxLoveLevel, 10) : "";
            const newProgressBar = createLoveProgressBar(newLoveLevel, maxLoveLevel, 10);

            const successEmbed = new genEmbed()
                .setTitle(`${giftBoxEmoji && typeof giftBoxEmoji !== 'string' ? giftBoxEmoji : ""} Hediye Verildi!`)
                .setDescription(`${message.member} ${partner} eşine **${selectedGiftName}** hediye etti! ${loveEmoji && typeof loveEmoji !== 'string' ? loveEmoji : ""}`)
                .addFields({
                    name: `${loveEmoji && typeof loveEmoji !== 'string' ? loveEmoji : ""} İlişki Seviyesi Artışı`,
                    value: currentLoveLevel > 0
                        ? `${oldProgressBar}\n\`${currentLoveLevel}/${maxLoveLevel}\` → \`${newLoveLevel}/${maxLoveLevel}\` (+${loveIncrease})\n\n${newProgressBar}\n**${loveText}**`
                        : `${newProgressBar}\n\`${newLoveLevel}/${maxLoveLevel}\` (+${loveIncrease})\n**${loveText}**`,
                    inline: false
                })
                .setColor("#FF69B4")
                .setThumbnail(partner.displayAvatarURL({ dynamic: true, size: 512 }))
                .setFooter({ text: `${message.member.displayName} → ${partner.displayName}`, iconURL: message.member.displayAvatarURL({ dynamic: true }) })
                .setTimestamp();

            giftSelectMsg.edit({ embeds: [successEmbed], components: [], allowedMentions: { parse: [] } });
            const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
            i.followUp({ content: `${onayEmoji && typeof onayEmoji !== 'string' ? onayEmoji : ""} **Başarılı!** ${partner} eşinize **${selectedGiftName}** hediye ettiniz! İlişki seviyeniz **+${loveIncrease}** arttı! ${loveEmoji && typeof loveEmoji !== 'string' ? loveEmoji : ""}`, allowedMentions: { parse: [] } });
        });

        giftCollector.on('end', (collected) => {
            if (collected.size === 0) {
                giftSelectMsg.delete().catch(() => { });
            }
        });
    }
};


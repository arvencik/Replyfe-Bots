const { Client, Message, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, MessageFlags } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "evlen",
    Komut: ["evlen", "marry"],
    Kullanim: "evlen <@arven>",
    Aciklama: "Bir kullanıcı ile evlenmek için kullanılır.",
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
        let target = message.mentions.users.first() || message.guild.members.cache.get(args[0]);
        if (!target) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Lütfen evlenmek istediğiniz kişiyi etiketleyin veya ID'sini girin.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));

        if (target.id === message.author.id) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Kendinizle evlenemezsiniz!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));

        target = message.guild.members.cache.get(target.id);
        if (!target) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Kullanıcı bulunamadı!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));

        // Evlenme durumunu kontrol et
        const userMarriage = await Marriage.findOne({
            $or: [
                { userID: message.author.id },
                { partnerID: message.author.id }
            ],
            guildID: message.guild.id
        });
        const targetMarriage = await Marriage.findOne({
            $or: [
                { userID: target.id },
                { partnerID: target.id }
            ],
            guildID: message.guild.id
        });

        if (userMarriage) {
            const partner = userMarriage.userID === message.author.id ? userMarriage.partnerID : userMarriage.userID;
            const partnerMember = message.guild.members.cache.get(partner);
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Zaten ${partnerMember ? partnerMember.displayName : "birisi"} ile evlisiniz!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        }

        if (targetMarriage) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target.displayName} zaten evli!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        }

        // Yüzük kontrolü (tüm yüzük türleri)
        const Shops = require('../../../../Global/Databases/Schemas/Others/Economy.Shop.Items');
        const allRings = await Shops.find({ type: "ring" });
        let userData = await Users.findOne({ _id: message.author.id });
        let userRings = [];
        if (userData && userData.Inventory) {
            // Tüm yüzük türlerini kontrol et
            const ringNames = allRings.map(r => r.name);
            userRings = userData.Inventory.filter(item => ringNames.includes(item.Name));
        }

        if (userRings.length === 0) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evlenmek için **Yüzük** satın almanız gerekiyor! \`.mağaza\` komutu ile marketten yüzük alabilirsiniz.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        }

        // Her zaman yüzük seçim menüsü göster (1 tane bile olsa)
        const ringDefaultEmoji = message.guild.emojiGöster(emojiler.Icon) || message.guild.emojiGöster(emojiler.rubyBit) || message.guild.emojiGöster("rubyBit");

        const ringOptions = userRings.map((ring, index) => {
            const ringShop = allRings.find(r => r.name === ring.Name);
            let emojiValue = ringDefaultEmoji;

            if (ringShop && ringShop.emoji) {
                const emojiStr = String(ringShop.emoji);
                // Eğer emoji bir sayısal ID ise (custom emoji), object formatında kullan
                if (/^\d+$/.test(emojiStr) && emojiStr.length >= 17 && emojiStr.length <= 19) {
                    const emojiObj = message.guild.emojiGöster(emojiStr);
                    if (emojiObj && typeof emojiObj !== 'string' && emojiObj.id) {
                        emojiValue = { id: emojiObj.id };
                    } else {
                        emojiValue = ringDefaultEmoji;
                    }
                } else {
                    // Unicode emoji veya emoji adı - sunucu emojisini kontrol et
                    const foundEmoji = message.guild.emojiGöster(emojiStr);
                    if (foundEmoji && typeof foundEmoji !== 'string' && foundEmoji.id) {
                        emojiValue = { id: foundEmoji.id };
                    } else {
                        emojiValue = ringDefaultEmoji;
                    }
                }
            }

            return {
                label: ring.Name,
                description: ringShop ? `${ringShop.desc || "Yüzük"}` : "Yüzük",
                value: `${index}|${ring.Name}`, // Index ve yüzük ismini | ile ayır
                emoji: emojiValue && typeof emojiValue !== 'string' && emojiValue.id ? { id: emojiValue.id } : ringDefaultEmoji
            };
        });

        const ringSelectMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`evlen_ring_select_${message.author.id}_${target.id}`)
                .setPlaceholder("Kullanmak istediğiniz yüzüğü seçin...")
                .setMinValues(1)
                .setMaxValues(1)
                .addOptions(ringOptions)
        );

        const ringSelectEmbed = new genEmbed()
            .setTitle(`${ringDefaultEmoji && typeof ringDefaultEmoji !== 'string' ? ringDefaultEmoji : ""} Yüzük Seçimi`)
            .setDescription(`${message.member}, evlenmek için kullanmak istediğiniz yüzüğü seçin.`)
            .setColor("#FF69B4")
            .setTimestamp();

        const ringSelectMsg = await message.reply({ embeds: [ringSelectEmbed], components: [ringSelectMenu], allowedMentions: { parse: [] } });

        const ringFilter = (i) => i.user.id === message.author.id;
        const ringCollector = ringSelectMsg.createMessageComponentCollector({ filter: ringFilter, max: 1, time: 60000 });

        ringCollector.on('collect', async (i) => {
            await i.deferUpdate();
            // Value formatı: "index|ringName"
            const selectedValue = i.values[0];
            const selectedRingName = selectedValue.includes('|')
                ? selectedValue.split('|').slice(1).join('|') // Yüzük ismi | içerebilir
                : selectedValue.split('_').slice(1).join('_'); // Eski format desteği

            // Yüzük seçildikten sonra kabul et/reddet butonlarını göster
            const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);

            const ringEmoji = message.guild.emojiGöster(emojiler.Icon) || message.guild.emojiGöster(emojiler.rubyBit) || message.guild.emojiGöster("rubyBit");

            let embed = new genEmbed()
                .setTitle(`${ringEmoji && typeof ringEmoji !== 'string' ? ringEmoji : ""} Evlenme Teklifi`)
                .setDescription(`${message.member} ${target} ile evlenmek istiyor!`)
                .addFields({ name: "Evlenmek için", value: "Aşağıdaki butona tıklayın", inline: false })
                .setColor("#FF69B4")
                .setTimestamp();

            const kabulBtn = new ButtonBuilder()
                .setLabel("Kabul Et")
                .setCustomId(`evlen_kabul_${message.author.id}_${target.id}_${selectedRingName}`)
                .setStyle(ButtonStyle.Success);
            if (onayEmoji && typeof onayEmoji !== 'string' && onayEmoji.id) kabulBtn.setEmoji(onayEmoji.id);

            const redBtn = new ButtonBuilder()
                .setLabel("Reddet")
                .setCustomId(`evlen_red_${message.author.id}_${target.id}`)
                .setStyle(ButtonStyle.Danger);
            if (iptalEmoji && typeof iptalEmoji !== 'string' && iptalEmoji.id) redBtn.setEmoji(iptalEmoji.id);

            let row = new ActionRowBuilder().addComponents(kabulBtn, redBtn);

            // Yüzük seçim mesajını sil ve yeni mesaj gönder
            await ringSelectMsg.delete().catch(() => { });
            const proposalMsg = await message.reply({ embeds: [embed], components: [row], allowedMentions: { parse: [] } });

            const proposalFilter = (btnInteraction) => {
                if (btnInteraction.user.id !== target.id) {
                    btnInteraction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu evlenme teklifi size ait değil! Sadece ${target} bu teklifi kabul edebilir veya reddedebilir.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } }).catch(() => {});
                    return false;
                }
                return true;
            };
            const collector = proposalMsg.createMessageComponentCollector({ filter: proposalFilter, max: 1, time: 60000 });

            collector.on('collect', async (interaction) => {
                await interaction.deferUpdate();

                if (interaction.customId.startsWith('evlen_kabul_')) {
                    // Seçilen yüzüğü customId'den al
                    // Format: evlen_kabul_{authorId}_{targetId}_{ringName}
                    const customIdMatch = interaction.customId.match(/^evlen_kabul_(\d+)_(\d+)_(.+)$/);
                    if (!customIdMatch) {
                        return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Geçersiz teklif formatı!`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                    }
                    const ringNameCheck = customIdMatch[3]; // Yüzük ismi (alt çizgi içerebilir)

                    // Tekrar kontrol
                    const checkUserMarriage = await Marriage.findOne({
                        $or: [
                            { userID: message.author.id },
                            { partnerID: message.author.id }
                        ],
                        guildID: message.guild.id
                    });
                    const checkTargetMarriage = await Marriage.findOne({
                        $or: [
                            { userID: target.id },
                            { partnerID: target.id }
                        ],
                        guildID: message.guild.id
                    });

                    if (checkUserMarriage || checkTargetMarriage) {
                        return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${checkUserMarriage ? "Siz" : target.displayName} zaten evlisiniz!`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                    }

                    // Yüzük kontrolü - teklif eden kişinin (message.author) yüzüğünü kontrol et
                    let proposerDataCheck = await Users.findOne({ _id: message.author.id });
                    let hasRingCheck = false;
                    if (proposerDataCheck && proposerDataCheck.Inventory) {
                        // Inventory'nin array olduğundan emin ol
                        const inventoryArray = Array.isArray(proposerDataCheck.Inventory)
                            ? proposerDataCheck.Inventory
                            : Object.values(proposerDataCheck.Inventory || {});

                        // Seçilen yüzüğün hala envanterde olup olmadığını kontrol et
                        const userRing = inventoryArray.find(item => {
                            if (!item || typeof item !== 'object') return false;
                            // Name property'sini kontrol et (case-insensitive)
                            const itemName = item.Name || item.name;
                            return itemName && itemName.toString().toLowerCase() === ringNameCheck.toString().toLowerCase();
                        });

                        if (userRing) {
                            hasRingCheck = true;
                        }
                    }

                    if (!hasRingCheck) {
                        return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${message.member.displayName} kullanıcısının seçtiği yüzük (${ringNameCheck}) artık envanterinde bulunmuyor!`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                    }

                    // Yüzüğü envanterden kaldır
                    await Users.updateOne(
                        { _id: message.author.id },
                        { $pull: { Inventory: { Name: ringNameCheck } } }
                    );

                    // Evlenme kaydı oluştur
                    await Marriage.create({
                        userID: message.author.id,
                        partnerID: target.id,
                        guildID: message.guild.id,
                        ringUsed: true,
                        ringItemName: ringNameCheck,
                        marriedAt: Date.now(),
                        lastInteraction: Date.now()
                    });

                    const konfetiEmoji = message.guild.emojiGöster(emojiler.Konfeti);
                    const successDescEmoji = konfetiEmoji && typeof konfetiEmoji !== 'string' ? konfetiEmoji : message.guild.emojiGöster("KonfetiGif");
                    const successReplyEmoji = message.guild.emojiGöster(emojiler.Onay);
                    const ringEmoji = message.guild.emojiGöster(emojiler.Icon) || message.guild.emojiGöster(emojiler.rubyBit) || message.guild.emojiGöster("rubyBit");
                    const dateEmoji = message.guild.emojiGöster(emojiler.Görev?.XP) || message.guild.emojiGöster("xp");

                    let successEmbed = new genEmbed()
                        .setTitle(`${ringEmoji && typeof ringEmoji !== 'string' ? ringEmoji : ""} Evlilik!`)
                        .setDescription(`${message.member} ve ${target} evlendi! ${successDescEmoji && typeof successDescEmoji !== 'string' ? successDescEmoji : ""}`)
                        .addFields({ name: `${dateEmoji && typeof dateEmoji !== 'string' ? dateEmoji : ""} Evlenme Tarihi`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true })
                        .setColor("#FF69B4")
                        .setTimestamp();

                    await proposalMsg.edit({ embeds: [successEmbed], components: [], allowedMentions: { parse: [] } });
                    await interaction.followUp({ content: `${successReplyEmoji && typeof successReplyEmoji !== 'string' ? successReplyEmoji : ""} **Tebrikler!** Evlilik kabul edildi! ${ringEmoji && typeof ringEmoji !== 'string' ? ringEmoji : ""}`, allowedMentions: { parse: [] } });
                } else if (interaction.customId.startsWith('evlen_red_')) {
                    await proposalMsg.edit({ embeds: [embed.setDescription(`${message.member} ${target} ile evlenmek istedi ancak ${target.displayName} teklifi reddetti.`).setColor("Red")], components: [], allowedMentions: { parse: [] } });
                    await interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evlenme teklifi reddedildi.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                }
            });

            collector.on('end', (collected) => {
                if (collected.size === 0) {
                    const timeoutEmbed = new genEmbed()
                        .setTitle(`Süre Doldu`)
                        .setDescription(`${message.member} ${target} ile evlenmek istedi ancak ${target.displayName} süresinde cevap vermedi.`)
                        .setColor("Grey")
                        .setTimestamp();
                    proposalMsg.edit({ embeds: [timeoutEmbed], components: [], allowedMentions: { parse: [] } }).catch(() => { });
                }
            });
        });

        ringCollector.on('end', (collected) => {
            if (collected.size === 0) {
                ringSelectMsg.edit({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Yüzük seçim süresi doldu.`).setColor("Grey")], components: [], allowedMentions: { parse: [] } }).catch(() => { });
            }
        });
    }
};


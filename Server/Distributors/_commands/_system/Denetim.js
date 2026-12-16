const { ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ButtonStyle, AuditLogEvent, ChannelType, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILD_ROLES = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Roles");
const GUILD_CATEGORY = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const GUILD_TEXT = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Text.Channels");
const GUILD_VOICE = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Voice.Channels");
module.exports = {
    Isim: "denetim",
    Komut: ["denetim"],
    Kullanim: "denetim",
    Aciklama: "Belirtilen bir rolün üyelerinin seste olup olmadığını ve rol bilgilerini gösterir.",
    Kategori: "kurucu",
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
        let embed = new genEmbed()
        let Row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("denetim-rol")
                .setLabel("Son Silinen Roller")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("Members"),
            new ButtonBuilder()
                .setCustomId("denetim-kanallar")
                .setLabel("Son Silinen Kanallar")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("Channel"),
            new ButtonBuilder()
                .setCustomId("denetim-kategoriler")
                .setLabel("Son Silinen Kategoriler")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("tamamlandi"),
        )

        message.reply({
            components: [Row], content: `Aşağıda **${message.guild.name}** sunucusuna ait denetim kaydında bulunan silinen rolleri, kanalları ve kategorileri listelersiniz.
Düğme ile silinen rolleri, kanalları veya kategorileri tekrardan kurabilirsiniz.`}).then(async (msg) => {
                var filter = (i) => i.user.id == message.author.id;
                let collector = msg.createMessageComponentCollector({ filter: filter, time: 3600000 });
                collector.on('end', (collected, reason) => {
                    if (reason == "time") {
                        msg.delete().catch(err => { });
                    }
                })
                collector.on('collect', async (i) => {
                    if (i.customId == "denetim-rol") {
                        collector.stop()
                        msg.delete().catch(err => { })
                        let opt = []
                        const audit = await message.guild.fetchAuditLogs({ type: AuditLogEvent.RoleDelete }).then(a => a.entries)
                        const denetim = audit.filter(e => Date.now() - e.createdTimestamp < 1000 * 60 * 60 * 12)

                        for (const e of denetim) {
                            if (!e.target || !e.target.id) continue;
                            let name = e.changes?.find(c => c.key === 'name')?.old || "İsimsiz Rol";
                            let backup = await GUILD_ROLES.findOne({ roleID: e.target.id });
                            if (backup) {
                                opt.push({ label: `${name}`, value: e.target.id })
                            }
                        }

                        // Seçenekleri 20'şer gruplara böl
                        const chunkedOptions = [];
                        for (let i = 0; i < opt.length; i += 20) {
                            chunkedOptions.push(opt.slice(i, i + 20));
                        }

                        let components = [];
                        if (opt.length > 0) {
                            chunkedOptions.forEach((chunk, index) => {
                                let RowChannel = new ActionRowBuilder().addComponents(
                                    new StringSelectMenuBuilder()
                                        .setCustomId(`${i.user.id}+denetim-roller-${index}`)
                                        .setPlaceholder(`Son 12 saat içerisinde silinenler. (Sayfa ${index + 1}/${chunkedOptions.length})`)
                                        .setOptions(chunk)
                                );
                                components.push(RowChannel);
                            });

                            // Eksikleri Kur butonu ekle
                            let RowButton = new ActionRowBuilder().addComponents(
                                new ButtonBuilder()
                                    .setCustomId(`${i.user.id}+denetim-roller-tum`)
                                    .setLabel("Eksikleri Kur")
                                    .setStyle(ButtonStyle.Secondary)
                                    .setEmoji("uye")
                            );
                            components.push(RowButton);
                        } else {
                            let RowChannel = new ActionRowBuilder().addComponents(
                                new StringSelectMenuBuilder()
                                    .setCustomId(`${i.user.id}+denetim-roller-0`)
                                    .setPlaceholder("Son 12 saat içerisinde silinenler.")
                                    .setOptions([{ label: "Son 12 saat içerisinde silinen roller yok.", value: "0" }])
                            );
                            components.push(RowChannel);
                        }

                        let replyMsg = await i.reply({
                            content: `**Merhaba!** ${message.author.tag}
Aşağıda son 12 saat içerisinde silinen rol listesi bulunmaktadır.
Seçilen rol otomatik olarak bot tarafından kurulmaktadır. :tada:`, components: components, flags: MessageFlags.Ephemeral, withResponse: true
                        }).then(r => r.resource?.message).catch(() => null)
                        if (!replyMsg) return;
                        var filter = (interaction) => interaction.user.id == message.author.id;
                        let subCollector = replyMsg.createMessageComponentCollector({ filter: filter, time: 3600000 });
                        subCollector.on('collect', async (i) => {
                            if (i.replied || i.deferred) return;
                            if (i.customId.startsWith(`${i.user.id}+denetim-roller`)) {
                                if (i.customId === `${i.user.id}+denetim-roller-tum`) {
                                    // Tüm eksikleri kur
                                    if (opt.length > 0) {
                                        await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Tüm eksik roller kuruluyor...`, flags: MessageFlags.Ephemeral });

                                        for (let j = 0; j < opt.length; j++) {
                                            let channel = client.commands.find(x => x.Isim == "rolkur")
                                            if (channel) {
                                                channel.onRequest(client, message, [opt[j].value])
                                                // Her rol kurulduktan sonra biraz bekle
                                                await new Promise(resolve => setTimeout(resolve, 1000));
                                            }
                                        }

                                        await i.editReply({ content: `${message.guild.emojiGöster(emojiler.Onay)}  Tüm eksik roller başarıyla kuruldu! (${opt.length} rol)` });
                                        opt = []; // Listeyi temizle

                                        // Components'i güncelle
                                        let RowChannel = new ActionRowBuilder().addComponents(
                                            new StringSelectMenuBuilder()
                                                .setCustomId(`${i.user.id}+denetim-roller-0`)
                                                .setPlaceholder("Son 12 saat içerisinde silinenler.")
                                                .setOptions([{ label: "Tüm roller kuruldu!", value: "0" }])
                                        );
                                        await replyMsg.edit({
                                            components: [RowChannel], content: `**Merhaba!** ${message.author.tag}
Aşağıda son 12 saat içerisinde silinen rol listesi bulunmaktadır.
Tüm roller başarıyla kuruldu! ${appEmoji("KonfetiGif") || "🎉"}`});
                                    } else {
                                        i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)}  Kurulacak rol bulunamadı.`, flags: MessageFlags.Ephemeral });
                                    }
                                } else if (i.values[0] != "0") {
                                    let channel = client.commands.find(x => x.Isim == "rolkur")
                                    if (channel) channel.onRequest(client, message, [i.values[0]])

                                    // Seçilen seçeneği listeden kaldır
                                    const selectedValue = i.values[0];
                                    opt = opt.filter(option => option.value !== selectedValue);

                                    // Yeni chunked options oluştur
                                    const newChunkedOptions = [];
                                    for (let j = 0; j < opt.length; j += 20) {
                                        newChunkedOptions.push(opt.slice(j, j + 20));
                                    }

                                    // Yeni components oluştur
                                    let newComponents = [];
                                    if (opt.length > 0) {
                                        newChunkedOptions.forEach((chunk, index) => {
                                            let RowChannel = new ActionRowBuilder().addComponents(
                                                new StringSelectMenuBuilder()
                                                    .setCustomId(`${i.user.id}+denetim-roller-${index}`)
                                                    .setPlaceholder(`Son 12 saat içerisinde silinenler. (Sayfa ${index + 1}/${newChunkedOptions.length})`)
                                                    .setOptions(chunk)
                                            );
                                            newComponents.push(RowChannel);
                                        });

                                        // Eksikleri Kur butonu ekle
                                        let RowButton = new ActionRowBuilder().addComponents(
                                            new ButtonBuilder()
                                                .setCustomId(`${i.user.id}+denetim-roller-tum`)
                                                .setLabel("Eksikleri Kur")
                                                .setStyle(ButtonStyle.Secondary)
                                                .setEmoji("uye")
                                        );
                                        newComponents.push(RowButton);
                                    } else {
                                        let RowChannel = new ActionRowBuilder().addComponents(
                                            new StringSelectMenuBuilder()
                                                .setCustomId(`${i.user.id}+denetim-roller-0`)
                                                .setPlaceholder("Son 12 saat içerisinde silinenler.")
                                                .setOptions([{ label: "Tüm roller kuruldu!", value: "0" }])
                                        );
                                        newComponents.push(RowChannel);
                                    }

                                    await i.update({ components: newComponents, content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla rol kurma komutlarına istek gönderildi.` }).catch(err => { })
                                    if (message && message.react) {
                                        const reactionEmoji = message.guild.emojiGöster(emojiler.Onay);
                                        if (reactionEmoji && reactionEmoji.id) message.react(reactionEmoji.id).catch(err => { });
                                        else if (reactionEmoji && typeof reactionEmoji === 'string' && !reactionEmoji.startsWith('#')) message.react(reactionEmoji).catch(err => { });
                                    }
                                } else {
                                    i.reply({ content: `Son 12 saat içerisinde silinen bir veri bulunamadı.`, flags: MessageFlags.Ephemeral })
                                }
                            }
                        })
                    }
                    if (i.customId == "denetim-kanallar") {
                        collector.stop()
                        msg.delete().catch(err => { })
                        let opt = []
                        const audit = await message.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelDelete }).then(a => a.entries)
                        const denetim = audit.filter(e => Date.now() - e.createdTimestamp < 1000 * 60 * 60 * 12)

                        for (const e of denetim) {
                            // Sadece kanalları filtrele (kategorileri çıkar)
                            if (e.target && e.target.id && e.target.type !== ChannelType.GuildCategory) {
                                let name = e.changes?.find(c => c.key === 'name')?.old || "İsimsiz Kanal";
                                let backup = await GUILD_TEXT.findOne({ channelID: e.target.id }) || await GUILD_VOICE.findOne({ channelID: e.target.id });
                                if (backup) {
                                    opt.push({ label: `${name}`, value: e.target.id })
                                }
                            }
                        }

                        // Seçenekleri 20'şer gruplara böl
                        const chunkedOptions = [];
                        for (let i = 0; i < opt.length; i += 20) {
                            chunkedOptions.push(opt.slice(i, i + 20));
                        }

                        let components = [];
                        if (opt.length > 0) {
                            chunkedOptions.forEach((chunk, index) => {
                                let RowChannel = new ActionRowBuilder().addComponents(
                                    new StringSelectMenuBuilder()
                                        .setCustomId(`${i.user.id}+denetim-kanallar-${index}`)
                                        .setPlaceholder(`Son 12 saat içerisinde silinenler. (Sayfa ${index + 1}/${chunkedOptions.length})`)
                                        .setOptions(chunk)
                                );
                                components.push(RowChannel);
                            });

                            // Eksikleri Kur butonu ekle
                            let RowButton = new ActionRowBuilder().addComponents(
                                new ButtonBuilder()
                                    .setCustomId(`${i.user.id}+denetim-kanallar-tum`)
                                    .setLabel("Eksikleri Kur")
                                    .setStyle(ButtonStyle.Secondary)
                                    .setEmoji("WortexMessage")
                            );
                            components.push(RowButton);
                        } else {
                            let RowChannel = new ActionRowBuilder().addComponents(
                                new StringSelectMenuBuilder()
                                    .setCustomId(`${i.user.id}+denetim-kanallar-0`)
                                    .setPlaceholder("Son 12 saat içerisinde silinenler.")
                                    .setOptions([{ label: "Son 12 saat içerisinde silinen kanallar yok.", value: "0" }])
                            );
                            components.push(RowChannel);
                        }

                        let replyMsg = await i.reply({
                            content: `**Merhaba!** ${message.author.tag}
Aşağıda son 12 saat içerisinde silinen kanal listesi bulunmaktadır.
Seçilen kanal otomatik olarak bot tarafından kurulmaktadır. :tada:`, components: components, flags: MessageFlags.Ephemeral, withResponse: true
                        }).then(r => r.resource?.message).catch(() => null)
                        if (!replyMsg) return;
                        var filter = (interaction) => interaction.user.id == message.author.id;
                        let subCollector = replyMsg.createMessageComponentCollector({ filter: filter, time: 3600000 });
                        subCollector.on('collect', async (i) => {
                            if (i.replied || i.deferred) return;
                            if (i.customId.startsWith(`${i.user.id}+denetim-kanallar`)) {
                                if (i.customId === `${i.user.id}+denetim-kanallar-tum`) {
                                    // Tüm eksikleri kur
                                    if (opt.length > 0) {
                                        await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Tüm eksik kanallar kuruluyor...`, flags: MessageFlags.Ephemeral });

                                        for (let j = 0; j < opt.length; j++) {
                                            let channel = client.commands.find(x => x.Isim == "seskur")
                                            if (channel) channel.onRequest(client, message, [opt[j].value])
                                            let voice = client.commands.find(x => x.Isim == "metinkur")
                                            if (voice) voice.onRequest(client, message, [opt[j].value])
                                            let category = client.commands.find(x => x.Isim == "kategorikur")
                                            if (category) category.onRequest(client, message, [opt[j].value])
                                            // Her kanal kurulduktan sonra biraz bekle
                                            await new Promise(resolve => setTimeout(resolve, 1000));
                                        }

                                        await i.editReply({ content: `${message.guild.emojiGöster(emojiler.Onay)}  Tüm eksik kanallar başarıyla kuruldu! (${opt.length} kanal)` });
                                        opt = []; // Listeyi temizle

                                        // Components'i güncelle
                                        let RowChannel = new ActionRowBuilder().addComponents(
                                            new StringSelectMenuBuilder()
                                                .setCustomId(`${i.user.id}+denetim-kanallar-0`)
                                                .setPlaceholder("Son 12 saat içerisinde silinenler.")
                                                .setOptions([{ label: "Tüm kanallar kuruldu!", value: "0" }])
                                        );
                                        await replyMsg.edit({
                                            components: [RowChannel], content: `**Merhaba!** ${message.author.tag}
Aşağıda son 12 saat içerisinde silinen kanal listesi bulunmaktadır.
Tüm kanallar başarıyla kuruldu! ${appEmoji("KonfetiGif") || "🎉"}`});
                                    } else {
                                        i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)}  Kurulacak kanal bulunamadı.`, flags: MessageFlags.Ephemeral });
                                    }
                                } else if (i.values[0] != "0") {
                                    let channel = client.commands.find(x => x.Isim == "seskur")
                                    if (channel) channel.onRequest(client, message, [i.values[0]])
                                    let voice = client.commands.find(x => x.Isim == "metinkur")
                                    if (voice) voice.onRequest(client, message, [i.values[0]])
                                    let category = client.commands.find(x => x.Isim == "kategorikur")
                                    if (category) category.onRequest(client, message, [i.values[0]])

                                    // Seçilen seçeneği listeden kaldır
                                    const selectedValue = i.values[0];
                                    opt = opt.filter(option => option.value !== selectedValue);

                                    // Yeni chunked options oluştur
                                    const newChunkedOptions = [];
                                    for (let j = 0; j < opt.length; j += 20) {
                                        newChunkedOptions.push(opt.slice(j, j + 20));
                                    }

                                    // Yeni components oluştur
                                    let newComponents = [];
                                    if (opt.length > 0) {
                                        newChunkedOptions.forEach((chunk, index) => {
                                            let RowChannel = new ActionRowBuilder().addComponents(
                                                new StringSelectMenuBuilder()
                                                    .setCustomId(`${i.user.id}+denetim-kanallar-${index}`)
                                                    .setPlaceholder(`Son 12 saat içerisinde silinenler. (Sayfa ${index + 1}/${newChunkedOptions.length})`)
                                                    .setOptions(chunk)
                                            );
                                            newComponents.push(RowChannel);
                                        });

                                        // Eksikleri Kur butonu ekle
                                        let RowButton = new ActionRowBuilder().addComponents(
                                            new ButtonBuilder()
                                                .setCustomId(`${i.user.id}+denetim-kanallar-tum`)
                                                .setLabel("Eksikleri Kur")
                                                .setStyle(ButtonStyle.Secondary)
                                                .setEmoji("WortexMessage")
                                        );
                                        newComponents.push(RowButton);
                                    } else {
                                        let RowChannel = new ActionRowBuilder().addComponents(
                                            new StringSelectMenuBuilder()
                                                .setCustomId(`${i.user.id}+denetim-kanallar-0`)
                                                .setPlaceholder("Son 12 saat içerisinde silinenler.")
                                                .setOptions([{ label: "Tüm kanallar kuruldu!", value: "0" }])
                                        );
                                        newComponents.push(RowChannel);
                                    }

                                    await i.update({ components: newComponents, content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla kanal kurma komutlarına istek gönderildi.` }).catch(err => { })
                                    if (message && message.react) {
                                        const reactionEmoji = message.guild.emojiGöster(emojiler.Onay);
                                        if (reactionEmoji && reactionEmoji.id) message.react(reactionEmoji.id).catch(err => { });
                                        else if (reactionEmoji && typeof reactionEmoji === 'string' && !reactionEmoji.startsWith('#')) message.react(reactionEmoji).catch(err => { });
                                    }
                                } else {
                                    i.reply({ content: `Son 12 saat içerisinde silinen bir veri bulunamadı.`, flags: MessageFlags.Ephemeral })
                                }
                            }
                        })
                    }
                    if (i.customId == "denetim-kategoriler") {
                        collector.stop()
                        msg.delete().catch(err => { })
                        let opt = []
                        const audit = await message.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelDelete }).then(a => a.entries)
                        const denetim = audit.filter(e => Date.now() - e.createdTimestamp < 1000 * 60 * 60 * 12)

                        for (const e of denetim) {
                            // Sadece kategorileri filtrele
                            if (e.target && e.target.id && e.target.type === ChannelType.GuildCategory) {
                                let name = e.changes?.find(c => c.key === 'name')?.old || "İsimsiz Kategori";
                                let backup = await GUILD_CATEGORY.findOne({ channelID: e.target.id });
                                if (backup) {
                                    opt.push({ label: `${name}`, value: e.target.id })
                                }
                            }
                        }

                        // Seçenekleri 20'şer gruplara böl
                        const chunkedOptions = [];
                        for (let i = 0; i < opt.length; i += 20) {
                            chunkedOptions.push(opt.slice(i, i + 20));
                        }

                        let components = [];
                        if (opt.length > 0) {
                            chunkedOptions.forEach((chunk, index) => {
                                let RowChannel = new ActionRowBuilder().addComponents(
                                    new StringSelectMenuBuilder()
                                        .setCustomId(`${i.user.id}+denetim-kategoriler-${index}`)
                                        .setPlaceholder(`Son 12 saat içerisinde silinen kategoriler. (Sayfa ${index + 1}/${chunkedOptions.length})`)
                                        .setOptions(chunk)
                                );
                                components.push(RowChannel);
                            });

                            // Eksikleri Kur butonu ekle
                            let RowButton = new ActionRowBuilder().addComponents(
                                new ButtonBuilder()
                                    .setCustomId(`${i.user.id}+denetim-kategoriler-tum`)
                                    .setLabel("Eksikleri Kur")
                                    .setStyle(ButtonStyle.Secondary)
                                    .setEmoji("tamamlandi")
                            );
                            components.push(RowButton);
                        } else {
                            let RowChannel = new ActionRowBuilder().addComponents(
                                new StringSelectMenuBuilder()
                                    .setCustomId(`${i.user.id}+denetim-kategoriler-0`)
                                    .setPlaceholder("Son 12 saat içerisinde silinen kategoriler.")
                                    .setOptions([{ label: "Son 12 saat içerisinde silinen kategoriler yok.", value: "0" }])
                            );
                            components.push(RowChannel);
                        }

                        let replyMsg = await i.reply({
                            content: `**Merhaba!** ${message.author.tag}
Aşağıda son 12 saat içerisinde silinen kategori listesi bulunmaktadır.
Seçilen kategori otomatik olarak bot tarafından kurulmaktadır. :tada:`, components: components, flags: MessageFlags.Ephemeral, withResponse: true
                        }).then(r => r.resource?.message).catch(() => null)
                        if (!replyMsg) return;
                        var filter = (interaction) => interaction.user.id == message.author.id;
                        let subCollector = replyMsg.createMessageComponentCollector({ filter: filter, time: 3600000 });
                        subCollector.on('collect', async (i) => {
                            if (i.replied || i.deferred) return;
                            if (i.customId.startsWith(`${i.user.id}+denetim-kategoriler`)) {
                                if (i.customId === `${i.user.id}+denetim-kategoriler-tum`) {
                                    // Tüm eksikleri kur
                                    if (opt.length > 0) {
                                        await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Tüm eksik kategoriler kuruluyor...`, flags: MessageFlags.Ephemeral });

                                        for (let j = 0; j < opt.length; j++) {
                                            let category = client.commands.find(x => x.Isim == "kategorikur")
                                            if (category) category.onRequest(client, message, [opt[j].value])
                                            // Her kategori kurulduktan sonra biraz bekle
                                            await new Promise(resolve => setTimeout(resolve, 1000));
                                        }

                                        await i.editReply({ content: `${message.guild.emojiGöster(emojiler.Onay)}  Tüm eksik kategoriler başarıyla kuruldu! (${opt.length} kategori)` });
                                        opt = []; // Listeyi temizle

                                        // Components'i güncelle
                                        let RowChannel = new ActionRowBuilder().addComponents(
                                            new StringSelectMenuBuilder()
                                                .setCustomId(`${i.user.id}+denetim-kategoriler-0`)
                                                .setPlaceholder("Son 12 saat içerisinde silinen kategoriler.")
                                                .setOptions([{ label: "Tüm kategoriler kuruldu!", value: "0" }])
                                        );
                                        await replyMsg.edit({
                                            components: [RowChannel], content: `**Merhaba!** ${message.author.tag}
Aşağıda son 12 saat içerisinde silinen kategori listesi bulunmaktadır.
Tüm kategoriler başarıyla kuruldu! ${appEmoji("KonfetiGif") || "🎉"}`});
                                    } else {
                                        i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)}  Kurulacak kategori bulunamadı.`, flags: MessageFlags.Ephemeral });
                                    }
                                } else if (i.values[0] != "0") {
                                    let category = client.commands.find(x => x.Isim == "kategorikur")
                                    if (category) category.onRequest(client, message, [i.values[0]])

                                    // Seçilen seçeneği listeden kaldır
                                    const selectedValue = i.values[0];
                                    opt = opt.filter(option => option.value !== selectedValue);

                                    // Yeni chunked options oluştur
                                    const newChunkedOptions = [];
                                    for (let j = 0; j < opt.length; j += 20) {
                                        newChunkedOptions.push(opt.slice(j, j + 20));
                                    }

                                    // Yeni components oluştur
                                    let newComponents = [];
                                    if (opt.length > 0) {
                                        newChunkedOptions.forEach((chunk, index) => {
                                            let RowChannel = new ActionRowBuilder().addComponents(
                                                new StringSelectMenuBuilder()
                                                    .setCustomId(`${i.user.id}+denetim-kategoriler-${index}`)
                                                    .setPlaceholder(`Son 12 saat içerisinde silinen kategoriler. (Sayfa ${index + 1}/${newChunkedOptions.length})`)
                                                    .setOptions(chunk)
                                            );
                                            newComponents.push(RowChannel);
                                        });

                                        // Eksikleri Kur butonu ekle
                                        let RowButton = new ActionRowBuilder().addComponents(
                                            new ButtonBuilder()
                                                .setCustomId(`${i.user.id}+denetim-kategoriler-tum`)
                                                .setLabel("Eksikleri Kur")
                                                .setStyle(ButtonStyle.Secondary)
                                                .setEmoji("tamamlandi")
                                        );
                                        newComponents.push(RowButton);
                                    } else {
                                        let RowChannel = new ActionRowBuilder().addComponents(
                                            new StringSelectMenuBuilder()
                                                .setCustomId(`${i.user.id}+denetim-kategoriler-0`)
                                                .setPlaceholder("Son 12 saat içerisinde silinen kategoriler.")
                                                .setOptions([{ label: "Tüm kategoriler kuruldu!", value: "0" }])
                                        );
                                        newComponents.push(RowChannel);
                                    }

                                    await i.update({ components: newComponents, content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla kategori kurma komutlarına istek gönderildi.` }).catch(err => { })
                                    if (message && message.react) {
                                        const reactionEmoji = message.guild.emojiGöster(emojiler.Onay);
                                        if (reactionEmoji && reactionEmoji.id) message.react(reactionEmoji.id).catch(err => { });
                                        else if (reactionEmoji && typeof reactionEmoji === 'string' && !reactionEmoji.startsWith('#')) message.react(reactionEmoji).catch(err => { });
                                    }
                                } else {
                                    i.reply({ content: `Son 12 saat içerisinde silinen bir kategori bulunamadı.`, flags: MessageFlags.Ephemeral })
                                }
                            }
                        })
                    }
                })

            })
    }
};
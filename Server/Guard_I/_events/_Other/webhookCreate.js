const { MessageFlags } = require("discord.js");
const { GuildMember, Message, Guild, GuildChannel, ActionRowBuilder, ButtonBuilder, ButtonStyle, AuditLogEvent, EmbedBuilder } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const ProtectionRoles = require('../../../../Global/Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');
const emojiler = global.emojiler || {};

/**
* @param {GuildChannel} channel
*/


module.exports = async (channel) => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({ guildID: channel.guild.id })
    if (Data && !Data.webhookGuard) return;
    let entry = await channel.guild.fetchAuditLogs({ type: AuditLogEvent.WebhookCreate }).then(audit => audit.entries.first());
    if (!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000 || await client.checkMember(entry.executor.id, "webhook", "Webhook Oluşturma!")) return;
    client.punitivesAdd(entry.executor.id, "ban")
    client.allPermissionClose(entry.executor, "Webhook Oluşturuldu")

    // Ayarlar değişkenini tanımla
    let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
    let ayarlar = guildSettings ? guildSettings.Ayarlar : { staff: [] };

    // Bot owner ve bot staff kontrolü
    const botOwners = [
        ...(sistem.OWNERS || []),
        "485837416670953484"
    ].filter(Boolean);
    const botStaff = ayarlar.staff || [];

    // Butonlar oluştur
    let banAcButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`guard_ban_ac_${entry.executor.id}_ban`)
            .setLabel('Banı Aç')
            .setEmoji("wortex_Onay")
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`guard_yt_ac_${entry.executor.id}_ban`)
            .setLabel('YT Aç')
            .setEmoji("wortex_Onay")
            .setStyle(ButtonStyle.Success),
    )

    // Embed oluştur
    const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
    const guardEmbed = new EmbedBuilder()
        .setColor("Yellow")
        .setTitle("Sunucuda Webhook Oluşturuldu!")
        .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Webhook Oluşturma\n**Kanal:** \`#${channel.name}\`\n\n**Sonuç:** Oluşturan kişi banlandı ve webhook'lar silindi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);

    const webhooks = await channel.fetchWebhooks();
    webhooks.forEach(async element => {
        await element.delete()
    });
    let loged = channel.guild.kanalBul("guard-log");
    if (loged) {
        let msg = await loged.send({ content: '@everyone', embeds: [guardEmbed], components: [banAcButton] }).catch(err => { });

        // Butonlar için interaction collector
        if (msg) {
            const filter = i => {
                const isBotOwner = botOwners.includes(i.user.id);
                const isBotStaff = botStaff.includes(i.user.id);
                const isAllowed = isBotOwner || isBotStaff;
                const isValidButton = i.customId === `guard_ban_ac_${entry.executor.id}_ban` || i.customId === `guard_yt_ac_${entry.executor.id}_ban`;
                return isValidButton && isAllowed;
            };
            const collector = msg.createMessageComponentCollector({ filter, time: 600000 }); // 10 dakika

            collector.on('collect', async i => {
                if (i.customId === `guard_ban_ac_${entry.executor.id}_ban`) {
                    try {
                        await i.deferUpdate();

                        // Ban kontrolü - Eğer banlı değilse zaten açık mesajı ver
                        let banKontrol = await channel.guild.bans.fetch(entry.executor.id).catch(() => null);
                        if (!banKontrol) {
                            const banZatenAcikEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Webhook Oluşturma\n**Kanal:** \`#${channel.name}\`\n\n~~**Sonuç:** Oluşturan kişi banlandı ve webhook'lar silindi.~~\n\n${channel.guild.emojiGöster(emojiler.Onay)} **Ban Zaten Açık** - ${i.user} tarafından kontrol edildi`);

                            await msg.edit({ embeds: [banZatenAcikEmbed], components: [] }).catch(err => { });
                            i.followUp({ content: `${channel.guild.emojiGöster(emojiler.Onay)} ${entry.executor} (\`${entry.executor.id}\`) üyesinin banı zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            return;
                        }

                        // Ban'dan çıkarma
                        await channel.guild.members.unban(entry.executor.id, `Guard ban açma - ${i.user.username} tarafından`).catch(err => { });

                        // Ceza kaydını iptal etme
                        let ceza = await Punitives.findOne({ Member: entry.executor.id, Type: "Yasaklama", Active: true });
                        if (ceza) {
                            await Punitives.updateOne({ No: ceza.No }, { $set: { "Active": false, Expried: Date.now(), Remover: i.user.id } }, { upsert: true });
                        }

                        // Embed'i güncelle
                        const banAcEmbed = new EmbedBuilder()
                            .setColor("Green")
                            .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Webhook Oluşturma\n**Kanal:** \`#${channel.name}\`\n\n~~**Sonuç:** Oluşturan kişi banlandı ve webhook'lar silindi.~~\n\n${channel.guild.emojiGöster(emojiler.Onay)} **Ban Açıldı** - ${i.user} tarafından\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                        await msg.edit({ embeds: [banAcEmbed], components: [] }).catch(err => { });

                        i.followUp({ content: `${channel.guild.emojiGöster(emojiler.Onay)} ${entry.executor} (\`${entry.executor.id}\`) üyesinin banı başarıyla kaldırıldı ve ceza kaydı iptal edildi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    } catch (err) {
                        i.followUp({ content: `${channel.guild.emojiGöster(emojiler.Iptal)} Ban açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                } else if (i.customId === `guard_yt_ac_${entry.executor.id}_ban`) {
                    try {
                        await i.deferUpdate();

                        // YT Aç sistemi - Rollerin izinlerini geri yükle (Guild.Protection.js'deki gibi)
                        let checkRoles = await ProtectionRoles.find({ guildID: channel.guild.id });
                        if (!checkRoles || checkRoles.length === 0) {
                            const ytZatenAcikEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Webhook Oluşturma\n**Kanal:** \`#${channel.name}\`\n\n~~**Sonuç:** Oluşturan kişi banlandı ve webhook'lar silindi.~~\n\n${channel.guild.emojiGöster(emojiler.Onay)} **YT Zaten Açık** - ${i.user} tarafından kontrol edildi`);

                            await msg.edit({ embeds: [ytZatenAcikEmbed], components: [] }).catch(err => { });
                            i.followUp({ content: `${channel.guild.emojiGöster(emojiler.Onay)} YT koruması zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            return;
                        }

                        // Rolleri geri yükle
                        let acilanRoller = [];
                        let filteredRoles = checkRoles.filter(x => channel.guild.roles.cache.get(x.Role));
                        for (let data of filteredRoles) {
                            let rolgetir = channel.guild.roles.cache.get(data.Role);
                            if (rolgetir) {
                                await rolgetir.setPermissions(data.Permissions).catch(err => { });
                                acilanRoller.push(rolgetir);
                            }
                        }
                        await ProtectionRoles.deleteMany({ guildID: channel.guild.id });

                        // Ban'dan çıkarma
                        await channel.guild.members.unban(entry.executor.id, `Guard YT açma - ${i.user.username} tarafından`).catch(err => { });

                        // Ceza kaydını iptal etme
                        let ceza = await Punitives.findOne({ Member: entry.executor.id, Type: "Yasaklama", Active: true });
                        if (ceza) {
                            await Punitives.updateOne({ No: ceza.No }, { $set: { "Active": false, Expried: Date.now(), Remover: i.user.id } }, { upsert: true });
                        }

                        // Embed'i güncelle - Guild.Protection.js gibi
                        const ytAcEmbed = new EmbedBuilder()
                            .setColor("Green")
                            .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Webhook Oluşturma\n**Kanal:** \`#${channel.name}\`\n\n~~**Sonuç:** Oluşturan kişi banlandı ve webhook'lar silindi.~~\n\n${channel.guild.emojiGöster(emojiler.Onay)} **YT Açıldı** - ${i.user} tarafından\n**Açılan Roller:** ${acilanRoller.map(x => x).join(", ") || 'Yok'}\n**Açılan Rol Sayısı:** ${acilanRoller.length}\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                        await msg.edit({ embeds: [ytAcEmbed], components: [] }).catch(err => { });

                        i.followUp({ content: `${channel.guild.emojiGöster(emojiler.Onay)} ${acilanRoller.map(x => x).join(", ") || 'Hiç rol'} rolün(lerin), koruması başarıyla <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R> kapatıldı ve izinleri tekrardan açıldı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    } catch (err) {
                        i.followUp({ content: `${channel.guild.emojiGöster(emojiler.Iptal)} YT açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                }
            });

            collector.on('end', () => {
                const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
                const endEmbed = new EmbedBuilder()
                    .setColor("Yellow")
                    .setTitle("Sunucuda Webhook Oluşturuldu!")
                    .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Webhook Oluşturma\n**Kanal:** \`#${channel.name}\`\n\n**Sonuç:** Oluşturan kişi banlandı ve webhook'lar silindi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
                msg.edit({ embeds: [endEmbed], components: [] }).catch(err => { });
            });
        }
    }
    const owner = await channel.guild.fetchOwner();
    if (owner) {
        const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
        const ownerEmbed = new EmbedBuilder()
            .setColor("Yellow")
            .setTitle("Sunucuda Webhook Oluşturuldu!")
            .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Webhook Oluşturma\n**Kanal:** \`#${channel.name}\`\n\n**Sonuç:** Oluşturan kişi banlandı ve webhook'lar silindi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
        owner.send({ embeds: [ownerEmbed], components: [banAcButton] }).catch(err => { });
    }
    client.processGuard({
        type: "Webhook Oluşturdu!",
        target: entry.executor.id,
    })
}

module.exports.config = {
    Event: "webhookUpdate"
}

const { GuildMember, Message, Guild, ActionRowBuilder, ButtonBuilder, ButtonStyle, AuditLogEvent, EmbedBuilder, MessageFlags } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const ProtectionRoles = require('../../../../Global/Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');

/**
* @param {Guild} oldGuild
* @param {Guild} newGuild
*/


module.exports = async (oldGuild, newGuild) => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({ guildID: oldGuild.id })
    if (Data && !Data.guildGuard) return;

    // Sunucu ayarları güncelleme eventi - Tüm sunucu değişikliklerini kapsar:
    // - Sunucu adı değişikliği (name)
    // - Sunucu ikonu değişikliği (icon)
    // - Banner değişikliği (banner)
    // - Vanity URL değişikliği (vanityURLCode)


    // Audit log kontrolü - Discord audit logları bazen gecikebilir, bu yüzden zaman kontrolünü gevşetiyoruz (15 saniye)
    let entry = await newGuild.fetchAuditLogs({ type: AuditLogEvent.GuildUpdate, limit: 5 }).then(audit => {
        // En yeni ve 15 saniye içindeki entry'yi bul
        let now = Date.now();
        return audit.entries.find(e => e && e.executor && (now - e.createdTimestamp) <= 15000) || audit.entries.first();
    });

    // Entry yoksa veya executor yoksa çık
    if (!entry || !entry.executor) {
        return;
    }

    // Audit log çok eskiyse çık (15 saniye)
    let timeDiff = Date.now() - entry.createdTimestamp;
    if (timeDiff > 15000) {
        return;
    }

    // checkMember kontrolü - Eğer true dönerse kullanıcı korunuyor demektir
    let isProtected = await client.checkMember(entry.executor.id, "guild", "Sunucu Ayarları Güncelleme!");
    if (isProtected) {
        return;
    }

    // Kullanıcı korunmuyor - Ban yapacak
    // Sunucu ayarlarını kontrol et ve değişiklikleri kaydet (geri almadan önce)
    let changes = [];
    let oldName = oldGuild.name;
    let newName = newGuild.name;
    let oldIconHash = oldGuild.icon;
    let newIconHash = newGuild.icon;
    let oldBannerHash = oldGuild.banner;
    let newBannerHash = newGuild.banner;
    let oldVanityURL = oldGuild.vanityURLCode || null;
    let newVanityURL = newGuild.vanityURLCode || null;

    // İsim değişikliği kontrolü - Önce değişikliği kaydet, sonra geri al
    if (oldName !== newName && oldName && newName) {
        changes.push(`**İsim:** \`${oldName}\` → \`${newName}\``);
        await newGuild.setName(oldName).catch(err => console.error(`[GUILD_UPDATE] İsim geri alınamadı:`, err));
    }

    // İkon değişikliği kontrolü - Hash değişmişse eski haline getir
    if (oldIconHash !== newIconHash) {
        if (oldIconHash && newIconHash) {
            // İkon değiştirildi
            let oldIconURL = oldGuild.iconURL({ size: 2048 });
            if (oldIconURL) {
                await newGuild.setIcon(oldIconURL).catch(err => console.error(`[GUILD_UPDATE] İkon geri alınamadı:`, err));
                changes.push(`**İkon:** Değiştirildi`);
            }
        } else if (!oldIconHash && newIconHash) {
            // İkon eklendi (daha önce yoktu)
            await newGuild.setIcon(null).catch(err => console.error(`[GUILD_UPDATE] İkon kaldırılamadı:`, err));
            changes.push(`**İkon:** Eklendi (kaldırıldı)`);
        } else if (oldIconHash && !newIconHash) {
            // İkon kaldırıldı
            let oldIconURL = oldGuild.iconURL({ size: 2048 });
            if (oldIconURL) {
                await newGuild.setIcon(oldIconURL).catch(err => console.error(`[GUILD_UPDATE] İkon geri alınamadı:`, err));
                changes.push(`**İkon:** Kaldırıldı (geri eklendi)`);
            }
        }
    }

    // Banner değişikliği kontrolü - Hash değişmişse eski haline getir
    if (oldBannerHash !== newBannerHash) {
        if (oldBannerHash && newBannerHash) {
            // Banner değiştirildi
            let oldBannerURL = oldGuild.bannerURL({ size: 4096 });
            if (oldBannerURL) {
                await newGuild.setBanner(oldBannerURL).catch(err => console.error(`[GUILD_UPDATE] Banner geri alınamadı:`, err));
                changes.push(`**Banner:** Değiştirildi`);
            }
        } else if (!oldBannerHash && newBannerHash) {
            // Banner eklendi
            await newGuild.setBanner(null).catch(err => console.error(`[GUILD_UPDATE] Banner kaldırılamadı:`, err));
            changes.push(`**Banner:** Eklendi (kaldırıldı)`);
        } else if (oldBannerHash && !newBannerHash) {
            // Banner kaldırıldı
            let oldBannerURL = oldGuild.bannerURL({ size: 4096 });
            if (oldBannerURL) {
                await newGuild.setBanner(oldBannerURL).catch(err => console.error(`[GUILD_UPDATE] Banner geri alınamadı:`, err));
                changes.push(`**Banner:** Kaldırıldı (geri eklendi)`);
            }
        }
    }

    // Vanity URL değişikliği kontrolü
    if (oldVanityURL !== newVanityURL) {
        if (oldVanityURL && !newVanityURL) {
            // Vanity URL silindi
            changes.push(`**Vanity URL:** \`${oldVanityURL}\` → \`yok\` (silindi)`);
            // URL'yi geri yükle - discord.js REST API kullan
            client.rest.patch(`/guilds/${newGuild.id}/vanity-url`, { body: { code: oldVanityURL } })
                .catch(() => { });
        } else if (newVanityURL) {
            // Vanity URL değiştirildi veya eklendi
            changes.push(`**Vanity URL:** \`${oldVanityURL || 'yok'}\` → \`${newVanityURL}\``);
            client.rest.patch(`/guilds/${newGuild.id}/vanity-url`, { body: { code: oldVanityURL || null } })
                .catch(() => { });
        }
    }

    // Değişiklik yoksa çık
    if (changes.length === 0) {
        return;
    }

    // Yetkili olmayan kullanıcı banlanır
    client.punitivesAdd(entry.executor.id, "ban")
    client.allPermissionClose(entry.executor || null, "Sunucu Güncellendi")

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
            .setCustomId(`guard_ban_ac_${entry.executor.id}`)
            .setLabel('Banı Aç')
            .setEmoji("wortex_Onay")
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`guard_yt_ac_${entry.executor.id}`)
            .setLabel('YT Aç')
            .setEmoji("wortex_Onay")
            .setStyle(ButtonStyle.Success),
    )

    // Embed oluştur
    const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
    // entry.executor'ı string'e çevir (validation hatasını önlemek için)
    const executorMention = entry.executor ? `<@${entry.executor.id}>` : 'Bilinmeyen Kullanıcı';
    const executorId = entry.executor?.id || 'Bilinmeyen ID';

    const guardEmbed = new EmbedBuilder()
        .setColor("Yellow")
        .setTitle("Sunucu Ayarları Güncellendi!")
        .setDescription(`**Kullanıcı:** ${executorMention} (\`${executorId}\`)\n**İşlem:** Sunucu ayarları güncellendi\n\n**Yapılan Değişiklikler:**\n${changes.map((c, index) => `${index + 1}. ${c}`).join('\n')}\n\n**Sonuç:** Güncelleyen kişi banlandı ve sunucu eski haline getirildi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);

    let loged = newGuild.kanalBul("guard-log");
    if (loged) {
        let msg = await loged.send({ content: '@everyone', embeds: [guardEmbed], components: [banAcButton] }).catch(err => console.error(`[GUILD_UPDATE] Log kanalına mesaj gönderilemedi:`, err));

        // Butonlar için interaction collector - Sadece bot staff ve bot owner
        if (msg) {
            const filter = i => {
                const isBotOwner = botOwners.includes(i.user.id);
                const isBotStaff = botStaff.includes(i.user.id);
                const isAllowed = isBotOwner || isBotStaff;
                const isValidButton = i.customId === `guard_ban_ac_${entry.executor.id}` || i.customId === `guard_yt_ac_${entry.executor.id}`;
                return isValidButton && isAllowed;
            };
            const collector = msg.createMessageComponentCollector({ filter, time: 600000 }); // 10 dakika

            collector.on('collect', async i => {
                if (i.customId === `guard_ban_ac_${entry.executor.id}`) {
                    try {
                        await i.deferUpdate();

                        // Ban kontrolü - Eğer banlı değilse zaten açık mesajı ver
                        let banKontrol = await newGuild.bans.fetch(entry.executor.id).catch(() => null);
                        if (!banKontrol) {
                            // Ban zaten açık
                            const banZatenAcikEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Kullanıcı:** ${executorMention} (\`${executorId}\`)\n**İşlem:** Sunucu ayarları güncellendi\n\n**Yapılan Değişiklikler:**\n${changes.map((c, index) => `${index + 1}. ${c}`).join('\n')}\n\n~~**Sonuç:** Güncelleyen kişi banlandı ve sunucu eski haline getirildi.~~\n\n${newGuild.emojiGöster(emojiler.Onay)} **Ban Zaten Açık** - <@${i.user.id}> tarafından kontrol edildi`);

                            await msg.edit({ embeds: [banZatenAcikEmbed], components: [] }).catch(err => { });
                            i.followUp({ content: `${newGuild.emojiGöster(emojiler.Onay)} ${executorMention} (\`${executorId}\`) üyesinin banı zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            return;
                        }

                        // Ban'dan çıkarma
                        await newGuild.members.unban(entry.executor.id, `Guard ban açma - ${i.user.tag} tarafından`).catch(err => { });

                        // Ceza kaydını iptal etme
                        let ceza = await Punitives.findOne({ Member: entry.executor.id, Type: "Yasaklama", Active: true });
                        if (ceza) {
                            await Punitives.updateOne({ No: ceza.No }, { $set: { "Active": false, Expried: Date.now(), Remover: i.user.id } }, { upsert: true });
                        }

                        // Embed'i güncelle
                        const banAcEmbed = new EmbedBuilder()
                            .setColor("Green")
                            .setDescription(`**Kullanıcı:** ${executorMention} (\`${executorId}\`)\n**İşlem:** Sunucu ayarları güncellendi\n\n**Yapılan Değişiklikler:**\n${changes.map((c, index) => `${index + 1}. ${c}`).join('\n')}\n\n~~**Sonuç:** Güncelleyen kişi banlandı ve sunucu eski haline getirildi.~~\n\n${newGuild.emojiGöster(emojiler.Onay)} **Ban Açıldı** - <@${i.user.id}> tarafından\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                        await msg.edit({ embeds: [banAcEmbed], components: [] }).catch(err => { });

                        i.followUp({ content: `${newGuild.emojiGöster(emojiler.Onay)} ${executorMention} (\`${executorId}\`) üyesinin banı başarıyla kaldırıldı ve ceza kaydı iptal edildi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    } catch (err) {
                        i.followUp({ content: `${newGuild.emojiGöster(emojiler.Iptal)} Ban açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                } else if (i.customId === `guard_yt_ac_${entry.executor.id}`) {
                    try {
                        await i.deferUpdate();

                        // YT Aç sistemi - Rollerin izinlerini geri yükle (Guild.Protection.js'deki gibi)
                        let checkRoles = await ProtectionRoles.find({ guildID: newGuild.id });
                        if (!checkRoles || checkRoles.length === 0) {
                            // YT zaten açık
                            const ytZatenAcikEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Kullanıcı:** ${executorMention} (\`${executorId}\`)\n**İşlem:** Sunucu ayarları güncellendi\n\n**Yapılan Değişiklikler:**\n${changes.map((c, index) => `${index + 1}. ${c}`).join('\n')}\n\n~~**Sonuç:** Güncelleyen kişi banlandı ve sunucu eski haline getirildi.~~\n\n${newGuild.emojiGöster(emojiler.Onay)} **YT Zaten Açık** - <@${i.user.id}> tarafından kontrol edildi`);

                            await msg.edit({ embeds: [ytZatenAcikEmbed], components: [] }).catch(err => { });
                            i.followUp({ content: `${newGuild.emojiGöster(emojiler.Onay)} YT koruması zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            return;
                        }

                        // Rolleri geri yükle
                        let acilanRoller = [];
                        let filteredRoles = checkRoles.filter(x => newGuild.roles.cache.get(x.Role));
                        for (let data of filteredRoles) {
                            let rolgetir = newGuild.roles.cache.get(data.Role);
                            if (rolgetir) {
                                await rolgetir.setPermissions(data.Permissions).catch(err => { });
                                acilanRoller.push(rolgetir);
                            }
                        }
                        await ProtectionRoles.deleteMany({ guildID: newGuild.id });

                        // Embed'i güncelle - Guild.Protection.js gibi
                        const ytAcEmbed = new EmbedBuilder()
                            .setColor("Green")
                            .setDescription(`**Kullanıcı:** ${executorMention} (\`${executorId}\`)\n**İşlem:** Sunucu ayarları güncellendi\n\n**Yapılan Değişiklikler:**\n${changes.map((c, index) => `${index + 1}. ${c}`).join('\n')}\n\n~~**Sonuç:** Güncelleyen kişi banlandı ve sunucu eski haline getirildi.~~\n\n${newGuild.emojiGöster(emojiler.Onay)} **YT Açıldı** - <@${i.user.id}> tarafından\n**Açılan Roller:** ${acilanRoller.map(x => `<@&${x.id}>`).join(", ")}\n**Açılan Rol Sayısı:** ${acilanRoller.length}\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                        await msg.edit({ embeds: [ytAcEmbed], components: [] }).catch(err => { });

                        i.followUp({ content: `${newGuild.emojiGöster(emojiler.Onay)} ${acilanRoller.map(x => `<@&${x.id}>`).join(", ")} rolün(lerin), koruması başarıyla <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R> kapatıldı ve izinleri tekrardan açıldı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    } catch (err) {
                        i.followUp({ content: `${newGuild.emojiGöster(emojiler.Iptal)} YT açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                }
            });

            collector.on('end', () => {
                const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
                const endEmbed = new EmbedBuilder()
                    .setColor("Yellow")
                    .setTitle("Sunucu Ayarları Güncellendi!")
                    .setDescription(`**Kullanıcı:** ${executorMention} (\`${executorId}\`)\n**İşlem:** Sunucu ayarları güncellendi\n\n**Yapılan Değişiklikler:**\n${changes.map((c, index) => `${index + 1}. ${c}`).join('\n')}\n\n**Sonuç:** Güncelleyen kişi banlandı ve sunucu eski haline getirildi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
                msg.edit({ embeds: [endEmbed], components: [] }).catch(err => { });
            });
        }
    }
    const owner = await newGuild.fetchOwner();
    if (owner) {
        const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
        const ownerEmbed = new EmbedBuilder()
            .setColor("Yellow")
            .setTitle("Sunucu Ayarları Güncellendi!")
            .setDescription(`**Kullanıcı:** ${executorMention} (\`${executorId}\`)\n**İşlem:** Sunucu ayarları güncellendi\n\n**Yapılan Değişiklikler:**\n${changes.map((c, index) => `${index + 1}. ${c}`).join('\n')}\n\n**Sonuç:** Güncelleyen kişi banlandı ve sunucu eski haline getirildi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
        owner.send({ embeds: [ownerEmbed], components: [banAcButton] }).catch(err => { });
    }
    client.processGuard({
        type: "Sunucu Güncelledi!",
        target: entry.executor.id,
    })
}

module.exports.config = {
    Event: "guildUpdate"
}

const { MessageFlags } = require("discord.js");
const { Guild, ActionRowBuilder, ButtonBuilder, ButtonStyle, AuditLogEvent, ChannelType, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const ProtectionRoles = require('../../../../Global/Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');
/**
 * @param {Guild} oldRole
 * @param {Guild} newRole 
 */

module.exports = async (oldRole, newRole) => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({ guildID: oldRole.guild.id })
    if (Data && !Data.roleGuard) return;
    const permissionStaff = [PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageGuild, PermissionFlagsBits.BanMembers, PermissionFlagsBits.KickMembers, PermissionFlagsBits.ManageNicknames, PermissionFlagsBits.ManageEmojisAndStickers, PermissionFlagsBits.ManageWebhooks];
    let entry = await oldRole.guild.fetchAuditLogs({ type: AuditLogEvent.RoleUpdate }).then(audit => audit.entries.first());
    if (!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000 || await client.checkMember(entry.executor.id, "roles", "Rol Düzenleme!")) return;

    // Sonsuz döngü önleme: Eğer executor bot ise veya izinler 0n'a düşürülüyorsa (allPermissionClose'dan kaynaklanıyor olabilir), işlemi atla
    if (entry.executor.bot) return;
    if (newRole.permissions.bitfield === 0n && oldRole.permissions.bitfield > 0n) {
        // İzinler 0n'a düşürülüyor, bu muhtemelen allPermissionClose'dan kaynaklanıyor, atla
        return;
    }
    client.punitivesAdd(entry.executor.id, "jail")
    client.allPermissionClose(entry.executor || null, "Rol Güncellendi")
    if (permissionStaff.some(p => !oldRole.permissions.has(p) && newRole.permissions.has(p))) {
        newRole.setPermissions(6479482433n)
    };
    await newRole.edit({
        name: oldRole ? oldRole.name : oldRole.name,
        color: oldRole ? oldRole.hexColor : oldRole.hexColor,
        hoist: oldRole ? oldRole.hoist : oldRole.hoist,
        permissions: oldRole ? oldRole.permissions : oldRole.permissions,
        mentionable: oldRole ? oldRole.mentionable : oldRole.mentionable
    });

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
            .setCustomId(`guard_ban_ac_${entry.executor.id}_jail`)
            .setLabel('Banı Aç')
            .setEmoji("wortex_Onay")
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`guard_yt_ac_${entry.executor.id}_jail`)
            .setLabel('YT Aç')
            .setEmoji("wortex_Onay")
            .setStyle(ButtonStyle.Success),
    )

    // Embed oluştur
    const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
    const guardEmbed = new EmbedBuilder()
        .setColor("Yellow")
        .setTitle("Sunucuda Rol Düzenlendi!")
        .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Rol Düzenleme\n**Rol:** ${oldRole.name} (\`${oldRole.id}\`)\n\n**Sonuç:** Güncelleyen kişi cezalandırıldı ve rol eski haline getirildi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);

    let loged = oldRole.guild.kanalBul("guard-log");
    if (loged) {
        let msg = await loged.send({ content: '@everyone', embeds: [guardEmbed], components: [banAcButton] }).catch(err => { });

        // Butonlar için interaction collector - Sadece bot staff ve bot owner
        if (msg) {
            const filter = i => {
                const isBotOwner = botOwners.includes(i.user.id);
                const isBotStaff = botStaff.includes(i.user.id);
                const isAllowed = isBotOwner || isBotStaff;
                const isValidButton = i.customId === `guard_ban_ac_${entry.executor.id}_jail` || i.customId === `guard_yt_ac_${entry.executor.id}_jail`;
                return isValidButton && isAllowed;
            };
            const collector = msg.createMessageComponentCollector({ filter, time: 600000 }); // 10 dakika

            collector.on('collect', async i => {
                if (i.customId === `guard_ban_ac_${entry.executor.id}_jail`) {
                    try {
                        await i.deferUpdate();

                        // Jail kontrolü - Üyeyi fetch et (cache'de yoksa API'den çek)
                        let uye = oldRole.guild.members.cache.get(entry.executor.id);
                        if (!uye) {
                            uye = await oldRole.guild.members.fetch(entry.executor.id).catch(() => null);
                        }

                        // Jail database ve rol kontrolü - Guard sisteminde şüpheli rolü veriliyor, normal jail'de jail rolü veriliyor
                        const { roller } = require('../../../../Global/Init/Settings');
                        let cezakontrol = await Jail.findById(entry.executor.id);
                        let jailRoluVar = false;
                        let supheliRoluVar = false;
                        let supheliRolID = null;

                        // Üye bulunduysa rol kontrolü yap
                        if (uye) {
                            // Jail rolü kontrolü
                            if (roller && roller.jailRolü) {
                                jailRoluVar = uye.roles.cache.has(roller.jailRolü);
                            }

                            // Şüpheli rolü kontrolü - Önce roller objesinden kontrol et, yoksa rolleri arasında ara
                            if (roller && roller.şüpheliRolü) {
                                supheliRoluVar = uye.roles.cache.has(roller.şüpheliRolü);
                                if (supheliRoluVar) {
                                    supheliRolID = roller.şüpheliRolü;
                                }
                            }

                            // Eğer roller.şüpheliRolü tanımlı değilse veya rol yoksa, kullanıcının rolleri arasında "şüpheli" kelimesini içeren rolü ara
                            if (!supheliRoluVar) {
                                let supheliRol = uye.roles.cache.find(role =>
                                    role.name && (
                                        role.name.toLowerCase().includes('şüpheli') ||
                                        role.name.toLowerCase().includes('supheli') ||
                                        role.name.toLowerCase().includes('suspicious')
                                    )
                                );
                                if (supheliRol) {
                                    supheliRoluVar = true;
                                    supheliRolID = supheliRol.id;
                                }
                            }
                        }

                        // Eğer ne database'de kayıt var ne de jail/şüpheli rolü varsa, zaten açık
                        if (!cezakontrol && !jailRoluVar && !supheliRoluVar) {
                            const jailZatenAcikEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Rol Düzenleme\n**Rol:** ${oldRole.name} (\`${oldRole.id}\`)\n\n~~**Sonuç:** Güncelleyen kişi cezalandırıldı ve rol eski haline getirildi.~~\n\n${oldRole.guild.emojiGöster(emojiler.Onay)} **Jail Zaten Açık** - ${i.user} tarafından kontrol edildi`);

                            await msg.edit({ embeds: [jailZatenAcikEmbed], components: [] }).catch(err => { });
                            i.followUp({ content: `${oldRole.guild.emojiGöster(emojiler.Onay)} ${entry.executor} (\`${entry.executor.id}\`) üyesinin jail'i zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            return;
                        }

                        // Jail'den çıkarma - Database kaydı varsa sil, rolleri varsa kaldır
                        if (cezakontrol) {
                            await Jail.deleteOne({ _id: entry.executor.id }).catch(err => { });
                            let ceza = await Punitives.findOne({ Member: entry.executor.id, Type: "Cezalandırılma", Active: true });
                            if (ceza) {
                                await Punitives.updateOne({ No: ceza.No }, { $set: { "Active": false, Expried: Date.now(), Remover: i.user.id } }, { upsert: true }).catch(err => { });
                            }
                        }

                        // Üye bulunduysa rolleri kaldır ve kayıtsız rolü ver
                        if (uye) {
                            // yasaklıTag kontrolü: eğer kullanıcı yasaklıTag'lıysa, rolleri değiştirme
                            const _Users = require('../../../../Global/Databases/Schemas/Client.Users');
                            const _yasakliUser = await _Users.findOne({ _id: uye.id }).catch(() => null);
                            if (_yasakliUser && _yasakliUser.YasakliTagOncekiRolleri && roller && roller.yasaklıTagRolü) {
                                // Kullanıcı yasaklıTag'lı — jail rolünü kaldırma, sadece ceza kaydını sil
                            } else {
                                // Jail rolünü kaldır (varsa)
                                if (jailRoluVar && roller && roller.jailRolü) {
                                    await uye.roles.remove(roller.jailRolü, `Guard ban aç - ${i.user.tag} tarafından`).catch(err => {
                                        console.error(`[GUARD_BAN_AC] Jail rolü kaldırılamadı: ${err.message}`);
                                    });
                                }

                                // Şüpheli rolünü kaldır (varsa - Guard sisteminde bu rol veriliyor)
                                if (supheliRoluVar && supheliRolID) {
                                    await uye.roles.remove(supheliRolID, `Guard ban aç - ${i.user.tag} tarafından`).catch(err => {
                                        console.error(`[GUARD_BAN_AC] Şüpheli rolü kaldırılamadı: ${err.message}`);
                                    });
                                }

                                // Kayıtsız rollerini ver (eğer kullanıcının kayıtsız rolü yoksa)
                                if (roller && roller.kayıtsızRolleri && roller.kayıtsızRolleri.length > 0) {
                                    const hasKayitsizRole = roller.kayıtsızRolleri.some(roleId => uye.roles.cache.has(roleId));
                                    if (!hasKayitsizRole) {
                                        await uye.roles.add(roller.kayıtsızRolleri, `Guard ban aç - ${i.user.tag} tarafından kayıtsız rolü verildi`).catch(err => {
                                            console.error(`[GUARD_BAN_AC] Kayıtsız rolü verilemedi: ${err.message}`);
                                        });
                                    }
                                }
                            }
                        }

                        // Embed'i güncelle
                        const banAcEmbed = new EmbedBuilder()
                            .setColor("Green")
                            .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Rol Düzenleme\n**Rol:** ${oldRole.name} (\`${oldRole.id}\`)\n\n~~**Sonuç:** Güncelleyen kişi cezalandırıldı ve rol eski haline getirildi.~~\n\n${oldRole.guild.emojiGöster(emojiler.Onay)} **Ban Açıldı** - ${i.user} tarafından\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                        await msg.edit({ embeds: [banAcEmbed], components: [] }).catch(err => { });

                        i.followUp({ content: `${oldRole.guild.emojiGöster(emojiler.Onay)} ${entry.executor} (\`${entry.executor.id}\`) üyesinin jail'i başarıyla kaldırıldı ve ceza kaydı iptal edildi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    } catch (err) {
                        i.followUp({ content: `${oldRole.guild.emojiGöster(emojiler.Iptal)} Ban açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                } else if (i.customId === `guard_yt_ac_${entry.executor.id}_jail`) {
                    try {
                        await i.deferUpdate();

                        // YT Aç sistemi - Rollerin izinlerini geri yükle (Guild.Protection.js'deki gibi)
                        let checkRoles = await ProtectionRoles.find({ guildID: oldRole.guild.id });
                        if (!checkRoles || checkRoles.length === 0) {
                            // YT zaten açık
                            const ytZatenAcikEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Rol Düzenleme\n**Rol:** ${oldRole.name} (\`${oldRole.id}\`)\n\n~~**Sonuç:** Güncelleyen kişi cezalandırıldı ve rol eski haline getirildi.~~\n\n${oldRole.guild.emojiGöster(emojiler.Onay)} **YT Zaten Açık** - ${i.user} tarafından kontrol edildi`);

                            await msg.edit({ embeds: [ytZatenAcikEmbed], components: [] }).catch(err => { });
                            i.followUp({ content: `${oldRole.guild.emojiGöster(emojiler.Onay)} YT koruması zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            return;
                        }

                        // Rolleri geri yükle
                        let acilanRoller = [];
                        let filteredRoles = checkRoles.filter(x => oldRole.guild.roles.cache.get(x.Role));
                        for (let data of filteredRoles) {
                            let rolgetir = oldRole.guild.roles.cache.get(data.Role);
                            if (rolgetir) {
                                await rolgetir.setPermissions(data.Permissions).catch(err => { });
                                acilanRoller.push(rolgetir);
                            }
                        }
                        await ProtectionRoles.deleteMany({ guildID: oldRole.guild.id });

                        // Embed'i güncelle - Guild.Protection.js gibi
                        const ytAcEmbed = new EmbedBuilder()
                            .setColor("Green")
                            .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Rol Düzenleme\n**Rol:** ${oldRole.name} (\`${oldRole.id}\`)\n\n~~**Sonuç:** Güncelleyen kişi cezalandırıldı ve rol eski haline getirildi.~~\n\n${oldRole.guild.emojiGöster(emojiler.Onay)} **YT Açıldı** - ${i.user} tarafından\n**Açılan Roller:** ${acilanRoller.map(x => x).join(", ") || 'Yok'}\n**Açılan Rol Sayısı:** ${acilanRoller.length}\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                        await msg.edit({ embeds: [ytAcEmbed], components: [] }).catch(err => { });

                        i.followUp({ content: `${oldRole.guild.emojiGöster(emojiler.Onay)} ${acilanRoller.map(x => x).join(", ") || 'Hiç rol'} rolün(lerin), koruması başarıyla <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R> kapatıldı ve izinleri tekrardan açıldı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    } catch (err) {
                        i.followUp({ content: `${oldRole.guild.emojiGöster(emojiler.Iptal)} YT açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                }
            });

            collector.on('end', () => {
                const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
                const endEmbed = new EmbedBuilder()
                    .setColor("Yellow")
                    .setTitle("Sunucuda Rol Düzenlendi!")
                    .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Rol Düzenleme\n**Rol:** ${oldRole.name} (\`${oldRole.id}\`)\n\n**Sonuç:** Güncelleyen kişi cezalandırıldı ve rol eski haline getirildi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
                msg.edit({ embeds: [endEmbed], components: [] }).catch(err => { });
            });
        }
    }
    const owner = await oldRole.guild.fetchOwner();
    if (owner) {
        const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
        const ownerEmbed = new EmbedBuilder()
            .setColor("Yellow")
            .setTitle("Sunucuda Rol Düzenlendi!")
            .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Rol Düzenleme\n**Rol:** ${oldRole.name} (\`${oldRole.id}\`)\n\n**Sonuç:** Güncelleyen kişi cezalandırıldı ve rol eski haline getirildi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
        owner.send({ embeds: [ownerEmbed], components: [banAcButton] }).catch(err => { });
    }
    client.processGuard({
        type: "Rol Güncelledi!",
        target: entry.executor.id,
    })
}

module.exports.config = {
    Event: "roleUpdate"
}
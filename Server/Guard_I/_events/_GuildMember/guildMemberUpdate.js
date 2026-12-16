const { MessageFlags } = require("discord.js");
const { GuildMember, Message, Guild, ActionRowBuilder, ButtonBuilder, ButtonStyle, AuditLogEvent, EmbedBuilder } = require("discord.js");
const fs = require('fs');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const ms = require('ms')
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const ProtectionRoles = require('../../../../Global/Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');
/**
* @param {GuildMember} oldMember
* @param {GuildMember} newMember
*/

module.exports = async (oldMember, newMember) => {
    // ── RİSK SKORU: Native Discord Timeout tespiti (mevcut rol-guard mantığından bağımsız) ──
    if (!oldMember.communicationDisabledUntilTimestamp && newMember.communicationDisabledUntilTimestamp > Date.now()) {
        require('../../../../Global/Functions/RiskScore.Helper')
            .addRiskPoint(newMember, 'timeout', { id: client.user.id }, 'Discord Timeout')
            .catch(() => { });
    }

    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({ guildID: oldMember.guild.id })
    if (Data && !Data.memberRoleGuard) return;

    // Sadece rol eklendiğinde kontrol et
    if (newMember.roles.cache.size > oldMember.roles.cache.size) {
        let entry = await newMember.guild.fetchAuditLogs({ type: AuditLogEvent.MemberRoleUpdate }).then(audit => audit.entries.first());

        // Entry kontrolü
        if (!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000) return;

        // Kaç rol eklendiğini hesapla
        const addedRoles = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id));
        const addedRoleCount = addedRoles.size;

        if (addedRoleCount === 0) return;

        // Her eklenen rol için ayrı limit kontrolü yap
        let exceededLimit = false;
        for (let i = 0; i < addedRoleCount; i++) {
            let isProtected = await client.checkMember(entry.executor.id, "rolegive", "Sağ-Tık Rol/Ver Alma!");
            if (!isProtected) {
                // Limit aşıldı
                exceededLimit = true;
                break;
            }
        }

        if (!exceededLimit) {
            // Tüm roller limit içinde, korunuyor
            return;
        }

        // Kullanıcı guard'da değil VEYA limit aşılmış - Jail at

        // Rolleri geri al
        await newMember.roles.set(oldMember.roles.cache.map(r => r.id)).catch(err => console.error(`[GUILD_MEMBER_UPDATE] Roller geri alınamadı:`, err));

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
            .setTitle("Sunucuda Sağ-Tık Rol Verildi/Alındı!")
            .setDescription(`**Hedef Üye:** ${newMember} (\`${newMember.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Rol Verme/Alma\n\n**Sonuç:** İşlem yapan kişi cezalandırıldı ve verilen roller geri alındı.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);

        let loged = newMember.guild.kanalBul("guard-log");
        if (loged) {
            let msg = await loged.send({ content: '@everyone', embeds: [guardEmbed], components: [banAcButton] }).catch(err => { });

            // Butonlar için interaction collector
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
                            let uye = newMember.guild.members.cache.get(entry.executor.id);
                            if (!uye) {
                                uye = await newMember.guild.members.fetch(entry.executor.id).catch(() => null);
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
                                    .setDescription(`**Hedef Üye:** ${newMember} (\`${newMember.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Rol Verme/Alma\n\n~~**Sonuç:** İşlem yapan kişi cezalandırıldı ve verilen roller geri alındı.~~\n\n${newMember.guild.emojiGöster(emojiler.Onay)} **Jail Zaten Açık** - ${i.user} tarafından kontrol edildi`);

                                await msg.edit({ embeds: [jailZatenAcikEmbed], components: [] }).catch(err => { });
                                i.followUp({ content: `${newMember.guild.emojiGöster(emojiler.Onay)} ${entry.executor} (\`${entry.executor.id}\`) üyesinin jail'i zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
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
                                    // Kullanıcı yasaklıTag'lı — jail rolünü kaldırma
                                } else {
                                    // Jail rolünü kaldır (varsa)
                                    if (jailRoluVar && roller && roller.jailRolü) {
                                        await uye.roles.remove(roller.jailRolü, `Guard ban aç - ${i.user.username} tarafından`).catch(err => {
                                            console.error(`[GUARD_BAN_AC] Jail rolü kaldırılamadı: ${err.message}`);
                                        });
                                    }

                                    // Şüpheli rolünü kaldır (varsa - Guard sisteminde bu rol veriliyor)
                                    if (supheliRoluVar && supheliRolID) {
                                        await uye.roles.remove(supheliRolID, `Guard ban aç - ${i.user.username} tarafından`).catch(err => {
                                            console.error(`[GUARD_BAN_AC] Şüpheli rolü kaldırılamadı: ${err.message}`);
                                        });
                                    }

                                    // Kayıtsız rollerini ver (eğer kullanıcının kayıtsız rolü yoksa)
                                    if (roller && roller.kayıtsızRolleri && roller.kayıtsızRolleri.length > 0) {
                                        const hasKayitsizRole = roller.kayıtsızRolleri.some(roleId => uye.roles.cache.has(roleId));
                                        if (!hasKayitsizRole) {
                                            await uye.roles.add(roller.kayıtsızRolleri, `Guard ban aç - ${i.user.username} tarafından kayıtsız rolü verildi`).catch(err => {
                                                console.error(`[GUARD_BAN_AC] Kayıtsız rolü verilemedi: ${err.message}`);
                                            });
                                        }
                                    }
                                }
                            }

                            // Embed'i güncelle
                            const banAcEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Hedef Üye:** ${newMember} (\`${newMember.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Rol Verme/Alma\n\n~~**Sonuç:** İşlem yapan kişi cezalandırıldı ve verilen roller geri alındı.~~\n\n${newMember.guild.emojiGöster(emojiler.Onay)} **Ban Açıldı** - ${i.user} tarafından\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                            await msg.edit({ embeds: [banAcEmbed], components: [] }).catch(err => { });

                            i.followUp({ content: `${newMember.guild.emojiGöster(emojiler.Onay)} ${entry.executor} (\`${entry.executor.id}\`) üyesinin jail'i başarıyla kaldırıldı ve ceza kaydı iptal edildi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        } catch (err) {
                            i.followUp({ content: `${newMember.guild.emojiGöster(emojiler.Iptal)} Ban açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        }
                    } else if (i.customId === `guard_yt_ac_${entry.executor.id}_jail`) {
                        try {
                            await i.deferUpdate();

                            // YT Aç sistemi - Rollerin izinlerini geri yükle (Guild.Protection.js'deki gibi)
                            let checkRoles = await ProtectionRoles.find({ guildID: newMember.guild.id });
                            if (!checkRoles || checkRoles.length === 0) {
                                const ytZatenAcikEmbed = new EmbedBuilder()
                                    .setColor("Green")
                                    .setDescription(`**Hedef Üye:** ${newMember} (\`${newMember.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Rol Verme/Alma\n\n~~**Sonuç:** İşlem yapan kişi cezalandırıldı ve verilen roller geri alındı.~~\n\n${newMember.guild.emojiGöster(emojiler.Onay)} **YT Zaten Açık** - ${i.user} tarafından kontrol edildi`);

                                await msg.edit({ embeds: [ytZatenAcikEmbed], components: [] }).catch(err => { });
                                i.followUp({ content: `${newMember.guild.emojiGöster(emojiler.Onay)} YT koruması zaten açık.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                return;
                            }

                            // Rolleri geri yükle
                            let acilanRoller = [];
                            let filteredRoles = checkRoles.filter(x => newMember.guild.roles.cache.get(x.Role));
                            for (let data of filteredRoles) {
                                let rolgetir = newMember.guild.roles.cache.get(data.Role);
                                if (rolgetir) {
                                    await rolgetir.setPermissions(data.Permissions).catch(err => { });
                                    acilanRoller.push(rolgetir);
                                }
                            }
                            await ProtectionRoles.deleteMany({ guildID: newMember.guild.id });

                            // Embed'i güncelle - Guild.Protection.js gibi
                            const ytAcEmbed = new EmbedBuilder()
                                .setColor("Green")
                                .setDescription(`**Hedef Üye:** ${newMember} (\`${newMember.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Rol Verme/Alma\n\n~~**Sonuç:** İşlem yapan kişi cezalandırıldı ve verilen roller geri alındı.~~\n\n${newMember.guild.emojiGöster(emojiler.Onay)} **YT Açıldı** - ${i.user} tarafından\n**Açılan Roller:** ${acilanRoller.map(x => x).join(", ") || 'Yok'}\n**Açılan Rol Sayısı:** ${acilanRoller.length}\n**Zaman:** <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`);

                            await msg.edit({ embeds: [ytAcEmbed], components: [] }).catch(err => { });

                            i.followUp({ content: `${newMember.guild.emojiGöster(emojiler.Onay)} ${acilanRoller.map(x => x).join(", ") || 'Hiç rol'} rolün(lerin), koruması başarıyla <t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R> kapatıldı ve izinleri tekrardan açıldı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        } catch (err) {
                            i.followUp({ content: `${newMember.guild.emojiGöster(emojiler.Iptal)} YT açma işlemi sırasında bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        }
                    }
                });

                collector.on('end', () => {
                    const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
                    const endEmbed = new EmbedBuilder()
                        .setColor("Yellow")
                        .setTitle("Sunucuda Sağ-Tık Rol Verildi/Alındı!")
                        .setDescription(`**Hedef Üye:** ${newMember} (\`${newMember.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Rol Verme/Alma\n\n**Sonuç:** İşlem yapan kişi cezalandırıldı ve verilen roller geri alındı.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
                    msg.edit({ embeds: [endEmbed], components: [] }).catch(err => { });
                });
            }
        }

        // Jail at
        await client.punitivesAdd(entry.executor.id, "jail")
        client.allPermissionClose(entry.executor, "Rol Eklendi")

        const owner = await newMember.guild.fetchOwner();
        if (owner) {
            const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
            const ownerEmbed = new EmbedBuilder()
                .setColor("Yellow")
                .setTitle("Sunucuda Sağ-Tık Rol Verildi/Alındı!")
                .setDescription(`**Hedef Üye:** ${newMember} (\`${newMember.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Rol Verme/Alma\n\n**Sonuç:** İşlem yapan kişi cezalandırıldı ve verilen roller geri alındı.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);
            owner.send({ embeds: [ownerEmbed], components: [banAcButton] }).catch(err => { });
        }
        client.processGuard({
            type: "Sağ-tık Rol Verme/Alma!",
            target: entry.executor.id,
            member: newMember.id,
        })
    }
}

module.exports.config = {
    Event: "guildMemberUpdate"
}

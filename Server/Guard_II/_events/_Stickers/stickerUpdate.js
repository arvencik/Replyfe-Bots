const { ActionRowBuilder, ButtonBuilder, ButtonStyle, AuditLogEvent, EmbedBuilder, MessageFlags } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const ProtectionRoles = require('../../../../Global/Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');

module.exports = async (oldSticker, newSticker) => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({ guildID: newSticker.guild.id });
    if (Data && !Data.stickerGuard) return;
    let entry = await newSticker.guild.fetchAuditLogs({ type: AuditLogEvent.StickerUpdate }).then(audit => audit.entries.first());
    if (!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000 || await client.checkMember(entry.executor.id, "sticker", "Sticker Düzenleme!")) return;
    client.punitivesAdd(entry.executor.id, "jail");
    client.allPermissionClose(entry.executor, "Sticker Düzenlendi");

    // Eski ismi geri yükle
    if (oldSticker.name !== newSticker.name) {
        await newSticker.edit({ name: oldSticker.name }).catch(() => { });
    }

    let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
    let ayarlar = guildSettings ? guildSettings.Ayarlar : { staff: [] };
    const botOwners = [...(sistem.OWNERS || []), "485837416670953484"].filter(Boolean);
    const botStaff = ayarlar.staff || [];

    let banAcButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`guard_ban_ac_${entry.executor.id}_jail`).setLabel('Banı Aç').setEmoji("wortex_Onay").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`guard_yt_ac_${entry.executor.id}_jail`).setLabel('YT Aç').setEmoji("wortex_Onay").setStyle(ButtonStyle.Success),
    );

    const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
    const guardEmbed = new EmbedBuilder()
        .setColor("Yellow")
        .setTitle("Sunucuda Sticker Düzenlendi!")
        .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sticker Düzenleme\n**Sticker:** \`${oldSticker.name}\` → \`${newSticker.name}\`\n\n**Sonuç:** Düzenleyen kişi cezalandırıldı ve değişiklik geri alındı.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);

    let loged = newSticker.guild.kanalBul("guard-log");
    if (loged) {
        let msg = await loged.send({ content: '@everyone', embeds: [guardEmbed], components: [banAcButton] }).catch(() => { });
        if (msg) {
            const filter = i => {
                const isAllowed = botOwners.includes(i.user.id) || botStaff.includes(i.user.id);
                const isValidButton = i.customId === `guard_ban_ac_${entry.executor.id}_jail` || i.customId === `guard_yt_ac_${entry.executor.id}_jail`;
                return isValidButton && isAllowed;
            };
            const collector = msg.createMessageComponentCollector({ filter, time: 600000 });
            collector.on('collect', async i => {
                if (i.customId === `guard_ban_ac_${entry.executor.id}_jail`) {
                    try {
                        await i.deferUpdate();
                        let uye = newSticker.guild.members.cache.get(entry.executor.id);
                        if (!uye) uye = await newSticker.guild.members.fetch(entry.executor.id).catch(() => null);
                        const { roller } = require('../../../../Global/Init/Settings');
                        let cezakontrol = await Jail.findById(entry.executor.id);
                        let jailRoluVar = false, supheliRoluVar = false, supheliRolID = null;
                        if (uye) {
                            if (roller && roller.jailRolü) jailRoluVar = uye.roles.cache.has(roller.jailRolü);
                            if (roller && roller.şüpheliRolü) { supheliRoluVar = uye.roles.cache.has(roller.şüpheliRolü); if (supheliRoluVar) supheliRolID = roller.şüpheliRolü; }
                            if (!supheliRoluVar) { let sr = uye.roles.cache.find(r => r.name && (r.name.toLowerCase().includes('şüpheli') || r.name.toLowerCase().includes('supheli'))); if (sr) { supheliRoluVar = true; supheliRolID = sr.id; } }
                        }
                        if (!cezakontrol && !jailRoluVar && !supheliRoluVar) {
                            await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`${newSticker.guild.emojiGöster(emojiler.Onay)} **Jail Zaten Açık**`)], components: [] }).catch(() => { });
                            return;
                        }
                        if (cezakontrol) {
                            await Jail.deleteOne({ _id: entry.executor.id }).catch(() => { });
                            let ceza = await Punitives.findOne({ Member: entry.executor.id, Type: "Cezalandırılma", Active: true });
                            if (ceza) await Punitives.updateOne({ No: ceza.No }, { $set: { Active: false, Expried: Date.now(), Remover: i.user.id } }).catch(() => { });
                        }
                        if (uye) {
                            const _Users = require('../../../../Global/Databases/Schemas/Client.Users');
                            const _yasakliUser = await _Users.findOne({ _id: uye.id }).catch(() => null);
                            if (!(_yasakliUser && _yasakliUser.YasakliTagOncekiRolleri && roller && roller.yasaklıTagRolü)) {
                                if (jailRoluVar && roller && roller.jailRolü) await uye.roles.remove(roller.jailRolü).catch(() => { });
                                if (supheliRoluVar && supheliRolID) await uye.roles.remove(supheliRolID).catch(() => { });
                                if (roller && roller.kayıtsızRolleri && roller.kayıtsızRolleri.length > 0) {
                                    if (!roller.kayıtsızRolleri.some(r => uye.roles.cache.has(r))) await uye.roles.add(roller.kayıtsızRolleri).catch(() => { });
                                }
                            }
                        }
                        await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`${newSticker.guild.emojiGöster(emojiler.Onay)} **Ban Açıldı** - ${i.user} tarafından`)], components: [] }).catch(() => { });
                    } catch (err) { i.followUp({ content: `Hata: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { }); }
                } else if (i.customId === `guard_yt_ac_${entry.executor.id}_jail`) {
                    try {
                        await i.deferUpdate();
                        let checkRoles = await ProtectionRoles.find({ guildID: newSticker.guild.id });
                        if (!checkRoles || checkRoles.length === 0) {
                            await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`${newSticker.guild.emojiGöster(emojiler.Onay)} **YT Zaten Açık**`)], components: [] }).catch(() => { });
                            return;
                        }
                        let acilanRoller = [];
                        for (let data of checkRoles.filter(x => newSticker.guild.roles.cache.get(x.Role))) {
                            let rol = newSticker.guild.roles.cache.get(data.Role);
                            if (rol) { await rol.setPermissions(data.Permissions).catch(() => { }); acilanRoller.push(rol); }
                        }
                        await ProtectionRoles.deleteMany({ guildID: newSticker.guild.id });
                        await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`${newSticker.guild.emojiGöster(emojiler.Onay)} **YT Açıldı** - ${i.user} tarafından\n**Açılan Roller:** ${acilanRoller.join(", ") || 'Yok'}`)], components: [] }).catch(() => { });
                    } catch (err) { i.followUp({ content: `Hata: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { }); }
                }
            });
            collector.on('end', () => { msg.edit({ components: [] }).catch(() => { }); });
        }
    }
    const owner = await newSticker.guild.fetchOwner().catch(() => null);
    if (owner) owner.send({ embeds: [guardEmbed] }).catch(() => { });
    client.processGuard({ type: "Sticker Düzenledi!", target: entry.executor.id });
};

module.exports.config = { Event: "stickerUpdate" };

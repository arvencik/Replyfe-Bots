const { ActionRowBuilder, ButtonBuilder, ButtonStyle, AuditLogEvent, EmbedBuilder, MessageFlags } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const ProtectionRoles = require('../../../../Global/Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');

module.exports = async (sticker) => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({ guildID: sticker.guild.id });
    if (Data && !Data.stickerGuard) return;
    let entry = await sticker.guild.fetchAuditLogs({ type: AuditLogEvent.StickerCreate }).then(audit => audit.entries.first());
    if (!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000 || await client.checkMember(entry.executor.id, "sticker", "Sticker Oluşturma!")) return;
    client.punitivesAdd(entry.executor.id, "jail");
    client.allPermissionClose(entry.executor, "Sticker Oluşturuldu");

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
        .setTitle("Sunucuda Sticker Oluşturuldu!")
        .setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sticker Oluşturma\n**Sticker:** \`${sticker.name}\`\n\n**Sonuç:** Oluşturan kişi cezalandırıldı ve sticker silindi.\n\n---\nAşağıdaki düğmeleri sadece bot staffları ve bot owner kullanabilir.\n\`\`\`\n${timestamp}\n\`\`\``);

    await sticker.delete().catch(() => { });
    let loged = sticker.guild.kanalBul("guard-log");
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
                        let uye = sticker.guild.members.cache.get(entry.executor.id);
                        if (!uye) uye = await sticker.guild.members.fetch(entry.executor.id).catch(() => null);
                        const { roller } = require('../../../../Global/Init/Settings');
                        let cezakontrol = await Jail.findById(entry.executor.id);
                        let jailRoluVar = false, supheliRoluVar = false, supheliRolID = null;
                        if (uye) {
                            if (roller && roller.jailRolü) jailRoluVar = uye.roles.cache.has(roller.jailRolü);
                            if (roller && roller.şüpheliRolü) { supheliRoluVar = uye.roles.cache.has(roller.şüpheliRolü); if (supheliRoluVar) supheliRolID = roller.şüpheliRolü; }
                            if (!supheliRoluVar) { let sr = uye.roles.cache.find(r => r.name && (r.name.toLowerCase().includes('şüpheli') || r.name.toLowerCase().includes('supheli'))); if (sr) { supheliRoluVar = true; supheliRolID = sr.id; } }
                        }
                        if (!cezakontrol && !jailRoluVar && !supheliRoluVar) {
                            await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n\n${sticker.guild.emojiGöster(emojiler.Onay)} **Jail Zaten Açık**`)], components: [] }).catch(() => { });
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
                        await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`**Kullanıcı:** ${entry.executor} (\`${entry.executor.id}\`)\n\n${sticker.guild.emojiGöster(emojiler.Onay)} **Ban Açıldı** - ${i.user} tarafından`)], components: [] }).catch(() => { });
                    } catch (err) { i.followUp({ content: `Hata: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { }); }
                } else if (i.customId === `guard_yt_ac_${entry.executor.id}_jail`) {
                    try {
                        await i.deferUpdate();
                        let checkRoles = await ProtectionRoles.find({ guildID: sticker.guild.id });
                        if (!checkRoles || checkRoles.length === 0) {
                            await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`${sticker.guild.emojiGöster(emojiler.Onay)} **YT Zaten Açık**`)], components: [] }).catch(() => { });
                            return;
                        }
                        let acilanRoller = [];
                        for (let data of checkRoles.filter(x => sticker.guild.roles.cache.get(x.Role))) {
                            let rol = sticker.guild.roles.cache.get(data.Role);
                            if (rol) { await rol.setPermissions(data.Permissions).catch(() => { }); acilanRoller.push(rol); }
                        }
                        await ProtectionRoles.deleteMany({ guildID: sticker.guild.id });
                        await msg.edit({ embeds: [new EmbedBuilder().setColor("Green").setDescription(`${sticker.guild.emojiGöster(emojiler.Onay)} **YT Açıldı** - ${i.user} tarafından\n**Açılan Roller:** ${acilanRoller.join(", ") || 'Yok'}`)], components: [] }).catch(() => { });
                    } catch (err) { i.followUp({ content: `Hata: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => { }); }
                }
            });
            collector.on('end', () => { msg.edit({ components: [] }).catch(() => { }); });
        }
    }
    const owner = await sticker.guild.fetchOwner().catch(() => null);
    if (owner) owner.send({ embeds: [guardEmbed] }).catch(() => { });
    client.processGuard({ type: "Sticker Oluşturdu!", target: entry.executor.id });
};

module.exports.config = { Event: "stickerCreate" };

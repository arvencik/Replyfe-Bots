const {
    Client, Message, PermissionFlagsBits,
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    ModalBuilder, TextInputBuilder, TextInputStyle,
    MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize
} = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Mute = require('../../../../Global/Databases/Schemas/Punitives.Mutes');
const voiceMute = require('../../../../Global/Databases/Schemas/Punitives.Vmutes');
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const leftRoles = require('../../../../Global/Databases/Schemas/Users.Left.Roles');
const CezaPanelSettings = require('../../../../Global/Databases/Schemas/CezaPanel.Settings');
const { checkLimit } = require('../../../../Global/Functions/Limit.Manager');
const sendLog = require('../../../../Global/Functions/Logger.Helper');

function hasRole(member, arr) {
    return arr && Array.isArray(arr) && arr.some(r => member.roles.cache.has(r));
}
function isAdmin(member) {
    return member.permissions.has(PermissionFlagsBits.Administrator);
}
// guild emoji → { id } veya null
function gE(guild, key) {
    const e = guild.emojiGöster(key);
    return (e && typeof e === "object" && e.id) ? { id: e.id } : null;
}
// Aktif cezayı kaldırma yetkisi var mı?
function canRemovePun(pun, member) {
    if (isAdmin(member)) return true;
    if (hasRole(member, roller.kurucuRolleri)) return true;
    if (hasRole(member, roller.üstYönetimRolleri)) return true;
    if (hasRole(member, roller.altYönetimRolleri)) return true;
    if (roller.sorunÇözmeciler && roller.sorunÇözmeciler.some(x => member.roles.cache.has(x))) return true;
    // Cezayı veren kişi artık sunucuda değilse herkes kaldırabilir
    if (!member.guild.members.cache.get(pun.Staff)) return true;
    if (pun.Staff === member.id) return true;
    return false;
}
const TYPE_LABEL = {
    "Metin Susturulma": "Metin Mute",
    "Ses Susturulma": "Ses Mute",
    "Cezalandırılma": "Jail",
    "Yasaklama": "Ban",
};

const TIP = { CHATMUTE: "5", VOICEMUTE: "4", JAIL: "3", BAN: "2", WARN: "6" };

const DEFAULT_SEBEP = {
    [TIP.CHATMUTE]: [
        { label: "Spam ve Flood", description: "10 Dakika", value: "0", date: "10m" },
        { label: "Uygunsuz İçerik Paylaşımı", description: "20 Dakika", value: "1", date: "20m" },
        { label: "Kışkırtma ve Trol Davranış", description: "30 Dakika", value: "2", date: "30m" },
        { label: "Küfür, Argo ve Hakaret", description: "20 Dakika", value: "3", date: "20m" },
        { label: "Reklam", description: "1 Saat", value: "4", date: "1h" },
    ],
    [TIP.VOICEMUTE]: [
        { label: "Seste Rahatsız Edici Davranış", description: "10 Dakika", value: "0", date: "10m" },
        { label: "Ses Programları Kullanımı", description: "10 Dakika", value: "1", date: "10m" },
        { label: "Hakaret ve Küfür", description: "15 Dakika", value: "2", date: "15m" },
        { label: "Kışkırtma ve Trol", description: "10 Dakika", value: "3", date: "10m" },
        { label: "Ortam Bozucu Davranış", description: "30 Dakika", value: "4", date: "30m" },
    ],
    [TIP.JAIL]: [
        { label: "Kışkırtma, Trol ve Dalgacı Davranış", description: "3 Gün", value: "0", date: "3d" },
        { label: "Ortamı Kötülemek", description: "5 Gün", value: "1", date: "5d" },
        { label: "Küfür, Argo, Hakaret", description: "1 Gün", value: "2", date: "1d" },
        { label: "Sunucu Düzeni ve Huzursuzluk", description: "4 Gün", value: "3", date: "4d" },
        { label: "Kayıt Odalarında Trol", description: "3 Gün", value: "4", date: "3d" },
    ],
    [TIP.BAN]: [
        { label: "Küfür, Hakaret ve Saldırgan Davranış", description: "Kalıcı", value: "0", date: null },
        { label: "Sunucuya Zarar Verme", description: "Kalıcı", value: "1", date: null },
        { label: "Botlama / Hesap Şüphesi", description: "Kalıcı", value: "2", date: null },
        { label: "Reklam / Davet Spam", description: "Kalıcı", value: "3", date: null },
    ],
};

module.exports = {
    Isim: "ceza",
    Komut: ["cezaver", "ceza-ver", "cp"],
    Kullanim: "ceza <@arven/ID>",
    Aciklama: "Birleşik ceza paneli. Yetkinize göre uygun ceza türleri gösterilir.",
    Kategori: "yetkili",
    Extend: true,

    onLoad: function (client) { },

    onRequest: async function (client, message, args) {
        if (!roller) return message.reply({ content: cevaplar.notSetup, allowedMentions: { parse: [] } });

        const m = message.member;
        const adm = isAdmin(m);
        const ust = hasRole(m, roller.üstYönetimRolleri);
        const alt = hasRole(m, roller.altYönetimRolleri);
        const yon = hasRole(m, roller.yönetimRolleri);
        const kur = hasRole(m, roller.kurucuRolleri);

        const canChatMute = adm || ust || alt || yon || kur || hasRole(m, roller.muteHammer);
        const canVoiceMute = adm || ust || alt || yon || kur || hasRole(m, roller.voiceMuteHammer);
        const canJail = adm || ust || alt || yon || kur || hasRole(m, roller.jailHammer);
        const canBan = adm || kur || hasRole(m, roller.banHammer);
        const canWarn = adm || kur || hasRole(m, roller.warnHammer);

        if (!canChatMute && !canVoiceMute && !canJail && !canBan && !canWarn)
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

        let uye = message.mentions.members.first();
        if (!uye && args[0]) uye = await message.guild.members.fetch(args[0]).catch(() => null);
        if (!uye) return message.reply({ content: cevaplar.uyebulunamadi || "Üye bulunamadı.", allowedMentions: { parse: [] } })
            .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        if (uye.id === message.author.id) return message.reply({ content: "Kendinize ceza veremezsiniz.", allowedMentions: { parse: [] } })
            .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        if (uye.user.bot) return message.reply({ content: "Botlara ceza veremezsiniz.", allowedMentions: { parse: [] } })
            .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

        // CezaPanel DB sebepleri
        const ps = await CezaPanelSettings.findById(message.guild.id).catch(() => null);
        const dbSebep = {
            [TIP.CHATMUTE]: ps?.muteSebepleri?.chat?.length ? ps.muteSebepleri.chat.map((r, i) => ({ label: r.label, description: r.description || r.date || "-", value: String(i), date: r.date })) : null,
            [TIP.VOICEMUTE]: ps?.muteSebepleri?.voice?.length ? ps.muteSebepleri.voice.map((r, i) => ({ label: r.label, description: r.description || r.date || "-", value: String(i), date: r.date })) : null,
            [TIP.JAIL]: ps?.jailSebepleri?.length ? ps.jailSebepleri.map((r, i) => ({ label: r.label, description: r.description || r.date || "-", value: String(i), date: r.date })) : null,
            [TIP.BAN]: ps?.banSebepleri?.length ? ps.banSebepleri.map((r, i) => ({ label: r.label, description: r.description || r.date || "Kalıcı", value: String(i), date: r.date })) : null,
        };

        function getSebepList(tip) { return dbSebep[tip] || DEFAULT_SEBEP[tip] || []; }

        // Aktif cezaları kontrol
        const aktifChat = canChatMute ? await Mute.findById(uye.id).catch(() => null) : null;
        const aktifVoice = canVoiceMute ? await voiceMute.findById(uye.id).catch(() => null) : null;

        // Tip seçim menüsü — sadece yetkili olduğu tipler
        const tipOptions = [];

        if (canWarn) {
            const e = gE(message.guild, emojiler.unlem);
            const opt = new StringSelectMenuOptionBuilder()
                .setLabel("Uyarı")
                .setDescription("Süresizdir. Kullanıcıya DM gönderilir. Tekrar verilebilir.")
                .setValue("tip_warn");
            if (e) opt.setEmoji(e);
            tipOptions.push(opt);
        }
        if (canChatMute && !aktifChat) {
            const e = gE(message.guild, emojiler.chatSusturuldu);
            const opt = new StringSelectMenuOptionBuilder()
                .setLabel("Metin Mute")
                .setDescription("Süreli. Kullanıcıya DM gönderilir. Tekrar verilebilir.")
                .setValue("tip_chatmute");
            if (e) opt.setEmoji(e);
            tipOptions.push(opt);
        }
        if (canVoiceMute && !aktifVoice) {
            const e = gE(message.guild, emojiler.sesSusturuldu);
            const opt = new StringSelectMenuOptionBuilder()
                .setLabel("Ses Mute")
                .setDescription("Süreli. Kullanıcıya DM gönderilir. Tekrar verilebilir.")
                .setValue("tip_voicemute");
            if (e) opt.setEmoji(e);
            tipOptions.push(opt);
        }
        if (canJail) {
            const e = gE(message.guild, emojiler.Cezalandırıldı);
            const opt = new StringSelectMenuOptionBuilder()
                .setLabel("Jail")
                .setDescription("Süreli. Kullanıcıya DM gönderilir. Tekrar verilebilir.")
                .setValue("tip_jail");
            if (e) opt.setEmoji(e);
            tipOptions.push(opt);
        }
        if (canBan) {
            const e = gE(message.guild, emojiler.banned);
            const opt = new StringSelectMenuOptionBuilder()
                .setLabel("Ban")
                .setDescription("Kalıcıdır. Kullanıcıya DM gönderilir.")
                .setValue("tip_ban");
            if (e) opt.setEmoji(e);
            tipOptions.push(opt);
        }

        if (tipOptions.length === 0)
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } });

        const tipMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("cp_tip")
                .setPlaceholder("⚖️ Ceza-i İşlem Tipini Seçiniz..")
                .addOptions(tipOptions)
        );

        const kaldir_btn = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("cp_aktif_kaldir")
                .setLabel("🔓 Aktif Cezaları Kaldır")
                .setStyle(ButtonStyle.Secondary)
        );

        const panelComponents = [
            new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${appEmoji("White") || "✨"} **Ceza Yönetim Paneli**`))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(new TextDisplayBuilder()
                    .setContent(tipOptions.map(o => {
                        const d = o.data;
                        return `${d.emoji ? `<:x:${d.emoji.id}>` : "•"} **${d.label}**\n${d.description}`;
                    }).join("\n\n")))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(tipMenu)
                .addActionRowComponents(kaldir_btn)
        ];

        const msg = await message.reply({
            components: panelComponents,
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).catch(() => null);
        if (!msg) return;

        const filter = i => i.user.id === message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, time: 90000, max: 20 });

        let secilenTip = null;
        let aktifPunList = []; // removal select için

        collector.on("collect", async i => {

            // ── AKTİF CEZALARI KALDIR BUTONU ──
            if (i.customId === "cp_aktif_kaldir") {
                const typePerms = {
                    "Metin Susturulma": canChatMute,
                    "Ses Susturulma": canVoiceMute,
                    "Cezalandırılma": canJail,
                    "Yasaklama": canBan,
                };
                const aktifler = await Punitives.find({ Member: uye.id, Active: true }).catch(() => []);
                aktifPunList = aktifler.filter(p => typePerms[p.Type] && canRemovePun(p, m));

                if (!aktifPunList.length) {
                    return i.reply({ content: `${uye} üyesinin kaldırabileceğiniz aktif cezası yok.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                }

                const kaldirOptions = aktifPunList.slice(0, 25).map((p, idx) => {
                    const tipAdi = TYPE_LABEL[p.Type] || p.Type;
                    const sebep = p.Reason ? p.Reason.substring(0, 60) : "—";
                    return {
                        label: `${tipAdi} — #${p.No}`.substring(0, 100),
                        description: sebep.substring(0, 100),
                        value: String(p.No)
                    };
                });

                const kaldirMenu = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId("cp_kaldir")
                        .setPlaceholder("Kaldırmak istediğiniz cezayı seçin...")
                        .addOptions(kaldirOptions)
                );

                const kaldirComponents = [
                    new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder()
                            .setContent(`${appEmoji("UnLock") || "🔓"} **Aktif Cezalar — ${uye.user.username}**\nAşağıdan kaldırmak istediğiniz cezayı seçin:`))
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(new TextDisplayBuilder()
                            .setContent(aktifPunList.slice(0, 25).map((p, idx) => {
                                const tipAdi = TYPE_LABEL[p.Type] || p.Type;
                                const sebep = p.Reason || "—";
                                const tarih = p.Date ? `<t:${Math.floor(new Date(p.Date).getTime() / 1000)}:d>` : "—";
                                return `**${idx + 1}.** \`#${p.No}\` ${tipAdi}\n└ ${sebep} | ${tarih}`;
                            }).join("\n")))
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addActionRowComponents(kaldirMenu)
                ];

                return i.update({ components: kaldirComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }

            // ── CEZA KALDIRMA SEÇİLDİ ──
            if (i.customId === "cp_kaldir") {
                const punNo = parseInt(i.values[0]);
                const pun = await Punitives.findOne({ No: punNo }).catch(() => null);
                if (!pun) return i.update({ components: [], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });

                await i.deferUpdate();
                collector.stop("done");

                // Punitives kaydını kapat
                await Punitives.updateOne({ No: pun.No }, { $set: { Active: false, Expried: Date.now(), Remover: m.id } }).catch(() => { });

                if (pun.Type === "Metin Susturulma") {
                    await Mute.deleteOne({ _id: uye.id }).catch(() => { });
                    if (uye.manageable) await uye.roles.remove(roller.muteRolü).catch(() => { });
                    const log = new genEmbed().setDescription(`${uye} üyesinin \`#${pun.No}\` numaralı metin mutesi, <t:${Math.floor(Date.now() / 1000)}:R> ${m} tarafından kaldırıldı.`);
                    sendLog({ guildID: message.guild.id, channelName: "mute-log", content: { embeds: [log] }, type: "embed" }).catch(() => { });
                    uye.send({ content: `\`${message.author.tag}\` tarafından **#${pun.No}** numaralı metin mute cezanız kaldırıldı.` }).catch(() => { });
                }
                else if (pun.Type === "Ses Susturulma") {
                    await voiceMute.deleteOne({ _id: uye.id }).catch(() => { });
                    if (uye.voice?.channel) await uye.voice.setMute(false).catch(() => { });
                    const log = new genEmbed().setDescription(`${uye} üyesinin \`#${pun.No}\` numaralı ses mutesi, <t:${Math.floor(Date.now() / 1000)}:R> ${m} tarafından kaldırıldı.`);
                    sendLog({ guildID: message.guild.id, channelName: "sesmute-log", content: { embeds: [log] }, type: "embed" }).catch(() => { });
                    uye.send({ content: `\`${message.author.tag}\` tarafından **#${pun.No}** numaralı ses mute cezanız kaldırıldı.` }).catch(() => { });
                }
                else if (pun.Type === "Cezalandırılma") {
                    await Jail.deleteOne({ _id: uye.id }).catch(() => { });
                    const User = await Users.findOne({ _id: uye.id }).catch(() => null);
                    const oldRolesData = await leftRoles.findOne({ _id: uye.id }).catch(() => null);
                    if (User && User.YasakliTagOncekiRolleri && roller.yasaklıTagRolü) {
                        await uye.setRoles([roller.yasaklıTagRolü]).catch(() => { });
                        if (uye.manageable) await uye.setNickname("Yasaklı Tag").catch(() => { });
                    } else if (oldRolesData && oldRolesData._roles && oldRolesData._roles.length > 0) {
                        const punishRoleIds = [roller.jailRolü, roller.muteRolü, roller.şüpheliRolü, roller.underworldRolü].filter(Boolean);
                        const mevcutRoller = oldRolesData._roles.filter(r => message.guild.roles.cache.get(r) && !punishRoleIds.includes(r));
                        await uye.setRoles(mevcutRoller.length ? mevcutRoller : roller.kayıtsızRolleri).catch(() => { });
                        await leftRoles.deleteOne({ _id: uye.id }).catch(() => { });
                    } else if (!ayarlar.taglıalım && User && User.Name && User.Gender) {
                        if (User.Gender === "Erkek") uye.setRoles(roller.erkekRolleri).catch(() => { });
                        if (User.Gender === "Kadın") uye.setRoles(roller.kadınRolleri).catch(() => { });
                        if (User.Gender === "Kayıtsız") uye.setRoles(roller.kayıtsızRolleri).catch(() => { });
                    } else {
                        uye.setRoles(roller.kayıtsızRolleri).catch(() => { });
                    }
                    const log = new genEmbed().setDescription(`${uye} üyesinin \`#${pun.No}\` numaralı jail cezası, <t:${Math.floor(Date.now() / 1000)}:R> ${m} tarafından kaldırıldı.`);
                    sendLog({ guildID: message.guild.id, channelName: "jail-log", content: { embeds: [log] }, type: "embed" }).catch(() => { });
                    uye.send({ content: `\`${message.author.tag}\` tarafından **#${pun.No}** numaralı jail cezanız kaldırıldı.` }).catch(() => { });
                }
                else if (pun.Type === "Yasaklama") {
                    await message.guild.members.unban(uye.id).catch(() => { });
                    const log = new genEmbed().setDescription(`${uye} üyesinin \`#${pun.No}\` numaralı yasaklaması, <t:${Math.floor(Date.now() / 1000)}:R> ${m} tarafından kaldırıldı.`);
                    sendLog({ guildID: message.guild.id, channelName: "ban-log", content: { embeds: [log] }, type: "embed" }).catch(() => { });
                }

                const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
                message.react(onayEmoji?.id ?? undefined).catch(() => { });
                msg.delete().catch(() => { });
                m.Leaders("ceza", 5, { type: "CEZA", user: uye.id });
                m.Leaders("sorun", 5, { type: "CEZA", user: uye.id });
                m.Leaders("criminal", 5, { type: "CEZA", user: uye.id });
                return;
            }


            if (i.customId === "cp_tip") {
                const val = i.values[0];

                // WARN & BAN → modal (serbest sebep)
                if (val === "tip_warn") {
                    const modal = new ModalBuilder().setCustomId("cp_warn_modal").setTitle("Uyarı Sebebi");
                    modal.addComponents(new ActionRowBuilder().addComponents(
                        new TextInputBuilder().setCustomId("cp_warn_sebep").setLabel("Uyarı Sebebi")
                            .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(200)
                    ));
                    return await i.showModal(modal);
                }

                // MUTE / JAIL → sebep select menü
                const tipMap = { tip_chatmute: TIP.CHATMUTE, tip_voicemute: TIP.VOICEMUTE, tip_jail: TIP.JAIL, tip_ban: TIP.BAN };
                secilenTip = tipMap[val];
                if (!secilenTip) return;

                const sebepList = getSebepList(secilenTip);
                const tipAdi = { [TIP.CHATMUTE]: "Metin Mute", [TIP.VOICEMUTE]: "Ses Mute", [TIP.JAIL]: "Jail", [TIP.BAN]: "Ban" }[secilenTip];

                // BAN sebep seçimi de select ile (varsa DB, yoksa default)
                const sebepMenu = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId("cp_sebep")
                        .setPlaceholder(`${tipAdi} sebebini seçin...`)
                        .addOptions(sebepList.slice(0, 25).map(s => ({
                            label: s.label.substring(0, 100),
                            description: (s.description || "").substring(0, 100),
                            value: s.value
                        })))
                );

                const sebepComponents = [
                    new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder()
                            .setContent(`${appEmoji("White") || "✨"} **Ceza Yönetim Paneli** — ${tipAdi}\n**${uye.user.username}** için sebep seçin:`))
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addActionRowComponents(sebepMenu)
                ];

                return i.update({ components: sebepComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }

            // ── SEBEP SEÇİLDİ ──
            if (i.customId === "cp_sebep") {
                if (!secilenTip) return;
                const sebepList = getSebepList(secilenTip);
                const secilen = sebepList.find(s => s.value === i.values[0]);
                if (!secilen) return;

                if (secilenTip === TIP.VOICEMUTE && !(await checkLimit(m.id, "voiceMuteLimit", message))) {
                    await i.reply({ content: cevaplar.bokyolu, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                    return msg.delete().catch(() => { });
                }
                if (secilenTip === TIP.CHATMUTE && !(await checkLimit(m.id, "muteLimit", message))) {
                    await i.reply({ content: cevaplar.bokyolu, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                    return msg.delete().catch(() => { });
                }

                await i.deferUpdate();
                msg.delete().catch(() => { });
                const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
                message.react(onayEmoji?.id ?? undefined).catch(() => { });
                collector.stop("done");

                if (secilenTip === TIP.BAN) {
                    return uye.addPunitives(2, m, secilen.label, message, null, null, null, 0);
                }
                return uye.addPunitives(Number(secilenTip), m, secilen.label, message, secilen.date);
            }
        });

        // Modal submit (warn)
        const onModal = async i => {
            if (!i.isModalSubmit()) return;
            if (i.user.id !== message.author.id) return;
            if (i.customId !== "cp_warn_modal") return;

            const sebep = i.fields.getTextInputValue("cp_warn_sebep");
            await i.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
            collector.stop("done");
            msg.delete().catch(() => { });
            const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
            message.react(onayEmoji?.id ?? undefined).catch(() => { });
            await uye.addPunitives(6, m, sebep, message).catch(() => { });
            i.editReply({ content: `${onayEmoji || "✅"} **${uye.user.username}** uyarıldı.` }).catch(() => { });
            client.removeListener("interactionCreate", onModal);
        };
        client.on("interactionCreate", onModal);

        collector.on("end", (_, reason) => {
            client.removeListener("interactionCreate", onModal);
            if (reason !== "done") msg.delete().catch(() => { });
        });
    }
};

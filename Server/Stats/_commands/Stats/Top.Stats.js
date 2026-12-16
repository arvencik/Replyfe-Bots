const { Client, Message, MessageFlags, TextDisplayBuilder, ContainerBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Invite = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const StaffInvite = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Friendship = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Friendships');
const moment = require('moment');
require('moment-duration-format');
require('moment-duration-format');
require('moment-timezone');
const tm = require('../../../../Global/Plugins/Stats/Time.Manager');
const { getKeyValue, mergeStatDocuments, sumValues } = require('./Helpers/StatAggregation');

function truncateContent(text, maxLen = 3900) {
    if (text.length <= maxLen) return text;
    const lines = text.split('\n');
    let result = '';
    for (const line of lines) {
        if ((result + '\n' + line).length > maxLen - 30) {
            result += '\n> *...liste kesildi*';
            break;
        }
        result += (result ? '\n' : '') + line;
    }
    return result;
}

module.exports = {
    Isim: "top",
    Komut: ["topmesaj", "topstat", "topses"],
    Kullanim: "top",
    Aciklama: "Belirlenen üye veya kullanan üye eğer ki yetkiliyse onun yetki atlama bilgilerini gösterir.",
    Kategori: "stat",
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

        const initialContent = `## ${appEmoji("Chart") || "📊"} İstatistik Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağıdaki menüden, **${ayarlar.serverName}** sunucusunun tüm zamanlara ait veya haftalık periyotlarda toplanan istatistik verilerinin detaylı sıralamasını keşfedebilirsiniz.\n\n${message.guild.emojiGöster(emojiler.Stat)} Bu veriler, sunucumuzun en aktif üyeleri, öne çıkan içerikler ve genel performansı hakkında size kapsamlı bir bakış sunar.\n\n${message.guild.emojiGöster(emojiler.Stat)} İstatistikler sayesinde topluluğumuzun dinamiklerini, büyüme trendlerini ve başarı stratejilerini daha yakından takip ederek, sunucumuzun gelişimine katkıda bulunabilirsiniz.`;

        let opt = [
            {
                label: "Tüm Zamanların En İyileri",
                description: "Tüm zamanların en iyi istatistiğine sahip üyeleri",
                value: "geneleniyi",
                emoji: "wortex_stat"
            },
            {
                label: "Bu Haftanın En İyileri",
                description: "Bu haftanın en iyi istatistiğine sahip üyeleri",
                value: "evamk",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Ses Sıralaması",
                description: "Tüm zamanların 20 genel ses sıralaması",
                value: "genelcik",
                emoji: "wortex_stat"
            },
            {
                label: "Haftalık Ses Sıralaması",
                description: "Bu haftanın 20 ses sıralaması",
                value: "geneltop",
                emoji: "wortex_stat"
            },
            {
                label: "Haftalık Public Sıralaması",
                description: "Bu haftanın 20 public odaları sıralaması",
                value: "orospuçocukları",
                emoji: "wortex_stat"
            },
            {
                label: "Haftalık Teyit Sıralaması",
                description: "Bu haftanın 20 teyit odaları sıralaması",
                value: "teyitcioç",
                emoji: "wortex_stat"
            },
            {
                label: "Haftalık Streamer Sıralaması",
                description: "Bu haftanın 20 streamer odaları sıralaması",
                value: "kamerayıgötünesokuyum",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Yayın Sıralaması",
                description: "En çok 20 yayın açanların sıralaması",
                value: "yayınaçıyorlaramk",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Mesaj Sıralaması",
                description: "Tüm zamanların 20 genel mesaj sıralaması",
                value: "genelcikcik",
                emoji: "wortex_stat"
            },
            {
                label: "Haftalık Mesaj Sıralaması",
                description: "Bu haftanın 20 mesaj sıralaması",
                value: "amınakodumunmesajı",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Yetkili Sıralaması",
                description: "Tüm zamanların yetkili sıralaması",
                value: "yetkili",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Zengin Sıralaması",
                description: "Tüm zamanların zengin sıralaması",
                value: "zengin",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Görev Sıralaması",
                description: "Tüm zamanların görev sıralaması",
                value: "görev",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Davet Sıralaması",
                description: "Tüm zamanların davet sıralaması",
                value: "davet",
                emoji: "wortex_stat"
            },
            {
                label: "Genel Kayıt Sıralaması",
                description: "Tüm zamanların kayıt sıralaması",
                value: "kayıt",
                emoji: "wortex_stat"
            },
        ];
        if (ayarlar.type) opt.push({ label: "🎉 Genel Taglı Sıralaması", description: "Tüm zamanların taglı sıralaması", value: "taglı" });
        if (ayarlar.seviyeSistemi) opt.push({ label: "👾 Genel Seviye Sıralaması", description: "Tüm zamanların seviye sıralaması", value: "seviye" });
        opt.push({ label: "Genel Takipçi Sıralaması", description: "Tüm zamanların en fazla takipçisine sahip üyeler", value: "takipçiler", emoji: "wortex_stat" });
        opt.push({ label: "Arkadaşlık Sıralaması", description: "Sunucunun en yakın ikilileri", value: "arkadaslik", emoji: "wortex_stat" });
        let listele = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("arven_topcuk")
                .setPlaceholder("Sıralama kategorisi seçimi yapın!")
                .setOptions(opt)
        );

        const initialComponents = [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(initialContent)
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(listele)
        ];

        message.reply({
            content: null,
            components: initialComponents,
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).then(async (msg) => {
            const filter = i => i.user.id === message.member.id && i.customId == "wortex_topcuk";
            const collector = await msg.createMessageComponentCollector({ filter, time: 120000 });

            collector.on('collect', async (i) => {
                if (i.values[0] == "seviye") {
                    let data = await Stats.find({ guildID: message.guild.id }, { userID: 1, voiceLevel: 1, voiceXP: 1, messageLevel: 1, messageXP: 1 }).lean();
                    let voiceLevelTop = data.filter(s => s.voiceLevel || s.voiceXP).sort((a, b) => {
                        if (b.voiceLevel !== a.voiceLevel) return b.voiceLevel - a.voiceLevel;
                        return b.voiceXP - a.voiceXP;
                    }).slice(0, 10).map((s, index) => `\` ${index + 1} \` <@${s.userID}> - **Level ${s.voiceLevel || 1}** \`(${s.voiceXP ? s.voiceXP.toFixed(0) : 0} XP)\` ${s.userID === message.author.id ? " **(Siz)**" : ""}`).join("\n");

                    let messageLevelTop = data.filter(s => s.messageLevel || s.messageXP).sort((a, b) => {
                        if (b.messageLevel !== a.messageLevel) return b.messageLevel - a.messageLevel;
                        return b.messageXP - a.messageXP;
                    }).slice(0, 10).map((s, index) => `\` ${index + 1} \` <@${s.userID}> - **Level ${s.messageLevel || 1}** \`(${s.messageXP ? s.messageXP.toFixed(0) : 0} XP)\` ${s.userID === message.author.id ? " **(Siz)**" : ""}`).join("\n");

                    const content = `## 👾 Genel Seviye Sıralaması\n\n**${appEmoji("Mic") || "🔊"} Ses Seviye Sıralaması**\n${voiceLevelTop || "Veri bulunamadı."}\n\n**${appEmoji("WortexMessage") || "💬"} Mesaj Seviye Sıralaması**\n${messageLevelTop || "Veri bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "takipçiler") {
                    const members = await Users.find({}, { _id: 1, Follower: 1, Friends: 1, Likes: 1, Views: 1 }).lean();
                    const teyitMembers = members.filter(m => message.guild.members.cache.has(m._id) && m.Follower);
                    const uniqueMembers = [];
                    const seen = new Set();
                    teyitMembers.forEach(m => {
                        if (!seen.has(m._id)) {
                            uniqueMembers.push(m);
                            seen.add(m._id);
                        }
                    });

                    let teyit = uniqueMembers.sort((uye1, uye2) => {
                        let uye2Toplam2 = uye2.Follower.length;
                        let uye1Toplam2 = uye1.Follower.length;
                        return uye2Toplam2 - uye1Toplam2;
                    });

                    let findedIndex = '';
                    teyit.forEach((value, index) => {
                        if ((index + 1) > 20 && value._id === message.member.id) {
                            findedIndex = `\` ${index + 1} \` ${message.guild.members.cache.get(value._id).toString()}  (takipçi \`${value.Follower ? value.Follower.length : 0}\`, arkadaş \`${value.Friends ? value.Friends.length : 0}\`, beğeni \`${value.Likes ? value.Likes.length : 0}\`, görüntülenme \`${value.Views || 0}\`) **(Siz)**`;
                        }
                    });

                    const top20 = teyit.slice(0, 20).map((value, index) => `\` ${index == 0 ? `👑` : index + 1} \` ${value._id ? message.guild.members.cache.get(value._id) ? message.guild.members.cache.get(value._id) : `<@${value._id}>` : `<@${value._id}>`} (takipçi \`${value.Follower ? value.Follower.length : 0}\`, arkadaş \`${value.Friends ? value.Friends.length : 0}\`, beğeni \`${value.Likes ? value.Likes.length : 0}\`, görüntülenme \`${value.Views || 0}\`)  ${value._id == message.member.id ? `**(Siz)**` : ``}`);

                    const content = `## ${appEmoji("wortex") || "💎"} Genel Takipçi Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}**  sunucusunun en fazla takipçiye sahip üyeler listelenmektedir.\n\n${top20.join("\n")}${findedIndex ? `\n${findedIndex}` : ""}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "yayınaçıyorlaramk") {
                    let findedIndex = '';
                    let data = await Users.find({}, { _id: 1, Streaming: 1 }).lean();

                    let topTagli = data.filter(x => x.Streaming).map(u => {
                        let total = 0;
                        if (u.Streaming && Array.isArray(u.Streaming)) {
                            u.Streaming.forEach(s => {
                                const start = Number(s.Start);
                                const end = (s.End && s.End !== 0) ? Number(s.End) : Date.now();
                                total += (end - start);
                            });
                        }
                        return { _id: u._id, total };
                    }).filter(u => { const m = message.guild.members.cache.get(u._id); return u.total > 0 && m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => b.total - a.total).map((m, index) => {
                        let uyeToplam2 = m.total;
                        if (message.author.id == m._id && uyeToplam2 != 0 && (index + 1) > 20) findedIndex = `\`${index + 1}.\` <@${m._id}>: \`${moment.duration(uyeToplam2).format('Y [yıl,] M [ay,] d [gün,] h [saat,] m [dakika] s [saniye]')}\` **(Siz)**`;
                        return `\`${index + 1}.\` <@${m._id}>: \`${moment.duration(uyeToplam2).format('Y [yıl,] M [ay,] d [gün,] h [saat,] m [dakika] s [saniye]')}\` ${m._id == message.member.id ? `**(Siz)**` : ``}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("StreamStats") || "📺"} Genel Yayın Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}**  sunucusunda en iyi yayın süresine sahip olan 20 üye aşağıda sıralandırılmaktadır.\n\n${topTagli ? `${topTagli}\n${findedIndex}` : `${cevaplar.prefix} ${message.guild.name} Sunucusun da yayın süresi bulunan bir veya birden fazla üye bulunamadı.`}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "yetkili") {
                    let findedIndex = '';
                    let data = await Users.find({}, { _id: 1, Staffs: 1 }).lean();
                    let topTagli = data.filter(x => x.Staffs && message.guild.members.cache.has(x._id)).sort((uye1, uye2) => {
                        let uye2Toplam2 = uye2.Staffs.length;
                        let uye1Toplam2 = uye1.Staffs.length;
                        return uye2Toplam2 - uye1Toplam2;
                    }).map((m, index) => {
                        let uyeToplam2 = m.Staffs.length;
                        if (m._id == message.author.id && (index + 1) > 20) findedIndex = `\`${index + 1}.\` <@${m._id}>: \` ${uyeToplam2} Yetkili \` **(Siz)**`;
                        return `\`${index + 1}.\` <@${m._id}>: \` ${uyeToplam2} Yetkili \` ${m._id == message.member.id ? `**(Siz)**` : ``}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("UnLock") || "🔑"} Genel Yetkili Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}**  sunucusunun en iyi yetki çekenlerin sıralaması belirtilmiştir.\n\n${topTagli ? `${topTagli}\n${findedIndex}` : `${cevaplar.prefix} ${message.guild.name} Sunucusun da yetkili bilgileri bulunamadı.`}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "zengin") {
                    // Zengin sıralaması için komut çağır (zenginler komutu farklı bir yapıda olabilir)
                    const content = `## ${appEmoji("para") || "💰"} Genel Zengin Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Zengin sıralaması için lütfen \`${sistem.botSettings.Prefixs[0]}zenginler\` komutunu kullanın.`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "görev") {
                    let findedIndex = '';
                    let data = await StaffInvite.find({}, { _id: 1, Görev: 1 }).lean();
                    let topTagli = data.filter(x => x.Görev && message.guild.members.cache.has(x._id)).sort((uye1, uye2) => {
                        let uye2Toplam2 = uye2.Görev;
                        let uye1Toplam2 = uye1.Görev;
                        return uye2Toplam2 - uye1Toplam2;
                    }).map((m, index) => {
                        let uyeToplam2 = m.Görev;
                        if (m._id == message.author.id && (index + 1) > 20) findedIndex = `\`${index + 1}.\` <@${m._id}>: **\`${uyeToplam2} Görev Puanı\`** **(Siz)**`;
                        return `\`${index + 1}.\` <@${m._id}>: **\`${uyeToplam2} Görev Puanı\`** ${m._id == message.member.id ? `**(Siz)**` : ``}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("Details") || "📋"} Genel Görev Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}**  sunucusunun en iyi görev yapanların sıralaması belirtilmiştir.\n\n${topTagli ? `${topTagli}\n${findedIndex}` : `${cevaplar.prefix} ${message.guild.name} Sunucusunda da görev sıralama bilgileri bulunamadı.`}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "davet") {
                    let findedIndex = '';
                    let data = await Invite.find({}, { userID: 1, total: 1 }).lean();
                    let topTagli = data.filter(x => x.total && message.guild.members.cache.has(x.userID)).sort((uye1, uye2) => {
                        let uye2Toplam2 = uye2.total;
                        let uye1Toplam2 = uye1.total;
                        return uye2Toplam2 - uye1Toplam2;
                    }).map((m, index) => {
                        let uyeToplam2 = m.total;
                        if ((index + 1) > 20 && m.userID == message.member.id) findedIndex = `\`${index + 1}.\` <@${m.userID}> toplam **${m.total}** üye davet etmiş. **(Siz)**`;
                        return `\`${index + 1}.\` <@${m.userID}> toplam **${m.total}** üye davet etmiş. ${m.userID == message.member.id ? `**(Siz)**` : ``}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ✉️ Genel Davet Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}**  sunucusunun en iyi davet yapanların sıralaması belirtilmiştir.\n\n${topTagli ? `${topTagli}\n${findedIndex}` : `${cevaplar.prefix} ${message.guild.name} Sunucusun da davet bilgileri bulunamadı.`}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "taglı") {
                    let findedIndex = '';
                    let data = await Users.find({}, { _id: 1, Taggeds: 1 }).lean();
                    let topTagli = data.filter(x => x.Taggeds && message.guild.members.cache.has(x._id)).sort((uye1, uye2) => {
                        let uye2Toplam2 = uye2.Taggeds.length;
                        let uye1Toplam2 = uye1.Taggeds.length;
                        return uye2Toplam2 - uye1Toplam2;
                    }).map((m, index) => {
                        let uyeToplam2 = m.Taggeds.length;
                        if (m._id == message.author.id && (index + 1) > 20) findedIndex = `\`${index + 1}.\` <@${m._id}>: \` ${uyeToplam2} Taglı \` **(Siz)**`;
                        return `\`${index + 1}.\` <@${m._id}>: \` ${uyeToplam2} Taglı \` ${m._id == message.member.id ? `**(Siz)**` : ``}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("KonfetiGif") || "🎉"} Genel Taglı Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da \`${message.guild.name}\` sunucusunun en iyi taglı çekenlerin sıralaması belirtilmiştir.\n\n${topTagli ? `${topTagli}\n${findedIndex}` : `\`${message.guild.name}\` sunucusun da taglı bilgileri bulunamadı.`}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "kayıt") {
                    const all = await Users.find({}, { _id: 1, Records: 1 }).lean();
                    let findedIndex = '';
                    let teyit = all.filter(m => m.Records).sort((uye1, uye2) => {
                        let uye2Toplam2 = uye2.Records.length;
                        let uye1Toplam2 = uye1.Records.length;
                        return uye2Toplam2 - uye1Toplam2;
                    }).map((value, index) => {
                        if ((index + 1) > 20 && message.author.id == value._id) findedIndex = `\`${index + 1}.\` <@${value._id}> toplam **${value.Records.filter(v => v.Gender === "Erkek").length + value.Records.filter(v => v.Gender === "Kadın").length}** üye kayıt etti. (${value.Records.filter(v => v.Gender === "Erkek").length || 0} Erkek, ${value.Records.filter(v => v.Gender === "Kadın").length || 0} Kadın)  **(Siz)**`;
                        return `\`${index + 1}.\` <@${value._id}> toplam **${value.Records.filter(v => v.Gender === "Erkek").length + value.Records.filter(v => v.Gender === "Kadın").length}** üye kayıt etti. (${value.Records.filter(v => v.Gender === "Erkek").length || 0} Erkek, ${value.Records.filter(v => v.Gender === "Kadın").length || 0} Kadın)  ${value._id == message.member.id ? `**(Siz)**` : ``}`;
                    }).slice(0, 20);

                    const content = `## ${appEmoji("wortex_Onay") || "✅"} Genel Kayıt Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}**  sunucusunun en iyi kayıt yapanların sıralaması belirtilmiştir.\n\n${teyit.join("\n") + `\n${findedIndex}` || `${cevaplar.prefix} ${message.guild.name} Sunucusun da teyit bilgileri bulunamadı.`}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "geneleniyi") {
                    let data = mergeStatDocuments(
                        await Stats.find({ guildID: message.guild.id }, { userID: 1, lifeVoiceStats: 1, lifeChatStats: 1 }).lean(),
                        ["lifeVoiceStats", "lifeChatStats"]
                    );

                    let genelseseniyi = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.lifeVoiceStats) - sumValues(a.lifeVoiceStats))[0];

                    let genelmesajbirinci = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.lifeChatStats) - sumValues(a.lifeChatStats))[0];

                    const content = `## ${appEmoji("kupa1") || "🏆"} Tüm Zamanların En İyileri\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun tüm zamanların en iyileri sıralanmaktadır.\n\n** ${message.guild.emojiGöster(emojiler.tac)} ${genelseseniyi ? `<@${genelseseniyi.userID}>` : "Veri Yok"} - En İyi Ses\n** ${message.guild.emojiGöster(emojiler.tac)} ${genelmesajbirinci ? `<@${genelmesajbirinci.userID}>` : "Veri Yok"} - En İyi Mesaj\n\nTüm zamanların iyileri \`${tarihsel(Date.now())}\` tarihinde otomatik olarak güncellenmiştir.`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "genelcik") {
                    let rawData = await Stats.find({ guildID: message.guild.id }, { userID: 1, lifeVoiceStats: 1 }).lean();
                    let data = mergeStatDocuments(rawData, ["lifeVoiceStats"]);

                    let genelToplamSes = ``;
                    let genelsesSıralaması = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.lifeVoiceStats) - sumValues(a.lifeVoiceStats)).map((m, index) => {
                        let uyeToplam2 = sumValues(m.lifeVoiceStats);
                        if (m.userID === message.member.id) {
                            if ((index + 1) > 20) genelToplamSes = `\`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam2)}\` **(Siz)**`;
                        }
                        return `${index + 1 === 1 ? `${appEmoji("kupa1")}` : index + 1 === 2 ? `${appEmoji("kupa2")}` : index + 1 === 3 ? `${appEmoji("kupa3")}` : message.guild.emojiGöster(emojiler.Stat)} \`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam2)}\` ${m.userID == message.member.id ? "**(Siz)**" : ""}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("Mic") || "🔊"} Genel Ses Sıralaması (Tüm Zamanlar)\n\n${message.guild.emojiGöster(emojiler.voiceDeaf)} ${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun genel ses sıralaması (**Tüm zamanlar**) listelenmektedir.\n\n${genelsesSıralaması ? genelsesSıralaması + `\n${genelToplamSes ? genelToplamSes : ""}` : "`Bu sunucuda genel ses aktifliği bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "genelcikcik") {
                    let rawData = await Stats.find({ guildID: message.guild.id }, { userID: 1, lifeChatStats: 1 }).lean();
                    let data = mergeStatDocuments(rawData, ["lifeChatStats"]);

                    let genelToplamMesaj = ``;
                    let genelmesajSıralaması = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.lifeChatStats) - sumValues(a.lifeChatStats)).map((m, index) => {
                        let uyeToplam = sumValues(m.lifeChatStats);
                        if (m.userID === message.member.id) {
                            if ((index + 1) > 20) genelToplamMesaj = `\`${index + 1}.\` <@${m.userID}> \`${uyeToplam} mesaj\` **(Siz)**`;
                        }
                        return `${index + 1 === 1 ? `${appEmoji("kupa1")}` : index + 1 === 2 ? `${appEmoji("kupa2")}` : index + 1 === 3 ? `${appEmoji("kupa3")}` : message.guild.emojiGöster(emojiler.Stat)} \`${index + 1}.\` <@${m.userID}> \`${Number(uyeToplam)} mesaj\` ${m.userID == message.member.id ? "**(Siz)**" : ""}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("WortexMessage") || "💬"} Genel Mesaj Sıralaması (Tüm Zamanlar)\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun tüm zamanların sohbet(**mesaj**) sıralaması listelenmektedir.\n\n** ${genelmesajSıralaması ? genelmesajSıralaması + `\n${genelToplamMesaj ? genelToplamMesaj : ""}` : "`Bu sunucuda mesaj aktifliği bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "evamk") {
                    let data = mergeStatDocuments(
                        await Stats.find({ guildID: message.guild.id }, { userID: 1, voiceStats: 1, upstaffVoiceStats: 1, chatStats: 1 }).lean(),
                        ["voiceStats", "upstaffVoiceStats", "chatStats"]
                    );

                    let publicbirinci = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => getKeyValue(b.voiceStats, kanallar.publicKategorisi) - getKeyValue(a.voiceStats, kanallar.publicKategorisi))[0];

                    let registerbirinci = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => getKeyValue(b.upstaffVoiceStats, kanallar.registerKategorisi) - getKeyValue(a.upstaffVoiceStats, kanallar.registerKategorisi))[0];

                    let genelsesbirinci = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.voiceStats) - sumValues(a.voiceStats))[0];

                    let mesajbirinci = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.chatStats) - sumValues(a.chatStats))[0];

                    const currentWeekStart = moment().tz('Europe/Istanbul').startOf('week').valueOf();
                    let usersData = await Users.find({ Streaming: { $exists: true, $not: { $size: 0 } } }, { _id: 1, Streaming: 1 }).lean();
                    let weeklyStreamerData = usersData.filter(x => x.Streaming && message.guild.members.cache.has(x._id)).map(u => {
                        let total = 0;
                        u.Streaming.forEach(s => {
                            const start = Number(s.Start);
                            const end = (s.End && s.End !== 0) ? Number(s.End) : Date.now();
                            if (end > currentWeekStart) {
                                const overlapStart = Math.max(start, currentWeekStart);
                                total += (end - overlapStart);
                            }
                        });
                        return { userID: u._id, total };
                    }).sort((a, b) => b.total - a.total);
                    let weeklyStreamerWinner = weeklyStreamerData.length > 0 && weeklyStreamerData[0].total > 0 ? `<@${weeklyStreamerData[0].userID}>` : "Veri Yok";

                    const content = `## ${appEmoji("kupa1") || "🏆"} Bu Haftanın En İyileri\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun bu haftanın en iyileri sıralanmaktadır.\n\n**${message.guild.emojiGöster(emojiler.tac)} ${publicbirinci ? `<@${publicbirinci.userID}>` : "Veri Yok"} - Public Odalar**\n**${message.guild.emojiGöster(emojiler.tac)}  ${registerbirinci ? `<@${registerbirinci.userID}>` : "Veri Yok"} - Teyit Odalar**\n**${message.guild.emojiGöster(emojiler.tac)}  ${weeklyStreamerWinner} - Streamer Odalar**\n**${message.guild.emojiGöster(emojiler.tac)}  ${genelsesbirinci ? `<@${genelsesbirinci.userID}>` : "Veri Yok"} - Haftalık Ses Sıralaması**\n**${message.guild.emojiGöster(emojiler.tac)}  ${mesajbirinci ? `<@${mesajbirinci.userID}>` : "Veri Yok"} - Haftalık Mesaj Sıralaması**\n\nBu haftanın en iyileri \`${tarihsel(Date.now())}\` tarihinde otomatik olarak güncellenmiştir.`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "geneltop") {
                    let rawData = await Stats.find({ guildID: message.guild.id }, { userID: 1, voiceStats: 1 }).lean();
                    let data = mergeStatDocuments(rawData, ["voiceStats"]);

                    let genelSes = ``;
                    let sesSıralaması = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.voiceStats) - sumValues(a.voiceStats)).map((m, index) => {
                        let uyeToplam2 = sumValues(m.voiceStats);
                        if (m.userID === message.member.id) {
                            if ((index + 1) > 20) genelSes = `\`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam2)}\` **(Siz)**`;
                        }
                        return `${index + 1 === 1 ? `${appEmoji("kupa1")}` : index + 1 === 2 ? `${appEmoji("kupa2")}` : index + 1 === 3 ? `${appEmoji("kupa3")}` : message.guild.emojiGöster(emojiler.Stat)} \`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam2)}\` ${m.userID == message.member.id ? "**(Siz)**" : ""}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("Mic") || "🔊"} Haftalık Ses Sıralaması\n\n${message.guild.emojiGöster(emojiler.voiceDeaf)} ${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun bu haftanın ses sıralaması listelenmektedir.\n\n${sesSıralaması ? sesSıralaması + `\n${genelSes ? genelSes : ""}` : "`Bu sunucuda genel ses aktifliği bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "orospuçocukları") {
                    let data = mergeStatDocuments(
                        await Stats.find({ guildID: message.guild.id }, { userID: 1, voiceStats: 1 }).lean(),
                        ["voiceStats"]
                    );
                    let genelPublic = ``;
                    let PublicListele = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => getKeyValue(b.voiceStats, kanallar.publicKategorisi) - getKeyValue(a.voiceStats, kanallar.publicKategorisi)).map((m, index) => {
                        let uyeToplam = getKeyValue(m.voiceStats, kanallar.publicKategorisi);
                        if (m.userID === message.member.id) {
                            if ((index + 1) > 20) genelPublic = `\`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam)}\` **(Siz)**`;
                        }
                        return `${index + 1 === 1 ? `${appEmoji("kupa1")}` : index + 1 === 2 ? `${appEmoji("kupa2")}` : index + 1 === 3 ? `${appEmoji("kupa3")}` : message.guild.emojiGöster(emojiler.Stat)} \`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam)}\` ${m.userID == message.member.id ? "**(Siz)**" : ""}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("Mic") || "🎤"} Haftalık Public Sıralaması\n\n${message.guild.emojiGöster(emojiler.voiceDeaf)} ${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun bu haftanın ${message.guild.channels.cache.get(kanallar.publicKategorisi) ? `${message.guild.channels.cache.get(kanallar.publicKategorisi)} ses kategori` : "public ses"} sıralaması listelenmektedir.\n\n${PublicListele ? PublicListele + `\n${genelPublic ? genelPublic : ""}` : "`Bu sunucuda public ses aktifliği bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "teyitcioç") {
                    let data = mergeStatDocuments(
                        await Stats.find({ guildID: message.guild.id }, { userID: 1, upstaffVoiceStats: 1 }).lean(),
                        ["upstaffVoiceStats"]
                    );
                    let genelRegister = ``;
                    let registerListele = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => getKeyValue(b.upstaffVoiceStats, kanallar.registerKategorisi) - getKeyValue(a.upstaffVoiceStats, kanallar.registerKategorisi)).map((m, index) => {
                        let uyeToplam = getKeyValue(m.upstaffVoiceStats, kanallar.registerKategorisi);
                        if (m.userID === message.member.id) {
                            if ((index + 1) > 20) genelRegister = `\`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam)}\` **(Siz)**`;
                        }
                        return `${index + 1 === 1 ? `${appEmoji("kupa1")}` : index + 1 === 2 ? `${appEmoji("kupa2")}` : index + 1 === 3 ? `${appEmoji("kupa3")}` : message.guild.emojiGöster(emojiler.Stat)} \`${index + 1}.\` <@${m.userID}> \`${client.sureCevir(uyeToplam)}\` ${m.userID == message.member.id ? "**(Siz)**" : ""}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("wortex_Onay") || "✅"} Haftalık Teyit Sıralaması\n\n${message.guild.emojiGöster(emojiler.voiceDeaf)} ${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun bu haftanın ${message.guild.channels.cache.get(kanallar.registerKategorisi) ? `${message.guild.channels.cache.get(kanallar.registerKategorisi)} ses kategori` : "teyit ses"} sıralaması listelenmektedir.\n\n${registerListele ? registerListele + `\n${genelRegister ? genelRegister : ""}` : "`Bu sunucuda teyit ses aktifliği bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "kamerayıgötünesokuyum") {
                    let streamerbirinci = "";
                    let genelStreamer = "";
                    const currentWeekStart = moment().tz('Europe/Istanbul').startOf('week').valueOf();
                    let usersData = await Users.find({ Streaming: { $exists: true, $not: { $size: 0 } } }, { _id: 1, Streaming: 1 }).lean();

                    let weeklyStreamerList = usersData.filter(x => x.Streaming).map(u => {
                        let total = 0;
                        if (u.Streaming && Array.isArray(u.Streaming)) {
                            u.Streaming.forEach(s => {
                                const start = Number(s.Start);
                                const end = (s.End && s.End !== 0) ? Number(s.End) : Date.now();

                                // Check if session overlaps with "This Week"
                                if (end > currentWeekStart) {
                                    const overlapStart = Math.max(start, currentWeekStart);
                                    total += (end - overlapStart);
                                }
                            });
                        }
                        return { _id: u._id, total };
                    }).filter(u => { const m = message.guild.members.cache.get(u._id); return u.total > 0 && m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => b.total - a.total).map((m, index) => {
                        let uyeToplam = m.total;
                        if (index == 0) streamerbirinci = `<@${m._id}>`;
                        if (m._id === message.member.id) {
                            if ((index + 1) > 20) genelStreamer = `\`${index + 1}.\` <@${m._id}> \`${client.sureCevir(uyeToplam)}\` **(Siz)**`;
                        }
                        return `${index + 1 === 1 ? `${appEmoji("kupa1")}` : index + 1 === 2 ? `${appEmoji("kupa2")}` : index + 1 === 3 ? `${appEmoji("kupa3")}` : message.guild.emojiGöster(emojiler.Stat)} \`${index + 1}.\` <@${m._id}> \`${client.sureCevir(uyeToplam)}\` ${m._id == message.member.id ? "**(Siz)**" : ""}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("StreamStats") || "📺"} Haftalık Streamer Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun **bu haftanın** ${message.guild.channels.cache.get(kanallar.streamerKategorisi) ? `${message.guild.channels.cache.get(kanallar.streamerKategorisi)} ses kategori` : "streamer ses"} sıralaması listelenmektedir.\n\n${weeklyStreamerList && weeklyStreamerList.length > 0 ? weeklyStreamerList + `\n${genelStreamer ? genelStreamer : ""}` : "`Bu sunucuda bu hafta streamer ses aktifliği bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "amınakodumunmesajı") {
                    let rawData = await Stats.find({ guildID: message.guild.id }, { userID: 1, chatStats: 1 }).lean();
                    let data = mergeStatDocuments(rawData, ["chatStats"]);

                    let genelMesaj = ``;
                    let mesajSıralaması = data.filter(x => { const m = message.guild.members.cache.get(x.userID); return m && !m.roles.cache.has('1506427932879491214'); }).sort((a, b) => sumValues(b.chatStats) - sumValues(a.chatStats)).map((m, index) => {
                        let uyeToplam = sumValues(m.chatStats);
                        if (m.userID === message.member.id) {
                            if ((index + 1) > 20) genelMesaj = `\`${index + 1}.\` <@${m.userID}> \`${uyeToplam} mesaj\` **(Siz)**`;
                        }
                        return `${index + 1 === 1 ? `${appEmoji("kupa1")}` : index + 1 === 2 ? `${appEmoji("kupa2")}` : index + 1 === 3 ? `${appEmoji("kupa3")}` : message.guild.emojiGöster(emojiler.Stat)} \`${index + 1}.\` <@${m.userID}> \`${Number(uyeToplam)} mesaj\` ${m.userID == message.member.id ? "**(Siz)**" : ""}`;
                    }).slice(0, 20).join('\n');

                    const content = `## ${appEmoji("WortexMessage") || "💬"} Haftalık Mesaj Sıralaması\n\n${message.guild.emojiGöster(emojiler.chatMuteKaldırıldı)} ${message.guild.emojiGöster(emojiler.Stat)} Aşağı da **${message.guild.name}** sunucusunun bu haftanın sohbet(\` mesaj \`) sıralaması listelenmektedir.\n\n${mesajSıralaması ? mesajSıralaması + `\n${genelMesaj ? genelMesaj : ""}` : "`Bu sunucuda mesaj aktifliği bulunamadı."}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(truncateContent(content))
                            )
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components: components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
                if (i.values[0] == "arkadaslik") {
                    const allDocs = await Friendship.find({ guildID: message.guild.id }).lean();
                    const pairMap = new Map();
                    for (const doc of allDocs) {
                        let rMap = doc.replyStats || {};
                        let vMap = doc.voiceStats || {};
                        if (rMap instanceof Map) rMap = Object.fromEntries(rMap);
                        if (vMap instanceof Map) vMap = Object.fromEntries(vMap);
                        const targets = new Set([...Object.keys(rMap), ...Object.keys(vMap)]);
                        for (const tid of targets) {
                            const key = [doc.userID, tid].sort().join(':');
                            if (!pairMap.has(key)) pairMap.set(key, { users: [doc.userID, tid].sort(), messages: 0, voiceMs: 0 });
                            const pair = pairMap.get(key);
                            pair.messages += rMap[tid] || 0;
                            pair.voiceMs += vMap[tid] || 0;
                        }
                    }
                    const sortedPairs = [...pairMap.values()].sort((a, b) => (b.messages + b.voiceMs / 120000) - (a.messages + a.voiceMs / 120000)).slice(0, 20);
                    const formatVoice = (ms) => {
                        if (ms < 60000) return `${Math.floor(ms / 1000)} saniye`;
                        return moment.duration(ms).format('d [gün] h [saat] m [dakika]');
                    };
                    const friendList = sortedPairs.length > 0 ? sortedPairs.map((p, idx) => {
                        const medal = idx === 0 ? `${appEmoji("kupa1")}` : idx === 1 ? `${appEmoji("kupa2")}` : idx === 2 ? `${appEmoji("kupa3")}` : `${message.guild.emojiGöster(emojiler.Stat)} \`${idx + 1}.\``;
                        const parts = [];
                        if (p.messages > 0) parts.push(`\`${p.messages} mesaj\``);
                        if (p.voiceMs > 0) parts.push(`\`${formatVoice(p.voiceMs)}\``);
                        return `${medal} <@${p.users[0]}> & <@${p.users[1]}> ${parts.join(' • ')}`;
                    }).join('\n') : '`Henüz yeterli etkileşim verisi bulunmuyor.`';
                    const content = `## ${message.guild.emojiGöster(emojiler.Konfeti)} Arkadaşlık Sıralaması\n\n${message.guild.emojiGöster(emojiler.Stat)} **${message.guild.name}** sunucusunun en çok etkileşimde bulunan ikilileri:\n\n${friendList}`;
                    const components = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateContent(content)))
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(listele)
                    ];
                    await msg.edit({ content: null, components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
                    i.deferUpdate().catch(err => { });
                }
            });
            collector.on('end', () => {
                if (msg) msg.edit({ components: [] }).catch(() => { });
            });
        });
    }
};

const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, ThumbnailBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require('../../../../Global/Init/Embed');
const moment = require('moment');

module.exports = {
    Isim: "cezalar",
    Komut: ["sicil", "sicil-bak"],
    Kullanim: "sicil <@arven/ID>",
    Aciklama: "Belirlenen üyenin ceza geçmişini gösterir.",
    Kategori: "yetkili",
    Extend: true,

    onRequest: async function (client, message, args) {
        let ayarlar = global.ayarlar || {};
        let roller = global.roller || {};
        try {
            const hasRole = (member, roleArray) => roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
            const hasStaffPermission = roller && (
                hasRole(message.member, roller.jailHammer) ||
                hasRole(message.member, roller.üstYönetimRolleri) ||
                hasRole(message.member, roller.altYönetimRolleri) ||
                hasRole(message.member, roller.kurucuRolleri) ||
                hasRole(message.member, roller.yönetimRolleri) ||
                message.member.permissions.has(PermissionFlagsBits.Administrator) ||
                (ayarlar && ayarlar.staff && ayarlar.staff.includes(message.member.id))
            );

            let uye;
            if (!hasStaffPermission) {
                uye = message.member;
            } else {
                uye = message.mentions.members.first();
                if (!uye && args[0]) {
                    uye = await message.guild.members.fetch(args[0]).catch(() => null);
                    if (!uye) {
                        try { uye = await client.getUser(args[0]); } catch (err) { }
                    }
                }
                if (!uye) uye = message.member;
            }

            if (!uye) return message.reply({ content: "Lütfen geçerli bir üye belirtin.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

            const targetId = uye.id || (typeof uye === 'string' ? uye : null);
            const cezalar = await Punitives.find({ Member: targetId }).sort({ Date: -1 });
            if (!cezalar || cezalar.length === 0) return message.reply({ content: `${uye} üyesinin herhangi bir ceza kaydı bulunmamaktadır.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
            const typeMapping = {
                "Metin Susturulma": "Metin Susturma",
                "Ses Susturulma": "Ses Susturma",
                "Cezalandırılma": "Karantina",
                "Underworld": "Underworld",
                "Yasaklama": "Ban",
                "Kalkmaz Yasaklama": "Force Ban",
                "Uyarılma": "Uyarı",
                "Puan Silme": "Puan Silme",
                "Streamer Cezalandırılma": "Streamer Ceza",
                "Reklam": "Reklam Cezası"
            };
            const dynCounts = {};
            cezalar.forEach(c => { dynCounts[c.Type] = (dynCounts[c.Type] || 0) + 1; });
            const aktifKategoriler = Object.keys(dynCounts).map(type => ({
                tur: type,
                etiket: typeMapping[type] || type,
                adet: dynCounts[type]
            })).filter(k => k.adet > 0);

            if (!targetId) return message.reply({ content: "Üye bilgisi alınamadı.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

            const panelContent = `${message.guild.emojiGöster(emojiler.Arrow)} <@${targetId}> (\`\`${targetId}\`\`) adlı kullanıcının sicil verileri;`;
            let filterType = null;
            let page = 0;
            const perPage = 10;

            const sayfaIcerigiOlustur = () => {
                const filtrelenmişCezalar = filterType ? cezalar.filter(c => c.Type === filterType) : cezalar;
                const toplamSayfa = Math.ceil(filtrelenmişCezalar.length / perPage);
                const baslangic = page * perPage;
                const aktifCezalar = filtrelenmişCezalar.slice(baslangic, baslangic + perPage);
                const icerikKutusu = new ContainerBuilder();

                icerikKutusu.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(panelContent)
                );
                icerikKutusu.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                aktifKategoriler.forEach((k, index) => {
                    const bolum = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${k.etiket}: **${k.adet}** adet bulunmakta`)
                        )
                        .setButtonAccessory(
                            new ButtonBuilder()
                                .setCustomId(`filter_${k.tur}`)
                                .setLabel(k.etiket)
                                .setStyle(filterType === k.tur ? ButtonStyle.Success : ButtonStyle.Secondary)
                        );

                    icerikKutusu.addSectionComponents(bolum);
                    if (index < aktifKategoriler.length - 1) {
                        icerikKutusu.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                    }
                });
                if (aktifCezalar.length > 0) {
                    icerikKutusu.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

                    const cezaMenusu = new StringSelectMenuBuilder()
                        .setCustomId("ceza_detay_menu")
                        .setPlaceholder(`${filterType ? typeMapping[filterType] || filterType : "Tüm"} Cezalar (${page + 1}/${toplamSayfa})`);
                    aktifCezalar.forEach(c => {
                        cezaMenusu.addOptions(
                            new StringSelectMenuOptionBuilder()
                                .setLabel(`#${c.No} | ${typeMapping[c.Type] || c.Type}`)
                                .setDescription(`Sebep: ${c.Reason.substring(0, 50)}`)
                                .setValue(`${c.No}`)
                        );
                    });
                    icerikKutusu.addActionRowComponents(new ActionRowBuilder().addComponents(cezaMenusu));
                    const sayfaEmoji = { ilk: "geri", geri: "geri", ileri: "ileri", son: "ileri" };
                    const butonSatiri = new ActionRowBuilder();
                    butonSatiri.addComponents(
                        new ButtonBuilder().setCustomId("first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                        new ButtonBuilder().setCustomId("prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                        new ButtonBuilder().setCustomId("pageinfo").setLabel(`${page + 1}/${toplamSayfa || 1}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                        new ButtonBuilder().setCustomId("next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(page >= (toplamSayfa || 1) - 1),
                        new ButtonBuilder().setCustomId("last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(page >= (toplamSayfa || 1) - 1)
                    );
                    icerikKutusu.addActionRowComponents(butonSatiri);
                }
                else {
                    icerikKutusu.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                    icerikKutusu.addSectionComponents(new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent("Bu kategoride henüz ceza bulunmuyor."))
                        .setButtonAccessory(new ButtonBuilder().setCustomId("no_p").setLabel("Boş").setDisabled(true).setStyle(ButtonStyle.Secondary))
                    );
                }
                return {
                    content: "",
                    components: [icerikKutusu],
                    flags: 32768,
                    allowedMentions: { parse: [] }
                };
            };
            const anaMesaj = await message.reply(sayfaIcerigiOlustur());
            const filtre = i => i.user.id === message.author.id;
            const toplayici = anaMesaj.createMessageComponentCollector({ filter: filtre, time: 120000 });

            toplayici.on("collect", async i => {
                try {
                    if (i.customId.startsWith("filter_")) {
                        const tur = i.customId.split("_")[1];
                        filterType = filterType === tur ? null : tur;
                        page = 0;
                        if (!i.deferred && !i.replied) {
                            await i.update(sayfaIcerigiOlustur()).catch(err => {
                                if (err.code !== 10062) console.error("Update error:", err);
                            });
                        }
                    } else if (i.customId === "ceza_detay_menu") {
                        const cezaNo = i.values[0];
                        const ceza = cezalar.find(c => c.No == cezaNo);
                        if (ceza) {
                            if (!i.deferred && !i.replied) await i.deferReply({ flags: 64 }).catch(() => { });
                            const yetkili = ceza.Staff ? await client.getUser(ceza.Staff) : null;
                            const detayEmbed = new genEmbed()
                                .setAuthor({
                                    name: (uye && uye.user) ? uye.user.tag : (uye ? (uye.tag || targetId || "Bilinmeyen Üye") : "Bilinmeyen Üye"),
                                    iconURL: (uye && uye.user) ? uye.user.displayAvatarURL() : (uye && uye.displayAvatarURL ? uye.displayAvatarURL() : client.user.displayAvatarURL())
                                })
                                .setDescription(`**#${ceza.No}** numaralı ceza detayları:`)
                                .addFields(
                                    { name: "Ceza Türü", value: `\`${ceza.Type || "Belirtilmemiş"}\``, inline: true },
                                    { name: "Yetkili", value: yetkili ? `${yetkili} (\`${ceza.Staff}\`)` : `\`${ceza.Staff || "Bilinmiyor"}\``, inline: true },
                                    { name: "Ceza Tarihi", value: ceza.Date ? `<t:${Math.floor(ceza.Date.getTime() / 1000)}:F>` : "`Belirtilmemiş`", inline: false },
                                    { name: "Sebep", value: `\`${ceza.Reason || "Sebep Belirtilmemiş"}\``, inline: false }
                                );
                            await i.editReply({ embeds: [detayEmbed] }).catch(err => {
                                if (err.code !== 10062) console.error("EditReply error:", err);
                            });
                        }
                    } else if (i.customId === "next" || i.customId === "prev" || i.customId === "first" || i.customId === "last") {
                        if (i.customId === "next") page++;
                        else if (i.customId === "prev") page--;
                        else if (i.customId === "first") page = 0;
                        else if (i.customId === "last") {
                            const filtrelenmişCezalar = filterType ? cezalar.filter(c => c.Type === filterType) : cezalar;
                            page = Math.max(0, Math.ceil(filtrelenmişCezalar.length / perPage) - 1);
                        }

                        if (!i.deferred && !i.replied) {
                            await i.update(sayfaIcerigiOlustur()).catch(err => {
                                if (err.code !== 10062) console.error("Update error:", err);
                            });
                        }
                    }
                } catch (hata) {
                    if (hata.code !== 10062) console.error("Etkileşim hatası:", hata);
                }
            });

            toplayici.on("end", () => {
                anaMesaj.edit({ components: [] }).catch(() => { });
            });

        } catch (err) {
            console.error("Sicil komutu çalıştırılırken bir hata oluştu:", err);
            message.channel.send(`Sicil komutu çalıştırılırken bir hata oluştu: \`${err.message}\``).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
        }
    }
};
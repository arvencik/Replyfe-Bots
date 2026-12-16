const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require("discord.js");
const Users = require("../../../../Global/Databases/Schemas/Client.Users");
const fetch = globalThis.fetch || require("undici").fetch;

module.exports = {
    Isim: "isimler",
    Komut: ["isimsorgu",],
    Kullanim: "isimler <@arven/ID>",
    Aciklama: "Belirlenen üyenin önceki isim ve yaşlarını gösterir.",
    Kategori: "teyit",
    Extend: true,

    onLoad: function (client) { },

    onRequest: async function (client, message, args) {
        if (
            !roller.teyitciRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.yönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.altYönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.üstYönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
            !message.member.permissions.has(PermissionFlagsBits.Administrator)
        ) {
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(mesaj => setTimeout(() => mesaj.delete().catch(() => { }), 5000));
        }

        let hedefUye = message.mentions.users.first() ||
            message.guild.members.cache.get(args[0]) ||
            (args.length > 0 ? client.users.cache.filter(kullanici => kullanici.username.toLowerCase().includes(args.join(" ").toLowerCase())).first() : message.author) ||
            message.author;

        if (!hedefUye) {
            return message.reply({ content: cevaplar.üyeyok, allowedMentions: { parse: [] } }).then(mesaj => setTimeout(() => mesaj.delete().catch(() => { }), 5000));
        }

        hedefUye = message.guild.members.cache.get(hedefUye.id);
        let isimGecmisiVerisi = await Users.findById(hedefUye.id);

        const filtrelenmisIsimler = (isimGecmisiVerisi?.Names?.filter(x => x.State && x.State !== "Kayıtsıza Atıldı") || []).sort((a, b) => (b.Date || 0) - (a.Date || 0));
        const toplamIsimSayisi = filtrelenmisIsimler.length;
        const yerelVeriMevcutMu = toplamIsimSayisi > 0;
        let sayfaNumarasi = 0;
        const sayfaBasinaLimit = 5;
        const API_ADRESI = "https://api2.wortex.xyz/api/user";

        let gelenVeri = null;
        let bulunulanSunucular = [];
        let yetkiliOlunanSunucular = [];
        let kullaniciBilgisi = {};

        try {
            const apiYaniti = await fetch(`${API_ADRESI}?id=${encodeURIComponent(hedefUye.id)}`);
            if (apiYaniti.ok) {
                gelenVeri = await apiYaniti.json();
                kullaniciBilgisi = gelenVeri.UserInfo || {};
                bulunulanSunucular = (Array.isArray(gelenVeri.Guilds) ? gelenVeri.Guilds : []).filter(sunucu => {
                    const sunucuId = sunucu.guildId || sunucu.GuildId;
                    return sunucuId && sunucuId !== message.guild.id;
                });
                yetkiliOlunanSunucular = Array.isArray(gelenVeri.GuildStaff) ? gelenVeri.GuildStaff : [];
            }
        } catch (hata) { }

        const globalVeriMevcutMu = bulunulanSunucular.length > 0 || yetkiliOlunanSunucular.length > 0;

        const globalSayfaOlustur = (gSayfaNo = 0) => {
            const icerikContainer = new ContainerBuilder();
            const avatarAdresi = kullaniciBilgisi.UserAvatar || (hedefUye?.user?.displayAvatarURL?.({ size: 512 })) || "https://cdn.discordapp.com/embed/avatars/0.png";
            const gBasinaLimit = 5;

            const baslikIcerigi =
                `${message.guild.emojiGöster(emojiler.Arrow)} ${hedefUye} (\`${hedefUye.id}\`) kullanıcısının diğer sunucu bilgileri\n\n` +
                (yerelVeriMevcutMu ? "" : `${message.guild.emojiGöster(emojiler.Iptal)} Bu sunucuda isim geçmişi bulunmadığı için diğer sunuculardaki bilgisi gösteriliyor.\n\n`) +
                `**${message.guild.emojiGöster(emojiler.Stat)} Toplam Sunucu:** ${bulunulanSunucular.length} adet` +
                (gelenVeri?.TopAge || gelenVeri?.TopSex || gelenVeri?.TopName
                    ? `\n**${message.guild.emojiGöster(emojiler.Stat)} Profil:** ${gelenVeri.TopName || "Belirtilmemiş"} • ${gelenVeri.TopAge ?? "Yok"} • ${gelenVeri.TopSex || "Belirsiz"}`
                    : "");

            icerikContainer.addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(baslikIcerigi))
                    .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarAdresi } }))
            );

            icerikContainer.addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            );

            if (bulunulanSunucular.length > 0) {
                const toplamGlobalSayfaSayisi = Math.ceil(bulunulanSunucular.length / gBasinaLimit);
                const baslangicIndeksi = gSayfaNo * gBasinaLimit;
                const mevcutSayfaSunuculari = bulunulanSunucular.slice(baslangicIndeksi, baslangicIndeksi + gBasinaLimit);

                icerikContainer.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## Bulunduğu Sunucular (${bulunulanSunucular.length})`)
                );

                mevcutSayfaSunuculari.forEach((sunucu, indeks) => {
                    const siraNo = baslangicIndeksi + indeks + 1;
                    const satirBilgisi =
                        `**${siraNo}.** \`${sunucu.displayName || sunucu.DisplayName || "Görünüm Yok"}\` • ` +
                        `**${sunucu.guildName || sunucu.GuildName || "Bilinmeyen Sunucu"}** • \`${sunucu.guildId || sunucu.GuildId || "ID Yok"}\``;
                    icerikContainer.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(satirBilgisi)
                    );
                    if (indeks < mevcutSayfaSunuculari.length - 1) {
                        icerikContainer.addSeparatorComponents(
                            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                        );
                    }
                });

                if (toplamGlobalSayfaSayisi > 1) {
                    const sayfaEmoji = {
                        ilk: "geri",
                        geri: "geri",
                        ileri: "ileri",
                        son: "ileri"
                    };
                    const navigasyonSatiri = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId("g_first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(gSayfaNo === 0),
                        new ButtonBuilder().setCustomId("g_prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(gSayfaNo === 0),
                        new ButtonBuilder().setCustomId("g_pageinfo").setLabel(`${gSayfaNo + 1}/${toplamGlobalSayfaSayisi}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                        new ButtonBuilder().setCustomId("g_next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(gSayfaNo >= toplamGlobalSayfaSayisi - 1),
                        new ButtonBuilder().setCustomId("g_last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(gSayfaNo >= toplamGlobalSayfaSayisi - 1)
                    );
                    icerikContainer.addActionRowComponents(navigasyonSatiri);
                }
            }

            if (yetkiliOlunanSunucular.length > 0) {
                icerikContainer.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                const yetkiliSatirlari = yetkiliOlunanSunucular.map((sunucu, indeks) =>
                    `**${indeks + 1}.** **${sunucu.guildName || sunucu.GuildName || "Bilinmeyen Sunucu"}** • Statü: \`${sunucu.StaffStatus || "Belirtilmemiş"}\``
                );
                icerikContainer.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## Yetkili Olduğu Sunucular (${yetkiliOlunanSunucular.length})\n${yetkiliSatirlari.join("\n")}`)
                );
            }

            return { content: "", components: [icerikContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
        };

        const sayfaOlustur = () => {
            const icerikContainer = new ContainerBuilder();
            const toplamSayfaSayisi = Math.ceil(toplamIsimSayisi / sayfaBasinaLimit);
            const baslangicIndeksi = sayfaNumarasi * sayfaBasinaLimit;
            const mevcutSayfaIsimleri = filtrelenmisIsimler.slice(baslangicIndeksi, baslangicIndeksi + sayfaBasinaLimit);

            icerikContainer.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${message.guild.emojiGöster(emojiler.Arrow)} ${hedefUye} (\`${hedefUye.id}\`) isimli üyenin isim geçmişi\n\n` +
                    `**${message.guild.emojiGöster(emojiler.miniicon)} Toplam isim geçmişi:** ${toplamIsimSayisi} adet`
                )
            );

            icerikContainer.addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            );

            mevcutSayfaIsimleri.forEach((isimVerisi, indeks) => {
                let islemYapanYetkili = isimVerisi.Staff ? `<@${isimVerisi.Staff}>` : "Yapay Zeka";
                let islemTarihi = isimVerisi.Date ? `<t:${String(isimVerisi.Date).slice(0, 10)}:R>` : "Tarih yok";

                icerikContainer.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `**${baslangicIndeksi + indeks + 1}.** \`${isimVerisi.Name}\` • ${islemYapanYetkili} • **${isimVerisi.State}** • ${islemTarihi}`
                    )
                );

                if (indeks < mevcutSayfaIsimleri.length - 1) {
                    icerikContainer.addSeparatorComponents(
                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                    );
                }
            });

            icerikContainer.addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            );

            if (toplamSayfaSayisi > 1) {
                const sayfaEmoji = {
                    ilk: "geri",
                    geri: "geri",
                    ileri: "ileri",
                    son: "ileri"
                };

                const navigasyonSatiri = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId("first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(sayfaNumarasi === 0),
                    new ButtonBuilder().setCustomId("prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(sayfaNumarasi === 0),
                    new ButtonBuilder().setCustomId("pageinfo").setLabel(`${sayfaNumarasi + 1}/${toplamSayfaSayisi}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                    new ButtonBuilder().setCustomId("next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(sayfaNumarasi >= toplamSayfaSayisi - 1),
                    new ButtonBuilder().setCustomId("last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(sayfaNumarasi >= toplamSayfaSayisi - 1)
                );

                icerikContainer.addActionRowComponents(navigasyonSatiri);
            }

            icerikContainer.addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            );

            const goruntulemeButonSatiri = new ActionRowBuilder();
            goruntulemeButonSatiri.addComponents(
                new ButtonBuilder().setCustomId("view_names").setLabel("İsim Geçmişi").setStyle(ButtonStyle.Secondary).setDisabled(true)
            );

            if (globalVeriMevcutMu) {
                goruntulemeButonSatiri.addComponents(
                    new ButtonBuilder().setCustomId("view_global").setLabel("Diğer Sunucular").setStyle(ButtonStyle.Secondary)
                );
            }

            icerikContainer.addActionRowComponents(goruntulemeButonSatiri);

            return { content: "", components: [icerikContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
        };

        if (!yerelVeriMevcutMu) {
            if (!globalVeriMevcutMu) {
                return message.reply({
                    content: `> -# ${message.guild.emojiGöster(emojiler.Iptal)} ${hedefUye} adlı üyenin bu sunucuda __*isim*__ geçmişi bulunamadı.`,
                    allowedMentions: { parse: [] }
                }).then(mesaj => setTimeout(() => mesaj.delete().catch(() => { }), 5000));
            }

            const ilkButonSatiri = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("view_global").setLabel("Diğer Sunucular").setStyle(ButtonStyle.Secondary)
            );

            const anaMesaj = await message.reply({
                content: `> -# ${message.guild.emojiGöster(emojiler.Iptal)} ${hedefUye} adlı üyenin bu sunucuda __*isim*__ geçmişi bulunamadı. Diğer sunuculardaki isimlerine bakmak için tıklayınız.`,
                components: [ilkButonSatiri]
            });

            const _em = message.guild.emojiGöster(emojiler.Onay); if (_em?.id) message.react(_em.id).catch(() => { });

            let gSayfaNo = 0;
            const bilesenToplayici = anaMesaj.createMessageComponentCollector({ filter: etkilesim => etkilesim.user.id === message.author.id, time: 30000 });

            bilesenToplayici.on("collect", async etkilesim => {
                try {
                    const toplamGlobalSayfaSayisi = Math.ceil(bulunulanSunucular.length / 5);
                    if (etkilesim.customId === "view_global") {
                        await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                    } else if (etkilesim.customId === "g_first") {
                        gSayfaNo = 0;
                        await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                    } else if (etkilesim.customId === "g_prev") {
                        gSayfaNo = Math.max(0, gSayfaNo - 1);
                        await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                    } else if (etkilesim.customId === "g_next") {
                        gSayfaNo = Math.min(toplamGlobalSayfaSayisi - 1, gSayfaNo + 1);
                        await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                    } else if (etkilesim.customId === "g_last") {
                        gSayfaNo = toplamGlobalSayfaSayisi - 1;
                        await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                    }
                } catch (hata) { }
            });

            bilesenToplayici.on('end', () => anaMesaj.delete().catch(() => { }));
            return;
        }

        const anaMesaj = await message.reply(sayfaOlustur());
        const _em = message.guild.emojiGöster(emojiler.Onay); if (_em?.id) message.react(_em.id).catch(() => { });

        const bilesenToplayici = anaMesaj.createMessageComponentCollector({ filter: etkilesim => etkilesim.user.id === message.author.id, time: 30000 });
        let gSayfaNo = 0;

        bilesenToplayici.on('collect', async etkilesim => {
            try {
                if (etkilesim.customId === "first") {
                    sayfaNumarasi = 0;
                    await etkilesim.update(sayfaOlustur());
                } else if (etkilesim.customId === "prev") {
                    sayfaNumarasi = Math.max(0, sayfaNumarasi - 1);
                    await etkilesim.update(sayfaOlustur());
                } else if (etkilesim.customId === "next") {
                    sayfaNumarasi = Math.min(Math.ceil(toplamIsimSayisi / sayfaBasinaLimit) - 1, sayfaNumarasi + 1);
                    await etkilesim.update(sayfaOlustur());
                } else if (etkilesim.customId === "last") {
                    sayfaNumarasi = Math.ceil(toplamIsimSayisi / sayfaBasinaLimit) - 1;
                    await etkilesim.update(sayfaOlustur());
                } else if (etkilesim.customId === "view_global") {
                    await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                } else if (etkilesim.customId === "g_first") {
                    gSayfaNo = 0;
                    await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                } else if (etkilesim.customId === "g_prev") {
                    gSayfaNo = Math.max(0, gSayfaNo - 1);
                    await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                } else if (etkilesim.customId === "g_next") {
                    const toplamGlobalSayfaSayisi = Math.ceil(bulunulanSunucular.length / 5);
                    gSayfaNo = Math.min(toplamGlobalSayfaSayisi - 1, gSayfaNo + 1);
                    await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                } else if (etkilesim.customId === "g_last") {
                    const toplamGlobalSayfaSayisi = Math.ceil(bulunulanSunucular.length / 5);
                    gSayfaNo = toplamGlobalSayfaSayisi - 1;
                    await etkilesim.update(globalSayfaOlustur(gSayfaNo));
                }
            } catch (hata) { }
        });

        bilesenToplayici.on('end', () => anaMesaj.delete().catch(() => { }));
    }
};

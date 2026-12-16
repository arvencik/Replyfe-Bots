const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags, TextDisplayBuilder, ContainerBuilder, SectionBuilder, ThumbnailBuilder, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
    Isim: "kayıtlarım",
    Komut: ["kayıtlarım", "teyitlerim", "kayıtlar", "teyitler", "kayıtlarim", "teyitlerim"],
    Kullanim: "kayıtlarım <@arven/ID>",
    Aciklama: "Belirtilen üye veya komutu kullanan üyenin kayıt istatistiklerini görüntüler.",
    Kategori: "stat",
    Extend: true,

    onLoad: function (client) { },

    onRequest: async function (client, message, args) {
        // Yetki kontrolü: Komutu kullanmak için yetki gerekli
        const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator);
        const hasYetki = roller.Yetkiler && Array.isArray(roller.Yetkiler) && roller.Yetkiler.some(oku => message.member.roles.cache.has(oku));
        const hasKurucu = roller.kurucuRolleri && Array.isArray(roller.kurucuRolleri) && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku));
        const hasTeyitci = roller.teyitciRolleri && Array.isArray(roller.teyitciRolleri) && roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku));
        const hasUstYonetim = roller.üstYönetimRolleri && Array.isArray(roller.üstYönetimRolleri) && roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku));
        const hasYonetim = roller.yönetimRolleri && Array.isArray(roller.yönetimRolleri) && roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku));
        const hasAltYonetim = roller.altYönetimRolleri && Array.isArray(roller.altYönetimRolleri) && roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku));
        const isYetkili = isAdmin || hasYetki || hasKurucu || hasTeyitci || hasUstYonetim || hasYonetim || hasAltYonetim;

        // Yetkisi yoksa komutu kullanamaz
        if (!isYetkili) {
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            const iptalEmojiStr = iptalEmoji ? iptalEmoji.toString() : '';
            return message.reply({
                content: `Bu komutu kullanabilmek için herhangi bir yetkiye sahip değilsin. ${iptalEmojiStr}`,
                allowedMentions: { parse: [] }
            }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        let uye = message.mentions.members.first() || (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null) : null) || message.member;
        if (!uye) {
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            if (iptalEmoji) {
                message.react(iptalEmoji.id || iptalEmoji).catch(() => { });
            }
            return message.reply({
                content: cevaplar.üyeyok,
                allowedMentions: { parse: [] }
            }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        let userData = await Users.findOne({ _id: uye.id });

        // Kayıt ettiği kişiler (Records)
        let kayitEttigiToplam = 0;
        let kayitEttigiErkek = 0;
        let kayitEttigiKadin = 0;
        let kayitEttigiListe = [];

        let recordsArray = [];
        if (userData && userData.Records) {
            if (Array.isArray(userData.Records)) {
                recordsArray = userData.Records;
            } else if (typeof userData.Records === 'object') {
                // Object ise array'e çevir
                recordsArray = Object.values(userData.Records);
            }
        }

        if (recordsArray.length > 0) {
            kayitEttigiToplam = recordsArray.length;
            kayitEttigiErkek = recordsArray.filter(x => x && x.Gender === "Erkek").length;
            kayitEttigiKadin = recordsArray.filter(x => x && x.Gender === "Kadın").length;

            // Kayıt ettiği kişilerin listesi (son 10)
            kayitEttigiListe = recordsArray
                .filter(x => x && x.User)
                .sort((a, b) => (b.Date || 0) - (a.Date || 0))
                .slice(0, 10)
                .map((record, index) => {
                    let member = message.guild.members.cache.get(record.User);
                    let isim = record.Name || record.User || "Bilinmiyor";
                    let cinsiyet = record.Gender || "Belirtilmemiş";
                    let tarih = record.Date ? `<t:${String(record.Date).slice(0, 10)}:R>` : "Tarih yok";
                    return `\`${index + 1}.\` ${member ? member : `<@${record.User}>`} - **${isim}** (${cinsiyet}) ${tarih}`;
                });
        }

        // Kendi kayıt sayısı (Names)
        let kendiKayitSayisi = 0;
        let kendiKayitListesi = [];

        let namesArray = [];
        if (userData && userData.Names) {
            if (Array.isArray(userData.Names)) {
                namesArray = userData.Names;
            } else if (typeof userData.Names === 'object') {
                // Object ise array'e çevir
                namesArray = Object.values(userData.Names);
            }
        }

        if (namesArray.length > 0) {
            kendiKayitSayisi = namesArray.length;
            kendiKayitListesi = namesArray
                .filter(x => x)
                .sort((a, b) => (b.Date || 0) - (a.Date || 0))
                .slice(0, 10)
                .map((name, index) => {
                    let kayitEden = name.Staff ? (message.guild.members.cache.get(name.Staff) || `<@${name.Staff}>`) : "Yapay Zeka";
                    let isim = name.Name || "Bilinmiyor";
                    let durum = name.State || "Belirtilmemiş";
                    let tarih = name.Date ? `<t:${String(name.Date).slice(0, 10)}:R>` : "Tarih yok";
                    return `\`${index + 1}.\` **${isim}** - ${kayitEden} (${durum}) ${tarih}`;
                });
        }

        // Teyit sorumlusu
        let teyitSorumlusu = "";
        if (userData && userData.Registrant) {
            let sorumlu = message.guild.members.cache.get(userData.Registrant);
            teyitSorumlusu = sorumlu ? sorumlu.toString() : `<@${userData.Registrant}>`;
        }

        // Ana içerik
        let anaIcerik = `${uye} isimli üyenin kayıt istatistikleri aşağıda belirtilmiştir.\n\n`;

        // Kayıt Ettiği Bilgiler - Sadece yetkili kullanıcılar görebilir
        if (isYetkili) {
            anaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Kayıt Ettiği Bilgiler**\n`;
            anaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Toplam Kayıt: **${kayitEttigiToplam}**\n`;
            anaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Erkek Kayıt: **${kayitEttigiErkek}**\n`;
            anaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Kadın Kayıt: **${kayitEttigiKadin}**\n\n`;

            // Son Kayıt Ettiği Kişiler - Sadece yetkili kullanıcılar görebilir
            if (kayitEttigiListe.length > 0) {
                anaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Son Kayıt Ettiği Kişiler (Son ${Math.min(10, kayitEttigiToplam)})**\n`;
                anaIcerik += kayitEttigiListe.join("\n");
                anaIcerik += `\n\n`;
            } else {
                anaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Son Kayıt Ettiği Kişiler**\n`;
                anaIcerik += `Henüz kimseyi kayıt etmemiş.\n\n`;
            }
        }

        // Kendi Kayıt Bilgileri
        anaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Kendi Kayıt Bilgileri**\n`;
        anaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Toplam Kayıt Sayısı: **${kendiKayitSayisi}**\n`;
        if (teyitSorumlusu) {
            anaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Teyit Sorumlusu: ${teyitSorumlusu}\n`;
        }
        anaIcerik += `\n`;

        // Kendi Kayıt Geçmişi
        if (kendiKayitListesi.length > 0) {
            anaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Kendi Kayıt Geçmişi (Son ${Math.min(10, kendiKayitSayisi)})**\n`;
            anaIcerik += kendiKayitListesi.join("\n");
        } else {
            anaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Kendi Kayıt Geçmişi**\n`;
            anaIcerik += `Henüz kayıt bilgisi bulunamadı.`;
        }

        // Sayfalama için butonlar
        let buttonGeri = new ButtonBuilder()
            .setCustomId('geri_kayit')
            .setLabel('◀ Geri')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(true);

        let buttonIleri = new ButtonBuilder()
            .setCustomId('ileri_kayit')
            .setLabel('İleri ▶')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(kayitEttigiToplam <= 20);

        let buttonKapat = new ButtonBuilder()
            .setCustomId('kapat_kayit')
            .setLabel('❌')
            .setStyle(ButtonStyle.Secondary);

        let currentPage = 1;
        let pageSize = 10;
        let totalPages = Math.ceil(recordsArray.filter(x => x && x.User).length / pageSize);

        const kayitSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(anaIcerik)
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: {
                        url: uye.user.avatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                    }
                })
            );

        const kayitContainer = new ContainerBuilder()
            .addSectionComponents(kayitSection);

        // Sayfalama sadece yetkili kullanıcılar için (kayıt ettiği kişiler listesi)
        if (totalPages > 1 && isYetkili) {
            const row = new ActionRowBuilder().addComponents([buttonGeri, buttonKapat, buttonIleri]);
            kayitContainer.addActionRowComponents(row);
        } else {
            const row = new ActionRowBuilder().addComponents([buttonKapat]);
            kayitContainer.addActionRowComponents(row);
        }

        let msg;
        try {
            msg = await message.reply({
                components: [kayitContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });

            // Başarılı durumda Onay emojisi tepki olarak ekle
            const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
            if (onayEmoji) {
                message.react(onayEmoji.id || onayEmoji).catch(() => { });
            }
        } catch (err) {
            // Hata durumunda İptal emojisi tepki olarak ekle
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            if (iptalEmoji) {
                message.react(iptalEmoji.id || iptalEmoji).catch(() => { });
            }
            return message.channel.send({
                components: [
                    new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`Kayıt istatistikleri yüklenirken bir hata oluştu.`)
                        )
                ],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        if (totalPages > 1 && isYetkili) {
            const filter = (i) => i.user.id === message.member.id;
            const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

            collector.on("collect", async (i) => {
                await i.deferUpdate().catch(() => { });

                if (i.customId === "ileri_kayit") {
                    if (currentPage < totalPages) {
                        currentPage++;
                    }
                } else if (i.customId === "geri_kayit") {
                    if (currentPage > 1) {
                        currentPage--;
                    }
                } else if (i.customId === "kapat_kayit") {
                    collector.stop();
                    msg.delete().catch(() => { });
                    message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => { });
                    return;
                }

                // Sayfa içeriğini güncelle
                let startIndex = (currentPage - 1) * pageSize;
                let endIndex = startIndex + pageSize;
                let sayfaListesi = recordsArray
                    .filter(x => x && x.User)
                    .sort((a, b) => (b.Date || 0) - (a.Date || 0))
                    .slice(startIndex, endIndex)
                    .map((record, index) => {
                        let member = message.guild.members.cache.get(record.User);
                        let isim = record.Name || record.User || "Bilinmiyor";
                        let cinsiyet = record.Gender || "Belirtilmemiş";
                        let tarih = record.Date ? `<t:${String(record.Date).slice(0, 10)}:R>` : "Tarih yok";
                        return `\`${startIndex + index + 1}.\` ${member ? member : `<@${record.User}>`} - **${isim}** (${cinsiyet}) ${tarih}`;
                    });

                let sayfaIcerik = `${uye} isimli üyenin kayıt istatistikleri aşağıda belirtilmiştir.\n\n`;
                sayfaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Kayıt Ettiği Bilgiler**\n`;
                sayfaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Toplam Kayıt: **${kayitEttigiToplam}**\n`;
                sayfaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Erkek Kayıt: **${kayitEttigiErkek}**\n`;
                sayfaIcerik += `${message.guild.emojiGöster(emojiler.AsagiList)} Kadın Kayıt: **${kayitEttigiKadin}**\n\n`;
                sayfaIcerik += `**${message.guild.emojiGöster(emojiler.Stat)} Kayıt Ettiği Kişiler (Sayfa ${currentPage}/${totalPages})**\n`;
                sayfaIcerik += sayfaListesi.join("\n");

                buttonGeri.setDisabled(currentPage === 1);
                buttonIleri.setDisabled(currentPage === totalPages);

                const sayfaSection = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(sayfaIcerik)
                    )
                    .setThumbnailAccessory(
                        new ThumbnailBuilder({
                            media: {
                                url: uye.user.avatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                            }
                        })
                    );

                const sayfaContainer = new ContainerBuilder()
                    .addSectionComponents(sayfaSection)
                    .addActionRowComponents(
                        new ActionRowBuilder().addComponents([buttonGeri, buttonKapat, buttonIleri])
                    );

                msg.edit({
                    components: [sayfaContainer],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });

                collector.resetTimer();
            });

            collector.on("end", () => {
                msg.delete().catch(() => { });
            });
        } else {
            // Tek sayfa ise sadece kapat butonu
            const filter = (i) => i.user.id === message.member.id;
            const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

            collector.on("collect", async (i) => {
                if (i.customId === "kapat_kayit") {
                    await i.deferUpdate().catch(() => { });
                    collector.stop();
                    msg.delete().catch(() => { });
                    message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => { });
                }
            });

            collector.on("end", () => {
                msg.delete().catch(() => { });
            });
        }
    }
};


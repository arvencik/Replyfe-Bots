const { Client, Message, PermissionFlagsBits, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Genders = require('../../../../Global/Settings/Genders.json');

// İsim → cinsiyet haritası (hızlı erişim için)
let genderMap = null;
function getGenderMap() {
    if (genderMap) return genderMap;
    genderMap = new Map();
    for (const entry of Genders.Names) {
        genderMap.set(entry.name.toLowerCase().replace(/İ/g, 'i').replace(/I/g, 'ı'), entry.sex);
    }
    return genderMap;
}

/**
 * Mevcut nickname'den tag/tagsız prefix'ini çıkarıp temiz ismi döndürür
 * ör: "⌐ Ahmet | 18" → "Ahmet | 18"
 * ör: "Ahmet | 18" → "Ahmet | 18"
 */
function extractCleanName(member) {
    let rawName = member.nickname || member.user.displayName || member.user.username;

    // Mevcut tag veya tagsız prefix'ini çıkar
    if (ayarlar.tag && rawName.startsWith(ayarlar.tag)) {
        rawName = rawName.slice(ayarlar.tag.length).trim();
    } else if (ayarlar.tagsiz && rawName.startsWith(ayarlar.tagsiz)) {
        rawName = rawName.slice(ayarlar.tagsiz.length).trim();
    }

    return rawName.trim();
}

/**
 * Kullanıcının display name veya username'inden ilk ismi çıkarır
 * ve Genders.json'dan cinsiyetini belirler
 * cleanName: prefix'siz tam isim (ör: "Ahmet | 18")
 */
function detectGender(member) {
    const map = getGenderMap();

    const cleanName = extractCleanName(member);

    // İsimden sadece harf olan kelimeleri çıkar (cinsiyet tespiti için)
    const onlyLetters = cleanName
        .replace(/[^a-zA-ZçÇğĞıİöÖşŞüÜâÂîÎûÛ\s]/g, ' ')
        .trim();

    // Boşluklardan böl ve her kelimeyi kontrol et
    const words = onlyLetters.split(/\s+/).filter(w => w.length >= 2);

    for (const word of words) {
        const normalized = word.toLowerCase()
            .replace(/İ/g, 'i')
            .replace(/I/g, 'ı');

        // Baş harfi büyük hali de dene
        const capitalized = normalized.charAt(0).toUpperCase() + normalized.slice(1);

        const sex = map.get(normalized) || map.get(capitalized.toLowerCase());
        if (sex) {
            return { detectedName: capitalized, cleanName, sex }; // cleanName = tam isim, detectedName = eşleşen isim
        }
    }

    return null; // Cinsiyet belirlenemedi
}

module.exports = {
    Isim: "toplu-kayit",
    Komut: ["toplu-kayit", "toplukayit", "isimkayit", "isim-kayit", "bulk-register"],
    Kullanim: "toplu-kayit",
    Aciklama: "Tüm kayıtsız üyelerin isimlerini Genders.json'a göre kontrol edip otomatik kayıt eder.",
    Kategori: "Yönetim",
    Extend: true,

    onLoad: function (client) { },

    /**
     * @param {Client} client 
     * @param {Message} message 
     * @param {Array<String>} args 
     */
    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator))
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için yönetici yetkisine sahip olmalısınız!` });

        // Kayıtsız üyeleri bul
        let kayitsizUyeler = message.guild.members.cache.filter(m =>
            !m.user.bot &&
            !m.permissions.has(PermissionFlagsBits.Administrator) &&
            roller.kayıtsızRolleri.some(r => m.roles.cache.has(r)) &&
            !roller.erkekRolleri.some(r => m.roles.cache.has(r)) &&
            !roller.kadınRolleri.some(r => m.roles.cache.has(r)) &&
            !(roller.underworldRolü && m.roles.cache.has(roller.underworldRolü)) &&
            !(roller.jailRolü && m.roles.cache.has(roller.jailRolü))
        );

        if (kayitsizUyeler.size === 0)
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Sunucuda kayıtsız üye bulunmuyor!` });

        let basarili = 0;
        let basarisiz = 0;
        let islemde = 0;
        let toplam = kayitsizUyeler.size;
        let basariliErkek = 0;
        let basariliKadin = 0;
        let basariliKayitlar = [];
        let basarisizKayitlar = [];

        // İlk durum mesajı
        const initialContent = `## ${message.guild.emojiGöster(emojiler.Arrow) || "▶"} Toplu İsim Kayıt Sistemi

${message.guild.emojiGöster(emojiler.Ayi) || ""} **${message.guild.name}** sunucusunda isim bazlı toplu kayıt başlatıldı!

${appEmoji("Chart") || "📊"} **Durum Bilgisi**
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Toplam Kayıtsız Üye: \`${toplam}\`
${message.guild.emojiGöster(emojiler.miniicon) || "•"} İşlem Yapılan: \`0\`
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Başarılı: \`0\`
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Başarısız: \`0\`

${appEmoji("loading") || "⏳"} **İşlem devam ediyor, lütfen bekleyiniz...**

*${message.member.user.username} tarafından başlatıldı.*`;

        const initialSection = new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(initialContent))
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 }) }
                })
            );

        const initialContainer = new ContainerBuilder().addSectionComponents(initialSection);

        let kontrolMesaj = await message.reply({
            components: [initialContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        // 5 saniyede bir güncelleme
        let interval = setInterval(() => {
            const updateContent = `## ${message.guild.emojiGöster(emojiler.Arrow) || "▶"} Toplu İsim Kayıt Sistemi

${appEmoji("Chart") || "📊"} **Durum Bilgisi**
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Toplam Kayıtsız Üye: \`${toplam}\`
${message.guild.emojiGöster(emojiler.miniicon) || "•"} İşlem Yapılan: \`${islemde}\`
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Başarılı: \`${basarili}\` (${appEmoji("erkek") || "👨"} ${basariliErkek} / ${appEmoji("kadin") || "👩"} ${basariliKadin})
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Başarısız: \`${basarisiz}\`

${message.guild.emojiGöster(emojiler.Onay) || "✅"} **Son Başarılı İşlemler**
${basariliKayitlar.slice(-3).join('\n') || "Henüz başarılı işlem yok..."}

${message.guild.emojiGöster(emojiler.Iptal) || "❌"} **Son Başarısız İşlemler**
${basarisizKayitlar.slice(-3).join('\n') || "Henüz başarısız işlem yok..."}

${appEmoji("loading") || "⏳"} **İşlem devam ediyor...** (\`${islemde}/${toplam}\`)

*${message.member.user.username} tarafından başlatıldı.*`;

            const updateSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(updateContent))
                .setThumbnailAccessory(
                    new ThumbnailBuilder({
                        media: { url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 }) }
                    })
                );

            const updateContainer = new ContainerBuilder().addSectionComponents(updateSection);

            kontrolMesaj.edit({
                components: [updateContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(() => { });
        }, 5000);

        // İşlemleri gerçekleştir
        for (let member of kayitsizUyeler.values()) {
            islemde++;
            try {
                // İsimden cinsiyet belirle
                const result = detectGender(member);

                if (!result) {
                    basarisiz++;
                    basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal) || "❌"} ${member} - İsim eşleşmedi`);
                    continue;
                }

                const { detectedName, cleanName, sex } = result;
                const gender = sex === "E" ? "Erkek" : "Kadın";

                // Rolleri belirle
                let rolver = gender === "Erkek" ? roller.erkekRolleri : roller.kadınRolleri;
                let rol = rolver.map(x => member.guild.roles.cache.get(x)).join(",");

                // Rolleri ver (recordSetRoles managed + vip + tag rollerini korur)
                await member.recordSetRoles(rolver);

                // Tam ismi koru (ör: "Ahmet | 18" aynen kalır)
                let setName = cleanName;

                // Nickname oluştur - tag/tagsız sistemi uygula
                let finalNickname = setName;
                try {
                    if (ayarlar.guildtag) {
                        try {
                            const memberData = await client.rest.get(`/guilds/${member.guild.id}/members/${member.id}`);
                            const primaryGuildData = memberData?.user?.primary_guild || {};
                            const primaryGuildId = primaryGuildData.identity_guild_id || null;
                            const identityEnabled = primaryGuildData.identity_enabled ?? null;
                            const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);

                            if (hasPrimaryGuild) {
                                finalNickname = `${ayarlar.tag} ${setName}`;
                            } else if (ayarlar.type) {
                                if (member.user.username.includes(ayarlar.tag)) {
                                    finalNickname = `${ayarlar.tag} ${setName}`;
                                } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                                    finalNickname = `${ayarlar.tagsiz} ${setName}`;
                                }
                            } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                                finalNickname = `${ayarlar.tagsiz} ${setName}`;
                            }
                        } catch (err) {
                            // guildtag API hatası - fallback
                            if (ayarlar.type) {
                                if (member.user.username.includes(ayarlar.tag)) {
                                    finalNickname = `${ayarlar.tag} ${setName}`;
                                } else if (ayarlar.tagsiz) {
                                    finalNickname = `${ayarlar.tagsiz} ${setName}`;
                                }
                            } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                                finalNickname = `${ayarlar.tagsiz} ${setName}`;
                            }
                        }
                    } else {
                        if (ayarlar.type) {
                            if (member.user.username.includes(ayarlar.tag)) {
                                finalNickname = `${ayarlar.tag} ${setName}`;
                            } else if (ayarlar.tagsiz) {
                                finalNickname = `${ayarlar.tagsiz} ${setName}`;
                            }
                        } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                            finalNickname = `${ayarlar.tagsiz} ${setName}`;
                        }
                    }

                    if (member.manageable) {
                        await member.setNickname(finalNickname);
                    }
                } catch (err) {
                    console.error(`[TOPLU-KAYIT] Nickname değiştirilemedi (${member.id}):`, err.message);
                }

                // Database'e kaydet
                await Users.updateOne({ _id: member.id },
                    {
                        $set: { "Name": setName, "Gender": gender, "Registrant": "toplu-isim-kayit" },
                        $push: { "Names": { Staff: message.member.id, Name: setName, State: rol, Date: Date.now() } }
                    },
                    { upsert: true }
                );

                if (gender === "Erkek") {
                    basariliErkek++;
                } else {
                    basariliKadin++;
                }
                basarili++;
                basariliKayitlar.push(`${message.guild.emojiGöster(emojiler.Onay) || "✅"} ${member} → **${cleanName}** (${gender})`);

            } catch (err) {
                basarisiz++;
                basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal) || "❌"} ${member} - Hata: ${err.message?.slice(0, 30) || "Bilinmeyen"}`);
                console.error(`[TOPLU-KAYIT] Hata (${member.id}):`, err);
            }

            // Rate limit koruması
            await new Promise(r => setTimeout(r, 300));
        }

        clearInterval(interval);

        // Son durum raporu
        const finalContent = `## ${message.guild.emojiGöster(emojiler.Onay) || "✅"} Toplu İsim Kayıt Tamamlandı!

${appEmoji("Chart") || "📊"} **Sonuç Raporu**
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Toplam İşlenen: \`${islemde}\`
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Başarılı Kayıt: \`${basarili}\`
  └ ${appEmoji("erkek") || "👨"} Erkek: \`${basariliErkek}\` | ${appEmoji("kadin") || "👩"} Kadın: \`${basariliKadin}\`
${message.guild.emojiGöster(emojiler.miniicon) || "•"} Başarısız: \`${basarisiz}\` (isim eşleşmedi / hata)

${basarili > 0 ? `${message.guild.emojiGöster(emojiler.Onay) || "✅"} **Son Başarılı Kayıtlar**\n${basariliKayitlar.slice(-5).join('\n')}` : ""}

${basarisiz > 0 ? `${message.guild.emojiGöster(emojiler.Iptal) || "❌"} **Son Başarısız İşlemler**\n${basarisizKayitlar.slice(-5).join('\n')}` : ""}

*${message.member.user.username} tarafından tamamlandı.*`;

        const finalSection = new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(finalContent))
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 }) }
                })
            );

        const finalContainer = new ContainerBuilder().addSectionComponents(finalSection);

        kontrolMesaj.edit({
            components: [finalContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        }).catch(() => { });

        // Kayıt Log
        let kayıtLog = message.guild.kanalBul("kayıt-log");
        if (kayıtLog) {
            kayıtLog.send({
                embeds: [new genEmbed().setDescription(
                    `${message.member} tarafından **Toplu İsim Kayıt** komutu kullanıldı.\n\n` +
                    `${appEmoji("Chart") || "📊"} **${basarili}** üye başarıyla kayıt edildi (${appEmoji("erkek") || "👨"} ${basariliErkek} Erkek / ${appEmoji("kadin") || "👩"} ${basariliKadin} Kadın)\n` +
                    `${appEmoji("wortex_Iptal") || "❌"} **${basarisiz}** üye kayıt edilemedi (isim eşleşmedi veya hata).`
                )]
            });
        }
    }
};

const { Client, Message, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const fetch = globalThis.fetch || require("undici").fetch;

module.exports = {
    Isim: "sorgula",
    Komut: ["sorgula", "sorgu"],
    Kullanim: "sorgula <@arven/ID>",
    Aciklama: "Belirtilen kullanıcının global API üzerindeki bilgilerini gösterir.",
    Kategori: "teyit",
    Extend: true,

    /**
     * @param {Client} client 
     */
    onLoad: function (client) { },

    /**
     * @param {Client} client 
     * @param {Message} message 
     * @param {Array<String>} args 
     */
    onRequest: async function (client, message, args) {
        const API_ENDPOINT = 'https://api2.wortex.xyz/api/user';

        // Yetki kontrolü (isimler komutundakiyle aynı mantık)
        if (
            !roller.teyitciRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.yönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.altYönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
            !roller.üstYönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
            !message.member.permissions.has(PermissionFlagsBits.Administrator)
        ) {
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        if (!args[0]) {
            return message.reply({ content: 'Kullanım: .sorgula <@arven/ID>', allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }

        // Argümandan Discord ID çıkar
        const raw = args[0];
        const idMatch = raw.match(/^<@!?(\d+)>$/);
        const userId = idMatch ? idMatch[1] : raw;

        try {
            const response = await fetch(`${API_ENDPOINT}?id=${encodeURIComponent(userId)}`);
            if (response.status === 404) {
                return message.reply({ content: 'Bu kullanıcı global veritabanında bulunamadı.', allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 7000));
            }
            if (!response.ok) {
                throw new Error(`HTTP hata kodu: ${response.status}`);
            }

            const data = await response.json();

            if (!isValidUserData(data)) {
                console.error('Eksik veya hatalı veri yapısı:', Object.keys(data || {}));
                throw new Error('API yanıtı beklenen alanları içermiyor.');
            }

            const userInfo = data.UserInfo || {};
            const displayNames = Array.isArray(data.displayNames) ? data.displayNames : [];
            // Bulunduğu sunucular: Komutun kullanıldığı sunucuyu listeleme
            const guilds = (Array.isArray(data.Guilds) ? data.Guilds : []).filter(g => {
                const gid = g.guildId || g.GuildId;
                return gid && gid !== message.guild.id;
            });
            const guildStaff = Array.isArray(data.GuildStaff) ? data.GuildStaff : [];
            const whereNow = data.WhereNow || null;
            const lastSeen = data.LastSeen || {};
            const lastMsgCount = Array.isArray(lastSeen.Message) ? lastSeen.Message.length : 0;
            const lastVoiceCount = Array.isArray(lastSeen.Voice) ? lastSeen.Voice.length : 0;

            let page = 0;
            const perPage = 5;

            const createPage = () => {
                const container = new ContainerBuilder();
                const avatarUrl = userInfo.UserAvatar || `https://cdn.discordapp.com/embed/avatars/0.png`;

                // Başlık + profil (avatar sağda)
                const headerContent =
                    `${message.guild.emojiGöster(emojiler.Arrow)} <@${userId}> (\`${userId}\`) kullanıcısının global bilgileri\n\n` +
                    `**${message.guild.emojiGöster(emojiler.Stat)} Toplam Sunucu:** ${guilds.length} adet` +
                    (data.TopAge || data.TopSex || data.TopName
                        ? `\n**${message.guild.emojiGöster(emojiler.Stat)} Profil:** ${data.TopName || "Belirtilmemiş"} • ${data.TopAge || "Yok"} • ${data.TopSex || "Belirsiz"}`
                        : "");

                container.addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerContent))
                        .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarUrl } }))
                );

                container.addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );

                // Sunucular bölümü (sayfalı + separatorlü, isimler tasarımı gibi)
                if (guilds.length > 0) {
                    const totalPages = Math.ceil(guilds.length / perPage);
                    const start = page * perPage;
                    const currentGuilds = guilds.slice(start, start + perPage);

                    container.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## Bulunduğu Sunucular (${guilds.length})`)
                    );

                    currentGuilds.forEach((g, index) => {
                        const globalIndex = start + index + 1;
                        const line =
                            `**${globalIndex}.** \`${g.displayName || g.DisplayName || "Görünüm Yok"}\` • ` +
                            `**${g.guildName || g.GuildName || "Bilinmeyen Sunucu"}** • \`${g.guildId || g.GuildId || "ID Yok"}\``;

                        container.addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(line)
                        );

                        if (index < currentGuilds.length - 1) {
                            container.addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            );
                        }
                    });

                    if (totalPages > 1) {
                        const sayfaEmoji = {
                            ilk: "geri",
                            geri: "geri",
                            ileri: "ileri",
                            son: "ileri"
                        };

                        const row = new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId("first")
                                .setEmoji(sayfaEmoji.ilk)
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(page === 0),
                            new ButtonBuilder()
                                .setCustomId("prev")
                                .setEmoji(sayfaEmoji.geri)
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(page === 0),
                            new ButtonBuilder()
                                .setCustomId("pageinfo")
                                .setLabel(`${page + 1}/${totalPages}`)
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(true),
                            new ButtonBuilder()
                                .setCustomId("next")
                                .setEmoji(sayfaEmoji.ileri)
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(page >= totalPages - 1),
                            new ButtonBuilder()
                                .setCustomId("last")
                                .setEmoji(sayfaEmoji.son)
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(page >= totalPages - 1)
                        );

                        container.addActionRowComponents(row);
                    }
                }

                // Staff olduğu sunucular bölümü (varsa) - isteğe bağlı, daha sade tutuldu
                if (guildStaff.length > 0) {
                    container.addSeparatorComponents(
                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                    );

                    const staffLines = guildStaff.map((s, i) =>
                        `**${i + 1}.** **${s.guildName || s.GuildName || "Bilinmeyen Sunucu"}** • Statü: \`${s.StaffStatus || "Belirtilmemiş"}\``
                    );

                    container.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## Yetkili Olduğu Sunucular (${guildStaff.length})\n${staffLines.join("\n")}`)
                    );
                }

                return {
                    content: "",
                    components: [container],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                };
            };

            const msg = await message.reply(createPage());

            // 30 saniye sonra mesajı sil
            setTimeout(() => {
                msg.delete().catch(() => { });
            }, 30_000);

            if (guilds.length > perPage) {
                const filter = i => i.user.id === message.author.id;
                const collector = msg.createMessageComponentCollector({ filter, time: 30000 });

                collector.on('collect', async i => {
                    try {
                        const totalPages = Math.ceil(guilds.length / perPage);
                        if (i.customId === "first") page = 0;
                        else if (i.customId === "prev") page = Math.max(0, page - 1);
                        else if (i.customId === "next") page = Math.min(totalPages - 1, page + 1);
                        else if (i.customId === "last") page = totalPages - 1;

                        await i.update(createPage());
                    } catch (err) {
                        console.error("Sayfa değiştirme hatası (sorgula/guilds):", err);
                    }
                });
            }

        } catch (error) {
            console.error('API isteği sırasında bir hata oluştu:', error);
            await message.reply({ content: 'Kullanıcının global bilgileri alınırken bir hata oluştu.', allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 7000));
        }
    }
};

function isValidUserData(data) {
    return data && data.UserInfo && typeof data.UserInfo.UserAvatar === "string";
}

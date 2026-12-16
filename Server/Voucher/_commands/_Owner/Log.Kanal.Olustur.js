const { PermissionFlagsBits, ChannelType, EmbedBuilder } = require("discord.js");

// Tüm log kanallarının tam listesi ve grupları
const LOG_GROUPS = [
    {
        category: "📋 mod-log",
        channels: [
            "ban-log",
            "forceban-log",
            "jail-log",
            "mute-log",
            "sesmute-log",
            "underworld-log",
            "bkes-log",
            "uyarı-log",
        ],
    },
    {
        category: "📋 kayıt-log",
        channels: [
            "kayıt-log",
            "kayıtsız-log",
            "isim-log",
            "taglı-log",
        ],
    },
    {
        category: "📋 yetkili-log",
        channels: [
            "terfi-log",
            "yetki-ver-log",
            "yetki-çek-log",
            "yetki-bırakan",
            "yetki-atladın",
            "oryantasyon-log",
            "görev-log",
            "görev-bilgi",
            "görev-tamamlayan",
        ],
    },
    {
        category: "📋 rol-log",
        channels: [
            "rol-ver-log",
            "rol-al-log",
        ],
    },
    {
        category: "📋 ses-log",
        channels: [
            "ses-log",
            "taşı-log",
            "streamer-log",
        ],
    },
    {
        category: "📋 sistem-log",
        channels: [
            "guard-log",
            "mesaj-log",
            "safe-command-log",
            "guild-log",
            "magaza-log",
            "ceza-puan",
            "profil-log",
            "tag-log",
        ],
    },
];

module.exports = {
    Isim: "logkanallar",
    Komut: ["log-kanallar", "logkanaloluştur", "loglarkur"],
    Kullanim: "logkanallar",
    Aciklama: "Eksik olan tüm log kanallarını otomatik oluşturur.",
    Kategori: "kurucu",
    Extend: true,

    onLoad: function (client) {},

    onRequest: async function (client, message, args) {
        if (
            !roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)) &&
            !message.member.permissions.has(PermissionFlagsBits.Administrator)
        ) {
            return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }

        if (!message.guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels)) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Botun \`Kanalları Yönet\` yetkisi yok!`, allowedMentions: { parse: [] } });
        }

        const statusMsg = await message.reply({ content: `${message.guild.emojiGöster(emojiler.miniicon) || "⏳"} Log kanalları kontrol ediliyor...`, allowedMentions: { parse: [] } });

        const created = [];
        const existing = [];
        const failed = [];

        // Botun en yüksek rolü
        const botMember = message.guild.members.me;

        for (const group of LOG_GROUPS) {
            // Kategoriyi bul veya oluştur
            let categoryChannel = message.guild.channels.cache.find(
                c => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === group.category.toLowerCase()
            );

            if (!categoryChannel) {
                try {
                    categoryChannel = await message.guild.channels.create({
                        name: group.category,
                        type: ChannelType.GuildCategory,
                        permissionOverwrites: [
                            {
                                id: message.guild.id,
                                deny: [PermissionFlagsBits.SendMessages],
                                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
                            },
                            {
                                id: botMember.id,
                                allow: [
                                    PermissionFlagsBits.ViewChannel,
                                    PermissionFlagsBits.SendMessages,
                                    PermissionFlagsBits.EmbedLinks,
                                    PermissionFlagsBits.AttachFiles,
                                    PermissionFlagsBits.ReadMessageHistory,
                                ],
                            },
                        ],
                    });
                } catch (err) {
                    // Kategori oluşturulamazsa tüm kanalları failed'a ekle
                    group.channels.forEach(ch => failed.push(`${ch} (kategori hatası)`));
                    continue;
                }
            }

            for (const channelName of group.channels) {
                // Kanal zaten var mı?
                const exists = message.guild.kanalBul(channelName);
                if (exists) {
                    existing.push(channelName);
                    continue;
                }

                try {
                    await message.guild.channels.create({
                        name: channelName,
                        type: ChannelType.GuildText,
                        parent: categoryChannel.id,
                        permissionOverwrites: [
                            {
                                id: message.guild.id,
                                deny: [PermissionFlagsBits.SendMessages],
                                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
                            },
                            {
                                id: botMember.id,
                                allow: [
                                    PermissionFlagsBits.ViewChannel,
                                    PermissionFlagsBits.SendMessages,
                                    PermissionFlagsBits.EmbedLinks,
                                    PermissionFlagsBits.AttachFiles,
                                    PermissionFlagsBits.ReadMessageHistory,
                                ],
                            },
                        ],
                    });
                    created.push(channelName);
                    // Rate limit'e takılmamak için kısa bekleme
                    await new Promise(r => setTimeout(r, 350));
                } catch (err) {
                    failed.push(channelName);
                }
            }
        }

        const embed = new EmbedBuilder()
            .setTitle(`${message.guild.emojiGöster(emojiler.Onay) || "✅"} Log Kanalları Kurulumu`)
            .setColor(failed.length > 0 ? "#FFA500" : "#57F287")
            .setTimestamp();

        if (created.length > 0) {
            embed.addFields({
                name: `✅ Oluşturulan (${created.length})`,
                value: created.map(c => `\`${c}\``).join(", ").slice(0, 1024),
                inline: false,
            });
        }

        if (existing.length > 0) {
            embed.addFields({
                name: `📌 Zaten Mevcut (${existing.length})`,
                value: existing.map(c => `\`${c}\``).join(", ").slice(0, 1024),
                inline: false,
            });
        }

        if (failed.length > 0) {
            embed.addFields({
                name: `❌ Oluşturulamayan (${failed.length})`,
                value: failed.map(c => `\`${c}\``).join(", ").slice(0, 1024),
                inline: false,
            });
        }

        if (created.length === 0 && failed.length === 0) {
            embed.setDescription("Tüm log kanalları zaten mevcut, hiçbir şey oluşturulmadı.");
        } else {
            embed.setDescription(
                `**${created.length}** kanal oluşturuldu, **${existing.length}** zaten vardı${failed.length > 0 ? `, **${failed.length}** başarısız` : ""}.`
            );
        }

        await statusMsg.edit({ content: null, embeds: [embed], allowedMentions: { parse: [] } });
    },
};

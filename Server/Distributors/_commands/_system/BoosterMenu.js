const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits, ChannelType, MessageFlags } = require("discord.js");
const { genEmbed } = require('../../../../Global/Init/Embed');

module.exports = {
    Isim: "bmenu",
    Komut: ["boostermenu", "zenginmenu"],
    Kullanim: "bmenu",
    Aciklama: "Booster isim değiştirme menüsünü attığınız kanala gönderir.",
    Kategori: "-",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {
        client.on('interactionCreate', async (interaction) => {
            if (interaction.customId === "isim_select" && interaction.values[0] === "isim_degistir") {
                const row = new ActionRowBuilder()
                    .addComponents(
                        new StringSelectMenuBuilder()
                            .setCustomId('isim_select')
                            .setPlaceholder('İsim değiştirmek için tıkla!')
                            .addOptions([
                                {
                                    label: 'İsim Değiştir',
                                    description: 'Yeni bir isim belirle',
                                    value: 'isim_degistir',
                                    emoji: "booster"
                                }
                            ])
                    );

                await interaction.update({ components: [row] });

                // Booster kontrolü
                if (!interaction.member.roles.cache.has(roller.boosterRolü)) {
                    return interaction.followUp({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsim değiştirmek için **Booster** rolüne sahip olmalısın!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Bot yetkisi kontrolü
                if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageNicknames)) {
                    return interaction.followUp({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsimleri değiştirmek için yetkim bulunmuyor!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Kullanıcı yetki kontrolü
                if (!interaction.member.manageable) {
                    return interaction.followUp({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} Yetkili olduğun için ismini değiştiremiyorum!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                const modal = new ModalBuilder()
                    .setCustomId('isimModal')
                    .setTitle('İsim Değiştirme Menüsü');

                const isimInput = new TextInputBuilder()
                    .setCustomId('isimInput')
                    .setLabel('Yeni İsminizi Girin')
                    .setStyle(TextInputStyle.Short)
                    .setMinLength(3)
                    .setMaxLength(32)
                    .setPlaceholder('Arven')
                    .setRequired(true);

                const firstActionRow = new ActionRowBuilder().addComponents(isimInput);
                modal.addComponents(firstActionRow);
                await interaction.showModal(modal);
            }

            if (interaction.customId === 'isimModal') {
                // Booster kontrolü
                if (!interaction.member.roles.cache.has(roller.boosterRolü)) {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsim değiştirmek için **Booster** rolüne sahip olmalısın!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Bot yetkisi kontrolü
                if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageNicknames)) {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsimleri değiştirmek için yetkim bulunmuyor!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Kullanıcı yetki kontrolü
                if (!interaction.member.manageable) {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} Yetkili olduğun için ismini değiştiremiyorum!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                let isim = interaction.fields.getTextInputValue('isimInput');
                if (isim.length > 0) isim = isim.charAt(0).toUpperCase() + isim.slice(1);

                // İsim uzunluğu kontrolü
                if (isim.length < 3) {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsminiz en az 3 karakter olmalıdır!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                if (isim.length > 32) {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsminiz en fazla 32 karakter olabilir!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Yasaklı karakterler kontrolü
                if (isim.match(/[^a-zA-ZğüşıöçĞÜŞİÖÇ0-9 ]/)) {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsminizde yasaklı karakterler bulunmaktadır!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                let yazilacakIsim;
                let tagPrefix = "";

                // Type açıkken tag kontrolü yap
                if (ayarlar.type) {
                    // Tag ayarlı değilse direkt tagsız ekle
                    if (!ayarlar.tag) {
                        if (ayarlar.tagsiz) {
                            tagPrefix = ayarlar.tagsiz;
                        }
                    } else {
                        // Username'de tag var mı veya tag rolü var mı kontrol et
                        const hasTagInUsername = interaction.member.user.username.includes(ayarlar.tag);
                        const hasTagRole = roller.tagRolü && interaction.member.roles.cache.has(roller.tagRolü);

                        // Guildtag açıksa primary guild kontrolü de yap
                        let hasPrimaryGuild = false;
                        if (ayarlar.guildtag) {
                            try {
                                const memberData = await client.rest.get(`/guilds/${interaction.guild.id}/members/${interaction.member.id}`);
                                const primaryGuildData = memberData?.user?.primary_guild || {};
                                const primaryGuildId = primaryGuildData.identity_guild_id || null;
                                const identityEnabled = primaryGuildData.identity_enabled ?? null;
                                hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                            } catch (err) {
                                // Hata olursa devam et
                            }
                        }

                        if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
                            // Tag varsa taglı ekle
                            tagPrefix = ayarlar.tag;
                        } else {
                            // Tag yoksa tagsız ekle (Tagsızsistem açık olmasa bile, type açıksa tagsız olmalı)
                            if (ayarlar.tagsiz) {
                                tagPrefix = ayarlar.tagsiz;
                            }
                        }
                    }
                } else {
                    // Type kapalıysa
                    // Guildtag açıksa primary guild kontrolü yap
                    let hasPrimaryGuild = false;
                    if (ayarlar.guildtag) {
                        try {
                            const memberData = await client.rest.get(`/guilds/${interaction.guild.id}/members/${interaction.member.id}`);
                            const primaryGuildData = memberData?.user?.primary_guild || {};
                            const primaryGuildId = primaryGuildData.identity_guild_id || null;
                            const identityEnabled = primaryGuildData.identity_enabled ?? null;
                            hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                        } catch (err) {
                            // Hata olursa devam et
                        }
                    }

                    if (hasPrimaryGuild) {
                        // Primary guild varsa tag ekle
                        tagPrefix = ayarlar.tag || "";
                    } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                        // Primary guild yoksa ve tagsızsistem açıksa tagsız ekle
                        tagPrefix = ayarlar.tagsiz;
                    }
                }

                yazilacakIsim = tagPrefix ? `${tagPrefix} ${isim}` : isim;

                // Son uzunluk kontrolü
                if (yazilacakIsim.length > 32) {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} Belirttiğiniz isim sunucu tag'ı ile birlikte 32 karakteri geçiyor!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                try {
                    // Rename fonksiyonunu kullan
                    await interaction.member.Rename(isim, interaction.member, "Booster Menu İsim Değiştirme");
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Onay)} İsminiz başarıyla \`${yazilacakIsim}\` olarak değiştirildi!`,
                        flags: MessageFlags.Ephemeral
                    });
                } catch (error) {
                    if (error.code === 50013) {
                        return interaction.reply({
                            content: `${interaction.guild.emojiGöster(emojiler.Iptal)} Benden daha yüksek yetkiye sahip olduğun için ismini değiştiremiyorum!`,
                            flags: MessageFlags.Ephemeral
                        });
                    }
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} İsminiz değiştirilirken bir hata oluştu! \`${error.message}\``,
                        flags: MessageFlags.Ephemeral
                    });
                }
            }
        });
    },

    /**
     * @param {Client} client 
     * @param {Message} message 
     * @param {Array<String>} args 
     * @param {Guild} guild
     */
    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator))
            return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        const row = new ActionRowBuilder()
            .addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('isim_select')
                    .setPlaceholder('İsim değiştirmek için tıkla!')
                    .addOptions([
                        {
                            label: 'İsim Değiştir',
                            description: 'Yeni bir isim belirle',
                            value: 'isim_degistir',
                            emoji: "booster"
                        }
                    ])
            );

        return message.channel.send({
            components: [row]
        });
    }
};


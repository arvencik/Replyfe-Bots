const { Client, Message, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits, ChannelType } = require("discord.js");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = {
    Isim: "streamerbasvuru",
    Komut: ["streamerbasvuru", "streamerbaşvuru"],
    Kullanim: ".streamer",
    Aciklama: "Streamer rolü alma/bırakma menüsünü açar.",
    Kategori: "-",
    Extend: true,

    /** * @param {Client} client */
    onLoad: function (client) {
        // Menü etkileşimi için olay dinleyici
        client.on('interactionCreate', async (interaction) => {
            if (!interaction.isStringSelectMenu()) return;
            if (interaction.customId === 'streamer_menu') {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                try {
                    // MongoDB'den roller ID'lerini al
                    const guildData = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                    const streamerRoleId = guildData?.Ayarlar?.streamerRolü;
                    const streamerCezaliRoleId = guildData?.Ayarlar?.streamerCezalıRolü;

                    if (!streamerRoleId) {
                        const errorContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} Streamer rolü ayarlanmamış! Lütfen yöneticilere bildirin.`;
                        const errorComponents = [
                            new ContainerBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(errorContent)
                                )
                        ];
                        await interaction.editReply({ content: '', components: errorComponents, flags: MessageFlags.IsComponentsV2 });
                        return;
                    }

                    // Rolleri ID ile bul
                    const streamerRole = interaction.guild.roles.cache.get(streamerRoleId);
                    const streamerCezaliRole = streamerCezaliRoleId ? interaction.guild.roles.cache.get(streamerCezaliRoleId) : null;

                    // Streamer rolü kontrolü
                    if (!streamerRole) {
                        const errorContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} Streamer rolü bulunamadı! Lütfen yöneticilere bildirin.`;
                        const errorComponents = [
                            new ContainerBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(errorContent)
                                )
                        ];
                        await interaction.editReply({ content: '', components: errorComponents, flags: MessageFlags.IsComponentsV2 });
                        return;
                    }

                    // Seçilen değere göre işlem yapma
                    if (interaction.values[0] === 'add_streamer') {
                        // Streamer Cezalı rolü kontrolü
                        if (streamerCezaliRole && interaction.member.roles.cache.has(streamerCezaliRole.id)) {
                            const errorContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} **Streamer Cezalı** rolüne sahip olduğunuz için Streamer rolünü alamazsınız!`;
                            const errorComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(errorContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: errorComponents, flags: MessageFlags.IsComponentsV2 });
                            return;
                        }

                        // Kullanıcıda rol yoksa ekle
                        if (!interaction.member.roles.cache.has(streamerRole.id)) {
                            await interaction.member.roles.add(streamerRole);
                            const successContent = `${interaction.guild.emojiGöster(emojiler.Onay)} **Streamer** rolü başarıyla verildi!`;
                            const successComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(successContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: successComponents, flags: MessageFlags.IsComponentsV2 });
                        } else {
                            const alreadyContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} Zaten **Streamer** rolüne sahipsiniz!`;
                            const alreadyComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(alreadyContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: alreadyComponents, flags: MessageFlags.IsComponentsV2 });
                        }
                    } else if (interaction.values[0] === 'remove_streamer') {
                        // Kullanıcıda rol varsa kaldır
                        if (interaction.member.roles.cache.has(streamerRole.id)) {
                            await interaction.member.roles.remove(streamerRole);
                            const successContent = `${interaction.guild.emojiGöster(emojiler.Onay)} **Streamer** rolü başarıyla kaldırıldı!`;
                            const successComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(successContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: successComponents, flags: MessageFlags.IsComponentsV2 });
                        } else {
                            const noRoleContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} **Streamer** rolüne sahip değilsiniz!`;
                            const noRoleComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(noRoleContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: noRoleComponents, flags: MessageFlags.IsComponentsV2 });
                        }
                    }

                    // 3 saniye sonra mesajı sil
                    setTimeout(() => {
                        interaction.deleteReply().catch(() => { });
                    }, 3000);

                } catch (error) {
                    console.error("Streamer rol işlemi hatası:", error);
                    const errorContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu! Lütfen daha sonra tekrar deneyin veya yöneticilere bildirin.`;
                    const errorComponents = [
                        new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(errorContent)
                            )
                    ];
                    await interaction.editReply({ content: '', components: errorComponents, flags: MessageFlags.IsComponentsV2 });

                    setTimeout(() => {
                        interaction.deleteReply().catch(() => { });
                    }, 3000);
                }
            }
        });
    },

    /** * @param {Client} client * @param {Message} message * @param {Array<String>} args */
    onRequest: async function (client, message, args) {
        // Sadece yöneticilerin komutu kullanabilmesi için kontrol
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            const errorContent = `Bu komutu sadece Sunucu Sahipleri kullanabilir! ${message.guild.emojiGöster(emojiler.Iptal)}`;
            const errorComponents = [
                new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(errorContent)
                    )
            ];
            const reply = await message.reply({ content: '', components: errorComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            setTimeout(() => { reply.delete().catch(() => { }); }, 3000);
            return;
        }

        // Menü oluşturma - iki seçenek
        const menu = new StringSelectMenuBuilder()
            .setCustomId('streamer_menu')
            .setPlaceholder('Streamer rolü için seçim yapın')
            .addOptions([
                {
                    label: 'Streamer Rolü Al',
                    description: 'Streamer rolünü almak için tıklayın',
                    value: 'add_streamer',
                    emoji: "StreamStats"
                },
                {
                    label: 'Streamer Rolünü Bırak',
                    description: 'Streamer rolünü bırakmak için tıklayın',
                    value: 'remove_streamer',
                    emoji: "Wortexred"
                }
            ]);

        const row = new ActionRowBuilder().addComponents(menu);

        // Components V2 formatında içerik
        const streamerContent = `## ${message.guild.emojiGöster(emojiler.Ayi)} Streamer Rol Menüsü

${message.guild.emojiGöster(emojiler.wortexx)}  **Merhaba!** Sunucumuzda yayıncılık yapmak istiyorsanız, aşağıdaki menüden **Streamer** rolünü alabilirsiniz. ${message.guild.emojiGöster(emojiler.tac)}  

${message.guild.emojiGöster(emojiler.Onay)}  **Streamer Rolü Hakkında:**
${message.guild.emojiGöster(emojiler.wortexx)} Bu rol, sunucumuzda yayın yapan üyelere özel ayrıcalıklar sağlar.
${message.guild.emojiGöster(emojiler.wortexx)} Yayınlarınızı duyurmak ve diğer üyelerle etkileşim kurmak için ideal bir seçenektir.
${message.guild.emojiGöster(emojiler.wortexx)} Rolü istediğiniz zaman alabilir veya bırakabilirsiniz. ${message.guild.emojiGöster(emojiler.tac)}  

*Streamer rolünü almak veya bırakmak için aşağıdaki menüyü kullanın.*`;

        const streamerComponents = [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(streamerContent)
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(row)
        ];

        await message.reply({ content: '', components: streamerComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    }
};


const { Client, Message, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits, ChannelType } = require("discord.js");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = {
    Isim: "kamerabasvuru",
    Komut: ["kb"],
    Kullanim: ".kamera",
    Aciklama: "Cam rolü alma/bırakma menüsünü açar.",
    Kategori: "Genel",
    Extend: false,

    /** * @param {Client} client */
    onLoad: function (client) {
        // Menü etkileşimi için olay dinleyici
        client.on('interactionCreate', async (interaction) => {
            if (!interaction.isStringSelectMenu()) return;
            if (interaction.customId === 'camera_menu') {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                try {
                    // MongoDB'den rol ID'sini al
                    const guildData = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                    const camRoleId = guildData?.Ayarlar?.camrolü;
                    const streamerCezaliRoleId = guildData?.Ayarlar?.streamerCezalıRolü;

                    if (!camRoleId) {
                        const errorContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} Cam rolü ayarlanmamış! Lütfen yöneticilere bildirin.`;
                        const errorComponents = [
                            new ContainerBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(errorContent)
                                )
                        ];
                        await interaction.editReply({ content: '', components: errorComponents, flags: MessageFlags.IsComponentsV2 });
                        return;
                    }

                    // Rolü ID ile bul
                    const camRole = interaction.guild.roles.cache.get(camRoleId);
                    const streamerCezaliRole = streamerCezaliRoleId ? interaction.guild.roles.cache.get(streamerCezaliRoleId) : null;

                    // Cam rolü kontrolü
                    if (!camRole) {
                        const errorContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} Cam rolü bulunamadı! Lütfen yöneticilere bildirin.`;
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
                    if (interaction.values[0] === 'add_camera') {
                        // Streamer Cezalı rolü kontrolü
                        if (streamerCezaliRole && interaction.member.roles.cache.has(streamerCezaliRole.id)) {
                            const errorContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} **Streamer Cezalı** rolüne sahip olduğunuz için Cam rolünü alamazsınız!`;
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
                        if (!interaction.member.roles.cache.has(camRole.id)) {
                            await interaction.member.roles.add(camRole);
                            const successContent = `${interaction.guild.emojiGöster(emojiler.Onay)} **Cam** rolü başarıyla verildi!`;
                            const successComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(successContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: successComponents, flags: MessageFlags.IsComponentsV2 });
                        } else {
                            const alreadyContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} Zaten **Cam** rolüne sahipsiniz!`;
                            const alreadyComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(alreadyContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: alreadyComponents, flags: MessageFlags.IsComponentsV2 });
                        }
                    } else if (interaction.values[0] === 'remove_camera') {
                        // Kullanıcıda rol varsa kaldır
                        if (interaction.member.roles.cache.has(camRole.id)) {
                            await interaction.member.roles.remove(camRole);
                            const successContent = `${interaction.guild.emojiGöster(emojiler.Onay)} **Cam** rolü başarıyla kaldırıldı!`;
                            const successComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(successContent)
                                    )
                            ];
                            await interaction.editReply({ content: '', components: successComponents, flags: MessageFlags.IsComponentsV2 });
                        } else {
                            const noRoleContent = `${interaction.guild.emojiGöster(emojiler.Iptal)} **Cam** rolüne sahip değilsiniz!`;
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
                    console.error("Cam rol işlemi hatası:", error);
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
            .setCustomId('camera_menu')
            .setPlaceholder('Cam rolü için seçim yapın')
            .addOptions([
                {
                    label: 'Cam Rolü Al',
                    description: 'Cam rolünü almak için tıklayın',
                    value: 'add_camera',
                    emoji: "StreamStats"
                },
                {
                    label: 'Cam Rolünü Bırak',
                    description: 'Cam rolünü bırakmak için tıklayın',
                    value: 'remove_camera',
                    emoji: "Wortexred"
                }
            ]);

        const row = new ActionRowBuilder().addComponents(menu);

        // Components V2 formatında içerik
        const cameraContent = `## ${message.guild.emojiGöster(emojiler.Ayi)} Cam Rol Menüsü

${message.guild.emojiGöster(emojiler.wortexx)}  **Merhaba!** Sunucumuzda kamera açmak istiyorsanız, aşağıdaki menüden **Cam** rolünü alabilirsiniz. ${message.guild.emojiGöster(emojiler.tac)}  

${message.guild.emojiGöster(emojiler.Onay)}  **Cam Rolü Hakkında:**
${message.guild.emojiGöster(emojiler.wortexx)} Bu rol, sunucumuzda kamera açan üyelere özel ayrıcalıklar sağlar.
${message.guild.emojiGöster(emojiler.wortexx)} Kamera açarak diğer üyelerle etkileşim kurabilirsiniz.
${message.guild.emojiGöster(emojiler.wortexx)} Rolü istediğiniz zaman alabilir veya bırakabilirsiniz. ${message.guild.emojiGöster(emojiler.tac)}  

*Cam rolünü almak veya bırakmak için aşağıdaki menüyü kullanın.*`;

        const cameraComponents = [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(cameraContent)
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(row)
        ];

        await message.reply({ content: '', components: cameraComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    }
};
const {
    Client,
    Message,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    StringSelectMenuBuilder,
    ButtonStyle,
    MessageFlags,
    ContainerBuilder,
    SectionBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    AttachmentBuilder,
    RoleSelectMenuBuilder
} = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require('../../../../Global/Init/Embed');
const { getPrimaryGuild } = require('../../../../Global/Functions/PrimaryGuild');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
    Isim: "yasaklıguild",
    Komut: ["yasaklı-guild", "forbiddenguild", "yguild", "yasaklıguildyönetim"],
    Kullanim: "yasaklıguild",
    Aciklama: "Yasaklı guild ID'lerini yönetir, muafiyetleri ayarlar ve üyeleri tarar.",
    Kategori: "Secretery",
    Extend: true,

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */
    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için yönetici yetkisine sahip olmalısınız!`)] }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
        }

        const generateProgressBar = (p) => {
            const totalMiddle = 10;
            const emojilerArr = global.emojiler || {};
            const emptyStart = message.guild.emojiGöster(emojilerArr.Terfi?.başlangıçBar) || "░";
            const emptyMiddle = message.guild.emojiGöster(emojilerArr.Terfi?.boşBar) || "░";
            const emptyEnd = message.guild.emojiGöster(emojilerArr.Terfi?.boşBitişBar) || "░";
            const filledStart = message.guild.emojiGöster(emojilerArr.Terfi?.başlamaBar) || "█";
            const filledMiddle = message.guild.emojiGöster(emojilerArr.Terfi?.doluBar) || "█";
            const filledEnd = message.guild.emojiGöster(emojilerArr.Terfi?.doluBitişBar) || "█";

            if (p <= 0) return emptyStart + emptyMiddle.repeat(totalMiddle) + emptyEnd;
            if (p >= 1) return filledStart + filledMiddle.repeat(totalMiddle) + filledEnd;

            const filledCount = Math.floor(p * (totalMiddle + 2));
            let bar = "";
            for (let i = 0; i < (totalMiddle + 2); i++) {
                if (i === 0) bar += i < filledCount ? filledStart : emptyStart;
                else if (i === (totalMiddle + 1)) bar += i < filledCount ? filledEnd : emptyEnd;
                else bar += i < filledCount ? filledMiddle : emptyMiddle;
            }
            return bar;
        };

        const loadDashboard = async () => {
            let data = await GUILDS_SETTINGS.findOne({ guildID: message.guild.id });
            let ayarlar = data?.Ayarlar || {};
            let yasakliGuildIds = ayarlar.yasaklıguildid || [];
            let yasakliTagRolu = ayarlar.yasaklıTagRolü;
            let muafRoller = ayarlar.yasaklıGuildMuafRoller || [];
            let muafKullanicilar = ayarlar.yasaklıGuildMuafKullanicilar || [];

            const yasakliUyeSayisi = message.guild.members.cache.filter(m => m.roles.cache.has(yasakliTagRolu)).size;

            const dashContent = `
### ${appEmoji("Shield") || "🛡️"} Güvenlik Portalı: Yasaklı Guild Yönetimi
Sunucunuzun güvenliğini artırmak için belirlediğiniz yasaklı "Primary Guild" ID'lerini buradan yönetebilirsiniz. Giriş yapan üyeler otomatik kontrol edilir.

**${message.guild.emojiGöster(emojiler.miniicon)} Mevcut Yapılandırma**
\` ❯ \` Yasaklı ID Sayısı: \`${yasakliGuildIds.length} Sunucu\`
\` ❯ \` Aktif Kısıtlı Üye: \`${yasakliUyeSayisi} Kullanıcı\`

**${message.guild.emojiGöster(emojiler.miniicon)} Muafiyet Bilgileri**
\` ❯ \` Muaf Rol Sayısı: \`${muafRoller.length} Rol\`
\` ❯ \` Muaf Üye Sayısı: \`${muafKullanicilar.length} Kullanıcı\`

**${message.guild.emojiGöster(emojiler.miniicon)} Yasaklı Güvenlik Listesi**
${yasakliGuildIds.length > 0 ? yasakliGuildIds.map((x, i) => `\`${i + 1}.\` \` ${x} \` (Aktif)`).join("\n") : "_• Liste henüz boş._"}
`;

            const dashSection = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(dashContent)
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder({
                        media: {
                            url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL()
                        }
                    })
                );

            const row1 = new ActionRowBuilder().addComponents([
                new ButtonBuilder()
                    .setCustomId("yguild_ekle")
                    .setLabel("ID Ekle")
                    .setEmoji(message.guild.emojiGöster(emojiler.Onay)?.id || "✅")
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId("yguild_cikar")
                    .setLabel("ID Kaldır")
                    .setEmoji(message.guild.emojiGöster(emojiler.Iptal)?.id || "❌")
                    .setStyle(ButtonStyle.Danger)
                    .setDisabled(yasakliGuildIds.length === 0),
                new ButtonBuilder()
                    .setCustomId("yguild_liste")
                    .setLabel("Sunucuyu Tara")
                    .setEmoji(message.guild.emojiGöster(emojiler.miniicon)?.id || "🔍")
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(yasakliGuildIds.length === 0)
            ]);

            const row2 = new ActionRowBuilder().addComponents([
                new ButtonBuilder()
                    .setCustomId("yguild_muaf_roller")
                    .setLabel("Rol Muafiyeti")
                    .setEmoji(message.guild.emojiGöster(emojiler.miniicon)?.id || "🛡️")
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId("yguild_muaf_users")
                    .setLabel("Üye Muafiyeti")
                    .setEmoji(message.guild.emojiGöster(emojiler.miniicon)?.id || "👤")
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId("yguild_stats")
                    .setLabel("İstatistik")
                    .setEmoji(message.guild.emojiGöster(emojiler.miniicon)?.id || "📊")
                    .setStyle(ButtonStyle.Secondary)
            ]);

            const row3 = new ActionRowBuilder().addComponents([
                new ButtonBuilder()
                    .setCustomId("yguild_refresh")
                    .setLabel("Yenile")
                    .setEmoji(message.guild.emojiGöster(emojiler.miniicon)?.id || "🔄")
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId("yguild_iptal")
                    .setLabel("Kapat")
                    .setEmoji(message.guild.emojiGöster(emojiler.Iptal)?.id || "❌")
                    .setStyle(ButtonStyle.Danger)
            ]);

            return {
                content: null,
                embeds: [],
                components: [
                    new ContainerBuilder()
                        .addSectionComponents(dashSection)
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addActionRowComponents(row1)
                        .addActionRowComponents(row2)
                        .addActionRowComponents(row3)
                ],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            };
        };

        let msg = await message.channel.send(await loadDashboard());

        const filter = i => i.user.id === message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, time: 300000 });

        collector.on('collect', async i => {
            let data = await GUILDS_SETTINGS.findOne({ guildID: message.guild.id });
            let ayarlar = data?.Ayarlar || {};

            if (i.customId === "yguild_iptal") {
                await i.deferUpdate();
                return collector.stop();
            }

            if (i.customId === "yguild_refresh") {
                await i.deferUpdate();
                return await msg.edit(await loadDashboard());
            }

            if (i.customId === "yguild_muaf_roller") {
                let currentMuaf = ayarlar.yasaklıGuildMuafRoller || [];
                const selectMenu = new ActionRowBuilder().addComponents([
                    new RoleSelectMenuBuilder()
                        .setCustomId("yg_muaf_role_select")
                        .setPlaceholder("Muaf tutulacak rolleri aratın ve seçin...")
                        .setMinValues(0)
                        .setMaxValues(25)
                ]);

                const muafButtons = new ActionRowBuilder().addComponents([
                    new ButtonBuilder()
                        .setCustomId("yg_muaf_clear_roles")
                        .setLabel("Rolleri Sıfırla")
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId("yg_muaf_back")
                        .setLabel("Geri Dön")
                        .setStyle(ButtonStyle.Secondary)
                ]);

                await i.update({
                    components: [
                        new ContainerBuilder()
                            .addSectionComponents(new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent("### " + (appEmoji("Shield") || "🛡️") + " Rol Bazlı Muafiyet Yönetimi\nSeçtiğiniz rollere sahip üyeler yasaklı guild/tag kontrollerinden muaf tutulur.\n\n" + (currentMuaf.length > 0 ? `Şu an muaf olan roller: ${currentMuaf.map(x => `<@&${x}>`).join(", ")}` : "Şu an muaf tutulan rol bulunmuyor.")))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(selectMenu)
                            .addActionRowComponents(muafButtons)
                    ],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            if (i.customId === "yguild_muaf_users") {
                let currentMuaf = ayarlar.yasaklıGuildMuafKullanicilar || [];
                const muafButtons = new ActionRowBuilder().addComponents([
                    new ButtonBuilder()
                        .setCustomId("yg_muaf_user_add")
                        .setLabel("Üye Ekle (ID)")
                        .setEmoji(appEmoji("plus") || "➕")
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId("yg_muaf_user_remove")
                        .setLabel("Üye Kaldır")
                        .setEmoji(appEmoji("Block") || "🗑️")
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(currentMuaf.length === 0),
                    new ButtonBuilder()
                        .setCustomId("yg_muaf_back")
                        .setLabel("Geri Dön")
                        .setStyle(ButtonStyle.Secondary)
                ]);

                await i.update({
                    components: [
                        new ContainerBuilder()
                            .addSectionComponents(new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${appEmoji("uye") || "👤"} Üye Bazlı Muafiyet Yönetimi\nŞu an muaf tutulan üye sayısı: \`${currentMuaf.length}\`\n\nBu üyeler hiçbir şekilde yasaklı guild/tag işlemlerinden etkilenmezler.${currentMuaf.length > 0 ? `\n\nMuaf ID'ler: \`${currentMuaf.join("`, `")}\`` : ""}`))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(muafButtons)
                    ],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            // Geri Dön butonu genel handler
            if (i.customId === "yg_muaf_back") {
                await i.deferUpdate();
                return await msg.edit(await loadDashboard());
            }

            // Rol Muafiyet İşlemleri
            if (i.customId === "yg_muaf_role_select") {
                const selectMenu = new ActionRowBuilder().addComponents([
                    new RoleSelectMenuBuilder()
                        .setCustomId("yg_muaf_role_select")
                        .setPlaceholder("Muaf tutulacak rolleri aratın ve seçin...")
                        .setMinValues(0)
                        .setMaxValues(25)
                ]);

                const currentMuaf = i.values;
                await GUILDS_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { "Ayarlar.yasaklıGuildMuafRoller": currentMuaf } });

                const muafButtons = new ActionRowBuilder().addComponents([
                    new ButtonBuilder()
                        .setCustomId("yg_muaf_clear_roles")
                        .setLabel("Rolleri Sıfırla")
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId("yg_muaf_back")
                        .setLabel("Geri Dön")
                        .setStyle(ButtonStyle.Secondary)
                ]);

                await i.update({
                    components: [
                        new ContainerBuilder()
                            .addSectionComponents(new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent("### " + (appEmoji("Shield") || "🛡️") + " Rol Bazlı Muafiyet Yönetimi\nSeçtiğiniz rollere sahip üyeler yasaklı guild/tag kontrollerinden muaf tutulur.\n\n" + (currentMuaf.length > 0 ? `Şu an muaf olan roller: ${currentMuaf.map(x => `<@&${x}>`).join(", ")}` : "Şu an muaf tutulan rol bulunmuyor.")))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(selectMenu)
                            .addActionRowComponents(muafButtons)
                    ],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            if (i.customId === "yg_muaf_clear_roles") {
                await GUILDS_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { "Ayarlar.yasaklıGuildMuafRoller": [] } });
                await i.deferUpdate();

                const selectMenu = new ActionRowBuilder().addComponents([
                    new RoleSelectMenuBuilder()
                        .setCustomId("yg_muaf_role_select")
                        .setPlaceholder("Muaf tutulacak rolleri aratın ve seçin...")
                        .setMinValues(0)
                        .setMaxValues(25)
                ]);
                const muafButtons = new ActionRowBuilder().addComponents([
                    new ButtonBuilder().setCustomId("yg_muaf_clear_roles").setLabel("Rolleri Sıfırla").setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId("yg_muaf_back").setLabel("Geri Dön").setStyle(ButtonStyle.Secondary)
                ]);

                await msg.edit({
                    components: [
                        new ContainerBuilder()
                            .addSectionComponents(new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent("### " + (appEmoji("Shield") || "🛡️") + " Rol Bazlı Muafiyet Yönetimi\nSeçtiğiniz rollere sahip üyeler yasaklı guild/tag kontrollerinden muaf tutulur.\n\nŞu an muaf tutulan rol bulunmuyor."))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(selectMenu)
                            .addActionRowComponents(muafButtons)
                    ],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            // Üye Muafiyet İşlemleri
            if (i.customId === "yg_muaf_user_add") {
                const modal = new ModalBuilder()
                    .setCustomId('yg_muaf_user_modal')
                    .setTitle('Muaf Üye Ekle')
                    .addComponents([
                        new ActionRowBuilder().addComponents([
                            new TextInputBuilder()
                                .setCustomId('user_id')
                                .setLabel('Kullanıcı ID')
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder('Örn: 284123456789012345')
                                .setRequired(true)
                        ])
                    ]);
                await i.showModal(modal);

                const submitted = await i.awaitModalSubmit({
                    time: 60000,
                    filter: mi => mi.user.id === i.user.id && mi.customId === 'yg_muaf_user_modal',
                }).catch(() => null);

                if (submitted) {
                    try {
                        await submitted.deferReply({ flags: MessageFlags.Ephemeral });
                        const id = submitted.fields.getTextInputValue('user_id').trim();
                        if (!id || isNaN(id)) {
                            return submitted.editReply({ content: "Hata: Geçerli bir sayısal kullanıcı ID'si girmelisiniz!" });
                        }

                        let currentMuaf = ayarlar.yasaklıGuildMuafKullanicilar || [];
                        if (currentMuaf.includes(id)) {
                            return submitted.editReply({ content: "Bu üye zaten muaf listesinde." });
                        }

                        currentMuaf.push(id);
                        await GUILDS_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { "Ayarlar.yasaklıGuildMuafKullanicilar": currentMuaf } });

                        await submitted.editReply({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${id}** başarıyla muafiyet listesine eklendi.` });

                        // Menüyü tazele
                        const muafButtons = new ActionRowBuilder().addComponents([
                            new ButtonBuilder().setCustomId("yg_muaf_user_add").setLabel("Üye Ekle (ID)").setEmoji(appEmoji("plus") || "➕").setStyle(ButtonStyle.Success),
                            new ButtonBuilder().setCustomId("yg_muaf_user_remove").setLabel("Üye Kaldır").setEmoji(appEmoji("Block") || "🗑️").setStyle(ButtonStyle.Danger).setDisabled(currentMuaf.length === 0),
                            new ButtonBuilder().setCustomId("yg_muaf_back").setLabel("Geri Dön").setStyle(ButtonStyle.Secondary)
                        ]);

                        await msg.edit({
                            components: [
                                new ContainerBuilder()
                                    .addSectionComponents(new SectionBuilder()
                                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${appEmoji("uye") || "👤"} Üye Bazlı Muafiyet Yönetimi\nŞu an muaf tutulan üye sayısı: \`${currentMuaf.length}\`\n\nBu üyeler hiçbir şekilde yasaklı guild/tag işlemlerinden etkilenmezler.${currentMuaf.length > 0 ? `\n\nMuaf ID'ler: \`${currentMuaf.join("`, `")}\`` : ""}`))
                                        .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                                    )
                                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                    .addActionRowComponents(muafButtons)
                            ],
                            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                        }).catch(() => { });
                    } catch (err) {
                        console.error(err);
                        if (!submitted.replied) submitted.reply({ content: "Bir hata oluştu!", flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                }
            }

            if (i.customId === "yg_muaf_user_remove") {
                let currentMuaf = ayarlar.yasaklıGuildMuafKullanicilar || [];
                const selectRow = new ActionRowBuilder().addComponents([
                    new StringSelectMenuBuilder()
                        .setCustomId("yg_muaf_user_remove_select")
                        .setPlaceholder("Muafiyeti kaldırılacak üyeyi seçin...")
                        .addOptions(currentMuaf.slice(0, 25).map(id => ({
                            label: `ID: ${id}`,
                            value: id,
                            emoji: "👤"
                        })))
                ]);
                await i.update({
                    components: [
                        new ContainerBuilder()
                            .addSectionComponents(new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent("### " + (appEmoji("Block") || "🗑️") + " Muafiyet Kaldır\nHangi üyenin muafiyetini kaldırmak istersiniz?"))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(selectRow)
                            .addActionRowComponents(new ActionRowBuilder().addComponents([new ButtonBuilder().setCustomId("yguild_muaf_users").setLabel("İptal / Geri").setStyle(ButtonStyle.Secondary)]))
                    ],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            if (i.customId === "yg_muaf_user_remove_select") {
                let currentMuaf = ayarlar.yasaklıGuildMuafKullanicilar || [];
                const idToRemove = i.values[0];
                currentMuaf = currentMuaf.filter(x => x !== idToRemove);
                await GUILDS_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { "Ayarlar.yasaklıGuildMuafKullanicilar": currentMuaf } });

                const muafButtons = new ActionRowBuilder().addComponents([
                    new ButtonBuilder().setCustomId("yg_muaf_user_add").setLabel("Üye Ekle (ID)").setEmoji(appEmoji("plus") || "➕").setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId("yg_muaf_user_remove").setLabel("Üye Kaldır").setEmoji(appEmoji("Block") || "🗑️").setStyle(ButtonStyle.Danger).setDisabled(currentMuaf.length === 0),
                    new ButtonBuilder().setCustomId("yg_muaf_back").setLabel("Geri Dön").setStyle(ButtonStyle.Secondary)
                ]);

                await i.update({
                    components: [
                        new ContainerBuilder()
                            .addSectionComponents(new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${appEmoji("uye") || "👤"} Üye Bazlı Muafiyet Yönetimi\nŞu an muaf tutulan üye sayısı: \`${currentMuaf.length}\`\n\nBu üyeler hiçbir şekilde yasaklı guild/tag işlemlerinden etkilenmezler.${currentMuaf.length > 0 ? `\n\nMuaf ID'ler: \`${currentMuaf.join("`, `")}\`` : ""}`))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(muafButtons)
                    ],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            if (i.customId === "yguild_stats") {
                await i.deferReply({ flags: MessageFlags.Ephemeral });
                let yasakliGuildIds = ayarlar.yasaklıguildid || [];
                let yasakliTagRolu = ayarlar.yasaklıTagRolü;

                if (yasakliGuildIds.length === 0) return i.editReply({ content: "Herhangi bir yasaklı guild ID tanımlanmamış." });

                const membersWithRole = message.guild.members.cache.filter(m => m.roles.cache.has(yasakliTagRolu));

                let statText = "### 📊 Güvenlik İstatistikleri\n\n";
                statText += `\` • \` Yasaklı Roldeki Üye: \`${membersWithRole.size}\`\n`;
                statText += `\` • \` Toplam Yasaklı ID: \`${yasakliGuildIds.length}\`\n\n`;
                statText += "**Kayıtlı ID'ler:**\n" + yasakliGuildIds.map(id => `\` • \` \`${id}\``).join("\n");

                return i.editReply({ content: statText });
            }

            if (i.customId === "yguild_ekle") {
                const modal = new ModalBuilder()
                    .setCustomId('yg_ekle_modal')
                    .setTitle('Güvenlik: Yasaklı Guild Ekle')
                    .addComponents([
                        new ActionRowBuilder().addComponents([
                            new TextInputBuilder()
                                .setCustomId('guild_id')
                                .setLabel('Guild ID (Discord Sunucu ID)')
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder('Örn: 823512345678901234')
                                .setMinLength(15)
                                .setMaxLength(25)
                                .setRequired(true)
                        ])
                    ]);
                await i.showModal(modal);

                const submitted = await i.awaitModalSubmit({
                    time: 60000,
                    filter: mi => mi.user.id === i.user.id && mi.customId === 'yg_ekle_modal',
                }).catch(() => null);

                if (submitted) {
                    await submitted.deferReply({ flags: MessageFlags.Ephemeral });
                    const id = submitted.fields.getTextInputValue('guild_id').trim();
                    if (isNaN(id)) return submitted.editReply({ content: "Hata: Geçerli bir sayısal ID girmelisiniz!" });

                    let currentIds = ayarlar.yasaklıguildid || [];
                    if (currentIds.includes(id)) return submitted.editReply({ content: "Bu ID zaten listede mevcut." });

                    currentIds.push(id);
                    await GUILDS_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { "Ayarlar.yasaklıguildid": currentIds } }, { upsert: true });

                    await submitted.editReply({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${id}** başarıyla listeye eklendi.` });
                    await msg.edit(await loadDashboard());
                }
            }

            if (i.customId === "yguild_cikar") {
                let yasakliGuildIds = ayarlar.yasaklıguildid || [];
                if (yasakliGuildIds.length === 0) return i.reply({ content: "Liste zaten boş!", flags: MessageFlags.Ephemeral });

                const selectRow = new ActionRowBuilder().addComponents([
                    new StringSelectMenuBuilder()
                        .setCustomId("yg_cikar_select")
                        .setPlaceholder("Listeden kaldırılacak ID'yi seçin...")
                        .addOptions(yasakliGuildIds.slice(0, 25).map(id => ({
                            label: `ID: ${id}`,
                            value: id,
                            emoji: "🗑️"
                        })))
                ]);

                await i.update({
                    components: [
                        new ContainerBuilder()
                            .addSectionComponents(new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent("### " + (appEmoji("Block") || "🗑️") + " Yasaklı ID Kaldır\nHangi ID'yi listeden çıkarmak istersiniz?"))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL() } }))
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(selectRow)
                            .addActionRowComponents(new ActionRowBuilder().addComponents([new ButtonBuilder().setCustomId("yguild_refresh").setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)]))
                    ],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            if (i.customId === "yg_cikar_select") {
                const idToRemove = i.values[0];
                let currentIds = ayarlar.yasaklıguildid || [];
                let newIds = currentIds.filter(x => x !== idToRemove);
                let yasakliTagRolu = ayarlar.yasaklıTagRolü;

                await GUILDS_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { "Ayarlar.yasaklıguildid": newIds } }, { upsert: true });

                const membersWithRole = message.guild.members.cache.filter(m => m.roles.cache.has(yasakliTagRolu));
                await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${idToRemove}** başarıyla kaldırıldı. \n${appEmoji("loading")} Bu ID nedeniyle kısıtlanan \`${membersWithRole.size}\` üye kontrol ediliyor, lütfen bekleyin...`, flags: MessageFlags.Ephemeral });

                let temizlenenler = 0;
                for (const [id, member] of membersWithRole) {
                    try {
                        // Üyenin güncel REST verisini al (Primary Guild için)
                        const memberData = await client.rest.get(`/guilds/${message.guild.id}/members/${id}`);
                        const { primaryGuildId } = getPrimaryGuild(memberData);

                        // Eğer üye artık yasaklı ID'lerden hiçbirinde değilse
                        if (!newIds.includes(primaryGuildId)) {
                            const userData = await Users.findOne({ _id: id });
                            const oncekiRoller = userData?.YasakliTagOncekiRolleri;

                            if (oncekiRoller && oncekiRoller.length > 0) {
                                await member.setRoles(oncekiRoller).catch(() => { });
                            } else if (ayarlar.kayıtsızRolleri && ayarlar.kayıtsızRolleri.length > 0) {
                                await member.setRoles(ayarlar.kayıtsızRolleri).catch(() => { });
                            } else {
                                await member.roles.remove(yasakliTagRolu).catch(() => { });
                            }
                            await Users.updateOne({ _id: id }, { $unset: { "YasakliTagOncekiRolleri": "" } });
                            await member.send(`**${message.guild.name}** sunucumuzda yasaklı guild kısıtlamasından çıkarıldınız.`).catch(() => { });
                            temizlenenler++;
                        }
                    } catch (err) { continue; }
                }

                await i.editReply({ content: `${message.guild.emojiGöster(emojiler.Onay)} **${idToRemove}** kaldırıldı.\n${appEmoji("wortex_Onay") || "✅"} Hızlı temizlik tamamlandı: \`${temizlenenler}\` üyenin kısıtlaması kaldırıldı.` });
                return await msg.edit(await loadDashboard());
            }

            if (i.customId === "yguild_liste") {
                await i.deferUpdate();
                let yasakliGuildIds = ayarlar.yasaklıguildid || [];
                let yasakliTagRolu = ayarlar.yasaklıTagRolü;
                let muafRoller = ayarlar.yasaklıGuildMuafRoller || [];
                let muafKullanicilar = ayarlar.yasaklıGuildMuafKullanicilar || [];

                if (!yasakliTagRolu) return message.channel.send({ content: `${message.guild.emojiGöster(emojiler.Iptal)} **Hata:** Yasaklı rolü ayarlanmamış!` }).then(x => setTimeout(() => x.delete().catch(() => { }), 10000));

                let progressMsg = await message.channel.send({
                    embeds: [new genEmbed()
                        .setAuthor({ name: "Global Sunucu Taraması Başlatıldı", iconURL: client.user.displayAvatarURL() })
                        .setDescription(`${appEmoji("loading")} Lütfen bekleyin, sunucu üyeleri taranıyor...\n_Üye verileri ve Primary Guild bilgileri Discord API üzerinden doğrulanıyor._`)
                        .setColor("Gold")]
                });

                let allMembersData = [];
                let after = null;
                try {
                    do {
                        const query = after ? `?limit=1000&after=${after}` : `?limit=1000`;
                        const fetchedMembers = await client.rest.get(`/guilds/${message.guild.id}/members${query}`);
                        if (!fetchedMembers || fetchedMembers.length === 0) break;
                        allMembersData = allMembersData.concat(fetchedMembers);
                        after = fetchedMembers.length === 1000 ? fetchedMembers[fetchedMembers.length - 1].user.id : null;
                    } while (after);
                } catch (err) { return client.logger.log(`Yasaklı guild taramasında API Hatası: ${err.message}`, "error"); }

                let yasakliTagVerilen = 0;
                let temizlenen = 0;
                let kontrolEdilen = 0;
                let muafGecilen = 0;
                let yasakliMemberIDs = [];

                const toplamUye = allMembersData.length;

                for (let memberData of allMembersData) {
                    kontrolEdilen++;
                    try {
                        if (memberData.user.bot) continue;
                        const member = message.guild.members.cache.get(memberData.user.id);
                        if (!member) continue;

                        // Muafiyet kontrolü (Rol + Kullanıcı ID)
                        if (muafKullanicilar.includes(member.id) || muafRoller.some(r => member.roles.cache.has(r))) {
                            muafGecilen++;
                            continue;
                        }

                        const { primaryGuildId } = getPrimaryGuild(memberData);
                        const isPrimaryBanned = yasakliGuildIds.includes(primaryGuildId);
                        const hasBannedRole = member.roles.cache.has(yasakliTagRolu);

                        if (isPrimaryBanned) {
                            yasakliMemberIDs.push(`${member.user.username} (${member.id}) -> Guild: ${primaryGuildId}`);
                            if (!hasBannedRole) {
                                if (member.permissions.has(PermissionFlagsBits.Administrator)) continue;
                                const mevcutRoller = member.roles.cache.filter(role => !role.managed && role.id !== yasakliTagRolu).map(role => role.id);
                                await Users.updateOne({ _id: member.id }, { $set: { "YasakliTagOncekiRolleri": mevcutRoller } }, { upsert: true });
                                await member.setRoles(yasakliTagRolu).catch(() => { });
                                await member.send(`**${message.guild.name}** sunucumuzun yasaklı guild'lerinden birini (ID: ${primaryGuildId}) primary guild olarak ayarladığın için yasaklı tag rolü verildi!`).catch(() => { });
                                yasakliTagVerilen++;
                            }
                        } else if (!isPrimaryBanned && hasBannedRole) {
                            const userData = await Users.findOne({ _id: member.id });
                            const oncekiRoller = userData?.YasakliTagOncekiRolleri;

                            if (oncekiRoller && oncekiRoller.length > 0) {
                                await member.setRoles(oncekiRoller).catch(() => { });
                            } else if (ayarlar.kayıtsızRolleri && ayarlar.kayıtsızRolleri.length > 0) {
                                await member.setRoles(ayarlar.kayıtsızRolleri).catch(() => { });
                            } else {
                                await member.roles.remove(yasakliTagRolu).catch(() => { });
                            }

                            await Users.updateOne({ _id: member.id }, { $unset: { "YasakliTagOncekiRolleri": "" } });
                            await member.send(`**${message.guild.name}** sunucumuzda yasaklı guild kısıtlamasından çıkarıldınız.`).catch(() => { });
                            temizlenen++;
                        }

                        if (kontrolEdilen % 150 === 0 || kontrolEdilen === toplamUye) {
                            const perc = (kontrolEdilen / toplamUye);
                            const embed = new genEmbed()
                                .setTitle("🔍 Tarama Devam Ediyor...")
                                .setDescription(`\n${generateProgressBar(perc)} **%${(perc * 100).toFixed(1)}**\n\n**İstatistikler:**\n\` • \` İncelenen: \` ${kontrolEdilen} / ${toplamUye} \` üye\n\` • \` Yeni Kısıtlama: \` ${yasakliTagVerilen} \` kişi\n\` • \` Muaf Tutulan: \` ${muafGecilen} \` kişi\n\` • \` Rolü Alınan: \` ${temizlenen} \` kişi`)
                                .setColor("Gold");
                            await progressMsg.edit({ embeds: [embed] }).catch(() => { });
                        }
                    } catch (e) { continue; }
                }

                const resultEmbed = new genEmbed()
                    .setTitle("✅ Güvenlik Taraması Tamamlandı")
                    .setDescription(`Tüm sunucu kontrol edildi. Aşağıda bulunan aksiyonlar eşliğinde veritabanı güncellendi.`)
                    .addFields(
                        { name: "📈 Genel Veriler", value: `\` • \` Toplam Üye: \`${toplamUye}\`\n\` • \` Kontrol Edilen: \`${kontrolEdilen}\`\n\` • \` Muaf Geçilen: \`${muafGecilen}\``, inline: true },
                        { name: "🔨 Aksiyonlar", value: `\` • \` Yeni Yasaklı: \`${yasakliTagVerilen}\`\n\` • \` Temizlenen: \`${temizlenen}\` \n\` • \` Aktif Yasaklı: \`${message.guild.members.cache.filter(m => m.roles.cache.has(yasakliTagRolu)).size}\``, inline: true }
                    )
                    .setColor("Green")
                    .setTimestamp();

                let files = [];
                if (yasakliMemberIDs.length > 0) {
                    files.push(new AttachmentBuilder(Buffer.from(yasakliMemberIDs.join("\n")), { name: 'yasakli_uyeler.txt' }));
                }

                await progressMsg.edit({ embeds: [resultEmbed], files: files });
                await msg.edit(await loadDashboard());
            }
        });

        collector.on('end', (collected, reason) => {
            if (reason === "time" || reason === "user") {
                msg.edit({ components: [] }).catch(() => { });
            }
        });
    }
};

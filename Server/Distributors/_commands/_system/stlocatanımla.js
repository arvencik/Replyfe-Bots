const { Client, Message, ActionRowBuilder, UserSelectMenuBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ChannelType, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const STREAMER_LOCAS = require("../../../../Global/Databases/Schemas/Plugins/Streamer.Locas");
const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const { genEmbed } = require("../../../../Global/Init/Embed");
const moment = require("moment");

module.exports = {
    Isim: "stlocatanımla",
    Komut: ["stlocatanimla"],
    Kullanim: "stlocatanimla",
    Aciklama: "Bir kullanıcıya streamer kategorisinde özel bir loca tanımlar. Bu oda streamer oda sahipliği sisteminden muaf tutulur.",
    Kategori: "admin",
    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        client.on("interactionCreate", async interaction => {
            const relevantCustomIds = ["stloca_setup_user", "stloca_setup_duration", "stloca_setup_confirm", "stlocaSetupNameModal"];
            const relevantPrefixes = ["stlocaSetupNameModal"];
            if (!relevantCustomIds.includes(interaction.customId) && !relevantPrefixes.some(p => interaction.customId.startsWith(p))) return;

            // Yetki kontrolü
            const guildSettings = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
            const _set = guildSettings?.Ayarlar || {};
            const isStaff = _set.staff?.includes(interaction.user.id) ||
                (global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(interaction.user.id));

            if (!isStaff) return interaction.reply({ content: "Bu işlemi sadece yetkililer yapabilir.", flags: MessageFlags.Ephemeral });

            if (interaction.isButton() && interaction.customId === "stloca_setup_confirm") {
                const embed = interaction.message.embeds[0];
                const description = embed.description;
                const userIdMatch = description.match(/Sahip: <@!?(\d+)>/);
                const durationMatch = description.match(/Süre: \*\*(.+)\*\*/);

                if (!userIdMatch || !durationMatch) {
                    return interaction.reply({ content: "Lütfen önce tüm seçimleri yapın.", flags: MessageFlags.Ephemeral });
                }

                const modal = new ModalBuilder()
                    .setCustomId("stlocaSetupNameModal")
                    .setTitle("Streamer Loca İsim Ayarları")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("stlocaNameInput")
                                .setLabel("Streamer Loca Kanal İsmi")
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder("Örn: Kralın Yayın Locası (başına | otomatik eklenir)")
                                .setMinLength(2)
                                .setMaxLength(30)
                                .setRequired(true)
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("stlocaRoleNameInput")
                                .setLabel("Streamer Loca Rol İsmi")
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder("Örn: Kral Yayın Loca Üyesi")
                                .setMinLength(2)
                                .setMaxLength(32)
                                .setRequired(true)
                        )
                    );
                return interaction.showModal(modal);
            }

            // Modal submit — asıl streamer loca oluşturma
            if (interaction.isModalSubmit() && interaction.customId === "stlocaSetupNameModal") {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                const embed = interaction.message.embeds[0];
                const description = embed.description;
                const userIdMatch = description.match(/Sahip: <@!?(\d+)>/);
                const durationMatch = description.match(/Süre: \*\*(.+)\*\*/);

                if (!userIdMatch || !durationMatch) {
                    return interaction.editReply({ content: "Seçimler bulunamadı, lütfen tekrar deneyin." });
                }

                const targetUserId = userIdMatch[1];
                const durationLabel = durationMatch[1];
                const rawChannelName = interaction.fields.getTextInputValue("stlocaNameInput").trim();
                const channelName = rawChannelName.startsWith("|") ? rawChannelName : `| ${rawChannelName}`;
                const roleName = interaction.fields.getTextInputValue("stlocaRoleNameInput");

                // Zaten streamer locası var mı?
                const existingLoca = await STREAMER_LOCAS.findOne({ _id: targetUserId, guildID: interaction.guild.id });
                if (existingLoca && existingLoca.channelId) {
                    const existCh = interaction.guild.channels.cache.get(existingLoca.channelId);
                    if (existCh) return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu kullanıcının zaten aktif bir streamer locası var: ${existCh}` });
                    if (existingLoca.roleId) { const r = interaction.guild.roles.cache.get(existingLoca.roleId); if (r) await r.delete().catch(() => {}); }
                    await STREAMER_LOCAS.findByIdAndDelete(existingLoca._id);
                }

                let expirationTime;
                if (durationLabel === "Sınırsız") {
                    expirationTime = moment().add(10, "years").toDate();
                } else {
                    const durationMap = {
                        "1 Gün": [1, "day"], "3 Gün": [3, "days"], "1 Hafta": [1, "week"],
                        "2 Hafta": [2, "weeks"], "1 Ay": [1, "month"], "3 Ay": [3, "months"],
                        "6 Ay": [6, "months"], "1 Yıl": [1, "year"]
                    };
                    const dur = durationMap[durationLabel];
                    if (!dur) return interaction.editReply({ content: "Geçersiz süre." });
                    expirationTime = moment().add(dur[0], dur[1]).toDate();
                }

                // Streamer kategorisi — bot ayarlarında zaten tanımlı
                const streamerCategoryId = _set.streamerKategorisi;
                if (!streamerCategoryId) {
                    return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Streamer kategorisi ayarlı değil. Önce \`.setup streamerKategorisi\` ile tanımlayın.` });
                }
                const category = interaction.guild.channels.cache.get(streamerCategoryId);
                if (!category || category.type !== ChannelType.GuildCategory) {
                    return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Streamer kategorisi bulunamadı.` });
                }

                if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
                    return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Botun \`Rolleri Yönet\` yetkisi yok, rol oluşturulamıyor.` });
                }

                // Streamer loca rolü oluştur
                let roleCreateError = null;
                const locaRole = await interaction.guild.roles.create({
                    name: roleName,
                    reason: `Streamer loca rolü: ${channelName} (stlocatanımla - ${interaction.user.tag})`
                }).catch(err => { roleCreateError = err; console.error("[stlocatanımla] Rol oluşturma hatası:", err); return null; });

                if (!locaRole) {
                    const errMsg = roleCreateError?.message ? ` (${roleCreateError.message})` : "";
                    return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Rol oluşturulamadı${errMsg}. Botun yeterli yetkiye sahip olduğundan ve sunucu rol limitine (250) ulaşılmadığından emin olun.` });
                }

                const targetMember = interaction.guild.members.cache.get(targetUserId) || await interaction.guild.members.fetch(targetUserId).catch(() => null);
                if (targetMember) await targetMember.roles.add(locaRole).catch(() => {});

                const permissionOverwrites = [
                    { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.Connect] },
                    { id: targetUserId, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream, PermissionFlagsBits.MuteMembers, PermissionFlagsBits.DeafenMembers, PermissionFlagsBits.MoveMembers] },
                    { id: locaRole.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream, PermissionFlagsBits.ViewChannel] },
                ];
                if (_set.jailRolü) permissionOverwrites.push({ id: _set.jailRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                if (_set.underworldRolü) permissionOverwrites.push({ id: _set.underworldRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                if (_set.şüpheliRolü) permissionOverwrites.push({ id: _set.şüpheliRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                if (_set.kayıtsızRolleri && Array.isArray(_set.kayıtsızRolleri)) {
                    _set.kayıtsızRolleri.forEach(rId => {
                        permissionOverwrites.push({ id: rId, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                    });
                }

                let channelCreateError = null;
                const targetChannel = await interaction.guild.channels.create({
                    name: channelName,
                    type: ChannelType.GuildVoice,
                    parent: category.id,
                    permissionOverwrites: permissionOverwrites,
                }).catch(err => { channelCreateError = err; console.error("[stlocatanımla] Kanal oluşturma hatası:", err); return null; });

                if (!targetChannel) {
                    await locaRole.delete().catch(() => {});
                    const errMsg = channelCreateError?.message ? ` (${channelCreateError.message})` : "";
                    return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal oluşturulamadı${errMsg}. Botun \`Kanalları Yönet\` yetkisi olduğundan emin olun.` });
                }

                await STREAMER_LOCAS.create({
                    _id: targetUserId,
                    guildID: interaction.guild.id,
                    channelId: targetChannel.id,
                    roleId: locaRole.id,
                    expirationTime: expirationTime,
                    banned: [],
                    managers: [],
                    originalOverwrites: []
                });

                await interaction.editReply({
                    content: `${interaction.guild.emojiGöster(emojiler.Onay)}  <@${targetUserId}> için **${channelName}** streamer locası başarıyla oluşturuldu! (Streamer oda sahipliği sisteminden muaf)\nRol: **${roleName}**\nBitiş: <t:${Math.floor(expirationTime.getTime() / 1000)}:R>`
                });

                await interaction.message.edit({
                    content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Streamer loca tanımlandı: **${channelName}** → <@${targetUserId}>`,
                    embeds: [], components: []
                }).catch(() => {});

                const logChannel = interaction.guild.kanalBul("streamer-log") || interaction.guild.kanalBul("stloca-log");
                if (logChannel) {
                    logChannel.send({
                        embeds: [new genEmbed()
                            .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                            .setDescription(`Bir streamer locası manuel olarak tanımlandı.`)
                            .addFields(
                                { name: "Tanımlayan", value: `${interaction.user} (${interaction.user.id})`, inline: true },
                                { name: "Sahip", value: `<@${targetUserId}> (${targetUserId})`, inline: true },
                                { name: "Kanal", value: `${targetChannel.name} (${targetChannel.id})`, inline: true },
                                { name: "Rol", value: `${locaRole.name} (${locaRole.id})`, inline: true },
                                { name: "Bitiş", value: `<t:${Math.floor(expirationTime.getTime() / 1000)}:F>`, inline: false }
                            )
                            .setColor("Green")
                            .setTimestamp()
                        ]
                    }).catch(() => {});
                }
            } else if (interaction.customId === "stloca_setup_user" || interaction.customId === "stloca_setup_duration") {
                const embed = interaction.message.embeds[0];
                let description = embed.description;

                if (interaction.customId === "stloca_setup_user") {
                    const selectedUserId = interaction.values[0];
                    description = description.replace(/Sahip: .*/, `Sahip: <@${selectedUserId}>`);
                } else if (interaction.customId === "stloca_setup_duration") {
                    const selectedDuration = interaction.values[0];
                    const labels = {
                        "1d": "1 Gün", "3d": "3 Gün", "1w": "1 Hafta", "2w": "2 Hafta",
                        "1m": "1 Ay", "3m": "3 Ay", "6m": "6 Ay", "1y": "1 Yıl", "inf": "Sınırsız"
                    };
                    description = description.replace(/Süre: .*/, `Süre: **${labels[selectedDuration]}**`);
                }

                const newEmbed = new genEmbed()
                    .setTitle(embed.title)
                    .setDescription(description)
                    .setColor(embed.color);

                await interaction.update({ embeds: [newEmbed] });
            }
        });
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const guildSettings = await GUILD_SETTINGS.findOne({ guildID: message.guild.id });
        const _set = guildSettings?.Ayarlar || {};
        const isStaff = _set.staff?.includes(message.author.id) ||
            (global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(message.author.id));

        if (!isStaff) return message.reply({ content: "Bu komutu kullanmak için yetkiniz bulunmamaktadır." }).then(x => setTimeout(() => x.delete(), 5000));

        if (!_set.streamerKategorisi) {
            return message.reply({ content: "Streamer kategorisi ayarlı değil. Önce `.setup streamerKategorisi` ile tanımlayın." }).then(x => setTimeout(() => x.delete(), 5000));
        }

        const embed = new genEmbed()
            .setTitle("Streamer Loca Tanımlama Paneli")
            .setDescription("Lütfen aşağıdan streamer loca sahibi olacak üyeyi ve süreyi seçin.\nKanal ve rol, onayladığınızda streamer kategorisi içinde otomatik oluşturulacak ve streamer oda sahipliği sisteminden muaf tutulacak.\n\nSahip: **Seçilmedi**\nSüre: **Seçilmedi**")
            .setColor("Blurple");

        const userRow = new ActionRowBuilder().addComponents(
            new UserSelectMenuBuilder().setCustomId("stloca_setup_user").setPlaceholder("Sahibi Seçin").setMaxValues(1)
        );

        const durationRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("stloca_setup_duration")
                .setPlaceholder("Süreyi Seçin")
                .addOptions([
                    { label: "1 Gün", value: "1d" },
                    { label: "3 Gün", value: "3d" },
                    { label: "1 Hafta", value: "1w" },
                    { label: "2 Hafta", value: "2w" },
                    { label: "1 Ay", value: "1m" },
                    { label: "3 Ay", value: "3m" },
                    { label: "6 Ay", value: "6m" },
                    { label: "1 Yıl", value: "1y" },
                    { label: "Sınırsız", value: "inf" },
                ])
        );

        const confirmRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("stloca_setup_confirm").setLabel("Streamer Locayı Tanımla").setStyle(ButtonStyle.Success).setEmoji(message.guild.emojiGöster(emojiler.Onay)?.id || "✅")
        );

        await message.channel.send({
            embeds: [embed],
            components: [userRow, durationRow, confirmRow]
        });
    }
};

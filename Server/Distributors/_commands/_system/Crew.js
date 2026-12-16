const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, PermissionFlagsBits } = require("discord.js");
const Crews = require('../../../../Global/Databases/Schemas/Others/Crew/_index.schema');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "ekip",
    Komut: ["crew"],
    Kullanim: "ekip",
    Aciklama: "Ekip yönetim sistemi.",
    Kategori: "admin",
    Extend: true,

    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        // Otomatik rol kontrolü için listenerlar
        client.on("raw", async (packet) => {
            if (packet.t !== 'GUILD_MEMBER_UPDATE') return;
            const guildId = packet.d.guild_id;
            if (guildId !== client.sistem.SERVER.ID) return;

            const userId = packet.d.user?.id;
            if (!userId) return;

            const crews = await Crews.find({ guildID: guildId }); // Kayıtlı tüm badge ekiplerini çek
            if (crews.length === 0) return;

            const { primaryGuildData, primaryGuildId } = global.getPrimaryGuild(packet);
            const identityEnabled = primaryGuildData.identity_enabled;

            const guild = client.guilds.cache.get(guildId);
            const member = guild?.members.cache.get(userId) || await guild?.members.fetch(userId).catch(() => null);
            for (const crew of crews) {
                // Eğer crewGuildID boşsa otomatik rol verme/alma yapma
                if (!crew.crewGuildID || crew.crewGuildID.trim() === "") continue;

                const role = guild.roles.cache.get(crew.rol);
                if (!role) continue;

                const hasBadge = identityEnabled && primaryGuildId === crew.crewGuildID;
                const isExcluded = member.permissions.has(PermissionFlagsBits.Administrator) ||
                    (global.roller.jailRolü && member.roles.cache.has(global.roller.jailRolü)) ||
                    (global.roller.yasaklıTagRolü && member.roles.cache.has(global.roller.yasaklıTagRolü)) ||
                    (global.roller.underworldRolü && member.roles.cache.has(global.roller.underworldRolü));

                if (hasBadge && !isExcluded) {
                    if (!member.roles.cache.has(role.id)) await member.roles.add(role.id).catch(() => { });
                } else if (member.roles.cache.has(role.id)) {
                    await member.roles.remove(role.id).catch(() => { });
                }
            }
        });

        client.on("interactionCreate", async (interaction) => {
            const relevantCustomIds = ["ekip_ekle_btn", "ekip_ekle_modal", "ekip_sil_menu", "ekip_detay_menu", "ekip_sil_btn", "ekip_tarama_btn"];
            if (!interaction.isButton() && !interaction.isModalSubmit() && !interaction.isStringSelectMenu()) return;
            if (!relevantCustomIds.some(id => interaction.customId?.startsWith(id))) return;

            // Yetki kontrolü (Bot Staff & Owner)
            const guildSettings = await Settings.findOne({ guildID: interaction.guild.id });
            const _set = guildSettings?.Ayarlar || {};
            const isAuthorized = _set.staff?.includes(interaction.user.id) || (global.sistem?.owners?.includes(interaction.user.id));
            if (!isAuthorized) return interaction.reply({ content: "Bu işlemi sadece bot yetkilileri yapabilir.", flags: MessageFlags.Ephemeral });

            if (interaction.isButton() && interaction.customId === "ekip_ekle_btn") {
                const modal = new ModalBuilder()
                    .setCustomId("ekip_ekle_modal")
                    .setTitle("Yeni Ekip Ekle")
                    .addComponents(
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("ekip_name").setLabel("Ekip Adı").setStyle(TextInputStyle.Short).setRequired(true)),
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("ekip_guild_id").setLabel("Discord Guild ID (Opsiyonel)").setPlaceholder("Boş bırakılırsa otomatik rol verme olmaz").setStyle(TextInputStyle.Short).setRequired(false)),
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("ekip_role_id").setLabel("Verilecek Rol ID").setStyle(TextInputStyle.Short).setRequired(true))
                    );
                return interaction.showModal(modal);
            }

            if (interaction.isModalSubmit() && interaction.customId === "ekip_ekle_modal") {
                const name = interaction.fields.getTextInputValue("ekip_name");
                const crewGuildID = interaction.fields.getTextInputValue("ekip_guild_id") || "";
                const rolID = interaction.fields.getTextInputValue("ekip_role_id");

                if (!interaction.guild.roles.cache.has(rolID)) {
                    return interaction.reply({ content: "Geçersiz Rol ID!", flags: MessageFlags.Ephemeral });
                }

                await Crews.updateOne(
                    { crewGuildID: crewGuildID || name, guildID: interaction.guild.id },
                    { $set: { name, rol: rolID, crewGuildID: crewGuildID } },
                    { upsert: true }
                );

                // Eğer crewGuildID boşsa otomatik tarama yapma
                if (!crewGuildID || crewGuildID.trim() === "") {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Onay)} **${name}** ekibi eklendi. Guild ID belirtilmediği için otomatik rol dağıtımı yapılmayacak.`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                await interaction.reply({ content: `**${name}** ekibi eklendi. Rozeti takan üyeler taranıyor ve roller dağıtılıyor...`, flags: MessageFlags.Ephemeral });

                const guild = interaction.guild;
                const role = guild.roles.cache.get(rolID);
                if (role) {
                    let count = 0;
                    let allMembers = [];
                    let after = null;

                    // Tüm üyeleri API'den topluca çek
                    try {
                        do {
                            const query = after ? `?limit=1000&after=${after}` : `?limit=1000`;
                            const fetchedMembers = await client.rest.get(`/guilds/${guild.id}/members${query}`);
                            if (!fetchedMembers || fetchedMembers.length === 0) break;
                            allMembers = allMembers.concat(fetchedMembers);
                            after = fetchedMembers.length === 1000 ? fetchedMembers[fetchedMembers.length - 1].user.id : null;
                        } while (after);
                    } catch (err) {
                        return interaction.editReply({ content: `Hata: Üyeler çekilirken bir sorun oluştu.` });
                    }

                    const totalMembers = allMembers.length;
                    let processed = 0;

                    const progressBar = (value, maxValue, size) => {
                        const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
                        const emptyProgress = size - progress > 0 ? size - progress : 0;
                        const emojiler = global.emojiler || {};
                        const progressStart = value > 0 ? (guild.emojiGöster(emojiler.Terfi?.başlamaBar) || "▰") : (guild.emojiGöster(emojiler.Terfi?.başlangıçBar) || "▱");
                        const progressText = (guild.emojiGöster(emojiler.Terfi?.doluBar) || "▰").repeat(progress);
                        const emptyProgressText = (guild.emojiGöster(emojiler.Terfi?.boşBar) || "▱").repeat(emptyProgress);
                        const progressEnd = emptyProgress === 0 ? (guild.emojiGöster(emojiler.Terfi?.doluBitişBar) || "▰") : (guild.emojiGöster(emojiler.Terfi?.boşBitişBar) || "▱");
                        return progressStart + progressText + emptyProgressText + progressEnd;
                    };

                    for (const memberData of allMembers) {
                        processed++;
                        if (!memberData.user.bot) {
                            const primaryGuildData = memberData.user?.primary_guild || {};
                            const primaryGuildId = primaryGuildData.identity_guild_id || null;
                            const identityEnabled = primaryGuildData.identity_enabled ?? false;

                            if (identityEnabled && primaryGuildId === crewGuildID) {
                                const member = guild.members.cache.get(memberData.user.id);
                                if (member && !member.roles.cache.has(role.id)) {
                                    const isExcluded = member.permissions.has(PermissionFlagsBits.Administrator) ||
                                        (global.roller.jailRolü && member.roles.cache.has(global.roller.jailRolü)) ||
                                        (global.roller.yasaklıTagRolü && member.roles.cache.has(global.roller.yasaklıTagRolü)) ||
                                        (global.roller.underworldRolü && member.roles.cache.has(global.roller.underworldRolü));

                                    if (!isExcluded) {
                                        await member.roles.add(role.id).catch(() => { });
                                        count++;
                                    }
                                }
                            }
                        }

                        if (processed % 50 === 0 || processed === totalMembers) {
                            const percentage = Math.round((processed / totalMembers) * 100);
                            const bar = progressBar(processed, totalMembers, 8);
                            await interaction.editReply({
                                content: `**${name}** ekibi için üye taraması yapılıyor...\n\n${bar} **${percentage}%** (\`${processed}/${totalMembers}\`)\n\nTanımlanan rol: **${count}** üyeye verildi.`
                            }).catch(() => { });
                        }
                    }

                    return interaction.editReply({ content: `${guild.emojiGöster(emojiler.Onay)} Tarama tamamlandı! **${count}** üyeye ekip rolü otomatik olarak tanımlandı.` }).catch(() => { });
                }
            }

            if (interaction.isStringSelectMenu() && interaction.customId === "ekip_detay_menu") {
                const selectedCrewId = interaction.values[0];
                const crew = await Crews.findById(selectedCrewId);
                if (!crew) return interaction.reply({ content: "Ekip bulunamadı.", flags: MessageFlags.Ephemeral });

                const role = interaction.guild.roles.cache.get(crew.rol);
                const roleMembers = role ? role.members : [];
                const inVoice = roleMembers.filter(m => m.voice.channel);
                const notInVoice = roleMembers.filter(m => !m.voice.channel);

                const embed = new genEmbed()
                    .setTitle(`${interaction.guild.emojiGöster(emojiler.Icon) || "🎭"} ${crew.name} Ekip Detayları`)
                    .setDescription(`**Ekip Bilgisi:** ${crew.name} ekibinin güncel durumunu aşağıdan inceleyebilirsiniz.\n\n` +
                        `${interaction.guild.emojiGöster(emojiler.miniicon) || "📋"} **Badge/Guild ID:** \`${crew.crewGuildID || "Belirtilmemiş"}\`\n` +
                        `${interaction.guild.emojiGöster(emojiler.miniicon) || "📌"} **Ekip Rolü:** ${role ? role : "Silinmiş Rol"}`)
                    .addFields(
                        { name: `${interaction.guild.emojiGöster(emojiler.miniicon) || "👥"} Toplam Üye`, value: `**${roleMembers.size || 0}** kişi`, inline: true },
                        { name: `${interaction.guild.emojiGöster(emojiler.miniicon) || "🔊"} Seste Olan`, value: `**${inVoice.size || 0}** kişi`, inline: true },
                        { name: `${interaction.guild.emojiGöster(emojiler.miniicon) || "🔇"} Seste Olmayan`, value: `**${notInVoice.size || 0}** kişi`, inline: true }
                    )
                    .setColor("#5865F2")
                    .setFooter({ text: `${interaction.user.username} tarafından inceleniyor`, iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
                    .setTimestamp();

                // Seste olan üyeleri göster
                if (inVoice.size > 0) {
                    const inVoiceList = inVoice.map(m => `${m} (\`${m.id}\`) ${interaction.guild.emojiGöster(emojiler.Onay) || "🔊"}`).slice(0, 10).join("\n");
                    embed.addFields({
                        name: `${interaction.guild.emojiGöster(emojiler.Onay) || "🔊"} Seste Olan Üyeler`,
                        value: inVoiceList + (inVoice.size > 10 ? `\n*...ve ${inVoice.size - 10} kişi daha*` : ""),
                        inline: false
                    });
                }

                // Seste olmayan üyeleri göster
                if (notInVoice.size > 0) {
                    const notInVoiceList = notInVoice.map(m => `${m} (\`${m.id}\`) ${interaction.guild.emojiGöster(emojiler.Iptal) || "🔇"}`).slice(0, 10).join("\n");
                    embed.addFields({
                        name: `${interaction.guild.emojiGöster(emojiler.Iptal) || "🔇"} Seste Olmayan Üyeler`,
                        value: notInVoiceList + (notInVoice.size > 10 ? `\n*...ve ${notInVoice.size - 10} kişi daha*` : ""),
                        inline: false
                    });
                }

                const buttons = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`ekip_tarama_btn_${crew._id}`).setLabel("Tarama Başlat").setEmoji(interaction.guild.emojiGöster(emojiler.Terfi?.Arven_cfwin)?.id || "🔍").setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId(`ekip_sil_btn_${crew._id}`).setLabel("Ekibi Sil").setEmoji(interaction.guild.emojiGöster(emojiler.Iptal)?.id || "🗑️").setStyle(ButtonStyle.Danger)
                );

                return interaction.reply({ embeds: [embed], components: [buttons], flags: MessageFlags.Ephemeral });
            }

            if (interaction.isButton() && interaction.customId.startsWith("ekip_tarama_btn_")) {
                const crewId = interaction.customId.replace("ekip_tarama_btn_", "");
                const crew = await Crews.findById(crewId);
                if (!crew) return interaction.reply({ content: "Ekip bulunamadı.", flags: MessageFlags.Ephemeral });

                // Eğer crewGuildID boşsa tarama yapılamaz
                if (!crew.crewGuildID || crew.crewGuildID.trim() === "") {
                    return interaction.reply({
                        content: `${interaction.guild.emojiGöster(emojiler.Iptal)} **${crew.name}** ekibi için Guild ID tanımlanmadığı için tarama yapılamaz. Lütfen ekibi yeniden oluşturun ve Guild ID belirtin.`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                const guild = interaction.guild;
                const role = guild.roles.cache.get(crew.rol);
                if (!role) return interaction.reply({ content: "Ekip rolü bulunamadı!", flags: MessageFlags.Ephemeral });

                const emptyBar = (guild.emojiGöster(emojiler.Terfi?.başlangıçBar) || "▱") +
                    (guild.emojiGöster(emojiler.Terfi?.boşBar) || "▱").repeat(8) +
                    (guild.emojiGöster(emojiler.Terfi?.boşBitişBar) || "▱");

                await interaction.reply({
                    content: `**${crew.name}** ekibi için tarama başlatılıyor...\n\n${emptyBar} **0%** (\`0/?\`)\n\nRol verilen: **0** kişi`,
                    flags: MessageFlags.Ephemeral
                });

                let foundMembers = [];
                let allMembers = [];
                let after = null;

                // Tüm üyeleri API'den çek (1000'er 1000'er)
                try {
                    do {
                        const query = after ? `?limit=1000&after=${after}` : `?limit=1000`;
                        const fetchedMembers = await client.rest.get(`/guilds/${guild.id}/members${query}`);

                        if (!fetchedMembers || fetchedMembers.length === 0) break;

                        allMembers = allMembers.concat(fetchedMembers);
                        after = fetchedMembers.length === 1000 ? fetchedMembers[fetchedMembers.length - 1].user.id : null;
                    } while (after);
                } catch (err) {
                    return interaction.editReply({ content: `Hata: Üyeler alınırken bir sorun oluştu. (${err.message})` });
                }

                const totalMembers = allMembers.length;
                let processed = 0;

                const progressBar = (value, maxValue, size) => {
                    const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
                    const emptyProgress = size - progress > 0 ? size - progress : 0;
                    const emojiler = global.emojiler || {};
                    const progressStart = value > 0 ? (guild.emojiGöster(emojiler.Terfi?.başlamaBar) || "▰") : (guild.emojiGöster(emojiler.Terfi?.başlangıçBar) || "▱");
                    const progressText = (guild.emojiGöster(emojiler.Terfi?.doluBar) || "▰").repeat(progress);
                    const emptyProgressText = (guild.emojiGöster(emojiler.Terfi?.boşBar) || "▱").repeat(emptyProgress);
                    const progressEnd = emptyProgress === 0 ? (guild.emojiGöster(emojiler.Terfi?.doluBitişBar) || "▰") : (guild.emojiGöster(emojiler.Terfi?.boşBitişBar) || "▱");
                    return progressStart + progressText + emptyProgressText + progressEnd;
                };

                // Üyeleri kontrol et
                for (const memberData of allMembers) {
                    processed++;

                    if (!memberData.user.bot) {
                        const primaryGuildData = memberData.user?.primary_guild || {};
                        const primaryGuildId = primaryGuildData.identity_guild_id || null;
                        const identityEnabled = primaryGuildData.identity_enabled ?? false;

                        // Sadece guild badge'i olan AMA rolü olmayan kişileri bul
                        if (identityEnabled && primaryGuildId === crew.crewGuildID) {
                            const guildMember = guild.members.cache.get(memberData.user.id);
                            if (guildMember && !guildMember.roles.cache.has(role.id)) {
                                const isExcluded = guildMember.permissions.has(PermissionFlagsBits.Administrator) ||
                                    (global.roller.jailRolü && guildMember.roles.cache.has(global.roller.jailRolü)) ||
                                    (global.roller.yasaklıTagRolü && guildMember.roles.cache.has(global.roller.yasaklıTagRolü)) ||
                                    (global.roller.underworldRolü && guildMember.roles.cache.has(global.roller.underworldRolü));

                                if (!isExcluded) {
                                    foundMembers.push(guildMember);
                                    // Rol ver
                                    await guildMember.roles.add(role.id).catch(() => { });
                                }
                            }
                        }
                    }

                    // Her 50 üyede bir progres barı güncelle
                    if (processed % 50 === 0 || processed === totalMembers) {
                        const percentage = Math.round((processed / totalMembers) * 100);
                        const bar = progressBar(processed, totalMembers, 8);
                        await interaction.editReply({
                            content: `**${crew.name}** ekibi için üye taraması yapılıyor...\n\n${bar} **${percentage}%** (\`${processed}/${totalMembers}\`)\n\nRol verilen: **${foundMembers.length}** kişi`
                        }).catch(() => { });
                    }
                }

                // Sonuç embed'i
                const resultEmbed = new genEmbed()
                    .setTitle(`${guild.emojiGöster(emojiler.Onay) || "✅"} Tarama Tamamlandı`)
                    .setDescription(`**${crew.name}** ekibi için tarama tamamlandı.\n\n` +
                        `${guild.emojiGöster(emojiler.miniicon) || "📋"} **Rol Verilen:** \`${foundMembers.length}\` kişi\n\n` +
                        `*Guild badge'i olan ama rolü olmayan kişilere rol verildi.*`)
                    .setColor("#43B581")
                    .setTimestamp();

                if (foundMembers.length > 0) {
                    const memberList = foundMembers.slice(0, 20).map(m => `${m} (\`${m.id}\`)`).join("\n");
                    resultEmbed.addFields({
                        name: `${guild.emojiGöster(emojiler.Onay) || "✅"} Rol Verilen Üyeler`,
                        value: memberList + (foundMembers.length > 20 ? `\n*...ve ${foundMembers.length - 20} kişi daha*` : ""),
                        inline: false
                    });
                }

                return interaction.editReply({ content: null, embeds: [resultEmbed] });
            }

            if (interaction.isButton() && interaction.customId.startsWith("ekip_sil_btn_")) {
                const crewId = interaction.customId.replace("ekip_sil_btn_", "");
                await Crews.findByIdAndDelete(crewId);
                return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} Ekip başarıyla silindi.`, embeds: [], components: [] });
            }
        });
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const guildSettings = await Settings.findOne({ guildID: message.guild.id });
        const _set = guildSettings?.Ayarlar || {};
        const isAuthorized = _set.staff?.includes(message.author.id) || (global.sistem?.owners?.includes(message.author.id));

        if (!isAuthorized) return message.reply({ content: `Bu komutu kullanmak için yetkiniz bulunmamaktadır. ${message.guild.emojiGöster(emojiler.Iptal)}` }).then(x => setTimeout(() => x.delete(), 5000));

        const crews = await Crews.find({ guildID: message.guild.id });

        const embed = new genEmbed()
            .setTitle(`${message.guild.emojiGöster(emojiler.Icon) || "🎭"} Ekip Yönetim Paneli`)
            .setDescription(`Sunucuda bulunan badge (primary guild) ekiplerini buradan yönetebilirsiniz.\n\n` +
                `${message.guild.emojiGöster(emojiler.miniicon) || "📋"} **Ekip Sayısı:** \`${crews.length}\` adet ekip bulunmakta.\n` +
                `${message.guild.emojiGöster(emojiler.sarıYıldız) || "💡"} **Bilgi:** Aşağıdaki menüden bir ekip seçerek seste olan/olmayan üye detaylarını görebilirsiniz.`)
            .addFields(
                { name: `${message.guild.emojiGöster(emojiler.miniicon) || "📊"} Toplam Ekip`, value: `**${crews.length}**`, inline: true },
                { name: `${message.guild.emojiGöster(emojiler.miniicon) || "🛠️"} Durum`, value: crews.length > 0 ? "**Aktif**" : "**Eklenti Yok**", inline: true }
            )
            .setColor("#5865F2")
            .setThumbnail(message.guild.iconURL({ dynamic: true }))
            .setFooter({ text: `${message.author.username} tarafından kullanılıyor`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
            .setTimestamp();

        const components = [];

        if (crews.length > 0) {
            const menu = new StringSelectMenuBuilder()
                .setCustomId("ekip_detay_menu")
                .setPlaceholder("Detaylı bilgi için ekip seçin...")
                .addOptions(crews.map(c => ({
                    label: c.name,
                    value: String(c._id),
                    description: `ID: ${c.crewGuildID}`,
                    emoji: message.guild.emojiGöster(emojiler.sarıYıldız)?.id || "⭐"
                })));
            components.push(new ActionRowBuilder().addComponents(menu));
        }

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("ekip_ekle_btn").setLabel("Ekip Ekle").setEmoji(message.guild.emojiGöster(emojiler.Terfi?.Arven_cfwin)?.id || message.guild.emojiGöster(emojiler.Onay)?.id || "➕").setStyle(ButtonStyle.Success)
        );
        components.push(buttons);

        await message.channel.send({
            embeds: [embed],
            components: components
        });
    }
};
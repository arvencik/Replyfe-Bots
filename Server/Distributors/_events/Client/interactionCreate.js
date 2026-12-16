const { ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require("discord.js");
const StreamerSession = require('../../../../Global/Databases/Schemas/Plugins/Streamer.Session');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const StreamerSystemVoice = require('../Voice/Streamer.System');
const { genEmbed } = require('../../../../Global/Init/Embed');
const emojiler = require('../../../../Global/Settings/_emojis.json');
const requestCooldowns = new Map();

module.exports = async (interaction) => {
    if (!interaction.isButton() && !interaction.isUserSelectMenu() && !interaction.isStringSelectMenu()) return;
    if (!interaction.customId || !interaction.customId.startsWith('streamer_')) return;
    // Streamer rol menüsü ayrı handler'da (streamer.js onLoad), buradan atla
    if (interaction.customId === 'streamer_menu') return;
    try {
        const guildSettings = await GUILD_SETTINGS.findOne({ guildID: interaction.guildId });
        const isStreamerSystemOpen = guildSettings && guildSettings.Ayarlar && (guildSettings.Ayarlar.StreamerSystem === true);
        if (interaction.customId.startsWith('streamer_accept_') || interaction.customId.startsWith('streamer_deny_')) {
            const targetId = interaction.customId.split('_')[2];
            const accept = interaction.customId.includes('accept');
            const ownerSession = await StreamerSession.findOne({ ownerId: interaction.user.id, isActive: true });
            if (!ownerSession) return interaction.reply({ content: "Aktif bir yayınınız yok.", flags: MessageFlags.Ephemeral });
            if (accept) {
                if (!ownerSession.allowedUsers.includes(targetId)) {
                    ownerSession.allowedUsers.push(targetId);
                    await ownerSession.save();
                    const voiceChannel = interaction.guild.channels.cache.get(ownerSession.channelId);
                    if (voiceChannel && StreamerSystemVoice.syncSessionChannelPermissions) {
                        await StreamerSystemVoice.syncSessionChannelPermissions(voiceChannel, ownerSession, guildSettings?.Ayarlar?.streamerRolü).catch(() => { });
                    }
                    const target = interaction.guild.members.cache.get(targetId);
                    if (target) target.send("Yayın açma isteğiniz kabul edildi.").catch(() => { });
                }
                return interaction.update({ content: "İstek kabul edildi.", components: [] });
            } else {
                const target = interaction.guild.members.cache.get(targetId);
                if (target) target.send("Yayın açma isteğiniz reddedildi.").catch(() => { });
                return interaction.update({ content: "İstek reddedildi.", components: [] });
            }
        }
        if (!isStreamerSystemOpen) return interaction.reply({ content: "Streamer sistemi şu an devre dışı.", flags: MessageFlags.Ephemeral });
        const memberVoiceChannelId = interaction.member.voice.channelId;
        if (!memberVoiceChannelId) return interaction.reply({ content: "Bu işlemi yapmak için ilgili yayın odasında bulunmanız gerekmektedir.", flags: MessageFlags.Ephemeral });
        const session = await StreamerSession.findOne({ channelId: memberVoiceChannelId, isActive: true });
        if (!session) return interaction.reply({ content: "Bulunduğunuz kanalda aktif bir yayın oturumu bulunamadı.", flags: MessageFlags.Ephemeral });
        const isOwner = session.ownerId === interaction.user.id;
        // Request Button (Non-owners)
        if (interaction.customId === 'streamer_request') {
            if (requestCooldowns.has(interaction.user.id)) {
                const expiration = requestCooldowns.get(interaction.user.id);
                if (Date.now() < expiration) {
                    const timeLeft = (expiration - Date.now()) / 1000;

                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Lütfen tekrar istek göndermeden önce **${Math.ceil(timeLeft)}** saniye bekleyin.`, flags: MessageFlags.Ephemeral });
                }
            }
            requestCooldowns.set(interaction.user.id, Date.now() + 300000);
            setTimeout(() => requestCooldowns.delete(interaction.user.id), 300000);

            if (isOwner) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Zaten oda sahibisiniz.`, flags: MessageFlags.Ephemeral });
            if (session.allowedUsers.includes(interaction.user.id)) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Zaten yayın açma izniniz bulunuyor.`, flags: MessageFlags.Ephemeral });

            // Defer the reply to prevent 10062 (Unknown Interaction) if channel.send takes too long
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });

            try {
                const owner = interaction.guild.members.cache.get(session.ownerId);
                if (owner) {
                    const voiceChannel = interaction.guild.channels.cache.get(session.channelId);
                    if (!voiceChannel) return interaction.editReply({ content: "Ses kanalı bulunamadı." });

                    const row = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`streamer_req_accept_${interaction.user.id}`).setLabel('Kabul Et').setStyle(ButtonStyle.Success),
                        new ButtonBuilder().setCustomId(`streamer_req_deny_${interaction.user.id}`).setLabel('Reddet').setStyle(ButtonStyle.Danger)
                    );

                    const requestContent = `## ${interaction.guild.emojiGöster(global.emojiler.pc)} Yayın İzni İsteği
            

${interaction.guild.emojiGöster(global.emojiler.wortexx)} **İstek Gönderen:**
${interaction.user} (\`${interaction.user.id}\`) kullanıcısı yayına katılmak veya yayın açmak için izin istiyor.

||<@${session.ownerId}>||`;

                    const requestSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(requestContent)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: interaction.user.displayAvatarURL({ size: 512 })
                                }
                            })
                        );

                    const requestComponents = [
                        new ContainerBuilder()
                            .addSectionComponents(requestSection)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                            )
                            .addActionRowComponents(row)
                    ];

                    const msg = await voiceChannel.send({ components: requestComponents, flags: MessageFlags.IsComponentsV2 }).catch(err => {
                        console.error("Msg Send Error Details:", err);
                        return null;
                    });

                    if (!msg) return interaction.editReply({ content: `${appEmoji("wortex_Iptal") || "❌"} | İstek mesajı odaya gönderilemedi.` });

                    await interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} | Oda sahibine istek gönderildi.` });

                    const filter = i => i.customId.startsWith('streamer_req_') && i.user.id === session.ownerId;
                    const collector = msg.createMessageComponentCollector({ filter, time: 15000, max: 1 });

                    collector.on('collect', async i => {
                        try {
                            const isAccept = i.customId.includes('accept');
                            let responseContent = "";

                            if (isAccept) {
                                if (!session.allowedUsers.includes(interaction.user.id)) {
                                    session.allowedUsers.push(interaction.user.id);
                                    await session.save();
                                }
                                responseContent = `## ${interaction.guild.emojiGöster(global.emojiler.pc)} İstek Kabul Edildi
                            
${interaction.guild.emojiGöster(global.emojiler.Onay)} **${interaction.user}** kullanıcısının yayın isteği **kabul edildi**.`;

                            } else {
                                responseContent = `## ${interaction.guild.emojiGöster(global.emojiler.pc)} İstek Reddedildi
                            
${interaction.guild.emojiGöster(global.emojiler.Iptal)} **${interaction.user}** kullanıcısının yayın isteği **reddedildi**.`;
                            }

                            const responseSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(responseContent)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: interaction.user.displayAvatarURL({ size: 512 })
                                        }
                                    })
                                );

                            const responseContainer = new ContainerBuilder()
                                .addSectionComponents(responseSection);

                            await i.update({ content: "", components: [responseContainer], embeds: [] });
                            setTimeout(() => {
                                msg.delete().catch(deleteErr => console.error("Error deleting message after collector:", deleteErr));
                            }, 5000);
                        } catch (collectErr) {
                            console.error("Collector Interaction Error:", collectErr);
                        }
                    });

                    collector.on('end', async (collected, reason) => {
                        if (reason === 'time') {
                            await msg.delete().catch(deleteErr => console.error("Error deleting message after timeout:", deleteErr));
                        }
                    });

                    return;
                }
                return interaction.editReply({ content: "Oda sahibine ulaşılamadı." });
            } catch (err) {
                console.error("Streamer Request Logic Error:", err);
                if (!interaction.replied && !interaction.deferred) {
                    // Should not happen as we deferred, but just in case
                } else {
                    interaction.editReply({ content: "İşlem sırasında bir hata oluştu." }).catch(editErr => console.error("Error editing reply after request logic error:", editErr));
                }
            }
            return;
        }
        if (!isOwner) return interaction.reply({ content: "Bu işlemi sadece oda sahibi yapabilir.", flags: MessageFlags.Ephemeral });
        if (interaction.isButton()) {
            let placeholder = "";
            let menuId = "";
            if (interaction.customId === 'streamer_mute') { placeholder = "Susturulacak kullanıcıyı seçin"; menuId = "streamer_select_mute"; }
            if (interaction.customId === 'streamer_kick') { placeholder = "Atılacak kullanıcıyı seçin"; menuId = "streamer_select_kick"; }
            if (interaction.customId === 'streamer_allow_add') { placeholder = "İzin verilecek kullanıcıyı seçin"; menuId = "streamer_select_allow"; }
            if (interaction.customId === 'streamer_allow_remove') { placeholder = "İzni alınacak kullanıcıyı seçin"; menuId = "streamer_select_revoke"; }
            if (menuId) {
                const voiceChannel = interaction.guild.channels.cache.get(session.channelId);
                if (!voiceChannel) return interaction.reply({ content: "Ses kanalı bulunamadı.", flags: MessageFlags.Ephemeral });

                // Get members in channel, excluding bot and self if desired (keeping self is fine, usually excluding is better UI but request was only show users in channel)
                // Filter out bots to keep it clean for user selection
                const members = voiceChannel.members.filter(m => !m.user.bot && m.id !== interaction.user.id);

                if (members.size === 0) return interaction.reply({ content: "Odada işlem yapılabilecek başka üye yok.", flags: MessageFlags.Ephemeral });

                const options = members.map(m => new StringSelectMenuOptionBuilder()
                    .setLabel(m.displayName)
                    .setValue(m.id)
                    .setDescription(`ID: ${m.id}`)
                ).slice(0, 25); // Limit to 25

                const row = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId(menuId).setPlaceholder(placeholder).addOptions(options).setMinValues(1).setMaxValues(1)
                );
                return interaction.reply({ components: [row], flags: MessageFlags.Ephemeral });
            }
            if (interaction.customId === 'streamer_allowed_list') {
                // Filter out the owner from the list, as the owner is always allowed implicitly/explicitly
                // session.allowedUsers usually includes owner too, but if we want to show who was *given* permission:
                const allowedList = session.allowedUsers.filter(id => id !== session.ownerId);

                if (allowedList.length === 0) {
                    return interaction.reply({ content: "Bu yayında sizin dışınızda izin verilmiş kimse yok.", flags: MessageFlags.Ephemeral });
                }

                const allowedMembersText = allowedList.map(id => {
                    const member = interaction.guild.members.cache.get(id);
                    return member ? `• ${member} (\`${member.id}\`)` : `• ${id} (Sunucudan Ayrılmış)`;
                }).join('\n');

                return interaction.reply({ content: `**Yayın Açma İzni Olanlar:**\n${allowedMembersText}`, flags: MessageFlags.Ephemeral });
            }
            if (interaction.customId === 'streamer_transfer') {
                const voiceChannel = interaction.guild.channels.cache.get(session.channelId);
                if (!voiceChannel) return interaction.reply({ content: "Ses kanalı bulunamadı.", flags: MessageFlags.Ephemeral });

                const members = voiceChannel.members.filter(m => !m.user.bot && m.id !== interaction.user.id);

                if (members.size === 0) return interaction.reply({ content: "Odada işlem yapılabilecek başka üye yok.", flags: MessageFlags.Ephemeral });

                const options = members.map(m => new StringSelectMenuOptionBuilder()
                    .setLabel(m.displayName)
                    .setValue(m.id)
                    .setDescription(`ID: ${m.id}`)
                ).slice(0, 25);

                const row = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('streamer_select_transfer').setPlaceholder('Devredilecek kullanıcıyı seçin').addOptions(options).setMinValues(1).setMaxValues(1)
                );
                return interaction.reply({ components: [row], flags: MessageFlags.Ephemeral });
            }
        }
        if (interaction.isUserSelectMenu() || interaction.isStringSelectMenu()) {
            const targetId = interaction.values[0];
            const targetMember = interaction.guild.members.cache.get(targetId);
            if (!targetMember) return interaction.reply({ content: "Kullanıcı bulunamadı veya odadan ayrıldı.", flags: MessageFlags.Ephemeral });
            const logChannel = interaction.guild.channels.cache.find(c => c.name === "ses-log");
            if (interaction.customId === 'streamer_select_mute') {
                if (targetMember.voice.channelId !== session.channelId) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Kullanıcı odada değil.`, flags: MessageFlags.Ephemeral });
                const muteState = !targetMember.voice.serverMute;
                await targetMember.voice.setMute(muteState, "Streamer Owner Action");
                if (logChannel) {
                    const logEmbed = new genEmbed()
                        .setTitle("Streamer: Kullanıcı Susturma")
                        .setDescription(`${interaction.user} isimli oda sahibi işlem yaptı.`)
                        .addFields(
                            { name: "Kullanıcı", value: `${targetMember} (\`${targetMember.id}\`)`, inline: true },
                            { name: "İşlem", value: muteState ? "**Susturuldu**" : "**Susturma Kaldırıldı**", inline: true },
                            { name: "Oda", value: `\`${targetMember.voice.channel?.name || "Bilinmiyor"}\``, inline: true }
                        );
                    logChannel.send({ embeds: [logEmbed] });
                }
                return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} | ${targetMember} ${muteState ? "**susturuldu**" : "**susturulması kaldırıldı**"}.`, flags: MessageFlags.Ephemeral });
            }
            if (interaction.customId === 'streamer_select_kick') {
                if (targetMember.voice.channelId !== session.channelId) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Kullanıcı odada değil.`, flags: MessageFlags.Ephemeral });
                await targetMember.voice.disconnect("Streamer Owner Action");
                if (logChannel) {
                    const logEmbed = new genEmbed()
                        .setTitle("Streamer: Kullanıcı Atma")
                        .setDescription(`${interaction.user} isimli oda sahibi işlem yaptı.`)
                        .addFields(
                            { name: "Kullanıcı", value: `${targetMember} (\`${targetMember.id}\`)`, inline: true },
                            { name: "İşlem", value: "**Odadan Atıldı**", inline: true },
                            { name: "Oda", value: `\`${targetMember.voice.channel?.name || "Bilinmiyor"}\``, inline: true }
                        );
                    logChannel.send({ embeds: [logEmbed] });
                }
                return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} | ${targetMember} odadan **atıldı**.`, flags: MessageFlags.Ephemeral });
            }
            if (interaction.customId === 'streamer_select_allow') {
                if (!session.allowedUsers.includes(targetId)) {
                    session.allowedUsers.push(targetId);
                    await session.save();
                    const voiceChannel = interaction.guild.channels.cache.get(session.channelId);
                    if (voiceChannel && StreamerSystemVoice.syncSessionChannelPermissions) {
                        await StreamerSystemVoice.syncSessionChannelPermissions(voiceChannel, session, guildSettings?.Ayarlar?.streamerRolü).catch(() => { });
                    }
                    if (logChannel) {
                        const logEmbed = new genEmbed()
                            .setColor("Green")
                            .setTitle("Streamer: İzin Verildi")
                            .setDescription(`${interaction.user} isimli oda sahibi bir kullanıcıya yayın izni verdi.`)
                            .addFields(
                                { name: "Kullanıcı", value: `${targetMember} (\`${targetMember.id}\`)`, inline: true },
                                { name: "Oda", value: `\`${targetMember.voice.channel?.name || "Bilinmiyor"}\``, inline: true }
                            );
                        logChannel.send({ embeds: [logEmbed] });
                    }
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} | ${targetMember} yayın açma listesine **eklendi**.`, flags: MessageFlags.Ephemeral });
                }
                return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Kullanıcı zaten listede ekli.`, flags: MessageFlags.Ephemeral });
            }
            if (interaction.customId === 'streamer_select_revoke') {
                if (session.allowedUsers.includes(targetId)) {
                    session.allowedUsers = session.allowedUsers.filter(id => id !== targetId);
                    await session.save();
                    const voiceChannel = interaction.guild.channels.cache.get(session.channelId);
                    if (voiceChannel && StreamerSystemVoice.syncSessionChannelPermissions) {
                        await StreamerSystemVoice.syncSessionChannelPermissions(voiceChannel, session, guildSettings?.Ayarlar?.streamerRolü).catch(() => { });
                    }
                    if (logChannel) {
                        const logEmbed = new genEmbed()
                            .setColor("Red")
                            .setTitle("Streamer: İzin Alındı")
                            .setDescription(`${interaction.user} isimli oda sahibi bir kullanıcının yayın iznini geri aldı.`)
                            .addFields(
                                { name: "Kullanıcı", value: `${targetMember} (\`${targetMember.id}\`)`, inline: true },
                                { name: "Oda", value: `\`${targetMember.voice.channel?.name || "Bilinmiyor"}\``, inline: true }
                            );
                        logChannel.send({ embeds: [logEmbed] });
                    }
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} | ${targetMember} kullanıcısının yayın izni geri alındı.`, flags: MessageFlags.Ephemeral });
                }
            }
            if (interaction.customId === 'streamer_select_transfer') {
                if (targetMember.voice.channelId !== session.channelId) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Kullanıcı odada değil.`, flags: MessageFlags.Ephemeral });

                if (!targetMember.voice.streaming) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)} | Oda sahipliğini devredeceğiniz kişinin **yayın açmış olması** gerekmektedir.`, flags: MessageFlags.Ephemeral });

                session.ownerId = targetId;
                session.allowedUsers = [targetId];
                await session.save();
                const voiceChannel = interaction.guild.channels.cache.get(session.channelId);
                if (voiceChannel && StreamerSystemVoice.syncSessionChannelPermissions) {
                    await StreamerSystemVoice.syncSessionChannelPermissions(voiceChannel, session, guildSettings?.Ayarlar?.streamerRolü).catch(() => { });
                }

                if (logChannel) {
                    const logEmbed = new genEmbed()
                        .setColor("Orange")
                        .setTitle("Streamer: Sahiplik Devredildi")
                        .setDescription(`${interaction.user} isimli eski oda sahibi, sahipliği **${targetMember}** kullanıcısına devretti.`)
                        .addFields(
                            { name: "Yeni Sahip", value: `${targetMember} (\`${targetMember.id}\`)`, inline: true },
                            { name: "Oda", value: `\`${targetMember.voice.channel?.name || "Bilinmiyor"}\``, inline: true }
                        );
                    logChannel.send({ embeds: [logEmbed] });
                }

                try {
                    const channel = interaction.guild.channels.cache.get(session.channelId);
                    if (channel) {
                        if (channel.setStatus) await channel.setStatus(`📡 ${targetMember.displayName} Aktif oda sahibidir!!!`).catch(() => { });
                        else if (channel.setVoiceStatus) await channel.setVoiceStatus(`📡 ${targetMember.displayName} Aktif oda sahibidir!!!`).catch(() => { });
                        else await interaction.guild.client.rest.put(`/channels/${channel.id}/voice-status`, { body: { status: `📡 ${targetMember.displayName} Aktif oda sahibidir!!!` } }).catch(() => { });
                    }
                } catch (e) { }

                targetMember.send({ content: `${appEmoji("Mic") || "🎤"} | **${targetMember.voice.channel?.name}** odasının sahipliği size devredildi. Artık odayı siz yönetiyorsunuz.` }).catch(() => { });

                return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)} | Oda sahipliği başarıyla ${targetMember} kullanıcısına **devredildi**.`, flags: MessageFlags.Ephemeral });
            }
        }
    } catch (error) {
        console.error("Streamer Interaction Error:", error);
        if (!interaction.replied && !interaction.deferred) {
            interaction.reply({ content: "İşlem sırasında bir hata oluştu.", flags: MessageFlags.Ephemeral }).catch(() => { });
        }
    }
}
module.exports.config = {
    Event: "interactionCreate"
};

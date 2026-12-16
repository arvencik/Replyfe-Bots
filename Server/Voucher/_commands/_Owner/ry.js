const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, RoleSelectMenuBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const { ChannelType } = require("discord.js");
const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const GUARD_SETTINGS = require("../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings");
const ms = require('ms');

// Limit sistemi için Map
const roleLimitMap = new Map();

function getRoleManageLimit(guardSettings) {
    const cfg = guardSettings?.actionLimits?.rolegive;
    return {
        count: Number(cfg?.count) || 10,
        time: cfg?.time || "2m",
    };
}

module.exports = {
    Isim: "ry",
    Komut: ["rolYonet"],
    Kullanim: "ry <@arven/ID>",
    Aciklama: "Kullanıcıya rol verip veya geri almanızı sağlar.",
    Kategori: "kurucu",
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
        // Yetki kontrolü - Sadece kurucu, üst yönetim ve yükseltici roller
        const guildSettings = await GUILD_SETTINGS.findOne({ guildID: message.guild.id });
        if (!guildSettings) {
            return message.reply({ content: `Sunucu ayarları bulunamadı! ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        const kurucuRolleri = guildSettings.Ayarlar?.kurucuRolleri || [];
        const yükselticiRoller = guildSettings.Ayarlar?.yükselticiRoller || [];

        const userRoles = message.member.roles.cache.map(role => role.id);
        const isAdministrator = message.member.permissions.has(PermissionFlagsBits.Administrator);
        const hasPermission = userRoles.some(roleId =>
            kurucuRolleri.includes(roleId) ||
            yükselticiRoller.includes(roleId)
        ) || isAdministrator;

        if (!hasPermission) {
            return message.reply({ content: `Bu komutu kullanmak yeterli yetkiniz yok! ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        // Limit kontrolü - Administrator için limit yok
        const guardSettings = await GUARD_SETTINGS.findOne({ guildID: message.guild.id });
        if (!guardSettings) {
            return message.reply({ content: `Güvenlik ayarları bulunamadı! ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        let validLimits = [];
        if (!isAdministrator) {
            const userId = message.author.id;
            const currentTime = Date.now();
            const userLimits = roleLimitMap.get(userId) || [];

            // Eski limitleri temizle
            const limitCfg = getRoleManageLimit(guardSettings);
            validLimits = userLimits.filter(limit => currentTime - limit.timestamp < ms(limitCfg.time));

            if (validLimits.length >= limitCfg.count) {
                const timeLeft = ms(limitCfg.time) - (currentTime - validLimits[0].timestamp);
                return message.reply({ content: `Rol yönetimi limitiniz doldu! ${Math.ceil(timeLeft / 60000)} dakika sonra tekrar deneyin. ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
            }
        }

        // Kullanıcı kontrolü
        let targetUser = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!targetUser) return message.reply({ content: `Lütfen geçerli bir kullanıcı etiketleyin veya ID girin! ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

        // Kendi kendine rol verme kontrolü
        if (targetUser.id === message.author.id) {
            return message.reply({ content: `Kendi üzerinizde işlem yapamazsınız! ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        // Hedef kişinin senden yüksek / eşit rolde olmasını engelle
        const executorHighest = message.member.roles.highest;
        const targetHighest = targetUser.roles.highest;

        if (targetHighest && executorHighest && targetHighest.position >= executorHighest.position) {
            return message.reply({ content: `Rol yönetimi yapmaya çalıştığınız kişi sizden yüksek veya aynı yetki seviyesinde! ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        // Yüksek izinli rollerin kontrolü
        const memberRoles = message.member.roles.cache;
        const memberHighestRolePosition = memberRoles.size ? memberRoles.reduce((highest, role) => Math.max(highest, role.position), 0) : 0;

        // Yönetilebilir rolleri filtrele
        let manageableRoles = Array.from(message.guild.roles.cache
            .filter(role => role.name !== '@everyone' && role.position < memberHighestRolePosition)
            .values())
            .sort((a, b) => b.position - a.position);

        if (manageableRoles.length === 0) {
            return message.reply({ content: `Yönetebileceğiniz hiç rol bulunamadı! ${message.guild.emojiGöster(emojiler.Iptal)}`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        // Seçili roller için Set
        const selectedRoles = new Set();

        // Embed oluşturma fonksiyonu
        const generateEmbed = () => {
            // Kullanıcının mevcut rolleri
            const userCurrentRoles = targetUser.roles.cache
                .filter(role => manageableRoles.some(r => r.id === role.id))
                .map(role => role.name)
                .slice(0, 10);

            // Kalan limit hesaplama (Administrator için gösterilmez)
            let limitText = "Limitsiz";
            if (!isAdministrator && guardSettings) {
                const limitCfg = getRoleManageLimit(guardSettings);
                const remainingLimits = limitCfg.count - validLimits.length;
                limitText = `Kalan: **${remainingLimits}/${limitCfg.count}** | Süre: **${limitCfg.time}**`;
            }

            // Seçili rolleri göster
            let selectedRolesText = "Seçim yapılmadı";
            if (selectedRoles.size > 0) {
                const selectedRoleNames = Array.from(selectedRoles)
                    .map(roleId => {
                        const role = message.guild.roles.cache.get(roleId);
                        const hasRole = targetUser.roles.cache.has(roleId);
                        return role ? `${role.name} ${hasRole ? message.guild.emojiGöster(emojiler.Iptal) : message.guild.emojiGöster(emojiler.Onay)}` : "Bilinmeyen Rol";
                    })
                    .slice(0, 5);
                selectedRolesText = selectedRoleNames.join(", ");
                if (selectedRoles.size > 5) selectedRolesText += ` (+${selectedRoles.size - 5} daha)`;
            }

            const embed = new EmbedBuilder()
                .setTitle(`${message.guild.emojiGöster(emojiler.Icon) || message.guild.emojiGöster(emojiler.rubyBit) || "🎭"} Rol Yönetim Paneli`)
                .setDescription(`**Hedef Kullanıcı:** ${targetUser} (${targetUser.user.username})\n\n` +
                    `${message.guild.emojiGöster(emojiler.miniicon) || "📋"} **Mevcut Rolleri:** ${userCurrentRoles.length > 0 ? userCurrentRoles.join(", ") : "Yok"}\n` +
                    `${message.guild.emojiGöster(emojiler.Onay) || "✅"} **Seçili Roller:** ${selectedRolesText}\n\n` +
                    `Aşağıdaki menüden rolleri seçin (yazarak arayabilirsiniz), ardından **İşlemi Uygula** butonuna tıklayın. Rol kullanıcıda varsa çıkarılır, yoksa verilir.`)
                .addFields(
                    { name: `${message.guild.emojiGöster(emojiler.miniicon) || "📊"} Bilgiler`, value: `Toplam: **${manageableRoles.length}** rol`, inline: true },
                    { name: `${message.guild.emojiGöster(emojiler.sarıYıldız) || "⏰"} Limit`, value: limitText, inline: true },
                    { name: `${message.guild.emojiGöster(emojiler.miniicon) || "💡"} Kullanım`, value: `${message.guild.emojiGöster(emojiler.One) || "1️⃣"} Menüden rol(ler) seçin (yazarak arayabilirsiniz)\n${message.guild.emojiGöster(emojiler.Two) || "2️⃣"} **İşlemi Uygula** butonuna tıklayın\n${message.guild.emojiGöster(emojiler.Onay)} Rol varsa çıkarılır, yoksa verilir`, inline: false }
                )
                .setColor("#5865F2")
                .setThumbnail(targetUser.user.displayAvatarURL({ dynamic: true }))
                .setFooter({ text: `${message.author.username} tarafından kullanılıyor`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
                .setTimestamp();

            return embed;
        };

        // Role Select Menu oluşturma (Discord'un kendi arama özelliği)
        const createSelectMenu = () => {
            return new ActionRowBuilder().addComponents(
                new RoleSelectMenuBuilder()
                    .setCustomId('role_select')
                    .setPlaceholder('Rolleri seçin (yazarak arayabilirsiniz) - Çoklu seçim yapabilirsiniz')
                    .setMinValues(0)
                    .setMaxValues(25)
            );
        };

        // Butonların oluşturulması
        const createButtons = () => {
            const applyButton = new ButtonBuilder()
                .setCustomId('apply_roles')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(selectedRoles.size === 0);

            // Buton label için emoji ekle
            const applyEmoji = message.guild.emojiGöster(emojiler.Terfi?.arven_cfwin || emojiler.Onay);
            if (applyEmoji && typeof applyEmoji === 'object' && applyEmoji.id) {
                applyButton.setEmoji(applyEmoji.id);
            } else if (applyEmoji && typeof applyEmoji === 'string' && applyEmoji.includes(':')) {
                const emojiMatch = applyEmoji.match(/:(\d+):/);
                if (emojiMatch) applyButton.setEmoji(emojiMatch[1]);
            }
            applyButton.setLabel('İşlemi Uygula');

            const clearButton = new ButtonBuilder()
                .setCustomId('clear_selection')
                .setLabel('Seçimi Temizle')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(selectedRoles.size === 0);

            const clearEmoji = message.guild.emojiGöster(emojiler.Iptal);
            if (clearEmoji && typeof clearEmoji === 'object' && clearEmoji.id) {
                clearButton.setEmoji(clearEmoji.id);
            } else if (clearEmoji && typeof clearEmoji === 'string' && clearEmoji.includes(':')) {
                const emojiMatch = clearEmoji.match(/:(\d+):/);
                if (emojiMatch) clearButton.setEmoji(emojiMatch[1]);
            }

            return new ActionRowBuilder().addComponents([applyButton, clearButton]);
        };

        // Kapat butonu
        const createCloseButton = () => {
            const closeButton = new ButtonBuilder()
                .setCustomId('close')
                .setLabel('Paneli Kapat')
                .setStyle(ButtonStyle.Danger);

            const closeEmoji = message.guild.emojiGöster(emojiler.Iptal);
            if (closeEmoji && typeof closeEmoji === 'object' && closeEmoji.id) {
                closeButton.setEmoji(closeEmoji.id);
            } else if (closeEmoji && typeof closeEmoji === 'string' && closeEmoji.includes(':')) {
                const emojiMatch = closeEmoji.match(/:(\d+):/);
                if (emojiMatch) closeButton.setEmoji(emojiMatch[1]);
            }

            return new ActionRowBuilder().addComponents(closeButton);
        };

        // Embed mesajını gönder
        const embedMessage = await message.channel.send({
            embeds: [generateEmbed()],
            components: [createSelectMenu(), createButtons(), createCloseButton()],
            allowedMentions: { parse: [] }
        });

        // Collector
        const filter = interaction => interaction.user.id === message.author.id;
        const collector = embedMessage.createMessageComponentCollector({ filter, time: 300000 }); // 5 dakika

        collector.on('collect', async interaction => {
            try {
                // Role Select Menu işlemi
                if (interaction.isRoleSelectMenu() && interaction.customId === 'role_select') {
                    const selectedRoleIds = interaction.values;

                    // Seçili roller Set'ini güncelle - sadece yönetilebilir rolleri ekle
                    selectedRoles.clear();
                    selectedRoleIds.forEach(roleId => {
                        if (manageableRoles.some(r => r.id === roleId)) {
                            selectedRoles.add(roleId);
                        }
                    });

                    await interaction.update({
                        embeds: [generateEmbed()],
                        components: [createSelectMenu(), createButtons(), createCloseButton()]
                    });
                    return;
                }

                // Buton işlemleri
                if (interaction.isButton()) {
                    if (interaction.customId === 'apply_roles') {
                        if (selectedRoles.size === 0) {
                            return interaction.reply({ content: `Lütfen önce rol seçin! ${message.guild.emojiGöster(emojiler.Iptal)}`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                        }

                        await interaction.deferUpdate();

                        // Executor'un güncel en yüksek rol pozisyonunu canlı cache'den al
                        const freshExecutorRy = message.guild.members.cache.get(message.author.id);
                        const currentHighestPosition = freshExecutorRy
                            ? (freshExecutorRy.roles.cache.size ? freshExecutorRy.roles.cache.reduce((h, r) => Math.max(h, r.position), 0) : 0)
                            : memberHighestRolePosition;

                        const rolesToProcess = Array.from(selectedRoles)
                            .map(roleId => message.guild.roles.cache.get(roleId))
                            .filter(role => role && role.position < currentHighestPosition);

                        if (rolesToProcess.length === 0) {
                            return interaction.followUp({ content: `Seçilen roller geçersiz veya yönetilemez! ${message.guild.emojiGöster(emojiler.Iptal)}`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                        }

                        const addedRoles = [];
                        const removedRoles = [];
                        const failedRoles = [];

                        for (const role of rolesToProcess) {
                            try {
                                const hasRole = targetUser.roles.cache.has(role.id);

                                if (hasRole) {
                                    // Rol varsa çıkar
                                    await targetUser.roles.remove(role);
                                    removedRoles.push(role.name);
                                } else {
                                    // Rol yoksa ekle
                                    await targetUser.roles.add(role);
                                    addedRoles.push(role.name);
                                }

                                // Limit kaydı (Administrator için kaydetme)
                                if (!isAdministrator) {
                                    const newLimit = { timestamp: Date.now(), action: hasRole ? 'remove' : 'add', role: role.name, target: targetUser.user.username };
                                    const userId = message.author.id;
                                    const userLimits = roleLimitMap.get(userId) || [];
                                    userLimits.push(newLimit);
                                    roleLimitMap.set(userId, userLimits);
                                }

                                // Seçimden çıkar
                                selectedRoles.delete(role.id);
                            } catch (error) {
                                failedRoles.push(role.name);
                            }
                        }

                        // Limit kontrolü (Administrator için güncelleme yok)
                        if (!isAdministrator) {
                            const userId = message.author.id;
                            const limitCfg = getRoleManageLimit(guardSettings);
                            const updatedValidLimits = roleLimitMap.get(userId)?.filter(limit =>
                                Date.now() - limit.timestamp < ms(limitCfg.time)
                            ) || [];
                            roleLimitMap.set(userId, updatedValidLimits);
                            validLimits = updatedValidLimits;
                        }

                        let resultText = "";
                        if (addedRoles.length > 0) {
                            resultText += `${message.guild.emojiGöster(emojiler.Onay)} **${addedRoles.length}** rol eklendi: ${addedRoles.join(", ")}\n`;
                        }
                        if (removedRoles.length > 0) {
                            resultText += `${message.guild.emojiGöster(emojiler.Iptal)} **${removedRoles.length}** rol alındı: ${removedRoles.join(", ")}\n`;
                        }
                        if (failedRoles.length > 0) {
                            resultText += `${message.guild.emojiGöster(emojiler.Iptal)} **${failedRoles.length}** rol işlenemedi: ${failedRoles.join(", ")}\n`;
                        }

                        await interaction.followUp({ content: resultText, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });

                        // Embed'i güncelle
                        await embedMessage.edit({
                            embeds: [generateEmbed()],
                            components: [createSelectMenu(), createButtons(), createCloseButton()],
                            allowedMentions: { parse: [] }
                        });

                    } else if (interaction.customId === 'clear_selection') {
                        selectedRoles.clear();
                        await interaction.update({
                            embeds: [generateEmbed()],
                            components: [createSelectMenu(), createButtons(), createCloseButton()]
                        });

                    } else if (interaction.customId === 'close') {
                        await interaction.update({
                            components: []
                        });
                        await embedMessage.delete().catch(() => { });
                        collector.stop();
                    }
                }
            } catch (error) {
                console.error("Rol yönetim paneli hatası:", error);
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({ content: `Bir hata oluştu: ${error.message} ${message.guild.emojiGöster(emojiler.Iptal)}`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } }).catch(() => { });
                } else {
                    await interaction.followUp({ content: `Bir hata oluştu: ${error.message} ${message.guild.emojiGöster(emojiler.Iptal)}`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } }).catch(() => { });
                }
            }
        });

        collector.on('end', collected => {
            embedMessage.edit({
                components: [],
                allowedMentions: { parse: [] }
            }).catch(() => { });
        });
    }
};

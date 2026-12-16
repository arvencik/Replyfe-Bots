const { Client, Message, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js"); const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const { guildBackup } = require('../../../../Global/Init/Guild.Backup');
const roleBackup = require('../../../../Global/Databases/Schemas/Guards/Backup/Guild.Roles');
const guildSettings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const CategoryChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const TextChannels = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const VoiceChannels = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");

module.exports = {
    Isim: "rolentegre",
    Komut: ["rolentegre"],
    Kullanim: "rolentegre <rolID>",
    Aciklama: "Belirtilen role, seçilen izinleri belirli kategorilerdeki kanallara uygular.",
    Kategori: "-",
    Extend: false,

    onLoad: function (client) {
        // Gerekli yükleme işlemleri varsa burada yapılır.
    },

    onRequest: async function (client, message, args) {
        let veriData = await guildSettings.findOne({ guildID: message.guild.id });
        let sunucuData = veriData.Ayarlar;
        const embed = new genEmbed();

        if (!args[0] || isNaN(args[0]))
            return message.reply("Lütfen geçerli bir rol ID belirtin!");
        let rolBul = message.guild.roles.cache.get(args[0]);
        if (!rolBul)
            return message.reply("Belirtilen rol bulunamadı! " + appEmoji("Wortexred") + "");

        // Kategori izin seçenekleri
        const categoryPermOptions = [
            { label: "Kategoriyi Görüntüle ", value: "ViewChannel", description: "Kategori görünürlüğü izni 🟢", emoji: "ayarlar" },
            { label: "Kategoriyi Görüntüleyemesin ", value: "NO_ViewChannel", description: "Kategori görünürlüğü yasağı ⛔", emoji: "ayarlar" },
            { label: "Kategori Yönetimi ", value: "ManageChannels", description: "Kategori yönetim izni🟢", emoji: "ayarlar" },
            { label: "Kategori Yönetimi Yapılamasın ", value: "NO_ManageChannels", description: "Kategori yönetim yetkisi yasağı ⛔", emoji: "ayarlar" }
        ];

        // Metin kanalı izin seçenekleri
        const textChannelOptions = [
            { label: "Tepki Ekle ", value: "AddReactions", description: "Tepki ekleme izni 🟢", emoji: "ayarlar" },
            { label: "Tepki Eklenemesin ", value: "NO_AddReactions", description: "Tepki ekleme yasağı ⛔", emoji: "ayarlar" },
            { label: "Kanalı Görüntüle ", value: "ViewChannel", description: "Metin kanallarını görüntüleme izni 🟢", emoji: "ayarlar" },
            { label: "Kanalı Görüntüleyemesin ", value: "NO_ViewChannel", description: "Metin kanalı görüntüleme yasağı ⛔", emoji: "ayarlar" },
            { label: "Mesaj Gönder ", value: "SendMessages", description: "Mesaj gönderme izni 🟢", emoji: "ayarlar" },
            { label: "Mesaj Gönderilemesin ", value: "NO_SendMessages", description: "Mesaj gönderme yasağı ⛔", emoji: "ayarlar" },
            { label: "Mesajları Yönet ", value: "ManageMessages", description: "Mesajları yönetme izni 🟢", emoji: "ayarlar" },
            { label: "Mesajları Yönetemesin ", value: "NO_ManageMessages", description: "Mesaj yönetimi yasağı ⛔", emoji: "ayarlar" },
            { label: "Dosya Gönder ", value: "AttachFiles", description: "Dosya gönderme izni 🟢", emoji: "ayarlar" },
            { label: "Dosya Gönderilemesin ", value: "NO_AttachFiles", description: "Dosya gönderme yasağı ⛔", emoji: "ayarlar" },
            { label: "Geçmişi Oku ", value: "ReadMessageHistory", description: "Mesaj geçmişini okuma izni 🟢", emoji: "ayarlar" },
            { label: "Geçmişi Okuyamasın ", value: "NO_ReadMessageHistory", description: "Mesaj geçmişi okuma yasağı ⛔", emoji: "ayarlar" },
            { label: "Dış Emojileri Kullan ", value: "UseExternalEmojis", description: "Dış emojileri kullanma izni 🟢", emoji: "ayarlar" },
            { label: "Dış Emojileri Kullanamasın ", value: "NO_UseExternalEmojis", description: "Dış emojileri kullanma yasağı ⛔", emoji: "ayarlar" },
            { label: "Embed Link Kullan ", value: "EmbedLinks", description: "Embed link kullanma izni 🟢", emoji: "ayarlar" },
            { label: "Embed Link Kullanamasın ", value: "NO_EmbedLinks", description: "Embed link kullanma yasağı ⛔", emoji: "ayarlar" }
        ];

        // Ses kanalı izin seçenekleri
        const voiceChannelOptions = [
            { label: "Bağlan ", value: "Connect", description: "Ses kanalına bağlanma izni 🟢", emoji: "ayarlar" },
            { label: "Bağlanamasın ", value: "NO_Connect", description: "Ses kanalına bağlanma yasağı ⛔", emoji: "ayarlar" },
            { label: "Konuş ", value: "Speak", description: "Ses kanalında konuşma izni 🟢", emoji: "ayarlar" },
            { label: "Konuşamasın ", value: "NO_Speak", description: "Ses kanalında konuşma yasağı ⛔", emoji: "ayarlar" },
            { label: "Akışı İzle ", value: "Stream", description: "Ses akışını izleme izni 🟢", emoji: "ayarlar" },
            { label: "Akışı İzleyemesin ", value: "NO_Stream", description: "Ses akışı izleme yasağı ⛔", emoji: "ayarlar" },
            { label: "Ses Algılama ", value: "UseVAD", description: "Ses algılama izni 🟢", emoji: "ayarlar" },
            { label: "Ses Algılayamasın ", value: "NO_UseVAD", description: "Ses algılama yasağı ⛔", emoji: "ayarlar" },
            { label: "Üyeleri Sustur ", value: "MuteMembers", description: "Üyeleri susturma izni 🟢", emoji: "ayarlar" },
            { label: "Üyeleri Susturamasın ", value: "NO_MuteMembers", description: "Üyeleri susturma yasağı ⛔", emoji: "ayarlar" },
            { label: "Üyeleri Sağırlaştır ", value: "DeafenMembers", description: "Üyeleri sağırlaştırma izni 🟢", emoji: "ayarlar" },
            { label: "Üyeleri Sağırlaamasın", value: "NO_DeafenMembers", description: "Üyeleri sağırlaştırma yasağı ⛔", emoji: "ayarlar" },
            { label: "Üyeleri Taşı ", value: "MoveMembers", description: "Üyeleri taşıma izni 🟢", emoji: "ayarlar" },
            { label: "Üyeleri Taşıyamassın ", value: "NO_MoveMembers", description: "Üyeleri taşıma yasağı ⛔", emoji: "ayarlar" },
            { label: "Öncelikli Konuşmacı ", value: "PrioritySpeaker", description: "Öncelikli konuşma izni 🟢", emoji: "ayarlar" },
            { label: "Öncelikli Konuşmacı Olamasın ", value: "NO_PrioritySpeaker", description: "Öncelikli konuşma yasağı ⛔", emoji: "ayarlar" }
        ];

        // Kategori listesi menüsü: Sunucudaki tüm kategori kanallarını listele (emoji eklenmiş)
        const categoryListOptions = message.guild.channels.cache
            .filter(c => c.type === ChannelType.GuildCategory)
            .map(c => ({
                label: c.name.substring(0, 100),
                value: c.id,
                description: "Kategori seçimi",
                emoji: "📁"
            }));

        // Kategori menüsü, Discord'un 25 seçenek sınırını göz önünde bulundurarak hazırlanıyor.
        let categoryRows = [];
        if (categoryListOptions.length <= 25) {
            const categoryListMenu = new StringSelectMenuBuilder()
                .setCustomId('select_category_list')
                .setPlaceholder('İşlem uygulanacak kategorileri seçin')
                .setMinValues(1)
                .setMaxValues(Math.min(categoryListOptions.length, 25))
                .addOptions(categoryListOptions);
            categoryRows.push(new ActionRowBuilder().addComponents(categoryListMenu));
        } else {
            const half = Math.ceil(categoryListOptions.length / 2);
            const categoryListMenu1 = new StringSelectMenuBuilder()
                .setCustomId('select_category_list_1')
                .setPlaceholder('Kategori menüsü 1')
                .setMinValues(0)
                .setMaxValues(Math.min(half, 25))
                .addOptions(categoryListOptions.slice(0, half));
            const categoryListMenu2 = new StringSelectMenuBuilder()
                .setCustomId('select_category_list_2')
                .setPlaceholder('Kategori menüsü 2')
                .setMinValues(0)
                .setMaxValues(Math.min(categoryListOptions.length - half, 25))
                .addOptions(categoryListOptions.slice(half));
            categoryRows.push(new ActionRowBuilder().addComponents(categoryListMenu1));
            categoryRows.push(new ActionRowBuilder().addComponents(categoryListMenu2));
        }

        const categoryPermMenu = new StringSelectMenuBuilder()
            .setCustomId('select_category_perms')
            .setPlaceholder('Kategori izinlerini seçin')
            .setMinValues(0)
            .setMaxValues(categoryPermOptions.length)
            .addOptions(categoryPermOptions);

        const textMenu = new StringSelectMenuBuilder()
            .setCustomId('select_text')
            .setPlaceholder('Metin kanalı izinlerini seçin')
            .setMinValues(0)
            .setMaxValues(textChannelOptions.length)
            .addOptions(textChannelOptions);

        const voiceMenu = new StringSelectMenuBuilder()
            .setCustomId('select_voice')
            .setPlaceholder('Ses kanalı izinlerini seçin')
            .setMinValues(0)
            .setMaxValues(voiceChannelOptions.length)
            .addOptions(voiceChannelOptions);

        // Onay butonu
        const confirmButton = new ButtonBuilder()
            .setCustomId('confirm_permissions')
            .setLabel('Seçilen Ayarları Uygula')
            .setEmoji("wortexasaa")
            .setStyle(ButtonStyle.Success);

        const rowCategoryPerm = new ActionRowBuilder().addComponents(categoryPermMenu);
        const rowText = new ActionRowBuilder().addComponents(textMenu);
        const rowVoice = new ActionRowBuilder().addComponents(voiceMenu);
        const rowConfirm = new ActionRowBuilder().addComponents(confirmButton);

        // Seçimlerden toplanacak veriler
        let selections = {
            categoryList: [],
            categoryList1: [],
            categoryList2: [],
            categoryPerm: [],
            text: [],
            voice: []
        };

        let collector;
        let selectionMessage, confirmMessage;
        const filter = i => i.user.id === message.author.id &&
            ["select_category_list", "select_category_list_1", "select_category_list_2", "select_category_perms", "select_text", "select_voice", "confirm_permissions"].includes(i.customId);

        if (categoryRows.length === 2) {
            // Seçim menülerini içeren mesaj (2 kategori menüsü + 3 diğer row = 5 row)
            const selectionComponents = [
                ...categoryRows,
                rowCategoryPerm,
                rowText,
                rowVoice
            ];
            selectionMessage = await message.reply({
                content: `Lütfen **${rolBul.name}** rolü için izinleri ve uygulanacak kategorileri seçin:`,
                components: selectionComponents
            });
            // Onay butonunu içeren mesajı, yanıt olarak gönderip içeriğini boş bırakıyoruz (sadece buton görünsün)
            confirmMessage = await message.channel.send({

                components: [rowConfirm]
            });

            collector = message.channel.createMessageComponentCollector({ filter, time: 3600000 });
        } else {
            // Kategori menüsü 1 row ise tüm bileşenleri tek mesajda gönderiyoruz (toplam 5 row)
            selectionMessage = await message.reply({
                content: `Lütfen **${rolBul.name}** rolü için izinleri ve uygulanacak kategorileri seçin:`,
                components: [
                    ...categoryRows,
                    rowCategoryPerm,
                    rowText,
                    rowVoice,
                    rowConfirm
                ]
            });
            collector = selectionMessage.createMessageComponentCollector({ filter, time: 3600000 });
        }

        // Yardımcı fonksiyon: Seçilen değerlerin etiketlerini döndürür.
        function getOptionLabels(options, selectedValues) {
            const labels = options.filter(opt => selectedValues.includes(opt.value)).map(opt => opt.label);
            return labels.length ? labels.join(', ') : '**Hiçbiri**';
        }

        collector.on('collect', async interaction => {
            if (interaction.isStringSelectMenu()) {
                if (interaction.customId === 'select_category_list') {
                    selections.categoryList = interaction.values;
                    await interaction.reply({ content: `Seçilen kategoriler: ${selections.categoryList.map(id => `<#${id}>`).join(', ')} ${appEmoji("wortexonay")}`, flags: MessageFlags.Ephemeral });
                } else if (interaction.customId === 'select_category_list_1') {
                    selections.categoryList1 = interaction.values;
                    await interaction.reply({ content: `Kategori menüsü 1 seçildi: ${interaction.values.map(id => `<#${id}>`).join(', ')} ${appEmoji("wortexonay")}`, flags: MessageFlags.Ephemeral });
                } else if (interaction.customId === 'select_category_list_2') {
                    selections.categoryList2 = interaction.values;
                    await interaction.reply({ content: `Kategori menüsü 2 seçildi: ${interaction.values.map(id => `<#${id}>`).join(', ')} ${appEmoji("wortexonay")}`, flags: MessageFlags.Ephemeral });
                } else if (interaction.customId === 'select_category_perms') {
                    selections.categoryPerm = interaction.values;
                    await interaction.reply({ content: `Kategori izinleri güncellendi: ${getOptionLabels(categoryPermOptions, selections.categoryPerm)} ${appEmoji("wortexonay")}`, flags: MessageFlags.Ephemeral });
                } else if (interaction.customId === 'select_text') {
                    selections.text = interaction.values;
                    await interaction.reply({ content: `Metin kanalı izinleri güncellendi: ${getOptionLabels(textChannelOptions, selections.text)} ${appEmoji("wortexonay")}`, flags: MessageFlags.Ephemeral });
                } else if (interaction.customId === 'select_voice') {
                    selections.voice = interaction.values;
                    await interaction.reply({ content: `Ses kanalı izinleri güncellendi: ${getOptionLabels(voiceChannelOptions, selections.voice)} ${appEmoji("wortexonay")}`, flags: MessageFlags.Ephemeral });
                }
            } else if (interaction.isButton()) {
                if (interaction.customId === 'confirm_permissions') {
                    // Final kategori listesi: tek menü veya iki menüyü birleştir.
                    let finalCategoryList = [];
                    if (selections.categoryList && selections.categoryList.length > 0) {
                        finalCategoryList = selections.categoryList;
                    } else {
                        finalCategoryList = (selections.categoryList1 || []).concat(selections.categoryList2 || []);
                    }
                    if (finalCategoryList.length === 0) {
                        return interaction.reply({ content: "Lütfen en az bir kategori seçin! " + appEmoji("Wortexred") + "", flags: MessageFlags.Ephemeral });
                    }
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                    // İzin güncelleme işlemleri
                    let promisesArray = [];
                    message.guild.channels.cache.forEach(channel => {
                        let permsToSet = {};
                        function applyPermissions(permSelections) {
                            permSelections.forEach(perm => {
                                if (perm.startsWith("NO_")) {
                                    permsToSet[perm.replace("NO_", "")] = false;
                                } else {
                                    permsToSet[perm] = true;
                                }
                            });
                        }

                        if (channel.type === ChannelType.GuildCategory && finalCategoryList.includes(channel.id)) {
                            applyPermissions(selections.categoryPerm);
                            if (Object.keys(permsToSet).length > 0) {
                                promisesArray.push(channel.permissionOverwrites.create(rolBul, permsToSet));
                            }
                        } else if (channel.type === ChannelType.GuildText && channel.parent && finalCategoryList.includes(channel.parent.id)) {
                            applyPermissions(selections.categoryPerm);
                            applyPermissions(selections.text);
                            if (Object.keys(permsToSet).length > 0) {
                                promisesArray.push(channel.permissionOverwrites.create(rolBul, permsToSet));
                            }
                        } else if (channel.type === ChannelType.GuildVoice && channel.parent && finalCategoryList.includes(channel.parent.id)) {
                            applyPermissions(selections.categoryPerm);
                            applyPermissions(selections.voice);
                            if (Object.keys(permsToSet).length > 0) {
                                promisesArray.push(channel.permissionOverwrites.create(rolBul, permsToSet));
                            }
                        }
                    });

                    const results = await Promise.allSettled(promisesArray);
                    const failures = results.filter(r => r.status === 'rejected');
                    if (failures.length > 0) {
                        failures.forEach(f => console.error('[rolentegre] permissionOverwrites.create hatası:', f.reason?.message || f.reason));
                    }
                    let newContent = failures.length > 0
                        ? "**Seçilen ayarlar uygulanırken hata oluştu!** " + appEmoji("Wortexred") + ""
                        : "**Seçilen ayarlar başarılı bir şekilde onaylandı** " + appEmoji("wortexonay") + "";

                    // Seçim menüsü mesajındaki tüm bileşenleri devre dışı bırakıyoruz
                    const disableComponents = comps => comps.map(row => {
                        let comp = row.components[0];
                        comp.setDisabled(true);
                        return new ActionRowBuilder().addComponents(comp);
                    });

                    if (categoryRows.length === 2) {
                        await selectionMessage.edit({
                            components: [
                                ...disableComponents(categoryRows),
                                new ActionRowBuilder().addComponents(categoryPermMenu.setDisabled(true)),
                                new ActionRowBuilder().addComponents(textMenu.setDisabled(true)),
                                new ActionRowBuilder().addComponents(voiceMenu.setDisabled(true))
                            ]
                        });
                        await confirmMessage.edit({ components: [rowConfirm.components[0].setDisabled(true)] });
                    } else {
                        await selectionMessage.edit({
                            components: [
                                ...disableComponents(categoryRows),
                                new ActionRowBuilder().addComponents(categoryPermMenu.setDisabled(true)),
                                new ActionRowBuilder().addComponents(textMenu.setDisabled(true)),
                                new ActionRowBuilder().addComponents(voiceMenu.setDisabled(true)),
                                new ActionRowBuilder().addComponents(confirmButton.setDisabled(true))
                            ]
                        });
                    }
                    interaction.editReply({ content: newContent });
                    collector.stop();
                }
            }
        });

        collector.on('end', collected => {
            if (!collected.size) {
                message.reply("İşlem zaman aşımına uğradı, lütfen tekrar deneyin. " + appEmoji("Wortexred") + "");
            }
        });
    }
};

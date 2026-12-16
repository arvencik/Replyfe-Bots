const { Client, Message, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js"); const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const { guildBackup } = require('../../../../Global/Init/Guild.Backup');
const guildSettings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const CategoryChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const TextChannels = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const VoiceChannels = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");

module.exports = {
    Isim: "userentegre",
    Komut: ["userentegre"],
    Kullanim: "userentegre <arven/ıd>",
    Aciklama: "Belirtilen kullanıcıya, seçilen izinleri belirli kategorilerdeki kanallara uygular.",
    Kategori: "-",
    Extend: false,

    onLoad: function (client) {

    },

    onRequest: async function (client, message, args) {
        let veriData = await guildSettings.findOne({ guildID: message.guild.id });
        let sunucuData = veriData.Ayarlar;
        const embed = new genEmbed();

        if (!args[0] || isNaN(args[0]))
            return message.reply("Lütfen geçerli bir kullanıcı ID belirtin!");
        let userBul = message.guild.members.cache.get(args[0]);
        if (!userBul)
            return message.reply("Belirtilen kullanıcı bulunamadı! " + appEmoji("Wortexred") + "");


        const categoryPermOptions = [
            { label: "Kategoriyi Görüntüle ", value: "VIEW_CHANNEL", description: "Kategori görünürlüğü izni 🟢", emoji: "ayarlar" },
            { label: "Kategoriyi Görüntüleyemesin ", value: "NO_VIEW_CHANNEL", description: "Kategori görünürlüğü yasağı ⛔", emoji: "ayarlar" },
            { label: "Kategori Yönetimi ", value: "MANAGE_CHANNELS", description: "Kategori yönetim izni 🟢", emoji: "ayarlar" },
            { label: "Kategori Yönetimi Yapılamasın ", value: "NO_MANAGE_CHANNELS", description: "Kategori yönetim yetkisi yasağı ⛔", emoji: "ayarlar" }
        ];


        const textChannelOptions = [
            { label: "Tepki Ekle ", value: "ADD_REACTIONS", description: "Tepki ekleme izni 🟢", emoji: "ayarlar" },
            { label: "Tepki Eklenemesin ", value: "NO_ADD_REACTIONS", description: "Tepki ekleme yasağı ⛔", emoji: "ayarlar" },
            { label: "Kanalı Görüntüle ", value: "VIEW_CHANNEL", description: "Metin kanallarını görüntüleme izni 🟢", emoji: "ayarlar" },
            { label: "Kanalı Görüntüleyemesin ", value: "NO_VIEW_CHANNEL", description: "Metin kanalı görüntüleme yasağı ⛔", emoji: "ayarlar" },
            { label: "Mesaj Gönder ", value: "SEND_MESSAGES", description: "Mesaj gönderme izni 🟢", emoji: "ayarlar" },
            { label: "Mesaj Gönderilemesin ", value: "NO_SEND_MESSAGES", description: "Mesaj gönderme yasağı ⛔", emoji: "ayarlar" },
            { label: "Mesajları Yönet ", value: "MANAGE_MESSAGES", description: "Mesajları yönetme izni 🟢", emoji: "ayarlar" },
            { label: "Mesajları Yönetemesin ", value: "NO_MANAGE_MESSAGES", description: "Mesaj yönetimi yasağı ⛔", emoji: "ayarlar" },
            { label: "Dosya Gönder ", value: "ATTACH_FILES", description: "Dosya gönderme izni 🟢", emoji: "ayarlar" },
            { label: "Dosya Gönderilemesin ", value: "NO_ATTACH_FILES", description: "Dosya gönderme yasağı ⛔", emoji: "ayarlar" },
            { label: "Geçmişi Oku ", value: "READ_MESSAGE_HISTORY", description: "Mesaj geçmişini okuma izni 🟢", emoji: "ayarlar" },
            { label: "Geçmişi Okuyamasın ", value: "NO_READ_MESSAGE_HISTORY", description: "Mesaj geçmişi okuma yasağı ⛔", emoji: "ayarlar" },
            { label: "Dış Emojileri Kullan ", value: "USE_EXTERNAL_EMOJIS", description: "Dış emojileri kullanma izni 🟢", emoji: "ayarlar" },
            { label: "Dış Emojileri Kullanamasın ", value: "NO_USE_EXTERNAL_EMOJIS", description: "Dış emojileri kullanma yasağı ⛔", emoji: "ayarlar" },
            { label: "Embed Link Kullan ", value: "EMBED_LINKS", description: "Embed link kullanma izni 🟢", emoji: "ayarlar" },
            { label: "Embed Link Kullanamasın ", value: "NO_EMBED_LINKS", description: "Embed link kullanma yasağı ⛔", emoji: "ayarlar" }
        ];


        const voiceChannelOptions = [
            { label: "Bağlan ", value: "CONNECT", description: "Ses kanalına bağlanma izni 🟢", emoji: "ayarlar" },
            { label: "Bağlanamasın ", value: "NO_CONNECT", description: "Ses kanalına bağlanma yasağı ⛔", emoji: "ayarlar" },
            { label: "Konuş ", value: "SPEAK", description: "Ses kanalında konuşma izni 🟢", emoji: "ayarlar" },
            { label: "Konuşamasın ", value: "NO_SPEAK", description: "Ses kanalında konuşma yasağı ⛔", emoji: "ayarlar" },
            { label: "Akışı İzle ", value: "STREAM", description: "Ses akışını izleme izni 🟢", emoji: "ayarlar" },
            { label: "Akışı İzleyemesin ", value: "NO_STREAM", description: "Ses akışı izleme yasağı ⛔", emoji: "ayarlar" },
            { label: "Ses Algılama ", value: "USE_VAD", description: "Ses algılama izni 🟢", emoji: "ayarlar" },
            { label: "Ses Algılayamasın ", value: "NO_USE_VAD", description: "Ses algılama yasağı ⛔", emoji: "ayarlar" },
            { label: "Üyeleri Sustur ", value: "MUTE_MEMBERS", description: "Üyeleri susturma izni 🟢", emoji: "ayarlar" },
            { label: "Üyeleri Susturamasın ", value: "NO_MUTE_MEMBERS", description: "Üyeleri susturma yasağı ⛔", emoji: "ayarlar" },
            { label: "Üyeleri Sağırlaştır ", value: "DEAFEN_MEMBERS", description: "Üyeleri sağırlaştırma izni 🟢", emoji: "ayarlar" },
            { label: "Üyeleri Sağırlaamasın", value: "NO_DEAFEN_MEMBERS", description: "Üyeleri sağırlaştırma yasağı ⛔", emoji: "ayarlar" },
            { label: "Üyeleri Taşı ", value: "MOVE_MEMBERS", description: "Üyeleri taşıma izni 🟢", emoji: "ayarlar" },
            { label: "Üyeleri Taşıyamassın ", value: "NO_MOVE_MEMBERS", description: "Üyeleri taşıma yasağı ⛔", emoji: "ayarlar" },
            { label: "Öncelikli Konuşmacı ", value: "PRIORITY_SPEAKER", description: "Öncelikli konuşma izni 🟢", emoji: "ayarlar" },
            { label: "Öncelikli Konuşmacı Olamasın ", value: "NO_PRIORITY_SPEAKER", description: "Öncelikli konuşma yasağı ⛔", emoji: "ayarlar" }
        ];


        const categoryListOptions = message.guild.channels.cache
            .filter(c => c.type === ChannelType.GuildCategory)
            .map(c => ({
                label: c.name.substring(0, 100),
                value: c.id,
                description: "Kategori seçimi",
                emoji: "📁"
            }));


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


        const confirmButton = new ButtonBuilder()
            .setCustomId('confirm_permissions')
            .setLabel('Seçilen Ayarları Uygula')
            .setEmoji("wortexasaa")
            .setStyle(ButtonStyle.Success);

        const rowCategoryPerm = new ActionRowBuilder().addComponents(categoryPermMenu);
        const rowText = new ActionRowBuilder().addComponents(textMenu);
        const rowVoice = new ActionRowBuilder().addComponents(voiceMenu);
        const rowConfirm = new ActionRowBuilder().addComponents(confirmButton);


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

            const selectionComponents = [
                ...categoryRows,
                rowCategoryPerm,
                rowText,
                rowVoice
            ];
            selectionMessage = await message.reply({
                content: `Lütfen **${userBul.user.tag}** kullanıcısı için izinleri ve uygulanacak kategorileri seçin:`,
                components: selectionComponents
            });

            confirmMessage = await message.channel.send({

                components: [rowConfirm]
            });

            collector = message.channel.createMessageComponentCollector({ filter, time: 3600000 });
        } else {

            selectionMessage = await message.reply({
                content: `Lütfen **${userBul.user.tag}** kullanıcısı için izinleri ve uygulanacak kategorileri seçin:`,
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
                                promisesArray.push(channel.permissionOverwrites.create(userBul, permsToSet));
                            }
                        } else if (channel.type === ChannelType.GuildText && channel.parent && finalCategoryList.includes(channel.parent.id)) {
                            applyPermissions(selections.categoryPerm);
                            applyPermissions(selections.text);
                            if (Object.keys(permsToSet).length > 0) {
                                promisesArray.push(channel.permissionOverwrites.create(userBul, permsToSet));
                            }
                        } else if (channel.type === ChannelType.GuildVoice && channel.parent && finalCategoryList.includes(channel.parent.id)) {
                            applyPermissions(selections.categoryPerm);
                            applyPermissions(selections.voice);
                            if (Object.keys(permsToSet).length > 0) {
                                promisesArray.push(channel.permissionOverwrites.create(userBul, permsToSet));
                            }
                        }
                    });

                    const results = await Promise.allSettled(promisesArray);
                    const failures = results.filter(r => r.status === 'rejected');
                    let newContent = failures.length > 0
                        ? "**Seçilen ayarlar uygulanırken hata oluştu!** " + appEmoji("Wortexred") + ""
                        : "**Seçilen ayarlar başarılı bir şekilde onaylandı** " + appEmoji("wortexonay") + "";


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

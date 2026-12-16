const { Client, Message, Util, Intents, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActivityType, EmbedBuilder } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives')
const Users = require('../../../../Global/Databases/Schemas/Client.Users')
const GUARDS_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings')
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings')
const { genEmbed } = require('../../../../Global/Init/Embed')
const fs = require('fs');
const path = require('path');

/**
* @param {Client} client 
*/

let BOTS = global.allBots = client.allBots = []
let botTokenMap = global.botTokenMap = client.botTokenMap = new Map()

function getBotTokenMap() {
    try {
        const systemConfigPath = path.join(__dirname, '../../../../Global/Settings/_system.json');
        const configData = fs.readFileSync(systemConfigPath, 'utf8');
        const config = JSON.parse(configData);
        const tokenMap = new Map();

        const { TOKENS } = config;
        if (!TOKENS) return tokenMap;


        if (TOKENS.STATBOT) tokenMap.set(TOKENS.STATBOT, 'Statistics');
        if (TOKENS.Voucher) tokenMap.set(TOKENS.Voucher, 'Voucher');
        if (TOKENS.CONTROLLER) tokenMap.set(TOKENS.CONTROLLER, 'Controller');

        if (TOKENS.SECURITY) {
            if (TOKENS.SECURITY.MAIN) tokenMap.set(TOKENS.SECURITY.MAIN, 'Security (Main)');
            if (TOKENS.SECURITY.SEC_ONE) tokenMap.set(TOKENS.SECURITY.SEC_ONE, 'Security (Sec One)');
            if (TOKENS.SECURITY.SEC_TWO) tokenMap.set(TOKENS.SECURITY.SEC_TWO, 'Security (Sec Two)');
            if (TOKENS.SECURITY.SEC_THREE) tokenMap.set(TOKENS.SECURITY.SEC_THREE, 'Security (Sec Three)');
            if (TOKENS.SECURITY.SEC_FOUR) tokenMap.set(TOKENS.SECURITY.SEC_FOUR, 'Security (Sec Four)');
            if (Array.isArray(TOKENS.SECURITY.DISTS)) {
                TOKENS.SECURITY.DISTS.forEach(t => tokenMap.set(t, 'Security (Dist)'));
            }
        }

        if (TOKENS.WELCOME && Array.isArray(TOKENS.WELCOME.WELCOMES)) {
            TOKENS.WELCOME.WELCOMES.forEach(t => tokenMap.set(t, 'Welcome'));
        }

        return tokenMap;
    } catch (error) {
        console.error('[Client.Updates] Token map oluşturulurken hata:', error);
        return new Map();
    }
}
module.exports = {
    Isim: "bot",
    Komut: ["bot-dev", "update-bots", "botsu", "ky-bot", "bot-setting", "dev-discord", "bots", "botpp"],
    Kullanim: "",
    Aciklama: "",
    Kategori: "-",
    Extend: true,


    onLoad: async function (client) {
        let callbacks = require('../../../../Global/Settings/_system.json');



        let Stat = callbacks.TOKENS.STATBOT
        let Voucher = callbacks.TOKENS.Voucher
        let Controller = sistem.TOKENS.CONTROLLER
        let SEC_MAIN = callbacks.TOKENS.SECURITY.MAIN
        let SEC_ONE = callbacks.TOKENS.SECURITY.SEC_ONE
        let SEC_TWO = callbacks.TOKENS.SECURITY.SEC_TWO
        let DISTS = callbacks.TOKENS.SECURITY.DISTS
        let WELCOMES = callbacks.TOKENS.WELCOME.WELCOMES


        let allTokens = [Stat, Voucher, Controller, SEC_MAIN, SEC_ONE, SEC_TWO, ...WELCOMES, ...DISTS].filter(Boolean)
        let guardSettings = await GUARDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        if (!guardSettings) await GUARDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $setOnInsert: { guildID: sistem.SERVER.ID } }, { upsert: true })
        allTokens.forEach(async (token) => {
            let botClient;
            if (callbacks.TOKENS.SECURITY.DISTS.includes(token) || SEC_TWO == token || SEC_ONE == token || Stat == token) {
                botClient = new Client({
                    intents: [32767],
                    presence: { status: "invisible" },
                });
            } else {
                botClient = new Client({
                    intents: [32767],
                    presence: { activities: [{ name: sistem.botStatus.Name, type: ActivityType.Custom }], status: sistem.botStatus.Status }
                });

            }
            botClient.on("clientReady", async () => {
                BOTS.push(botClient)

                botTokenMap.set(botClient.user.id, token)
                let guardSettings = await GUARDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                if (!callbacks.TOKENS.WELCOME.WELCOMES.includes(token)) {
                    if (guardSettings && guardSettings.BOTS && !guardSettings.BOTS.includes(botClient.user.id)) {
                        await GUARDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "BOTS": botClient.user.id } }, { upsert: true })
                    }
                }
            })
            await botClient.login(token).catch(err => {
            })
        })

    },



    onRequest: async function (client, message, args) {
        let callbacks = require('../../../../Global/Settings/_system.json');
        const tokenMap = getBotTokenMap();
        const welcomeTokens = callbacks.TOKENS.WELCOME?.WELCOMES || [];


        const botIdToToken = new Map();
        BOTS.forEach(bot => {

            const token = botTokenMap.get(bot.user.id);
            if (token) {
                const category = tokenMap.get(token) || 'Unknown';
                botIdToToken.set(bot.user.id, { token: token, category });
            } else {

                botIdToToken.set(bot.user.id, { token: null, category: 'Unknown' });
            }
        });


        let normalBots = [];
        let welcomeBots = [];

        BOTS.forEach(bot => {
            const tokenInfo = botIdToToken.get(bot.user.id);
            const isWelcome = tokenInfo && welcomeTokens.includes(tokenInfo.token);

            const botOption = {
                value: bot.user.id,
                label: `${bot.user.tag}`,
                description: `${bot.user.id} ${isWelcome ? '(Welcome)' : ''}`,
                emoji: isWelcome ? "bell" : "developer"
            };

            if (isWelcome) {
                welcomeBots.push(botOption);
            } else {
                normalBots.push(botOption);
            }
        });


        let OWNBOTS = [...normalBots, ...welcomeBots];

        if (OWNBOTS.length === 0) {
            return message.reply({ content: "Sistemde yüklü bot bulunamadı. Botların hazır olmasını bekleyin veya konfigürasyonu kontrol edin." }).catch(() => { });
        }


        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId("selectBot")
            .setPlaceholder("Güncellenmesini istediğiniz botları seçin (çoklu seçim).")
            .setMinValues(1)
            .setMaxValues(Math.max(1, Math.min(OWNBOTS.length, 25)))
            .addOptions(OWNBOTS.slice(0, 25));

        const Row = new ActionRowBuilder().addComponents(selectMenu);

        const botSelectContent = `Aşağıda sıralanmakta olan botların ismini, profil fotoğrafını, banner'ını ve durumunu değiştirmek için botları seçiniz. (Çoklu seçim yapabilirsiniz)`;
        const botSelectSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${message.member.user.tag} - Bot Yönetimi\n\n${botSelectContent}`)
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: {
                        url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                    }
                })
            );

        const allBotsButton = new ButtonBuilder()
            .setCustomId(`bot_select_all_${message.id}`)
            .setLabel('Tüm Botları Seç')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji("developer");

        const welcomeButton = new ButtonBuilder()
            .setCustomId(`bot_select_welcome_${message.id}`)
            .setLabel('Welcome Botlarını Seç')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji("developer");

        const allNormalButton = new ButtonBuilder()
            .setCustomId(`bot_select_normal_${message.id}`)
            .setLabel('Tüm Normal Botları Seç')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji("developer");

        const buttonRow = new ActionRowBuilder().addComponents(allBotsButton, welcomeButton, allNormalButton);

        const botSelectComponents = [
            new ContainerBuilder()
                .addSectionComponents(botSelectSection)
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(Row)
                .addActionRowComponents(buttonRow)
        ];

        let msg = await message.channel.send({ components: botSelectComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });

        const filter = i => i.user.id == message.member.id;
        const collector = msg.createMessageComponentCollector({ filter: filter, time: 180000 });


        const showActionSelection = async (selectedBotIds, interaction) => {
            try {

                if (interaction) {
                    await interaction.deferUpdate().catch(() => { });
                }

                if (selectedBotIds.length === 0) {
                    const errorSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## Hata\n\n${message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal) || `${appEmoji("wortex_Iptal")}`} Seçilecek bot bulunamadı.`)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                }
                            })
                        );
                    const errorContainer = new ContainerBuilder()
                        .addSectionComponents(errorSection);
                    await msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                    return;
                }


                collector.stop('proceed_to_action_selection');

                const selectedBotsFullInfo = BOTS
                    .filter(bot => selectedBotIds.includes(bot.user.id))
                    .map(bot => ({
                        id: bot.user.id,
                        tag: bot.user.tag,
                        token: botIdToToken.get(bot.user.id)?.token || bot.token || null,
                        category: botIdToToken.get(bot.user.id)?.category || 'Unknown',
                        botClient: bot
                    }));

                if (selectedBotsFullInfo.length === 0) {
                    const errorSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## Hata\n\n${message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal) || `${appEmoji("wortex_Iptal")}`} Seçilen botlar bulunamadı.`)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                }
                            })
                        );
                    const errorContainer = new ContainerBuilder()
                        .addSectionComponents(errorSection);
                    await msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                    return;
                }


                if (selectedBotsFullInfo.length > 1) {
                    const groupedBots = selectedBotsFullInfo.reduce((acc, bot) => {
                        (acc[bot.category] = acc[bot.category] || []).push(bot);
                        return acc;
                    }, {});


                    let selectionContent = `${message.guild.emojiGöster(emojiler.miniicon)} **Seçilen Botlar ve İşlem Seçimi** ${message.guild.emojiGöster(emojiler.miniicon)}\n\n`;
                    selectionContent += `Aşağıda seçtiğiniz **${selectedBotsFullInfo.length}** bot listelenmiştir. Şimdi bu botlar için yapmak istediğiniz işlemi seçin:\n\n`;

                    Object.entries(groupedBots).forEach(([category, botsInCategory]) => {
                        const mentions = botsInCategory.map(b => `<@${b.id}>`).join(' ');
                        selectionContent += `**❯ ${category} (${botsInCategory.length})**\n${mentions}\n\n`;
                    });

                    const selectionSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(selectionContent)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                }
                            })
                        );

                    const nameButton = new ButtonBuilder().setCustomId(`bot_action_isim_${message.id}`).setLabel('İsim Güncelle').setStyle(ButtonStyle.Secondary).setEmoji("Channel");
                    const ppButton = new ButtonBuilder().setCustomId(`bot_action_pp_${message.id}`).setLabel('Avatar Güncelle').setStyle(ButtonStyle.Secondary).setEmoji("staffscik");
                    const bannerButton = new ButtonBuilder().setCustomId(`bot_action_banner_${message.id}`).setLabel('Banner Güncelle').setStyle(ButtonStyle.Secondary).setEmoji("kalp");
                    const cancelButton = new ButtonBuilder().setCustomId(`bot_action_cancel_${message.id}`).setLabel('İptal').setStyle(ButtonStyle.Danger).setEmoji("Shield");
                    const actionButtonRow = new ActionRowBuilder().addComponents(nameButton, ppButton, bannerButton, cancelButton);

                    const selectionContainer = new ContainerBuilder()
                        .addSectionComponents(selectionSection)
                        .addSeparatorComponents(
                            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                        )
                        .addActionRowComponents(actionButtonRow);

                    await msg.edit({ components: [selectionContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });


                    const actionFilter = i => i.user.id === message.author.id && i.message.id === msg.id && i.isButton() && i.customId.startsWith(`bot_action_`);
                    const actionCollector = msg.createMessageComponentCollector({ filter: actionFilter, time: 120000, max: 1 });

                    actionCollector.on('collect', async actionInteraction => {
                        try {
                            const actionType = actionInteraction.customId.split('_')[2];

                            if (actionType === 'cancel') {
                                const cancelSection = new SectionBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent('## İşlem İptal Edildi\n\nİşlem başarıyla iptal edildi.')
                                    )
                                    .setThumbnailAccessory(
                                        new ThumbnailBuilder({
                                            media: {
                                                url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                            }
                                        })
                                    );
                                const cancelContainer = new ContainerBuilder()
                                    .addSectionComponents(cancelSection);
                                await actionInteraction.update({ components: [cancelContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                                return;
                            }

                            await actionInteraction.deferUpdate().catch(() => { });

                            const selectedTokens = selectedBotsFullInfo.map(b => b.token).filter(t => t);

                            let promptMessage = "";
                            let requiresAttachment = false;
                            if (actionType === 'isim') promptMessage = `${appEmoji("tamamlandi")} Lütfen seçilen **${selectedTokens.length}** bot için **yeni ismi** girin (İptal için \`iptal\` yazın):`;
                            else if (actionType === 'pp') { promptMessage = `${appEmoji("tamamlandi")} Lütfen seçilen **${selectedTokens.length}** bot için yeni **profil resmini** yükleyin veya URL'sini gönderin (İptal için \`iptal\` yazın):`; requiresAttachment = true; }
                            else { promptMessage = `${message.guild.emojiGöster(emojiler.rubyBit)} ${message.guild.emojiGöster(emojiler.rubyBit)} Lütfen seçilen **${selectedTokens.length}** bot için yeni **banner resmini** yükleyin veya URL'sini gönderin (İptal için \`iptal\` yazın):`; requiresAttachment = true; }

                            const promptSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## ${actionType === 'isim' ? 'İsim' : actionType === 'pp' ? 'Profil Resmi' : 'Banner'} Güncelleme\n\n${promptMessage}`)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                        }
                                    })
                                );
                            const promptContainer = new ContainerBuilder()
                                .addSectionComponents(promptSection);

                            await msg.edit({ components: [promptContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });

                            const contentFilter = m => m.author.id === message.author.id && m.channel.id === message.channel.id;
                            const collectedContent = await message.channel.awaitMessages({ filter: contentFilter, max: 1, time: 180000, errors: ['time'] });
                            const contentMessage = collectedContent.first();



                            if (!contentMessage || contentMessage.content.toLowerCase() === 'iptal') {
                                const cancelSection = new SectionBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent('## İşlem İptal Edildi\n\nİşlem iptal edildi veya zaman aşımına uğradı.')
                                    )
                                    .setThumbnailAccessory(
                                        new ThumbnailBuilder({
                                            media: {
                                                url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                            }
                                        })
                                    );
                                const cancelContainer = new ContainerBuilder()
                                    .addSectionComponents(cancelSection);
                                await msg.edit({ components: [cancelContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                                return;
                            }

                            let newValue = null;
                            if (actionType === 'isim') {
                                newValue = contentMessage.content.trim();
                                if (!newValue || newValue.length < 2 || newValue.length > 32) {
                                    const errorSection = new SectionBuilder()
                                        .addTextDisplayComponents(
                                            new TextDisplayBuilder().setContent(`## Hata\n\n${message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal) || `${appEmoji("wortex_Iptal")}`} Geçersiz isim. İsim 2-32 karakter arası olmalıdır. İşlem iptal edildi.`)
                                        )
                                        .setThumbnailAccessory(
                                            new ThumbnailBuilder({
                                                media: {
                                                    url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                                }
                                            })
                                        );
                                    const errorContainer = new ContainerBuilder()
                                        .addSectionComponents(errorSection);
                                    await msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                                    return;
                                }
                            } else {
                                if (contentMessage.attachments.size > 0) {
                                    const attachment = contentMessage.attachments.first();
                                    if (attachment.contentType?.startsWith('image/')) {
                                        newValue = attachment.url;
                                    } else {
                                        const errorSection = new SectionBuilder()
                                            .addTextDisplayComponents(
                                                new TextDisplayBuilder().setContent(`## Hata\n\n${message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal) || `${appEmoji("wortex_Iptal")}`} Yüklenen dosya geçerli bir resim formatında değil (${attachment.contentType}). İşlem iptal edildi.`)
                                            )
                                            .setThumbnailAccessory(
                                                new ThumbnailBuilder({
                                                    media: {
                                                        url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                                    }
                                                })
                                            );
                                        const errorContainer = new ContainerBuilder()
                                            .addSectionComponents(errorSection);
                                        await msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(e => {
                                            console.error(`[Client.Updates] Error message edit hatası:`, e);
                                        });
                                        return;
                                    }
                                } else {
                                    newValue = contentMessage.content.trim();
                                    if (!newValue.startsWith('http://') && !newValue.startsWith('https://')) {
                                        const errorSection = new SectionBuilder()
                                            .addTextDisplayComponents(
                                                new TextDisplayBuilder().setContent(`## Hata\n\n${message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal) || `${appEmoji("wortex_Iptal")}`} Geçerli bir URL veya dosya göndermediniz. İşlem iptal edildi.`)
                                            )
                                            .setThumbnailAccessory(
                                                new ThumbnailBuilder({
                                                    media: {
                                                        url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                                    }
                                                })
                                            );
                                        const errorContainer = new ContainerBuilder()
                                            .addSectionComponents(errorSection);
                                        await msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(e => {
                                            console.error(`[Client.Updates] Error message edit hatası:`, e);
                                        });
                                        return;
                                    }
                                }
                            }

                            const processingSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## İşlem Devam Ediyor\n\n${appEmoji("wortex_stat")} Yeni değer alındı.\n**${selectedTokens.length}** adet seçili bot **${actionType.toUpperCase()}** işlemi için güncelleniyor... Lütfen bekleyin.`)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                        }
                                    })
                                );
                            const processingContainer = new ContainerBuilder()
                                .addSectionComponents(processingSection);

                            await msg.edit({ components: [processingContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });

                            let successCount = 0, failCount = 0;
                            const results = [];
                            const totalBots = selectedTokens.length;
                            let processedCount = 0;

                            for (const token of selectedTokens) {
                                const tempClient = new Client({ intents: [] });
                                const botInfoForLog = selectedBotsFullInfo.find(b => b.token === token);
                                const logTag = botInfoForLog?.tag || `Token ...${token.slice(-6)}`;
                                try {
                                    await tempClient.login(token);

                                    let actionPromise;
                                    if (actionType === 'isim') {
                                        actionPromise = tempClient.user.setUsername(newValue);
                                    } else if (actionType === 'pp') {
                                        if (!newValue) throw new Error("Resim değeri bulunamadı.");
                                        actionPromise = tempClient.user.setAvatar(newValue);
                                    } else {
                                        if (!newValue) throw new Error("Banner değeri bulunamadı.");
                                        actionPromise = tempClient.user.setBanner(newValue);
                                    }
                                    await actionPromise;
                                    successCount++;
                                    const onayEmoji = message.guild.emojiGöster(emojiler.Onay) || message.guild.emojiGöster(emojiler.wortex_Onay);
                                    results.push(`${onayEmoji ? onayEmoji.toString() : `${appEmoji("wortex_Onay")}`} <@${tempClient.user.id}>`);
                                } catch (error) {
                                    failCount++;
                                    let hataMesaji = `Bilinmeyen Hata (${error.code || 'N/A'})`;
                                    if (error.message) hataMesaji = error.message;
                                    if (error.code === 50035 || error.message.includes('Invalid Form Body')) hataMesaji = "Geçersiz resim/URL/format.";
                                    else if (error.status === 429 || error.code === 40060) hataMesaji = "Rate limit yendi, biraz bekleyin.";
                                    else if (error.message.includes('disallowed characters')) hataMesaji = "İsimde geçersiz karakter.";
                                    else if (error.code === 50013) hataMesaji = "Yetki Yetersiz (Bot Rolü?).";
                                    else if (error.code === 10004) hataMesaji = "Bilinmeyen Hesap.";

                                    const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                                    results.push(`${iptalEmoji ? iptalEmoji.toString() : `${appEmoji("wortex_Iptal")}`} <@${botInfoForLog?.id || '??'}>: Hata (${hataMesaji.substring(0, 60)}...).`);
                                    if (error.status === 429 || error.code === 40060) await new Promise(resolve => setTimeout(resolve, 5000));
                                } finally {
                                    await tempClient.destroy();
                                    processedCount++;

                                    if (processedCount % 5 === 0 || processedCount === totalBots) {
                                        const progressSection = new SectionBuilder()
                                            .addTextDisplayComponents(
                                                new TextDisplayBuilder().setContent(`## İşlem Devam Ediyor\n\n${appEmoji("wortex_stat")} **${processedCount}/${totalBots}** bot işlendi... (${successCount} başarılı, ${failCount} başarısız)`)
                                            )
                                            .setThumbnailAccessory(
                                                new ThumbnailBuilder({
                                                    media: {
                                                        url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                                    }
                                                })
                                            );
                                        const progressContainer = new ContainerBuilder()
                                            .addSectionComponents(progressSection);
                                        await msg.edit({ components: [progressContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                                    }
                                    await new Promise(resolve => setTimeout(resolve, 1000 + Math.floor(Math.random() * 1000)));
                                }
                            }


                            let resultContent = `${appEmoji("wortex_stat")} **Toplu ${actionType.toUpperCase()} Düzenleme Sonucu**\n\n`;
                            resultContent += `**${totalBots}** bot üzerinde işlem tamamlandı.\n\n`;
                            resultContent += `**Başarılı:** ${successCount}\n`;
                            resultContent += `**Başarısız:** ${failCount}\n\n`;

                            if (results.length > 0) {
                                resultContent += `**Sonuçlar:**\n`;
                                const resultChunks = []; let currentChunk = "";
                                for (const res of results) {
                                    if (currentChunk.length + res.length + 2 > 2000) {
                                        resultChunks.push(currentChunk);
                                        currentChunk = "";
                                    }
                                    currentChunk += res + " ";
                                }
                                resultChunks.push(currentChunk);


                                if (resultChunks.length > 0) {
                                    resultContent += resultChunks[0].substring(0, 1500);
                                    if (resultChunks.length > 1) {
                                        resultContent += `\n\n...ve ${resultChunks.length - 1} daha fazla sonuç (mesaj limiti nedeniyle gösterilemiyor).`;
                                    }
                                }
                            }

                            const resultSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(resultContent)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                        }
                                    })
                                );

                            const resultContainer = new ContainerBuilder()
                                .addSectionComponents(resultSection);

                            await msg.edit({ components: [resultContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });

                        } catch (error) {
                            console.error("[Client.Updates] İşlem sırasında beklenmeyen hata:", error);
                            let errorMessage = '';
                            if (error instanceof Map && error.size === 0) {
                                errorMessage = '' + appEmoji("wortex_stat") + ' Yeni değer girmek için süre doldu. İşlem iptal edildi.';
                            } else {
                                const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                                errorMessage = `${iptalEmoji ? iptalEmoji.toString() : `${appEmoji("wortex_Iptal")}`} Bir hata oluştu: ${error.message || 'Bilinmeyen hata'}\nİşlem iptal edildi.`;
                            }

                            const errorSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## Hata\n\n${errorMessage}`)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                        }
                                    })
                                );
                            const errorContainer = new ContainerBuilder()
                                .addSectionComponents(errorSection);

                            await msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(e => {
                                console.error(`[Client.Updates] Error message edit hatası:`, e);
                            });
                        }
                    });

                    actionCollector.on('end', (collected, reason) => {
                        if (reason === 'time') {
                            const timeoutSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent('## Zaman Aşımı\n\n' + appEmoji("wortex_stat") + ' İşlem tipi seçimi zaman aşımına uğradı. İşlem iptal edildi.')
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                        }
                                    })
                                );
                            const timeoutContainer = new ContainerBuilder()
                                .addSectionComponents(timeoutSection);
                            msg.edit({ components: [timeoutContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                        }
                    });

                    return;
                }


                let botClient = selectedBotsFullInfo[0].botClient;
                let botId = botClient.user.id;
                let updateRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId("selectAvatar")
                        .setLabel("Profil Fotoğrafı Değişikliliği")
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji("staffscik"),
                    new ButtonBuilder()
                        .setCustomId("selectName")
                        .setLabel("İsim Değişikliliği")
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji("Channel"),
                    new ButtonBuilder()
                        .setCustomId("selectBanner")
                        .setLabel("Banner Değişikliliği")
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji("kalp"),
                    new ButtonBuilder()
                        .setCustomId("selectAbout")
                        .setLabel("Hakkında Değişikliliği")
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId("selectState")
                        .setLabel("Durum Değişikliliği")
                        .setStyle(ButtonStyle.Danger),
                )
                msg.delete().catch(err => { })
                const botUpdateContent = `${botClient.user} (**${botClient.user.tag}**) isimli bot üzerinde yapmak istediğiniz değişikliliği seçiniz?`;
                const botUpdateSection = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## Bot Düzenleme\n\n${botUpdateContent}`)
                    )
                    .setThumbnailAccessory(
                        new ThumbnailBuilder({
                            media: {
                                url: botClient.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                            }
                        })
                    );

                const botUpdateComponents = [
                    new ContainerBuilder()
                        .addSectionComponents(botUpdateSection)
                        .addSeparatorComponents(
                            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                        )
                        .addActionRowComponents(updateRow)
                ];

                await message.channel.send({ components: botUpdateComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(botUpdateMsg => {
                    const filter = i => i.user.id == message.member.id
                    const botUpdateCollector = botUpdateMsg.createMessageComponentCollector({ filter: filter, errors: ["time"], time: 35000 })
                    botUpdateCollector.on("collect", async (i) => {
                        try {
                            let botClient = BOTS.find(bot => bot.user.id == botId)
                            if (!botClient) {
                                await i.reply({ content: "Bir bot veya işlem bulunamadı!", flags: MessageFlags.Ephemeral }).catch(e => {
                                });
                                return;
                            }

                            if (i.customId == "selectAbout" || i.customId == "selectState") {
                                await i.reply({ content: `Şuan yapım aşamasında.`, flags: MessageFlags.Ephemeral }).catch(e => {
                                });
                                return;
                            }

                            if (i.customId == "selectAvatar") {
                                await i.deferUpdate().catch(() => { });
                                const botCount = selectedBotsFullInfo.length;
                                const botMentions = selectedBotsFullInfo.map(b => `<@${b.id}>`).join(' ');
                                const avatarContent = `${message.guild.emojiGöster(emojiler.Icon)} Seçilen **${botCount}** bot için yeni profil resmini yükleyin veya bağlantısını girin. İşlemi iptal etmek için (**iptal**) yazabilirsiniz. (**Süre**: \`60 Saniye\`)\n\n**Seçilen Botlar:** ${botMentions}`;
                                const avatarSection = new SectionBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(`## Profil Resmi Değiştirme\n\n${avatarContent}`)
                                    )
                                    .setThumbnailAccessory(
                                        new ThumbnailBuilder({
                                            media: {
                                                url: botClient.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                            }
                                        })
                                    );

                                const avatarComponents = [
                                    new ContainerBuilder()
                                        .addSectionComponents(avatarSection)
                                ];

                                await botUpdateMsg.edit({ components: avatarComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });

                                var isimfilter = m => m.author.id == message.member.id
                                let col = botUpdateMsg.channel.createMessageCollector({ filter: isimfilter, time: 60000, max: 1, errors: ["time"] })

                                col.on('collect', async (m) => {
                                    if (m.content.toLowerCase() === "iptal" || m.content.toLowerCase() === "i") {
                                        botUpdateMsg.delete().catch(err => { });
                                        message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                        return;
                                    };

                                    let bekle = await message.reply(`Bu işlem biraz uzun sürebilir, Lütfen bekleyin...`)
                                    let isim = m.content || m.attachments.first()?.url
                                    if (!isim) {
                                        message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                        botUpdateMsg.delete().catch(err => { });
                                        bekle.delete().catch(err => { });
                                        return;
                                    }


                                    let successCount = 0;
                                    let failCount = 0;
                                    const results = [];

                                    for (const botInfo of selectedBotsFullInfo) {
                                        try {
                                            await botInfo.botClient.user.setAvatar(isim);
                                            successCount++;
                                            const onayEmoji = message.guild.emojiGöster(emojiler.Onay) || message.guild.emojiGöster(emojiler.wortex_Onay);
                                            results.push(`${onayEmoji ? onayEmoji.toString() : `${appEmoji("wortex_Onay")}`} <@${botInfo.id}>`);
                                        } catch (err) {
                                            failCount++;
                                            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                                            results.push(`${iptalEmoji ? iptalEmoji.toString() : `${appEmoji("wortex_Iptal")}`} <@${botInfo.id}>: ${err.message || 'Hata'}`);
                                        }
                                    }

                                    bekle.delete().catch(err => { })
                                    botUpdateMsg.delete().catch(err => { })

                                    let logChannel = message.guild.kanalBul("guild-log")
                                    if (logChannel && successCount > 0) {
                                        logChannel.send({ embeds: [new genEmbed().setFooter(`${tarihsel(Date.now())} tarihinde işleme koyuldu.`).setDescription(`${message.member} tarafından **${successCount}** botun profil resmi değiştirildi.`).setThumbnail(m.attachments.first()?.url || botClient.user.avatarURL({}))] })
                                    }

                                    const resultText = successCount > 0
                                        ? `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla! **${successCount}** botun profil resmi güncellendi!${failCount > 0 ? ` (${failCount} başarısız)` : ''}`
                                        : `${message.guild.emojiGöster(emojiler.Iptal)} Hiçbir botun profil resmi güncellenemedi!`;

                                    message.channel.send({ embeds: [new genEmbed().setDescription(resultText).setThumbnail(m.attachments.first()?.url || botClient.user.avatarURL({}))] }).then(x => {
                                        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                                        setTimeout(() => {
                                            x.delete().catch(err => { })
                                        }, 30000);
                                    })
                                });

                                col.on('end', collected => {
                                    botUpdateMsg.delete().catch(err => { });
                                });
                            }
                            if (i.customId == "selectName") {
                                await i.deferUpdate().catch(() => { });

                                const nameContent = `${message.guild.emojiGöster(emojiler.Icon)} ${botClient.user} isimli botun yeni ismini belirtin. İşlemi iptal etmek için (**iptal**) yazabilirsiniz. (**Süre**: \`60 Saniye\`)`;
                                const nameSection = new SectionBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(`## İsim Değiştirme\n\n${nameContent}`)
                                    )
                                    .setThumbnailAccessory(
                                        new ThumbnailBuilder({
                                            media: {
                                                url: botClient.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                            }
                                        })
                                    );

                                const nameComponents = [
                                    new ContainerBuilder()
                                        .addSectionComponents(nameSection)
                                ];

                                await botUpdateMsg.edit({ components: nameComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });

                                var isimfilter = m => m.author.id == message.member.id
                                let col = botUpdateMsg.channel.createMessageCollector({ filter: isimfilter, time: 60000, max: 1, errors: ["time"] })

                                col.on('collect', async (m) => {
                                    if (m.content.toLowerCase() === "iptal" || m.content.toLowerCase() === "i") {
                                        botUpdateMsg.delete().catch(err => { });
                                        message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                        return;
                                    };
                                    let eskinick = botClient.user.username
                                    let bekle = await message.reply(`Bu işlem biraz uzun sürebilir, Lütfen bekleyin...`)
                                    let isim = m.content
                                    botClient.user.setUsername(isim).then(x => {
                                        bekle.delete().catch(err => { })
                                        botUpdateMsg.delete().catch(err => { })
                                        let logChannel = message.guild.kanalBul("guild-log")
                                        if (logChannel) logChannel.send({ embeds: [new genEmbed().setFooter(`${tarihsel(Date.now())} tarihinde işleme koyuldu.`).setDescription(`${message.member} tarafından ${botClient.user} isimli botun ismi değiştirildi.\n**${eskinick}** \` ••❯ \` **${botClient.user.username}** olarak güncellendi.`)] })
                                        message.channel.send({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla! **${eskinick}** \` ••❯ \` **${botClient.user.username}** olarak değiştirildi.`)] }).then(x => {
                                            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                                            setTimeout(() => {
                                                x.delete().catch(err => { })
                                            }, 30000);
                                        })
                                    }).catch(err => {
                                        bekle.delete().catch(err => { })
                                        botUpdateMsg.delete().catch(err => { })
                                        message.channel.send(`${cevaplar.prefix} **${botClient.user.tag}**, Başarısız! isim değiştirebilmem için biraz beklemem gerek!`).then(x => {
                                            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                            setTimeout(() => {
                                                x.delete().catch(err => { })
                                            }, 7500);
                                        })
                                    })
                                });

                                col.on('end', collected => {
                                    botUpdateMsg.delete().catch(err => { });
                                });
                            }
                            if (i.customId == "selectBanner") {
                                await i.deferUpdate().catch(() => { });

                                const bannerContent = `${message.guild.emojiGöster(emojiler.Icon)} ${botClient.user} isimli botun yeni banner resmini yükleyin veya bağlantısını girin. İşlemi iptal etmek için (**iptal**) yazabilirsiniz. (**Süre**: \`60 Saniye\`)`;
                                const bannerSection = new SectionBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(`## Banner Değiştirme\n\n${bannerContent}`)
                                    )
                                    .setThumbnailAccessory(
                                        new ThumbnailBuilder({
                                            media: {
                                                url: botClient.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                            }
                                        })
                                    );

                                const bannerComponents = [
                                    new ContainerBuilder()
                                        .addSectionComponents(bannerSection)
                                ];

                                await botUpdateMsg.edit({ components: bannerComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });

                                var bannerfilter = m => m.author.id == message.member.id
                                let col = botUpdateMsg.channel.createMessageCollector({ filter: bannerfilter, time: 60000, max: 1, errors: ["time"] })

                                col.on('collect', async (m) => {
                                    if (m.content.toLowerCase() === "iptal" || m.content.toLowerCase() === "i") {
                                        botUpdateMsg.delete().catch(err => { });
                                        message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                        return;
                                    };

                                    let bekle = await message.reply(`Bu işlem biraz uzun sürebilir, Lütfen bekleyin...`)
                                    let banner = m.content || (m.attachments.first()?.url)
                                    if (!banner) {
                                        message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                        botUpdateMsg.delete().catch(err => { });
                                        bekle.delete().catch(err => { })
                                        return;
                                    }

                                    const tokenInfo = botIdToToken.get(botClient.user.id);
                                    const token = tokenInfo?.token || botClient.token;

                                    if (!token) {
                                        bekle.delete().catch(err => { })
                                        botUpdateMsg.delete().catch(err => { })
                                        message.channel.send(`${cevaplar.prefix} **${botClient.user.tag}**, Banner güncellemek için token bulunamadı!`).then(x => {
                                            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                            setTimeout(() => {
                                                x.delete().catch(err => { })
                                            }, 7500);
                                        })
                                        return;
                                    }

                                    const tempClient = new Client({ intents: [] });
                                    try {
                                        await tempClient.login(token);
                                        await tempClient.user.setBanner(banner);
                                        await tempClient.destroy();

                                        bekle.delete().catch(err => { })
                                        botUpdateMsg.delete().catch(err => { })
                                        let logChannel = message.guild.kanalBul("guild-log")
                                        if (logChannel) logChannel.send({ embeds: [new genEmbed().setFooter(`${tarihsel(Date.now())} tarihinde işleme koyuldu.`).setDescription(`${message.member} tarafından ${botClient.user} isimli botun banner'ı değiştirildi.`)] })
                                        message.channel.send({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla! ${botClient.user} isimli botun banner'ı güncellendi!`)] }).then(x => {
                                            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                                            setTimeout(() => {
                                                x.delete().catch(err => { })
                                            }, 30000);
                                        })
                                    } catch (err) {
                                        await tempClient.destroy().catch(() => { });
                                        bekle.delete().catch(err => { })
                                        botUpdateMsg.delete().catch(err => { })
                                        message.channel.send(`${cevaplar.prefix} **${botClient.user.tag}**, Başarısız! Banner güncelleyebilmem için biraz beklemem gerek!`).then(x => {
                                            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                                            setTimeout(() => {
                                                x.delete().catch(err => { })
                                            }, 7500);
                                        })
                                    }
                                });

                                col.on('end', collected => {
                                    botUpdateMsg.delete().catch(err => { });
                                });
                            }
                        } catch (err) {
                            try {
                                await i.reply({ content: `Bir hata oluştu: ${err.message || 'Bilinmeyen hata'}`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            } catch (_) { }
                        }
                    })
                })
            } catch (err) {
                try {
                    const iptalEmojiErr = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                    const errorSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## Hata\n\n${iptalEmojiErr ? iptalEmojiErr.toString() : `${appEmoji("wortex_Iptal")}`} Seçim sırasında bir hata oluştu.\n\nHata: ${err.message || 'Bilinmeyen hata'}`)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                }
                            })
                        );
                    const errorContainer = new ContainerBuilder()
                        .addSectionComponents(errorSection);
                    await msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                } catch (_) { }
            }
        };

        let selectedBotIds = [];

        collector.on('collect', async (i) => {
            try {
                if (i.isStringSelectMenu() && i.customId === "selectBot") {
                    selectedBotIds = i.values;
                    await showActionSelection(selectedBotIds, i);
                    return;
                }

                if (i.isButton() && i.customId === `bot_select_all_${message.id}`) {
                    selectedBotIds = BOTS.map(bot => bot.user.id);

                    if (selectedBotIds.length === 0) {
                        const iptalEmoji1 = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                        await i.reply({ content: `${iptalEmoji1 ? iptalEmoji1.toString() : `${appEmoji("wortex_Iptal")}`} Seçilecek bot bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    await showActionSelection(selectedBotIds, i);
                    return;
                }

                if (i.isButton() && i.customId === `bot_select_welcome_${message.id}`) {
                    selectedBotIds = BOTS
                        .filter(bot => {
                            const tokenInfo = botIdToToken.get(bot.user.id);
                            return tokenInfo && welcomeTokens.includes(tokenInfo.token);
                        })
                        .map(bot => bot.user.id);

                    if (selectedBotIds.length === 0) {
                        const iptalEmoji2 = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                        await i.reply({ content: `${iptalEmoji2 ? iptalEmoji2.toString() : `${appEmoji("wortex_Iptal")}`} Seçilecek welcome botu bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    await showActionSelection(selectedBotIds, i);
                    return;
                }

                if (i.isButton() && i.customId === `bot_select_normal_${message.id}`) {
                    selectedBotIds = BOTS
                        .filter(bot => {
                            const tokenInfo = botIdToToken.get(bot.user.id);
                            return !tokenInfo || !welcomeTokens.includes(tokenInfo.token);
                        })
                        .map(bot => bot.user.id);

                    if (selectedBotIds.length === 0) {
                        const iptalEmoji3 = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                        await i.reply({ content: `${iptalEmoji3 ? iptalEmoji3.toString() : `${appEmoji("wortex_Iptal")}`} Seçilecek normal bot bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    await showActionSelection(selectedBotIds, i);
                    return;
                }
            } catch (error) {
                const iptalEmoji4 = message.guild.emojiGöster(emojiler.Iptal) || message.guild.emojiGöster(emojiler.wortex_Iptal);
                const errorSection = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## Hata\n\n${iptalEmoji4 ? iptalEmoji4.toString() : `${appEmoji("wortex_Iptal")}`} Beklenmedik bir hata oluştu, işlem durduruldu.`)
                    )
                    .setThumbnailAccessory(
                        new ThumbnailBuilder({
                            media: {
                                url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                            }
                        })
                    );
                const errorContainer = new ContainerBuilder()
                    .addSectionComponents(errorSection);
                msg.edit({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
            }
        });

        collector.on("end", async (collected, reason) => {
            if (reason !== 'proceed_to_action_selection' && reason !== 'messageDelete') {
                if (reason === 'time') {
                    msg.delete().catch(() => { });
                    return;
                }

                msg.fetch().then(fetchedMsg => {
                    if (fetchedMsg.components.length > 0 || fetchedMsg.embeds.length > 0) {
                        const timeoutSection = new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent('## Zaman Aşımı\n\nBot seçimi zaman aşımına uğradı veya iptal edildi.')
                            )
                            .setThumbnailAccessory(
                                new ThumbnailBuilder({
                                    media: {
                                        url: message.author.displayAvatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                                    }
                                })
                            );
                        const timeoutContainer = new ContainerBuilder()
                            .addSectionComponents(timeoutSection);
                        msg.edit({ components: [timeoutContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                    }
                }).catch(() => { });
            }
        });
    }
};
const { Client, Message, MessageFlags, ButtonBuilder, ButtonStyle, ActionRowBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require("discord.js");
const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

const allFields = [
    { key: "fullAccess", label: "Tam Erişim", emoji: "🛡️", source: "guard" },
    { key: "guildAccess", label: "Sunucu Erişimi", emoji: "🏰", source: "guard" },
    { key: "emojiAccess", label: "Emoji Erişimi", emoji: "😀", source: "guard" },
    { key: "stickerAccess", label: "Sticker Erişimi", emoji: "🎨", source: "guard" },
    { key: "rolesAccess", label: "Rol Erişimi", emoji: "🎭", source: "guard" },
    { key: "botAccess", label: "Bot Erişimi", emoji: "🤖", source: "guard" },
    { key: "channelsAccess", label: "Kanal Erişimi", emoji: "📁", source: "guard" },
    { key: "memberAccess", label: "Üye Erişimi", emoji: "👤", source: "guard" },
    { key: "banAccess", label: "Ban Erişimi", emoji: "🔨", source: "guard" },
    { key: "kickAccess", label: "Kick Erişimi", emoji: "👢", source: "guard" },
    { key: "roleGiveAccess", label: "Rol Verme Erişimi", emoji: "🏷️", source: "guard" },
    { key: "webhookAccess", label: "Webhook Erişimi", emoji: "🔗", source: "guard" },
    { key: "BOTS", label: "İzinli Botlar", emoji: "🤖", source: "guard" },
    { key: "unManageable", label: "Dokunulmaz Listesi", emoji: "⭐", source: "guard" },
    { key: "chatGuardCleanWhitelist", label: "Chat Whitelist Kelimeleri", emoji: "💬", source: "chat" },
    { key: "chatGuardCustomBadWords", label: "Özel Küfür Kelimeleri", emoji: "🚫", source: "chat" },
    { key: "chatİzinliler", label: "Chat İzinli Kanallar/Roller", emoji: "✅", source: "chat" },
    { key: "spamCapsİzinliKanallar", label: "Spam/Caps İzinli Kanallar", emoji: "📢", source: "chat" },
    { key: "kufurEngelMuafKanallar", label: "Küfür Muaf Kanallar", emoji: "🔇", source: "chat" },
];

function getCount(field, guardData, ayarlar) {
    const data = field.source === "guard" ? guardData : ayarlar;
    if (!data) return 0;
    const arr = data[field.key];
    return Array.isArray(arr) ? arr.length : 0;
}

function buildMainPanel(guardData, ayarlar, guild, selected = []) {
    let guardList = allFields.filter(f => f.source === "guard").map(f => {
        const count = getCount(f, guardData, ayarlar);
        const check = selected.includes(f.key) ? "☑️" : "⬜";
        return `${check} ${f.emoji} **${f.label}** — \`${count}\` kayıt`;
    }).join("\n");

    let chatList = allFields.filter(f => f.source === "chat").map(f => {
        const count = getCount(f, guardData, ayarlar);
        const check = selected.includes(f.key) ? "☑️" : "⬜";
        return `${check} ${f.emoji} **${f.label}** — \`${count}\` kayıt`;
    }).join("\n");

    const selectedCount = selected.length;
    const header = `## 🗂️ Beyaz Liste Yönetimi\n\nAşağıdaki menüden sıfırlamak istediğin listeleri seç.\nSeçili: **${selectedCount}/${allFields.length}**`;
    const content = `${header}\n\n**🛡️ Guard Beyaz Listeleri:**\n${guardList}\n\n**💬 Chat Guard Beyaz Listeleri:**\n${chatList}`;

    return content;
}

module.exports = {
    Isim: "whitelist-reset",
    Komut: ["whitelist-reset", "wl-reset", "beyazliste-sıfırla"],
    Kullanim: "whitelist-reset",
    Aciklama: "Guard beyaz liste ayarlarını seçerek veya toplu sıfırlar. Sadece bot sahibi ve tester kullanabilir.",
    Kategori: "-",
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
        const owners = (global.sistem && Array.isArray(global.sistem.OWNERS)) ? global.sistem.OWNERS : [];
        const staff = (global.ayarlar && Array.isArray(global.ayarlar.staff)) ? global.ayarlar.staff : [];
        const allowed = [...owners, ...staff];

        if (!allowed.includes(message.author.id)) {
            return message.reply({ content: "❌ Bu komutu sadece bot sahibi ve tester kullanabilir." })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }

        const guardData = await Guard.findOne({ guildID: message.guild.id });
        const guildSettings = await GUILD_SETTINGS.findOne({ guildID: message.guild.id });
        const ayarlar = guildSettings?.Ayarlar || {};

        if (!guardData && !guildSettings) {
            return message.reply({ content: "❌ Bu sunucu için guard/ayar verisi bulunamadı." })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }

        let selected = [];

        function buildComponents() {
            const menuOptions = allFields.map(f => {
                const count = getCount(f, guardData, ayarlar);
                return new StringSelectMenuOptionBuilder()
                    .setLabel(f.label)
                    .setDescription(`${count} kayıt`)
                    .setValue(f.key)
                    .setEmoji(f.emoji)
                    .setDefault(selected.includes(f.key));
            });

            const selectMenu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId("wlreset_select")
                    .setPlaceholder("Sıfırlanacak listeleri seç...")
                    .setMinValues(1)
                    .setMaxValues(allFields.length)
                    .setOptions(menuOptions)
            );

            const btnRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("wlreset_all").setLabel("Tümünü Seç").setStyle(ButtonStyle.Primary).setEmoji(appEmoji("Details") || "📋"),
                new ButtonBuilder().setCustomId("wlreset_confirm").setLabel(`Seçilenleri Sıfırla (${selected.length})`).setStyle(ButtonStyle.Danger).setEmoji(appEmoji("Block") || "🗑️").setDisabled(selected.length === 0),
                new ButtonBuilder().setCustomId("wlreset_cancel").setLabel("İptal").setStyle(ButtonStyle.Secondary).setEmoji(appEmoji("wortex_Iptal") || "❌")
            );

            const content = buildMainPanel(guardData, ayarlar, message.guild, selected);

            return [
                new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addActionRowComponents(selectMenu)
                    .addActionRowComponents(btnRow)
            ];
        }

        const msg = await message.reply({
            components: buildComponents(),
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        const filter = (i) => i.user.id === message.author.id && (i.customId.startsWith("wlreset_"));
        const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

        collector.on("collect", async (i) => {
            if (i.customId === "wlreset_cancel") {
                collector.stop("cancelled");
                await i.deferUpdate().catch(() => {});
                const cancelContent = `## ❌ İptal Edildi\n\nBeyaz liste sıfırlama işlemi iptal edildi.`;
                await msg.edit({
                    components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(cancelContent))],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(() => {});
                return;
            }

            if (i.customId === "wlreset_select") {
                selected = i.values;
                await i.deferUpdate().catch(() => {});
                await msg.edit({ components: buildComponents(), flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
                return;
            }

            if (i.customId === "wlreset_all") {
                selected = allFields.map(f => f.key);
                await i.deferUpdate().catch(() => {});
                await msg.edit({ components: buildComponents(), flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
                return;
            }

            if (i.customId === "wlreset_confirm") {
                if (selected.length === 0) {
                    await i.deferUpdate().catch(() => {});
                    return;
                }
                collector.stop("confirmed");
                await i.deferUpdate().catch(() => {});

                // Seçilenleri sıfırla
                const guardKeys = selected.filter(k => allFields.find(f => f.key === k && f.source === "guard"));
                const chatKeys = selected.filter(k => allFields.find(f => f.key === k && f.source === "chat"));

                if (guardKeys.length > 0 && guardData) {
                    const guardUpdate = {};
                    guardKeys.forEach(k => { guardUpdate[k] = []; });
                    await Guard.updateOne({ guildID: message.guild.id }, { $set: guardUpdate });
                }

                if (chatKeys.length > 0 && guildSettings) {
                    const chatUpdate = {};
                    chatKeys.forEach(k => { chatUpdate[`Ayarlar.${k}`] = []; });
                    await GUILD_SETTINGS.updateOne({ guildID: message.guild.id }, { $set: chatUpdate });

                    // Global cache güncelle
                    if (global.ayarlar) {
                        chatKeys.forEach(k => { if (global.ayarlar[k]) global.ayarlar[k] = []; });
                    }
                }

                const resetList = selected.map(k => {
                    const f = allFields.find(x => x.key === k);
                    return `${f.emoji} **${f.label}** → \`0\``;
                }).join("\n");

                const successContent = `## ✅ Beyaz Liste Sıfırlandı\n\n**${selected.length}** adet liste başarıyla sıfırlandı:\n\n${resetList}\n\nİşlemi yapan: <@${message.author.id}>`;

                await msg.edit({
                    components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(successContent))],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => {});
            }
        });

        collector.on("end", (_, reason) => {
            if (reason === "time") {
                msg.edit({ components: [] }).catch(() => {});
            }
        });
    }
};

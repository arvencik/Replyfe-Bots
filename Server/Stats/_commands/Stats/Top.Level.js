
const { Client, Message, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const moment = require('moment');
require('moment-duration-format');

module.exports = {
    Isim: "toplevel",
    Komut: ["topseviye", "top-level", "seviye-sıralaması"],
    Kullanim: "toplevel",
    Aciklama: "Sunucu içerisindeki seviye sıralamasını gösterir.",
    Kategori: "stat",
    Extend: true,

    onLoad: function (client) {
    },

    onRequest: async function (client, message, args) {
        let allStats = await Stats.find(
            { guildID: message.guild.id },
            { userID: 1, voiceLevel: 1, voiceXP: 1, messageLevel: 1, messageXP: 1 }
        ).lean();
        if (!allStats || allStats.length === 0) {
            return message.reply({
                components: [
                    new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${message.guild.emojiGöster(global.emojiler ? global.emojiler.Iptal : "Cancel")} Sunucuya ait seviye verisi bulunamadı.`)
                        )
                ],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });
        }

        // Filtrele: Sadece sunucuda bulunan üyeler
        allStats = allStats.filter(s => message.guild.members.cache.has(s.userID));

        const voiceSorted = [...allStats].sort((a, b) => {
            if (b.voiceLevel !== a.voiceLevel) return b.voiceLevel - a.voiceLevel;
            return b.voiceXP - a.voiceXP;
        });

        const messageSorted = [...allStats].sort((a, b) => {
            if (b.messageLevel !== a.messageLevel) return b.messageLevel - a.messageLevel;
            return b.messageXP - a.messageXP;
        });

        // Voice Level Top 20
        let voiceTop = voiceSorted
            .slice(0, 20)
            .map((s, index) => {
                let member = message.guild.members.cache.get(s.userID);
                return `\` ${index + 1} \` ${member ? member : `<@${s.userID}>`} - **Level ${s.voiceLevel}** \`(${s.voiceXP.toFixed(0)} XP)\` ${s.userID === message.author.id ? " **(Siz)**" : ""}`;
            })
            .join("\n");

        // Message Level Top 20
        let messageTop = messageSorted
            .slice(0, 20)
            .map((s, index) => {
                let member = message.guild.members.cache.get(s.userID);
                return `\` ${index + 1} \` ${member ? member : `<@${s.userID}>`} - **Level ${s.messageLevel}** \`(${s.messageXP.toFixed(0)} XP)\` ${s.userID === message.author.id ? " **(Siz)**" : ""}`;
            })
            .join("\n");

        const voiceContent = `## ${appEmoji("Mic") || "🔊"} Ses Seviye Sıralaması\n\n${voiceTop || "Veri bulunamadı."}`;
        const messageContent = `## ${appEmoji("WortexMessage") || "💬"} Mesaj Seviye Sıralaması\n\n${messageTop || "Veri bulunamadı."}`;

        const Row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("top_voice_lvl")
                .setLabel("Ses Sıralaması")
                .setStyle(ButtonStyle.Primary)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId("top_message_lvl")
                .setLabel("Mesaj Sıralaması")
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(false)
        );

        const initialContainer = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(voiceContent)
            )
            .addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            )
            .addActionRowComponents(Row);

        const load = await message.reply({
            content: null,
            components: [initialContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        const filter = i => i.user.id === message.author.id;
        const collector = load.createMessageComponentCollector({ filter, time: 60000 });

        collector.on("collect", async i => {
            if (i.customId === "top_voice_lvl") {
                Row.components[0].setDisabled(true).setStyle(ButtonStyle.Primary);
                Row.components[1].setDisabled(false).setStyle(ButtonStyle.Secondary);

                const voiceContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(voiceContent)
                    )
                    .addSeparatorComponents(
                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                    )
                    .addActionRowComponents(Row);

                await i.update({ components: [voiceContainer], allowedMentions: { parse: [] } });
            }

            if (i.customId === "top_message_lvl") {
                Row.components[0].setDisabled(false).setStyle(ButtonStyle.Secondary);
                Row.components[1].setDisabled(true).setStyle(ButtonStyle.Primary);

                const messageContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(messageContent)
                    )
                    .addSeparatorComponents(
                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                    )
                    .addActionRowComponents(Row);

                await i.update({ components: [messageContainer], allowedMentions: { parse: [] } });
            }
        });

        collector.on("end", () => {
            load.delete().catch(() => { });
        });
    }
};
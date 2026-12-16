const Discord = require("discord.js");
const {
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    SectionBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = Discord;
const LeaderMessages = require('../../../../Global/Databases/Schemas/Plugins/Guild.Leader.Messages');

// Son güncelleme zamanı
let lastUpdate = 0;

async function createLeaderContainer(guild, page = 0) {
    const getEmoji = (name) => {
        if (guild.emojiGöster) {
            let emoji = guild.emojiGöster(name);
            if (!emoji || (typeof emoji === 'string' && emoji.includes('#EmojiBulunamadı'))) return null;
            return emoji;
        }
        return null;
    };

    const icons = {
        rubyBit: getEmoji("rubyBit") || "👑",
        lider: getEmoji("Icon") || "⭐",
        uye: getEmoji("uye") || "👤",
        arven: getEmoji("wortexdev") || "🛠️",
        info: "ℹ️",
        bullet: "🔹"
    };

    const container = new ContainerBuilder();

    const headerIcon = guild.iconURL() || "https://u.cubeupload.com/wortex/leaderboardplaceholder.png";

    // Find lider roles first to count them
    const liderRoller = guild.roles.cache
        .filter(role =>
            role.name.toLowerCase().includes('lider') ||
            role.name.toLowerCase().includes('lideri') ||
            role.name.toLowerCase().includes('leader')
        )
        .sort((a, b) => b.position - a.position);

    let totalLiderMembers = 0;
    liderRoller.forEach(r => totalLiderMembers += r.members.size);

    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${icons.rubyBit} ${guild.name} Sunucu Liderleri\nSunucumuzun yönetim kadrosunda bulunan toplam **${totalLiderMembers}** lider aşağıda kategorize edilmiştir.`));
    headerSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(String(headerIcon)));

    container.addSectionComponents(headerSection);
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    const categories = [];
    liderRoller.forEach(role => {
        const members = role.members;
        if (members.size === 0) return;

        categories.push({
            title: role.name,
            icon: icons.lider,
            count: members.size,
            data: members.map(m => `> ${icons.uye} ${m}`),
            id: `l_role_${role.id}`
        });
    });

    if (categories.length === 0) {
        const infoSection = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${icons.info} Bilgi\nSunucuda aktif liderlik rolüne sahip kimse bulunmamakta.`));
        container.addSectionComponents(infoSection);
    } else {
        // Discord allows max 40 components total (including container itself).
        // Container(1) + HeaderSection(3) + Separator(1) = 5 base components
        // Each category: Section(1) + TextDisplay(1) + Button(1) + Separator(1) = 4
        // Nav ActionRow(1) + 3 buttons(3) = 4
        // Max categories: Math.floor((40 - 5 - 4) / 4) = 7
        const maxCategoriesPerPage = 7;
        const totalPages = Math.ceil(categories.length / maxCategoriesPerPage);
        const currentPage = Math.min(page, totalPages - 1);
        const startIdx = currentPage * maxCategoriesPerPage;
        const endIdx = startIdx + maxCategoriesPerPage;
        const displayCategories = categories.slice(startIdx, endIdx);

        displayCategories.forEach((cat, index) => {
            let content = `### ${cat.icon} ${cat.title} (${cat.count} Üye)\n${cat.data.length > 0 ? cat.data.slice(0, 15).join("\n") : "Üye bulunmuyor."}`;

            if (index === displayCategories.length - 1) {
                content += `\n\nBu liste <t:${Math.floor(Date.now() / 1000)}:R> düzenlendi. ${icons.arven} **Arven**`;
            }

            const section = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(content));

            const btn = new ButtonBuilder()
                .setCustomId(cat.id)
                .setStyle(ButtonStyle.Secondary);

            // Emoji handling logic improved
            const buttonEmoji = cat.icon;
            if (buttonEmoji) {
                if (typeof buttonEmoji === 'string') {
                    if (buttonEmoji.includes(':')) {
                        const id = buttonEmoji.split(':').pop().replace('>', '');
                        btn.setEmoji(id);
                    } else {
                        btn.setEmoji(buttonEmoji);
                    }
                } else {
                    btn.setEmoji(buttonEmoji.id || buttonEmoji);
                }
            } else {
                btn.setEmoji(appEmoji("Details") || "📜");
            }

            section.setButtonAccessory(btn);

            container.addSectionComponents(section);
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        });

        // Pagination buttons
        if (totalPages > 1) {
            const sayfaEmoji = {
                ilk: "geri",
                geri: "geri",
                ileri: "ileri",
                son: "ileri"
            };
            const navRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("leader_first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 0),
                new ButtonBuilder().setCustomId("leader_prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 0),
                new ButtonBuilder().setCustomId("leader_pageinfo").setLabel(`${currentPage + 1}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                new ButtonBuilder().setCustomId("leader_next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(currentPage >= totalPages - 1),
                new ButtonBuilder().setCustomId("leader_last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(currentPage >= totalPages - 1)
            );
            container.addActionRowComponents(navRow);
        }
    }

    return container;
}

// Tüm mesajları güncelle
async function updateAllMessages(client) {
    const now = Date.now();
    if (now - lastUpdate < 30000) return;
    lastUpdate = now;

    const messages = await LeaderMessages.find({});

    for (const messageData of messages) {
        try {
            const guild = client.guilds.cache.get(messageData.guildID);
            if (!guild) {
                await LeaderMessages.deleteOne({ _id: messageData._id });
                continue;
            }

            const channel = guild.channels.cache.get(messageData.channelID);
            if (!channel) {
                await LeaderMessages.deleteOne({ _id: messageData._id });
                continue;
            }

            const message = await channel.messages.fetch(messageData.messageID).catch(() => null);
            if (!message) {
                await LeaderMessages.deleteOne({ _id: messageData._id });
                continue;
            }

            if (!message.author || message.author.id !== client.user.id) {
                await LeaderMessages.deleteOne({ _id: messageData._id });
                continue;
            }

            const container = await createLeaderContainer(guild);
            await message.edit({ content: '', components: [container], flags: 32768 }).catch(async err => {
                if (err.code === 50005 || err.code === 10008) await LeaderMessages.deleteOne({ _id: messageData._id });
            });
        } catch (error) { console.error(`[LeaderUpdate Error]`, error); }
    }
}

const leaderInteractionHandler = async (interaction) => {
    if (!interaction.guild || interaction.user.bot) return;

    // Page navigation handler
    if (interaction.isButton() && ["leader_first", "leader_prev", "leader_next", "leader_last"].includes(interaction.customId)) {
        try {
            await interaction.deferUpdate().catch(() => { });

            // Mevcut sayfa numarasını butonlardan oku
            const navRow = interaction.message.components
                ?.flatMap(c => c.components || [])
                ?.find(c => c.data?.type === 1 || c.type === 1)
                ?.components || interaction.message.components?.flatMap(c => c.components || []);
            const pageInfoBtn = navRow?.find(c => c.customId === "leader_pageinfo" || c.custom_id === "leader_pageinfo");
            let currentPage = 0;
            if (pageInfoBtn) {
                const label = pageInfoBtn.label || pageInfoBtn.data?.label || "1/1";
                currentPage = parseInt(label.split("/")[0], 10) - 1;
            }

            // Toplam sayfa sayısını bul
            const totalLabel = pageInfoBtn?.label || pageInfoBtn?.data?.label || "1/1";
            const totalPages = parseInt(totalLabel.split("/")[1], 10) || 1;

            if (interaction.customId === "leader_first") currentPage = 0;
            else if (interaction.customId === "leader_prev") currentPage = Math.max(0, currentPage - 1);
            else if (interaction.customId === "leader_next") currentPage = Math.min(totalPages - 1, currentPage + 1);
            else if (interaction.customId === "leader_last") currentPage = totalPages - 1;

            const container = await createLeaderContainer(interaction.guild, currentPage);
            await interaction.message.edit({
                content: '',
                components: [container],
                flags: 32768
            }).catch(err => console.error('[LeaderPage Error]', err));
        } catch (err) {
            console.error('[LeaderPage Error]', err);
        }
        return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("l_role_")) {
        try {
            const roleId = interaction.customId.replace("l_role_", "");
            let role = interaction.guild.roles.cache.get(roleId);

            // If not in cache, try to fetch
            if (!role) {
                role = await interaction.guild.roles.fetch(roleId).catch(() => null);
            }
            if (!role) return;

            if (!interaction.deferred && !interaction.replied) {
                await interaction.deferReply({ flags: 64 }).catch(() => { });
            }

            const getEmoji = (name) => {
                if (interaction.guild.emojiGöster) {
                    let emoji = interaction.guild.emojiGöster(name);
                    if (typeof emoji === 'string') {
                        if (!emoji || emoji.includes('#EmojiBulunamadı')) return "🔹";
                        return emoji;
                    }
                    return emoji;
                }
                return "🔹";
            };

            const icons = {
                lider: getEmoji("Icon") || "⭐",
                uye: getEmoji("uye") || "👤"
            };

            const members = role.members.map(m => `> ${icons.uye} ${m}`);
            const content = `## ${icons.lider} ${role.name} Listesi\nBu rolde toplam **${members.length}** kişi bulunuyor.\n\n${members.length > 0 ? members.join("\n") : "Üye bulunmuyor."}`;

            const section = new SectionBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(content.substring(0, 1950))
            );

            const icon = interaction.guild.iconURL() || interaction.user.displayAvatarURL() || "https://u.cubeupload.com/wortex/leaderboardplaceholder.png";
            section.setThumbnailAccessory(new ThumbnailBuilder().setURL(String(icon)));

            const container = new ContainerBuilder().addSectionComponents(section);

            await interaction.editReply({
                content: '',
                components: [container],
                flags: 32768
            }).catch(err => console.error(err));
        } catch (err) { console.error(err); }
    }
};

module.exports = {
    Isim: "liderlikgöster",
    Komut: ["liderler"],
    Kullanim: "liderlikgöster",
    Aciklama: "Sunucudaki lider rollerine sahip üyeleri modern bir arayüzle gösterir.",
    Kategori: "Yönetim",
    Extend: true,

    onLoad: async function (client) {
        const checkAndStartInterval = () => {
            console.log("[Liderlik] Güncelleme intervali başlatıldı.");
            setInterval(() => updateAllMessages(client), 30000);
        };

        if (client.isReady()) {
            checkAndStartInterval();
        } else {
            client.on('clientReady', () => checkAndStartInterval());
        }

        if (global._leaderInteractionHandler) {
            client.off('interactionCreate', global._leaderInteractionHandler);
        }
        global._leaderInteractionHandler = leaderInteractionHandler;
        client.on('interactionCreate', global._leaderInteractionHandler);
    },

    onRequest: async function (client, message, args) {
        try {
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator))
                return message.reply({ content: `Yeterli yetkin bulunmamakta!` });

            // Önceki liderlik mesajlarını temizle (Sadece en sonuncusunu güncellemek için)
            await LeaderMessages.deleteMany({ guildID: message.guild.id });

            const container = await createLeaderContainer(message.guild);
            const msg = await message.channel.send({
                content: '',
                components: [container],
                flags: 32768
            });

            await LeaderMessages.updateOne(
                { _id: msg.id },
                {
                    $set: {
                        guildID: message.guild.id,
                        channelID: message.channel.id,
                        messageID: msg.id,
                        createdAt: new Date()
                    }
                },
                { upsert: true }
            );
        } catch (error) {
            console.error(error);
            return message.reply("Komut çalıştırılırken bir hata oluştu.");
        }
    }
};

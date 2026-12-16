const {
    Client,
    Message,
    MessageFlags,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    RoleSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ContainerBuilder,
    SectionBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
} = require("discord.js");

const Shops = require('../../../../Global/Databases/Schemas/Others/Economy.Shop.Items');

const drafts = new Map(); // userId -> draft

function buildV2(guild, title, description, rows = []) {
    const section = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}\n\n${description}`))
        .setThumbnailAccessory(
            new ThumbnailBuilder({
                media: {
                    url: guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png"
                }
            })
        );

    const container = new ContainerBuilder().addSectionComponents(section);
    if (rows.length > 0) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        for (const r of rows) container.addActionRowComponents(r);
    }
    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

function ensureDraft(userId) {
    if (!drafts.has(userId)) {
        drafts.set(userId, {
            name: "",
            category: "gifts", // rings|roles|gifts
            coin: 0,
            gold: 0,
            emoji: "yok",
            desc: "",
            roleID: null,
        });
    }
    return drafts.get(userId);
}

function draftSummary(d, guild) {
    const roleName = d.roleID ? (guild.roles.cache.get(d.roleID)?.name || "Bilinmeyen Rol") : "—";
    return [
        `**İsim:** ${d.name || "—"}`,
        `**Kategori:** ${d.category === "rings" ? "Yüzükler" : d.category === "roles" ? "Roller" : "Hediyelikler"}`,
        `**Fiyat:** ${Number(d.coin) || 0} coin • ${Number(d.gold) || 0} altın`,
        `**Emoji:** ${d.emoji || "yok"}`,
        `**Açıklama:** ${d.desc ? (d.desc.length > 80 ? d.desc.slice(0, 80) + "…" : d.desc) : "—"}`,
        `**Rol:** ${roleName}`,
    ].join("\n");
}

module.exports = {
    Isim: "mağazaekle",
    Komut: ["magazaekle", "shopadd", "shop-ekle"],
    Kullanim: "mağazaekle",
    Aciklama: "Mağaza ürününü panel ile ekler/günceller.",
    Kategori: "eco",
    Extend: true,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        // Yetki: bot owner veya staff
        const owners = (global.sistem && Array.isArray(global.sistem.OWNERS)) ? global.sistem.OWNERS : [];
        const isOwner = owners.includes(message.author.id);
        const isStaff = Boolean(ayarlar?.staff && ayarlar.staff.includes(message.member.id));
        const isKurucu = Boolean(roller?.kurucuRolleri && roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)));
        const isAdmin = Boolean(message.member.permissions?.has?.("Administrator"));
        if (!isOwner && !isStaff && !isKurucu && !isAdmin) {
            return message.reply({ content: `${cevaplar?.prefix || ""} Bu komutu sadece bot owner/staff kullanabilir.`, allowedMentions: { parse: [] } }).catch(() => {});
        }

        const draft = ensureDraft(message.author.id);

        const btnRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`shopadd_name:${message.id}`).setLabel("İsim").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`shopadd_price:${message.id}`).setLabel("Fiyat").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`shopadd_desc:${message.id}`).setLabel("Açıklama").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`shopadd_emoji:${message.id}`).setLabel("Emoji").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`shopadd_save:${message.id}`).setLabel("Kaydet").setStyle(ButtonStyle.Success),
        );

        const categoryRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`shopadd_cat:${message.id}`)
                .setPlaceholder("Kategori seç…")
                .setMinValues(1)
                .setMaxValues(1)
                .addOptions([
                    new StringSelectMenuOptionBuilder().setLabel("Yüzükler").setValue("rings"),
                    new StringSelectMenuOptionBuilder().setLabel("Roller").setValue("roles"),
                    new StringSelectMenuOptionBuilder().setLabel("Hediyelikler").setValue("gifts"),
                ])
        );

        const roleRow = new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder()
                .setCustomId(`shopadd_role:${message.id}`)
                .setPlaceholder("Rol seç (opsiyonel)")
                .setMinValues(0)
                .setMaxValues(1)
        );

        const closeRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`shopadd_reset:${message.id}`).setLabel("Sıfırla").setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId(`shopadd_close:${message.id}`).setLabel("Kapat").setStyle(ButtonStyle.Danger),
        );

        const panelMsg = await message.channel.send({
            ...buildV2(message.guild, "Mağaza Ürün Paneli", draftSummary(draft, message.guild), [categoryRow, roleRow, btnRow, closeRow]),
            allowedMentions: { parse: [] }
        });

        const filter = (i) => i.user.id === message.author.id && i.message.id === panelMsg.id;
        const collector = panelMsg.createMessageComponentCollector({ filter, time: 5 * 60 * 1000 });

        const onModalSubmit = async (interaction) => {
            if (!interaction.isModalSubmit()) return;
            if (interaction.user.id !== message.author.id) return;
            if (!interaction.customId.startsWith(`shopadd_modal:`)) return;
            const [, kind, msgId] = interaction.customId.split(":");
            if (msgId !== message.id) return;

            const d = ensureDraft(message.author.id);

            try {
                if (kind === "name") {
                    d.name = interaction.fields.getTextInputValue("name").trim();
                } else if (kind === "price") {
                    d.coin = Number(interaction.fields.getTextInputValue("coin")) || 0;
                    d.gold = Number(interaction.fields.getTextInputValue("gold")) || 0;
                } else if (kind === "desc") {
                    d.desc = interaction.fields.getTextInputValue("desc").trim();
                } else if (kind === "emoji") {
                    d.emoji = interaction.fields.getTextInputValue("emoji").trim() || "yok";
                }

                await interaction.reply({ content: "" + (appEmoji("wortex_Onay") || "✅") + " Güncellendi.", flags: MessageFlags.Ephemeral }).catch(() => {});
                await panelMsg.edit(buildV2(message.guild, "Mağaza Ürün Paneli", draftSummary(d, message.guild), [categoryRow, roleRow, btnRow, closeRow])).catch(() => {});
            } catch (err) {
                await interaction.reply({ content: `${appEmoji("wortex_Iptal") || "❌"} Hata: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        };

        client.on("interactionCreate", onModalSubmit);

        collector.on("collect", async (i) => {
            const d = ensureDraft(message.author.id);

            try {
                // Category
                if (i.isStringSelectMenu() && i.customId === `shopadd_cat:${message.id}`) {
                    d.category = i.values[0];
                    if (d.category !== "roles") d.roleID = null;
                    await i.deferUpdate();
                    await panelMsg.edit(buildV2(message.guild, "Mağaza Ürün Paneli", draftSummary(d, message.guild), [categoryRow, roleRow, btnRow, closeRow])).catch(() => {});
                    return;
                }

                // Role
                if (i.isRoleSelectMenu() && i.customId === `shopadd_role:${message.id}`) {
                    const selected = i.values?.[0] || null;
                    d.roleID = selected;
                    if (selected) d.category = "roles";
                    await i.deferUpdate();
                    await panelMsg.edit(buildV2(message.guild, "Mağaza Ürün Paneli", draftSummary(d, message.guild), [categoryRow, roleRow, btnRow, closeRow])).catch(() => {});
                    return;
                }

                // Buttons
                if (i.isButton() && i.customId === `shopadd_close:${message.id}`) {
                    await i.deferUpdate().catch(() => {});
                    collector.stop("closed");
                    panelMsg.delete().catch(() => {});
                    return;
                }

                if (i.isButton() && i.customId === `shopadd_reset:${message.id}`) {
                    drafts.delete(message.author.id);
                    const nd = ensureDraft(message.author.id);
                    await i.deferUpdate();
                    await panelMsg.edit(buildV2(message.guild, "Mağaza Ürün Paneli", draftSummary(nd, message.guild), [categoryRow, roleRow, btnRow, closeRow])).catch(() => {});
                    return;
                }

                if (i.isButton() && i.customId === `shopadd_name:${message.id}`) {
                    const modal = new ModalBuilder()
                        .setCustomId(`shopadd_modal:name:${message.id}`)
                        .setTitle("Ürün İsmi")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("name")
                                    .setLabel("Ürün ismi")
                                    .setStyle(TextInputStyle.Short)
                                    .setRequired(true)
                                    .setValue(d.name || "")
                            )
                        );
                    return i.showModal(modal);
                }

                if (i.isButton() && i.customId === `shopadd_price:${message.id}`) {
                    const modal = new ModalBuilder()
                        .setCustomId(`shopadd_modal:price:${message.id}`)
                        .setTitle("Fiyat")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId("coin").setLabel("Coin (0+)").setStyle(TextInputStyle.Short).setRequired(true).setValue(String(d.coin ?? 0))
                            ),
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId("gold").setLabel("Altın (0+)").setStyle(TextInputStyle.Short).setRequired(true).setValue(String(d.gold ?? 0))
                            ),
                        );
                    return i.showModal(modal);
                }

                if (i.isButton() && i.customId === `shopadd_desc:${message.id}`) {
                    const modal = new ModalBuilder()
                        .setCustomId(`shopadd_modal:desc:${message.id}`)
                        .setTitle("Açıklama")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId("desc").setLabel("Ürün açıklaması").setStyle(TextInputStyle.Paragraph).setRequired(true).setValue(d.desc || "")
                            )
                        );
                    return i.showModal(modal);
                }

                if (i.isButton() && i.customId === `shopadd_emoji:${message.id}`) {
                    const modal = new ModalBuilder()
                        .setCustomId(`shopadd_modal:emoji:${message.id}`)
                        .setTitle("Emoji")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId("emoji").setLabel("Emoji (yok / isim / <a:..:id>)").setStyle(TextInputStyle.Short).setRequired(true).setValue(d.emoji || "yok")
                            )
                        );
                    return i.showModal(modal);
                }

                if (i.isButton() && i.customId === `shopadd_save:${message.id}`) {
                    await i.deferUpdate();
                    if (!d.name || d.name.length < 2) {
                        return i.followUp({ content: "" + (appEmoji("wortex_Iptal") || "❌") + " Ürün ismi zorunlu.", flags: MessageFlags.Ephemeral }).catch(() => {});
                    }
                    if (!d.desc || d.desc.length < 2) {
                        return i.followUp({ content: "" + (appEmoji("wortex_Iptal") || "❌") + " Açıklama zorunlu.", flags: MessageFlags.Ephemeral }).catch(() => {});
                    }
                    const coin = Number(d.coin) || 0;
                    const gold = Number(d.gold) || 0;
                    if (coin < 0 || gold < 0) {
                        return i.followUp({ content: "" + (appEmoji("wortex_Iptal") || "❌") + " Fiyatlar 0 veya daha büyük olmalı.", flags: MessageFlags.Ephemeral }).catch(() => {});
                    }

                    const payload = {
                        name: d.name,
                        category: d.roleID ? "roles" : d.category,
                        desc: d.desc,
                        coin,
                        gold,
                        emoji: d.emoji || "yok",
                        role: Boolean(d.roleID),
                        roleID: d.roleID || undefined,
                    };

                    await Shops.updateOne({ name: d.name }, { $set: payload }, { upsert: true });
                    await i.followUp({ content: `${appEmoji("wortex_Onay") || "✅"} **${d.name}** kaydedildi.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                    await panelMsg.edit(buildV2(message.guild, "Mağaza Ürün Paneli", draftSummary(d, message.guild), [categoryRow, roleRow, btnRow, closeRow])).catch(() => {});
                    return;
                }
            } catch (err) {
                console.error("[SHOP_ADD_PANEL]", err);
                i.reply({ content: "" + (appEmoji("wortex_Iptal") || "❌") + " Bir hata oluştu.", flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        });

        collector.on("end", () => {
            client.off("interactionCreate", onModalSubmit);
        });
    }
};


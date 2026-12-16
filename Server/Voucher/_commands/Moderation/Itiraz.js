const {
    Client, Message,
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    ModalBuilder, TextInputBuilder, TextInputStyle,
    PermissionFlagsBits, ChannelType, MessageFlags,
    ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize
} = require("discord.js");
const Punitives = require("../../../../Global/Databases/Schemas/Global.Punitives");
const { genEmbed } = require("../../../../Global/Init/Embed");

const TYPE_MAP = {
    "Metin Susturulma": "Metin Susturma",
    "Ses Susturulma": "Ses Susturma",
    "Cezalandirma": "Karantina",
    "Underworld": "Underworld",
    "Yasaklama": "Yasaklama",
    "Kalkmaz Yasaklama": "Teyit Yasaklama",
    "Uyarilma": "Uyarilma",
    "Reklam": "Reklam",
    "Streamer Cezalandirma": "Streamer Ceza",
    "Etkinlik Cezalandirma": "Etkinlik Ceza",
    "Public Cezalandirma": "Public Ceza",
};

const ITIRAZ_EDILEBILIR = [
    "Cezalandirma",
    "Underworld",
    "Yasaklama",
    "Kalkmaz Yasaklama",
    "Streamer Cezalandirma",
    "Etkinlik Cezalandirma",
    "Public Cezalandirma",
];

function cezaDisplay(type) {
    return TYPE_MAP[type] || type;
}

function hasBanYetkisi(member) {
    if (!member) return false;
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    const banRoller = (global.roller && global.roller.banHammer) ? global.roller.banHammer : [];
    return banRoller.some(id => member.roles.cache.has(id));
}

function resolveEmoji(guild, emojiNameOrId) {
    if (!emojiNameOrId || !guild) return null;
    return guild.emojiGöster(emojiNameOrId) || null;
}

function emojiData(guild, emojiNameOrId) {
    const e = resolveEmoji(guild, emojiNameOrId);
    return e ? { id: e.id, name: e.name } : null;
}

function buildPanel(guild) {
    const serverName = (global.ayarlar && global.ayarlar.serverName) ? global.ayarlar.serverName : guild.name;

    const em = global.emojiler || {};
    const btnCezalar = new ButtonBuilder().setCustomId("itp_cezalar").setLabel("Cezalarim").setStyle(ButtonStyle.Primary);
    const btnKalan = new ButtonBuilder().setCustomId("itp_kalan").setLabel("Kalan Zamanim?").setStyle(ButtonStyle.Secondary);
    const btnItiraz = new ButtonBuilder().setCustomId("itp_itiraz").setLabel("Itiraz Et!").setStyle(ButtonStyle.Success);

    const eCeza = emojiData(guild, em["Cezalandirildi"] || "Cezalandirildi");
    const eSaat = emojiData(guild, em.saat || "saat");
    const eUnlem = emojiData(guild, em.unlem || "unlam");
    if (eCeza) btnCezalar.setEmoji(eCeza);
    if (eSaat) btnKalan.setEmoji(eSaat);
    if (eUnlem) btnItiraz.setEmoji(eUnlem);

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                "### Merhaba **" + serverName + "** Ceza Paneline Hosgeldiniz!\n\n" +
                "Asagidaki dugmelerden cezalariniz hakkinda detayli bilgi alabilirsiniz. " +
                "Cezaniza itiraz mi etmek istiyorsunuz? **\"Itiraz Et!\"** dugmesi ile bildirebilirsiniz."
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(new ActionRowBuilder().addComponents(btnCezalar, btnKalan, btnItiraz));
}

module.exports = {
    Isim: "itiraz",
    Komut: ["itiraz"],
    Kullanim: "itiraz",
    Aciklama: "Bulundugu kanala kalici ceza itiraz paneli gonderir. (Sadece Yonetici)",
    Kategori: "kurucu",
    Extend: true,

    onLoad: function (client) {

        client.on("interactionCreate", async (interaction) => {
            try {
                if (!interaction.guild) return;
                const cid = interaction.customId;

                // ── Ticket kanal butonlari (Sorumluluk Al / Kapat) ─────────────────
                if (interaction.isButton() && (cid.startsWith("itp_al_") || cid.startsWith("itp_kapat_"))) {
                    if (!hasBanYetkisi(interaction.member)) {
                        return interaction.reply({ content: "Bu islem icin Ban/Ceza yetkisine sahip olmaniz gerekiyor.", flags: MessageFlags.Ephemeral });
                    }
                    const parts = cid.split("_");
                    const action = parts[1];
                    const cezaNo = parts[2];
                    const uyeId = parts.slice(3).join("_");

                    if (action === "al") {
                        if (interaction.user.id === uyeId) {
                            return interaction.reply({ content: "Kendi itirazinizda sorumluluk alamazsiniz.", flags: MessageFlags.Ephemeral });
                        }
                        const embed = interaction.message.embeds[0];
                        if (!embed) return interaction.reply({ content: "Embed bulunamadi.", flags: MessageFlags.Ephemeral });

                        const newEmbed = new genEmbed()
                            .setDescription((embed.description || "").replace("**Ilgilen Yetkili:** Henuz kimse almadi.", "**Ilgilen Yetkili:** " + interaction.member.toString()));
                        if (embed.author) newEmbed.setAuthor({ name: embed.author.name, iconURL: embed.author.iconURL });
                        if (embed.footer) newEmbed.setFooter({ text: embed.footer.text });
                        if (embed.timestamp) newEmbed.setTimestamp(new Date(embed.timestamp));

                        const alBtnDis = new ButtonBuilder().setCustomId("itp_al_" + cezaNo + "_" + uyeId).setLabel("Sorumluluk Alindi").setStyle(ButtonStyle.Secondary).setDisabled(true);
                        const kapatBtn = new ButtonBuilder().setCustomId("itp_kapat_" + cezaNo + "_" + uyeId).setLabel("Kapat").setStyle(ButtonStyle.Danger);
                        const eKapat = emojiData(interaction.guild, "wortex_Iptal");
                        if (eKapat) kapatBtn.setEmoji(eKapat);

                        await interaction.update({ content: interaction.member.toString() + " itiraziniz alindi!", embeds: [newEmbed], components: [new ActionRowBuilder().addComponents(alBtnDis, kapatBtn)] });
                        return interaction.channel.send({ content: interaction.member.toString() + " sorumluluk aldi.", allowedMentions: { parse: [] } }).catch(() => { });
                    }

                    if (action === "kapat") {
                        await interaction.reply({ content: "Ticket kapatiliyor..." });
                        setTimeout(() => interaction.channel.delete(interaction.user.username + " tarafindan kapatildi.").catch(() => { }), 2000);
                    }
                    return;
                }

                if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
                if (!["itp_cezalar", "itp_kalan", "itp_itiraz", "itp_ceza_sec", "itp_itiraz_sec"].includes(cid)) return;

                // ── Cezalarim ─────────────────────────────────────────────────────
                if (cid === "itp_cezalar") {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const cezalar = await Punitives.find({ Member: interaction.user.id }).sort({ Date: -1 });
                    if (!cezalar || cezalar.length === 0) return interaction.editReply({ content: "Herhangi bir ceza kaydiniz bulunmamaktadir." });

                    const counts = {};
                    cezalar.forEach(c => { const l = cezaDisplay(c.Type); counts[l] = (counts[l] || 0) + 1; });

                    const GRID_ROWS = [
                        ["Metin Susturma", "Timeout", "Ses Susturma"],
                        ["Karantina", "Yasaklama", "Underworld"],
                        ["Teyit Yasaklama", "Reklam", "Uyarilma"],
                        ["Etkinlik Ceza", "Public Ceza", "Streamer Ceza"],
                    ];
                    let grid = "";
                    for (const row of GRID_ROWS) {
                        grid += row.map(cat => "**" + cat + "**\n`" + (counts[cat] || 0) + "`").join("   ") + "\n\n";
                    }

                    const options = cezalar.slice(0, 25).map(c =>
                        new StringSelectMenuOptionBuilder()
                            .setLabel(cezaDisplay(c.Type) + " (#" + c.No + ")")
                            .setValue(String(c.No))
                            .setDescription((c.Reason || "Sebep belirtilmemis.").slice(0, 100))
                    );
                    const select = new StringSelectMenuBuilder().setCustomId("itp_ceza_sec").setPlaceholder("Herhangi bir ceza secilmemis! (" + cezalar.length + " ceza)").addOptions(options);
                    const embed = new genEmbed().setAuthor({ name: interaction.user.username, iconURL: interaction.user.avatarURL({}) }).setDescription("Toplamda **" + cezalar.length + "** ceza bulunmakta.\n\n" + grid);
                    return interaction.editReply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(select)] });
                }

                // ── Cezalarim Detay ───────────────────────────────────────────────
                if (cid === "itp_ceza_sec") {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const ceza = await Punitives.findOne({ No: parseInt(interaction.values[0]) });
                    if (!ceza) return interaction.editReply({ content: "Ceza bulunamadi." });
                    if (ceza.Member !== interaction.user.id) return interaction.editReply({ content: "Bu ceza size ait degil." });

                    let yetkiliStr = "<@" + ceza.Staff + ">";
                    try { const u = await client.users.fetch(ceza.Staff).catch(() => null); if (u) yetkiliStr = u.username + " (`" + u.id + "`)"; } catch (e) { }

                    const tarih = global.tarihsel ? global.tarihsel(ceza.Date) : new Date(ceza.Date).toLocaleString("tr-TR");
                    const bitis = ceza.Duration ? (global.tarihsel ? global.tarihsel(ceza.Duration) : new Date(ceza.Duration).toLocaleString("tr-TR")) : "Suresiz";
                    const durum = ceza.Active ? "Aktif" : "Pasif";

                    const embed = new genEmbed()
                        .setDescription("**Ceza #" + ceza.No + " " + cezaDisplay(ceza.Type) + "**")
                        .addFields(
                            { name: "Sebep", value: ceza.Reason || "Belirtilmemis", inline: false },
                            { name: "Yetkili", value: yetkiliStr, inline: true },
                            { name: "Tarih", value: tarih, inline: true },
                            { name: "Bitis", value: bitis, inline: true },
                            { name: "Durum", value: durum, inline: true }
                        );
                    return interaction.editReply({ embeds: [embed] });
                }

                // ── Kalan Zamanim ─────────────────────────────────────────────────
                if (cid === "itp_kalan") {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const cezalar = await Punitives.find({ Member: interaction.user.id, Active: true }).sort({ Date: -1 });
                    if (!cezalar || cezalar.length === 0) return interaction.editReply({ content: "Aktif herhangi bir cezaniz bulunmamaktadir." });

                    let desc = "Toplamda **" + cezalar.length + "** aktif cezaniz bulunmaktadir.\n";
                    for (const c of cezalar) {
                        let yetkiliAdi = "Bilinmiyor";
                        try { const u = await client.users.fetch(c.Staff).catch(() => null); if (u) yetkiliAdi = u.username; } catch (e) { }
                        const tarih = global.tarihsel ? global.tarihsel(c.Date) : new Date(c.Date).toLocaleString("tr-TR");
                        const bitisStr = c.Duration
                            ? (global.tarihsel ? global.tarihsel(c.Duration) : new Date(c.Duration).toLocaleString("tr-TR")) + ". (" + (global.kalanzaman ? global.kalanzaman(c.Duration) : "?") + ")"
                            : "Suresiz. (Suresiz.)";
                        desc += "\n**# " + cezaDisplay(c.Type) + "**\n-> **Yetkili:** " + yetkiliAdi + "\n-> **Sebep:** " + (c.Reason || "Belirtilmemis") + "\n-> **Tarih:** " + tarih + "\n-> **Bitis:** " + bitisStr + "\n";
                    }
                    return interaction.editReply({ embeds: [new genEmbed().setAuthor({ name: interaction.user.username, iconURL: interaction.user.avatarURL({}) }).setDescription(desc)] });
                }

                // ── Itiraz Et! → ceza listesi ─────────────────────────────────────
                if (cid === "itp_itiraz") {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const cezalar = await Punitives.find({ Member: interaction.user.id, Active: true, Type: { $in: ITIRAZ_EDILEBILIR } }).sort({ Date: -1 });
                    if (!cezalar || cezalar.length === 0) return interaction.editReply({ content: "Itiraz edebileceginiz aktif bir cezaniz bulunmamaktadir." });

                    const options = cezalar.slice(0, 25).map(c =>
                        new StringSelectMenuOptionBuilder()
                            .setLabel(cezaDisplay(c.Type) + " (#" + c.No + ")")
                            .setValue(String(c.No))
                            .setDescription((c.Reason || "Sebep belirtilmemis.").slice(0, 100))
                    );
                    const select = new StringSelectMenuBuilder().setCustomId("itp_itiraz_sec").setPlaceholder("Sikayet edebileceginiz bir ceza secin!").addOptions(options);
                    return interaction.editReply({ content: "Sikayet edebileceginiz bir ceza secin!", components: [new ActionRowBuilder().addComponents(select)] });
                }

                // ── Itiraz: ceza secildi → Modal → Ticket ────────────────────────
                if (cid === "itp_itiraz_sec") {
                    const cezaNo = interaction.values[0];
                    const ceza = await Punitives.findOne({ No: parseInt(cezaNo) });
                    if (!ceza) return interaction.reply({ content: "Ceza bulunamadi.", flags: MessageFlags.Ephemeral }).catch(() => { });
                    if (ceza.Member !== interaction.user.id) return interaction.reply({ content: "Bu ceza size ait degil.", flags: MessageFlags.Ephemeral });
                    if (!ITIRAZ_EDILEBILIR.includes(ceza.Type)) return interaction.reply({ content: "Bu ceza turune itiraz edilememektedir.", flags: MessageFlags.Ephemeral });

                    const modal = new ModalBuilder()
                        .setCustomId("itp_form_" + cezaNo)
                        .setTitle("Sikayet Formu")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("sikayet")
                                    .setLabel("Sikayetinizi belirtin!")
                                    .setStyle(TextInputStyle.Paragraph)
                                    .setPlaceholder("Sikayetinizi detayli bir sekilde yaziniz.")
                                    .setMinLength(5)
                                    .setMaxLength(1000)
                                    .setRequired(true)
                            )
                        );

                    await interaction.showModal(modal);

                    const submitted = await interaction.awaitModalSubmit({
                        filter: it => it.customId === "itp_form_" + cezaNo && it.user.id === interaction.user.id,
                        time: 300000
                    }).catch(() => null);

                    if (!submitted) return;
                    await submitted.deferReply({ flags: MessageFlags.Ephemeral });

                    const sikayet = submitted.fields.getTextInputValue("sikayet");
                    const guild = interaction.guild;
                    const kategoriId = global.ayarlar && global.ayarlar.sorunCozmeKategorisi ? global.ayarlar.sorunCozmeKategorisi : null;
                    const kategoriKanal = kategoriId ? guild.channels.cache.get(kategoriId) : null;
                    const banRoller = (global.roller && global.roller.banHammer) ? global.roller.banHammer : [];

                    const ilk3Roller = banRoller.slice(0, 3).filter(id => guild.roles.cache.has(id));

                    const permOverwrites = [
                        { id: guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
                        { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ReadMessageHistory] },
                        { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] },
                        ...ilk3Roller.map(roleId => ({ id: roleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }))
                    ];

                    const ticketKanal = await guild.channels.create({
                        name: "itiraz-" + cezaNo,
                        type: ChannelType.GuildText,
                        parent: kategoriKanal ? kategoriKanal.id : undefined,
                        permissionOverwrites: permOverwrites,
                        lockPermissions: false,
                        reason: interaction.user.username + " itiraz #" + cezaNo
                    }).catch(() => null);

                    if (!ticketKanal) return submitted.editReply({ content: "Ticket kanali olusturulurken hata olustu." });

                    const ticketEmbed = new genEmbed()
                        .setAuthor({ name: interaction.user.username, iconURL: interaction.user.avatarURL({}) })
                        .setDescription(
                            "**Itiraz Eden:** <@" + interaction.user.id + "> (`" + interaction.user.id + "`)\n" +
                            "**Ceza Turu:** " + cezaDisplay(ceza.Type) + " (#" + ceza.No + ")\n" +
                            "**Ceza Sebebi:** " + (ceza.Reason || "Belirtilmemis") + "\n" +
                            "**Cezayi Veren:** <@" + ceza.Staff + ">\n" +
                            "**Itiraz Sebebi:** " + sikayet + "\n\n" +
                            "**Ilgilen Yetkili:** Henuz kimse almadi."
                        )
                        .setFooter({ text: "itiraz #" + ceza.No })
                        .setTimestamp();

                    const alBtn = new ButtonBuilder().setCustomId("itp_al_" + ceza.No + "_" + interaction.user.id).setLabel("Sorumluluk Al").setStyle(ButtonStyle.Success);
                    const kapatBtn = new ButtonBuilder().setCustomId("itp_kapat_" + ceza.No + "_" + interaction.user.id).setLabel("Kapat").setStyle(ButtonStyle.Danger);
                    const eAlBtn = emojiData(interaction.guild, "wortex_Onay");
                    const eKapatBtn = emojiData(interaction.guild, "wortex_Iptal");
                    if (eAlBtn) alBtn.setEmoji(eAlBtn);
                    if (eKapatBtn) kapatBtn.setEmoji(eKapatBtn);

                    const ilk3Ping = banRoller.slice(0, 3).filter(id => guild.roles.cache.has(id)).map(id => "<@&" + id + ">").join(" ");

                    await ticketKanal.send({
                        content: (ilk3Ping ? ilk3Ping + "\n" : "") + "<@" + interaction.user.id + "> itiraziniz alindi!",
                        embeds: [ticketEmbed],
                        components: [new ActionRowBuilder().addComponents(alBtn, kapatBtn)],
                        allowedMentions: { parse: ["roles", "users"] }
                    }).catch(() => { });

                    return submitted.editReply({ content: "Itiraziniz basariyla iletildi! " + ticketKanal.toString() });
                }

            } catch (err) {
                console.error("[Itiraz Handler]", err);
            }
        });
    },

    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        await message.channel.send({
            components: [buildPanel(message.guild)],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent
        }).catch(() => { });
        message.delete().catch(() => { });
    }
};
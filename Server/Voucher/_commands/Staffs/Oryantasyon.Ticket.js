const {
    PermissionFlagsBits, ButtonBuilder, ButtonStyle, ActionRowBuilder,
    ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, ChannelType
} = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const emojiler = require("../../../../Global/Settings/_emojis.json");
const { rozetTrack } = require('./Rozet');

const ORY_TICKET_KATEGORI = "1499071899026591957";
const ORY_BASVURU_KANAL = "1503036045262983379";
const ORY_LOG_KANAL = "1499094671383724094";

const ORY_ROL_ISIMLERI = ["Oryantasyon Lideri", "Oryantasyon Denetleyicisi", "Oryantasyon Sorumlusu"];
const ORY_ROL_IDLER = ["1445857487256555753", "1471243336647049278", "1435639667683758123"];

function oryIzinliRolleriAl(guild) {
    return guild.roles.cache.filter(r => ORY_ROL_IDLER.includes(r.id) || ORY_ROL_ISIMLERI.includes(r.name));
}

function gosterEmoji(guild, key) {
    const e = guild.emojiGöster(key);
    if (e && typeof e === "object" && e.id) return e;
    return null;
}

function ticketNumarasi(guild) {
    return guild.channels.cache.filter(c => c.parentId === ORY_TICKET_KATEGORI).size + 1;
}

async function oryTicketOlustur(guild, targetMember, sorumlulukIsmi, client) {
    const existing = guild.channels.cache.find(c =>
        c.parentId === ORY_TICKET_KATEGORI &&
        c.topic && c.topic.includes(targetMember.id)
    );
    if (existing) return existing;

    const izinliRoller = oryIzinliRolleriAl(guild);

    const permOverwrites = [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
            id: targetMember.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
        },
        {
            id: guild.members.me.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels]
        }
    ];

    izinliRoller.forEach(role => {
        permOverwrites.push({
            id: role.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
        });
    });

    const kanalIsim = `ory-${targetMember.user.username.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 20) || targetMember.id}`;

    const no = ticketNumarasi(guild);

    const ticketKanal = await guild.channels.create({
        name: kanalIsim,
        type: ChannelType.GuildText,
        parent: ORY_TICKET_KATEGORI,
        topic: `Oryantasyon Talebi | ${targetMember.id}`,
        permissionOverwrites: permOverwrites
    }).catch(() => null);

    if (!ticketKanal) return null;
    const saatStr = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    const now = Math.floor(Date.now() / 1000);

    const sorumlulukAlBtn = new ButtonBuilder()
        .setCustomId(`ory_sorumluluk_al_${targetMember.id}`)
        .setLabel("Sorumluluk Al")
        .setStyle(ButtonStyle.Success);

    const kapatBtn = new ButtonBuilder()
        .setCustomId(`ory_ticket_kapat_${targetMember.id}`)
        .setLabel("Kapat")
        .setStyle(ButtonStyle.Danger);

    const eOnay = gosterEmoji(guild, emojiler.Onay);
    const eIptal = gosterEmoji(guild, emojiler.Iptal);
    if (eOnay) sorumlulukAlBtn.setEmoji({ id: eOnay.id });
    if (eIptal) kapatBtn.setEmoji({ id: eIptal.id });

    const row = new ActionRowBuilder().addComponents(sorumlulukAlBtn, kapatBtn);

    const embed = new genEmbed()
        .addFields(
            { name: "Basvuran", value: `${targetMember} (\`${targetMember.id}\`)`, inline: false },
            { name: "Istenen Sorumluluk", value: sorumlulukIsmi || "Belirtilmedi", inline: false },
            { name: "Ilgilen Yetkili", value: "Henuz kimse almadi.", inline: false }
        )
        .setFooter({ text: `basvuru #${no} • bugun saat ${saatStr}` });

    const rolMention = izinliRoller.map(r => `${r}`).join(" ");

    await ticketKanal.send({
        content: `${targetMember} ${rolMention}`,
        embeds: [embed],
        components: [row],
        allowedMentions: { users: [targetMember.id], roles: izinliRoller.map(r => r.id) }
    });

    return ticketKanal;
}

module.exports = {
    Isim: "oryticket",
    Komut: ["ory-panel", "orybasvuru", "ory-basvuru"],
    Kullanim: "ory-panel",
    Aciklama: "Oryantasyon basvuru panelini basvuru kanalina gonderir.",
    Kategori: "kurucu",
    Extend: true,

    oryTicketOlustur,

    onLoad: function (client) {
        // Panel yok ise otomatik gönder (sadece bir kez, sabit kalır)
        const _sendPanelIfMissing = async () => {
            try {
                const guild = client.guilds.cache.find(g => g.id === global.sistem?.SERVER?.ID) || client.guilds.cache.first();
                if (!guild) return;
                const targetChannel = guild.channels.cache.get(ORY_BASVURU_KANAL);
                if (!targetChannel) return;

                // Son 20 mesajı tara, panel var mı bak
                const msgs = await targetChannel.messages.fetch({ limit: 20 }).catch(() => null);
                if (msgs) {
                    const panelVar = msgs.some(m =>
                        m.author.id === client.user.id &&
                        m.components?.some(row =>
                            row.components?.some(c => c.customId === "ory_basvuru_btn")
                        )
                    );
                    if (panelVar) return; // Zaten var, gönderme
                }

                const embed = new genEmbed()
                    .setDescription(
                        "## Oryantasyon Basvurusu\n\n" +
                        "Sunucumuza yeni katilan uyelerimiz oryantasyon alabilir.\n" +
                        "Asagidaki butona tiklayarak oryantasyon basvurusunda bulunabilirsiniz.\n\n" +
                        "Basvurunuz onaylandiktan sonra size ozel bir oryantasyon kanali acilacak ve ilgili yetkili oryantasyonunuzu tamamlayacaktir."
                    );

                const basvuruBtn = new ButtonBuilder()
                    .setCustomId("ory_basvuru_btn")
                    .setLabel("Oryantasyon Basvurusu Yap")
                    .setStyle(ButtonStyle.Success);

                const eOnay = gosterEmoji(guild, emojiler.Onay);
                if (eOnay) basvuruBtn.setEmoji({ id: eOnay.id });

                const row = new ActionRowBuilder().addComponents(basvuruBtn);

                await targetChannel.send({
                    embeds: [embed],
                    components: [row],
                    allowedMentions: { parse: [] }
                }).catch(() => {});
            } catch (e) {}
        };

        // Bot hazır olduğunda panel kontrolü yap
        if (client.isReady()) {
            setTimeout(_sendPanelIfMissing, 3000);
        } else {
            client.once("clientReady", () => setTimeout(_sendPanelIfMissing, 3000));
        }

        client.on("interactionCreate", async (i) => {
            try {

                if (i.isButton() && i.customId === "ory_basvuru_btn") {
                    const modal = new ModalBuilder()
                        .setCustomId("ory_basvuru_modal")
                        .setTitle("Oryantasyon Basvurusu");

                    const sorumlulukInput = new TextInputBuilder()
                        .setCustomId("sorumluluk_input")
                        .setLabel("Almak Istediginiz Sorumlulugu Yazin")
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder("Örnek: Streamer, Public, Chat...")
                        .setRequired(true)
                        .setMaxLength(100);

                    modal.addComponents(new ActionRowBuilder().addComponents(sorumlulukInput));
                    await i.showModal(modal);
                    return;
                }

                if (i.isModalSubmit() && i.customId === "ory_basvuru_modal") {
                    await i.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

                    const guild = i.guild;
                    const targetMember = guild.members.cache.get(i.user.id) || await guild.members.fetch(i.user.id).catch(() => null);

                    if (!targetMember) {
                        return i.editReply({ content: 'Üye bilgisi alınamadı, lütfen tekrar deneyin.' }).catch(() => {});
                    }

                    const existing = guild.channels.cache.find(c =>
                        c.parentId === ORY_TICKET_KATEGORI &&
                        c.topic && c.topic.includes(targetMember.id)
                    );
                    if (existing) {
                        return i.editReply({ content: `Zaten acik bir oryantasyon talebiniz mevcut: ${existing}` }).catch(() => {});
                    }

                    const sorumlulukIsmi = i.fields.getTextInputValue("sorumluluk_input");
                    const ticketKanal = await oryTicketOlustur(guild, targetMember, sorumlulukIsmi, client);

                    if (!ticketKanal) {
                        return i.editReply({ content: 'Oryantasyon kanalı oluşturulamadı. Botun kategori altında kanal açma yetkisi olduğundan emin olun.' }).catch(() => {});
                    }

                    return i.editReply({ content: `Oryantasyon talebiniz olusturuldu: ${ticketKanal}` }).catch(() => {});
                }

                if (i.isButton() && i.customId.startsWith("ory_sorumluluk_al_")) {
                    const guild = i.guild;
                    const izinliRoller = oryIzinliRolleriAl(guild);
                    const yetkili = guild.members.cache.get(i.user.id);
                    const isYetkili = yetkili && (
                        yetkili.permissions.has(PermissionFlagsBits.Administrator) ||
                        izinliRoller.some(r => yetkili.roles.cache.has(r.id))
                    );

                    if (!isYetkili) {
                        return i.reply({
                            content: "Bu islemi sadece Oryantasyon Sorumlusu, Denetleyicisi veya Lideri yapabilir.",
                            flags: MessageFlags.Ephemeral
                        }).catch(() => {});
                    }

                    const msg = i.message;
                    if (msg && msg.embeds.length > 0) {
                        const oldEmbed = msg.embeds[0];
                        const updatedEmbed = new genEmbed();
                        if (oldEmbed.color) updatedEmbed.setColor(oldEmbed.color);

                        oldEmbed.fields.forEach(f => {
                            if (f.name === "Ilgilen Yetkili") {
                                updatedEmbed.addFields({ name: "Ilgilen Yetkili", value: `${yetkili}`, inline: false });
                            } else {
                                updatedEmbed.addFields({ name: f.name, value: f.value, inline: f.inline });
                            }
                        });

                        if (oldEmbed.footer) updatedEmbed.setFooter({ text: oldEmbed.footer.text });

                        const disabledBtn = ButtonBuilder.from(msg.components[0].components[0]).setDisabled(true);
                        const kapatBtnComp = ButtonBuilder.from(msg.components[0].components[1]);
                        const newRow = new ActionRowBuilder().addComponents(disabledBtn, kapatBtnComp);

                        await msg.edit({ embeds: [updatedEmbed], components: [newRow] }).catch(() => {});
                    }

                    await i.reply({
                        content: "Sorumlulugu ustlendiniz. Oryantasyon tamamlandiktan sonra 'Kapat' butonuna tiklayin.",
                        flags: MessageFlags.Ephemeral
                    }).catch(() => {});
                    return;
                }

                if (i.isButton() && i.customId.startsWith("ory_ticket_kapat_")) {
                    const targetUserId = i.customId.replace("ory_ticket_kapat_", "");
                    const guild = i.guild;

                    const izinliRoller = oryIzinliRolleriAl(guild);
                    const yetkili = guild.members.cache.get(i.user.id);
                    const isYetkili = yetkili && (
                        yetkili.permissions.has(PermissionFlagsBits.Administrator) ||
                        izinliRoller.some(r => yetkili.roles.cache.has(r.id))
                    );

                    if (!isYetkili) {
                        return i.reply({
                            content: "Bu islemi sadece Oryantasyon Sorumlusu, Denetleyicisi veya Lideri yapabilir.",
                            flags: MessageFlags.Ephemeral
                        }).catch(() => {});
                    }

                    await i.reply({ content: "Oryantasyon tamamlandi, 3 saniye icinde kanal silinecek..." }).catch(() => {});

                    try { await client.Upstaffs.addPoint(i.user.id, 1, "Bonus"); } catch (e) {}
                    rozetTrack(i.user.id, guild, 'bilet', 1).catch(() => {});

                    // Embed'den sorumluluk ve yetkili bilgisini oku
                    let sorumlulukBilgi = "Belirtilmedi";
                    let yetkiliStr = `<@${i.user.id}>`;
                    try {
                        const msgs = await i.channel.messages.fetch({ limit: 5 }).catch(() => null);
                        if (msgs) {
                            const botMsg = msgs.find(m => m.author.id === (guild.members.me?.id) && m.embeds.length > 0);
                            if (botMsg) {
                                const emb = botMsg.embeds[0];
                                const sorField = emb.fields?.find(f => f.name === "Istenen Sorumluluk");
                                const ytkField = emb.fields?.find(f => f.name === "Ilgilen Yetkili");
                                if (sorField) sorumlulukBilgi = sorField.value;
                                if (ytkField && ytkField.value !== "Henuz kimse almadi.") yetkiliStr = ytkField.value;
                            }
                        }
                    } catch (e) {}

                    const logKanalKapat = guild.channels.cache.get(ORY_LOG_KANAL);
                    if (logKanalKapat) {
                        const transkriptEmbed = new genEmbed()
                            .setDescription(
                                `## Oryantasyon Tamamlandi\n\n` +
                                `**Ilgilenen Yetkili:** ${yetkiliStr}\n` +
                                `**Ilgilenilen Uye:** <@${targetUserId}>\n` +
                                `**Oryantasyon Konusu:** ${sorumlulukBilgi}\n` +
                                `**Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`
                            );
                        logKanalKapat.send({ embeds: [transkriptEmbed] }).catch(() => {});
                    }

                    setTimeout(() => {
                        i.channel.delete(`Oryantasyon tamamlandi - ${i.user.tag}`).catch(() => {});
                    }, 3000);
                    return;
                }

            } catch (err) {
                console.error("OryTicket interaction hatasi:", err);
            }
        });
    },

    onRequest: async function (client, message, args) {
        const izinliRoller = oryIzinliRolleriAl(message.guild);
        const yetkili = message.member;
        const isYetkili = yetkili && (
            yetkili.permissions.has(PermissionFlagsBits.Administrator) ||
            izinliRoller.some(r => yetkili.roles.cache.has(r.id))
        );
        if (!isYetkili) {
            return message.reply({ content: "Bu komutu sadece Oryantasyon Sorumlusu, Denetleyicisi veya Lideri kullanabilir." }).then(x => setTimeout(() => x.delete().catch(() => {}), 5000));
        }

        const targetChannel = message.guild.channels.cache.get(ORY_BASVURU_KANAL) || message.channel;

        const embed = new genEmbed()
            .setDescription(
                "## Oryantasyon Basvurusu\n\n" +
                "Sunucumuza yeni katilan uyelerimiz oryantasyon alabilir.\n" +
                "Asagidaki butona tiklayarak oryantasyon basvurusunda bulunabilirsiniz.\n\n" +
                "Basvurunuz onaylandiktan sonra size ozel bir oryantasyon kanali acilacak ve ilgili yetkili oryantasyonunuzu tamamlayacaktir."
            );

        const basvuruBtn = new ButtonBuilder()
            .setCustomId("ory_basvuru_btn")
            .setLabel("Oryantasyon Basvurusu Yap")
            .setStyle(ButtonStyle.Success);

        const eOnay = gosterEmoji(message.guild, emojiler.Onay);
        if (eOnay) basvuruBtn.setEmoji({ id: eOnay.id });

        const row = new ActionRowBuilder().addComponents(basvuruBtn);

        await targetChannel.send({
            embeds: [embed],
            components: [row],
            allowedMentions: { parse: [] }
        });

        message.delete().catch(() => {});
    }
};

const {
    Client, Message, MessageFlags,
    ButtonBuilder, ButtonStyle, ActionRowBuilder,
    ChannelSelectMenuBuilder, ChannelType,
    ModalBuilder, TextInputBuilder, TextInputStyle,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder,
    SeparatorBuilder, SeparatorSpacingSize
} = require("discord.js");

const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { saatGecerliMi, getSets, saveSets, setKadinSohbetDurumu } = require('../../../../Global/Functions/KadinSohbet.Helper');

const emojiler = require('../../../../Global/Settings/_emojis.json');

// Emoji ID'leri (botun sunucu emojileri) — ChatGuard paneli ile aynı tema
const EMOJI = {
    shield:   "uye",
    settings: "ayarlar",
    list:     "uye",
    save:     "restore",
    home:     "Shield",
    channel:  "uye",
};

// ─────────────────────────────────────────────────────────────
//  TESTER YETKİ KONTROLÜ (mevcut tester sistemi üzerinden)
// ─────────────────────────────────────────────────────────────

async function testerMi(memberId) {
    const data = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
    const staff = data && data.Ayarlar && Array.isArray(data.Ayarlar.staff) ? data.Ayarlar.staff : [];
    return staff.includes(memberId);
}

// ─────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────

function btn(id, label, style, emojiId) {
    const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
    if (emojiId) b.setEmoji({ id: emojiId });
    return b;
}

function channelMention(id, guild) {
    if (!id) return "`Ayarlanmamış`";
    const ch = guild.channels.cache.get(id);
    return ch ? `${ch}` : "`Silinmiş kanal`";
}

function onOff(val, guild) {
    const on  = guild ? guild.emojiGöster(emojiler.Onay)  : "Aktif";
    const off = guild ? guild.emojiGöster(emojiler.Iptal) : "Kapalı";
    return val ? `${on} Aktif` : `${off} Kapalı`;
}

function buildV2Panel({ guild, title, description, rows = [] }) {
    const section = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## ${title}\n\n${description}`)
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder({
                media: {
                    url: guild.iconURL({ dynamic: true, size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png"
                }
            })
        );

    const container = new ContainerBuilder().addSectionComponents(section);
    if (rows.length > 0) {
        container.addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        );
        for (const row of rows) container.addActionRowComponents(row);
    }
    return {
        content: null,
        components: [container],
        flags: MessageFlags.IsComponentsV2
    };
}

// ─────────────────────────────────────────────────────────────
//  PANEL BUILDERS
// ─────────────────────────────────────────────────────────────

function buildMain(s, guild) {
    const row1 = new ActionRowBuilder().addComponents(
        btn("ks_sohbet_ac", "Sohbeti Aç", ButtonStyle.Success, EMOJI.shield),
        btn("ks_sohbet_kapat", "Sohbeti Kapat", ButtonStyle.Danger, EMOJI.shield),
        btn("ks_oto_toggle", s.kadinSohbetOtomatikSistem ? "Otomatik Sistemi Kapat" : "Otomatik Sistemi Aç",
            s.kadinSohbetOtomatikSistem ? ButtonStyle.Danger : ButtonStyle.Success, EMOJI.settings)
    );
    const row2 = new ActionRowBuilder().addComponents(
        btn("ks_zaman_ekle", "Zaman Aralığı Ekle", ButtonStyle.Secondary, EMOJI.list),
        btn("ks_zaman_yonet", "Zaman Aralıklarını Yönet", ButtonStyle.Secondary, EMOJI.list)
    );
    const row3 = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId("ks_kanal_sec")
            .setPlaceholder("Kadın sohbet kanalını seçin...")
            .addChannelTypes(ChannelType.GuildText)
            .setMinValues(1)
            .setMaxValues(1)
    );

    const araliklar = Array.isArray(s.kadinSohbetZamanAraliklari) ? s.kadinSohbetZamanAraliklari : [];
    const content = [
        `**Genel Durum**`,
        `- Kanal: ${channelMention(s.kadinSohbetKanali, guild)}`,
        `- Sohbet Durumu: ${onOff(s.kadinSohbetAcik, guild)}`,
        `- Otomatik Sistem: ${onOff(s.kadinSohbetOtomatikSistem, guild)}`,
        `- Kayıtlı Zaman Aralığı: \`${araliklar.length}\``,
        ``,
        `Aşağıdaki butonlarla kadın sohbet kanalını manuel olarak açıp kapatabilir, otomatik açılış/kapanış sistemini yönetebilirsiniz.`
    ].join("\n");

    return buildV2Panel({ guild, title: "Kadın Sohbet Yönetim Sistemi", description: content, rows: [row1, row2, row3] });
}

function buildZamanYonet(s, guild) {
    const araliklar = Array.isArray(s.kadinSohbetZamanAraliklari) ? s.kadinSohbetZamanAraliklari : [];
    const rows = [];

    if (araliklar.length > 0) {
        const select = new StringSelectMenuBuilder()
            .setCustomId("ks_zaman_sec")
            .setPlaceholder("Düzenlemek/silmek istediğiniz zaman aralığını seçin...")
            .addOptions(
                araliklar.slice(0, 25).map(a =>
                    new StringSelectMenuOptionBuilder()
                        .setLabel(`${a.baslangic} → ${a.bitis}`)
                        .setValue(a.id)
                )
            );
        rows.push(new ActionRowBuilder().addComponents(select));
    }

    rows.push(new ActionRowBuilder().addComponents(
        btn("ks_zaman_ekle", "Zaman Aralığı Ekle", ButtonStyle.Success, EMOJI.list),
        btn("ks_back_main", "Ana Menü", ButtonStyle.Secondary, EMOJI.home)
    ));

    const content = araliklar.length > 0
        ? `Kayıtlı zaman aralıkları aşağıda listelenmiştir.\n\n${araliklar.map((a, i) => `\` ${i + 1} \` **${a.baslangic}** → **${a.bitis}**`).join("\n")}`
        : "`Kayıtlı zaman aralığı bulunmuyor.` Yeni bir tane eklemek için aşağıdaki butonu kullanın.";

    return buildV2Panel({ guild, title: "Zaman Aralıklarını Yönet", description: content, rows });
}

function buildZamanDetay(aralik, guild) {
    const row = new ActionRowBuilder().addComponents(
        btn(`ks_zaman_duzenle:${aralik.id}`, "Düzenle", ButtonStyle.Primary, EMOJI.settings),
        btn(`ks_zaman_sil:${aralik.id}`, "Sil", ButtonStyle.Danger, EMOJI.list),
        btn("ks_zaman_yonet", "Geri", ButtonStyle.Secondary, EMOJI.home)
    );
    const content = `**Başlangıç:** \`${aralik.baslangic}\`\n**Bitiş:** \`${aralik.bitis}\``;
    return buildV2Panel({ guild, title: "Zaman Aralığı Detayı", description: content, rows: [row] });
}

function buildZamanModal(customId, title, defaults = {}) {
    const modal = new ModalBuilder().setCustomId(customId).setTitle(title);
    modal.addComponents(
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("baslangic")
                .setLabel("Başlangıç (24 saat, örn: 20:00)")
                .setStyle(TextInputStyle.Short)
                .setPlaceholder("20:00")
                .setValue(defaults.baslangic || "")
                .setMinLength(5)
                .setMaxLength(5)
                .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("bitis")
                .setLabel("Bitiş (24 saat, örn: 21:00)")
                .setStyle(TextInputStyle.Short)
                .setPlaceholder("21:00")
                .setValue(defaults.bitis || "")
                .setMinLength(5)
                .setMaxLength(5)
                .setRequired(true)
        )
    );
    return modal;
}

// ─────────────────────────────────────────────────────────────
//  COMMAND
// ─────────────────────────────────────────────────────────────

module.exports = {
    Isim: "gyp",
    Komut: ["gyp"],
    Kullanim: "",
    Aciklama: "Kadın Sohbet Yönetim Sistemi paneli (yalnızca tester).",
    Kategori: "-",
    Extend: true,
    Everyone: true,

    onLoad: function (client) { },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        if (!(await testerMi(message.member.id))) {
            return message.reply({
                content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu yalnızca **tester** olarak eklenmiş kullanıcılar kullanabilir.`
            }).then(x => {
                setTimeout(() => { x.delete().catch(() => {}); }, 7500);
            });
        }

        let _set = await getSets(message.guild.id);
        const panelMsg = await message.channel.send(buildMain(_set, message.guild));

        const collector = panelMsg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            time: 600000 // 10 dakika
        });

        collector.on("collect", async (i) => {
            try {
                // Tester listesinden çıkarılmışsa erişimi anında kes
                if (!(await testerMi(i.user.id))) {
                    return i.reply({
                        content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu paneli kullanma yetkiniz kaldırıldı.`,
                        flags: MessageFlags.Ephemeral
                    }).catch(() => {});
                }

                _set = await getSets(message.guild.id);
                const id = i.customId;

                // ────────── MODAL GÖSTER ──────────
                if (id === "ks_zaman_ekle") {
                    return i.showModal(buildZamanModal("ks_zaman_ekle_modal", "Zaman Aralığı Ekle"));
                }
                if (id.startsWith("ks_zaman_duzenle:")) {
                    const aralikId = id.split(":")[1];
                    const araliklar = Array.isArray(_set.kadinSohbetZamanAraliklari) ? _set.kadinSohbetZamanAraliklari : [];
                    const aralik = araliklar.find(a => a.id === aralikId);
                    if (!aralik) return i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Zaman aralığı bulunamadı.`, flags: MessageFlags.Ephemeral });
                    return i.showModal(buildZamanModal(`ks_zaman_duzenle_modal:${aralikId}`, "Zaman Aralığını Düzenle", aralik));
                }

                // ────────── KANAL SEÇİMİ ──────────
                if (id === "ks_kanal_sec") {
                    await i.deferUpdate();
                    _set.kadinSohbetKanali = i.values[0];
                    await saveSets(message.guild.id, { kadinSohbetKanali: i.values[0] });
                    _set = await getSets(message.guild.id);
                    return panelMsg.edit(buildMain(_set, message.guild));
                }

                // ────────── ZAMAN ARALIĞI SEÇİMİ ──────────
                if (id === "ks_zaman_sec") {
                    await i.deferUpdate();
                    const araliklar = Array.isArray(_set.kadinSohbetZamanAraliklari) ? _set.kadinSohbetZamanAraliklari : [];
                    const aralik = araliklar.find(a => a.id === i.values[0]);
                    if (!aralik) return panelMsg.edit(buildZamanYonet(_set, message.guild));
                    return panelMsg.edit(buildZamanDetay(aralik, message.guild));
                }

                // ────────── ZAMAN ARALIĞI SİL ──────────
                if (id.startsWith("ks_zaman_sil:")) {
                    await i.deferUpdate();
                    const aralikId = id.split(":")[1];
                    const araliklar = (Array.isArray(_set.kadinSohbetZamanAraliklari) ? _set.kadinSohbetZamanAraliklari : [])
                        .filter(a => a.id !== aralikId);
                    await saveSets(message.guild.id, { kadinSohbetZamanAraliklari: araliklar });
                    _set = await getSets(message.guild.id);
                    return panelMsg.edit(buildZamanYonet(_set, message.guild));
                }

                await i.deferUpdate();

                // ─── NAVİGASYON ───
                if (id === "ks_back_main") return panelMsg.edit(buildMain(_set, message.guild));
                if (id === "ks_zaman_yonet") return panelMsg.edit(buildZamanYonet(_set, message.guild));

                // ─── MANUEL AÇ / KAPAT ───
                if (id === "ks_sohbet_ac" || id === "ks_sohbet_kapat") {
                    const acilis = id === "ks_sohbet_ac";
                    const sonuc = await setKadinSohbetDurumu(message.guild, _set, acilis);
                    if (!sonuc.ok) {
                        return message.channel.send({
                            content: `${message.guild.emojiGöster(emojiler.Iptal)} Kadın sohbet kanalı ayarlanmamış veya bulunamadı. Lütfen önce kanal seçin.`
                        }).then(x => setTimeout(() => x.delete().catch(() => {}), 6000));
                    }
                    _set = await getSets(message.guild.id);
                    return panelMsg.edit(buildMain(_set, message.guild));
                }

                // ─── OTOMATİK SİSTEM TOGGLE ───
                if (id === "ks_oto_toggle") {
                    await saveSets(message.guild.id, { kadinSohbetOtomatikSistem: !_set.kadinSohbetOtomatikSistem });
                    _set = await getSets(message.guild.id);
                    return panelMsg.edit(buildMain(_set, message.guild));
                }
            } catch (err) {
                console.error("[KadinSohbet Panel]", err);
            }
        });

        // ─────────────────────────────────────────────────────
        //  MODAL SUBMIT
        // ─────────────────────────────────────────────────────
        const onModalSubmit = async (interaction) => {
            if (!interaction.isModalSubmit()) return;
            if (interaction.user.id !== message.author.id) return;
            if (!interaction.guild || interaction.guild.id !== message.guild.id) return;
            if (!(interaction.customId === "ks_zaman_ekle_modal" || interaction.customId.startsWith("ks_zaman_duzenle_modal:"))) return;

            try {
                if (!(await testerMi(interaction.user.id))) {
                    return interaction.reply({
                        content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu paneli kullanma yetkiniz kaldırıldı.`,
                        flags: MessageFlags.Ephemeral
                    }).catch(() => {});
                }

                const baslangic = interaction.fields.getTextInputValue("baslangic").trim();
                const bitis = interaction.fields.getTextInputValue("bitis").trim();

                if (!saatGecerliMi(baslangic) || !saatGecerliMi(bitis)) {
                    return interaction.reply({
                        content: `${message.guild.emojiGöster(emojiler.Iptal)} Geçersiz saat formatı. Yalnızca 24 saat formatı kullanılmalı. Örnek: \`20:00\`, \`09:30\`, \`23:59\``,
                        flags: MessageFlags.Ephemeral
                    });
                }

                _set = await getSets(message.guild.id);
                const araliklar = Array.isArray(_set.kadinSohbetZamanAraliklari) ? _set.kadinSohbetZamanAraliklari : [];

                if (interaction.customId === "ks_zaman_ekle_modal") {
                    araliklar.push({
                        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
                        baslangic,
                        bitis
                    });
                    await saveSets(message.guild.id, { kadinSohbetZamanAraliklari: araliklar });
                    await interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Zaman aralığı eklendi: \`${baslangic}\` → \`${bitis}\``, flags: MessageFlags.Ephemeral });
                } else {
                    const aralikId = interaction.customId.split(":")[1];
                    const hedef = araliklar.find(a => a.id === aralikId);
                    if (!hedef) {
                        return interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Zaman aralığı bulunamadı.`, flags: MessageFlags.Ephemeral });
                    }
                    hedef.baslangic = baslangic;
                    hedef.bitis = bitis;
                    delete hedef.sonAcilisTarih;
                    delete hedef.sonKapanisTarih;
                    await saveSets(message.guild.id, { kadinSohbetZamanAraliklari: araliklar });
                    await interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Zaman aralığı güncellendi: \`${baslangic}\` → \`${bitis}\``, flags: MessageFlags.Ephemeral });
                }

                _set = await getSets(message.guild.id);
                panelMsg.edit(buildZamanYonet(_set, message.guild)).catch(() => {});
            } catch (err) {
                console.error("[KadinSohbet Modal]", err);
                interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        };

        client.on("interactionCreate", onModalSubmit);

        collector.on("end", () => {
            client.off("interactionCreate", onModalSubmit);
            const expiredPanel = buildV2Panel({
                guild: message.guild,
                title: "Kadın Sohbet Yönetim Sistemi",
                description: `${message.guild.emojiGöster(emojiler.Iptal)} Panel süresi doldu. Yeniden açmak için komutu tekrar kullanın.`,
                rows: []
            });
            panelMsg.edit(expiredPanel).catch(() => {});
        });
    }
};

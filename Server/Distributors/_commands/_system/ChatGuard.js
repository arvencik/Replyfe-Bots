const {
    Client, Message, MessageFlags,
    ButtonBuilder, ButtonStyle, ActionRowBuilder,
    ChannelSelectMenuBuilder, ChannelType,
    ModalBuilder, TextInputBuilder, TextInputStyle,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    UserSelectMenuBuilder, RoleSelectMenuBuilder,
    ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder,
    SeparatorBuilder, SeparatorSpacingSize,
    PermissionFlagsBits
} = require("discord.js");

const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const { trainNew, removeTrained, getStats } = require('../../../../Global/Functions/ProfanityAI');

const emojiler = require('../../../../Global/Settings/_emojis.json');

// Emoji ID'leri (botun sunucu emojileri)
const EMOJI = {
    shield:   "uye",  // genel koruma / toggle
    settings: "ayarlar",  // ayarlar / sistem
    list:     "uye",  // liste / beyaz liste
    save:     "restore",  // kaydet / log
    home:     "Shield",  // ana menü / geri
    mute:     "voiceMute",  // mute / anti-spam
    channel:  "uye",  // kanal ayarları
};

// ─────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────

function btn(id, label, style, emojiId) {
    const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
    if (emojiId) b.setEmoji({ id: emojiId });
    return b;
}

function tog(id, label, value) {
    return btn(id, label, value ? ButtonStyle.Success : ButtonStyle.Secondary, EMOJI.shield);
}

async function getSets(guildID) {
    const doc = await GUILD_SETTINGS.findOne({ guildID });
    return doc ? doc.Ayarlar : {};
}

async function saveSets(guildID, ayarlar) {
    await GUILD_SETTINGS.findOneAndUpdate(
        { guildID },
        { $set: { Ayarlar: ayarlar } },
        { upsert: true }
    );

    if (global.GuardMessagesSettingsCache) global.GuardMessagesSettingsCache.delete(guildID);
    if (global.GuardMessagesGuardCache) global.GuardMessagesGuardCache.delete(guildID);
    if (global.GuardMessageUpdateSettingsCache) global.GuardMessageUpdateSettingsCache.delete(guildID);
    if (global.GuardMessageUpdateGuardCache) global.GuardMessageUpdateGuardCache.delete(guildID);
    if (global.GuardMessageDeleteSettingsCache) global.GuardMessageDeleteSettingsCache.delete(guildID);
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

function korumalarListesi(s, guild) {
    const on  = guild ? guild.emojiGöster(emojiler.Onay)  : "Açık";
    const off = guild ? guild.emojiGöster(emojiler.Iptal) : "Kapalı";
    const items = [
        [s.kufurEngel,             "Küfür Engel"],
        [s.reklamEngel,            "Discord Davet (Reklam)"],
        [s.linkEngel,              "Link Engel"],
        [s.capsEngel,              "Caps Engel"],
        [s.spamEngel !== false,    "Spam/Flood"],
        [s.mentionEngel !== false, "Mention 4+"],
        [s.uzunMesajEngel !== false,"Uzun Mesaj"],
        [s.hashtagEngel,           "Hashtag Flood"],
    ];
    return items.map(([v, n]) => `${v ? on : off} ${n}`).join("\n") || "—";
}

function antiSpamListesi(s, guild) {
    const on  = guild ? guild.emojiGöster(emojiler.Onay)  : "Açık";
    const off = guild ? guild.emojiGöster(emojiler.Iptal) : "Kapalı";
    const items = [
        [s.spamEngel !== false,    "Tekrar Mesaj (Duplicate)"],
        [s.emojiFloodEngel,        "Emoji Flood (10+)"],
        [s.mentionEngel !== false, "Mention Flood (4+)"],
        [s.satirFloodEngel,        "Satır Flood (6+)"],
        [s.yukselenCeza,           "Yükselen Ceza"],
    ];
    return items.map(([v, n]) => `${v ? on : off} ${n}`).join("\n") || "—";
}

function kelimeListesi(list = []) {
    if (!Array.isArray(list) || list.length === 0) return "`Ayarlanmamış`";
    const preview = list.slice(0, 8).map(word => `• ${word}`).join("\n");
    return `${preview}${list.length > 8 ? `\n... +${list.length - 8} daha` : ""}`;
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
        btn("cg_toggle_system", s.chatGuardEnabled ? "Sistemi Kapat" : "Sistemi Aç",
            s.chatGuardEnabled ? ButtonStyle.Danger : ButtonStyle.Success, EMOJI.settings),
        btn("cg_korumalar",  "Korumalar",    ButtonStyle.Secondary, EMOJI.shield),
        btn("cg_antispam",   "Anti-Spam",    ButtonStyle.Secondary, EMOJI.mute),
        btn("cg_log",        "Log Ayarları", ButtonStyle.Secondary, EMOJI.save)
    );
    const row2 = new ActionRowBuilder().addComponents(
        btn("cg_kanal",      "Kanal Ayarları", ButtonStyle.Secondary, EMOJI.channel),
        btn("cg_kufur_panel", "Küfür Ayarları", ButtonStyle.Secondary, EMOJI.list),
        btn("cg_muafiyet",   "Muafiyet Ayarları", ButtonStyle.Secondary, EMOJI.shield)
    );
    const content = [
        `**Genel Durum**`,
        `- Sistem: ${onOff(s.chatGuardEnabled, guild)}`,
        `- Log: ${onOff(s.chatGuardLogEnabled, guild)}`,
        `- Log Kanalı: ${channelMention(s.chatGuardLog, guild)}`,
        ``,
        `**Aktif Korumalar**`,
        korumalarListesi(s, guild),
        ``,
        `**Anti-Spam Modülleri**`,
        antiSpamListesi(s, guild),
        ``,
        `**Özel Küfür Kelimeleri:** ${(s.chatGuardCustomBadWords || []).length}`,
        `**Whitelist Kelimeleri:** ${(s.chatGuardCleanWhitelist || []).length}`,
        `**Muaf Üye/Rol:** ${(s.chatGuardMuafUyeler || []).length} üye, ${(s.chatGuardMuafRoller || []).length} rol`
    ].join("\n");
    return buildV2Panel({ guild, title: "ChatGuard Yönetim Paneli", description: content, rows: [row1, row2] });
}

function buildKorumalar(s, guild) {
    const row1 = new ActionRowBuilder().addComponents(
        tog("cg_k_kufur", "Küfür Engel", s.kufurEngel),
        tog("cg_k_reklam", "Discord Davet", s.reklamEngel),
        tog("cg_k_link", "Link", s.linkEngel),
        tog("cg_k_caps", "Caps Engel", s.capsEngel),
        tog("cg_k_spam", "Spam/Flood", s.spamEngel !== false)
    );
    const row2 = new ActionRowBuilder().addComponents(
        tog("cg_k_mention", "Mention Engel", s.mentionEngel !== false),
        tog("cg_k_uzun", "Uzun Mesaj", s.uzunMesajEngel !== false),
        tog("cg_k_hashtag", "Hashtag Flood", s.hashtagEngel),
        btn("cg_back_main", "Ana Menu", ButtonStyle.Secondary, EMOJI.home)
    );
    const content = `Aktif etmek istediğiniz koruma filtrelerini aşağıdaki butonlarla yönetin.\n\n**Mevcut Durum**\n${korumalarListesi(s, guild)}`;
    return buildV2Panel({ guild, title: "Korumalar Paneli", description: content, rows: [row1, row2] });
}

function buildAntiSpam(s, guild) {
    const row1 = new ActionRowBuilder().addComponents(
        tog("cg_as_duplicate", "Tekrar Mesaj", s.spamEngel !== false),
        tog("cg_as_emoji", "Emoji Flood", s.emojiFloodEngel),
        tog("cg_as_mention", "Mention Flood", s.mentionEngel !== false),
        tog("cg_as_satir", "Satır Flood", s.satirFloodEngel),
        tog("cg_as_yukselenceza", "Yükselen Ceza", s.yukselenCeza)
    );
    const row2 = new ActionRowBuilder().addComponents(
        btn("cg_as_threshold", "Flood Esikleri", ButtonStyle.Secondary, EMOJI.settings),
        btn("cg_back_main", "Ana Menu", ButtonStyle.Secondary, EMOJI.home)
    );
    const content = `Rapid-fire / flood tespiti modüllerini yönetin.\n\n**Mevcut Durum**\n${antiSpamListesi(s, guild)}`;
    return buildV2Panel({ guild, title: "Anti-Spam Paneli", description: content, rows: [row1, row2] });
}

function buildLog(s, guild) {
    const row1 = new ActionRowBuilder().addComponents(
        tog("cg_log_toggle", s.chatGuardLogEnabled ? "Log Kapat" : "Log Ac", s.chatGuardLogEnabled),
        btn("cg_back_main", "Ana Menu", ButtonStyle.Secondary, EMOJI.home)
    );
    const row2 = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId("cg_log_channel")
            .setPlaceholder("Log kanalını seçin...")
            .addChannelTypes(ChannelType.GuildText)
            .setMinValues(1)
            .setMaxValues(1)
    );
    const content = [
        "Log sistemini açıp kapatın veya kanalı değiştirin.",
        "Kanal seçmek için aşağıdaki menüyü kullanın.",
        "",
        `**Log Durumu:** ${onOff(s.chatGuardLogEnabled, guild)}`,
        `**Log Kanalı:** ${channelMention(s.chatGuardLog, guild)}`
    ].join("\n");
    return buildV2Panel({ guild, title: "Log Ayarlari", description: content, rows: [row1, row2] });
}

function buildKanal(s, guild) {
    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId("cg_kanal_select")
        .setPlaceholder("Düzenlenecek kanal ayarını seçin...")
        .addOptions(
            new StringSelectMenuOptionBuilder().setLabel("📷 Fotoğraf Kanalı").setValue("photoChatKanalı").setDescription("Sadece fotoğraf paylaşılabilen kanal"),
            new StringSelectMenuOptionBuilder().setLabel("📷 Rol Fotoğraf Kanalı").setValue("rphotoChatKanalı").setDescription("Onaylı fotoğraf kanalı (emoji reaksiyonlu)"),
            new StringSelectMenuOptionBuilder().setLabel("📏 Uzun Mesaj İzin Kanalı").setValue("uzunMesajEngelKanalı").setDescription("Uzun mesaj engelinin devre dışı olduğu kanal"),
            new StringSelectMenuOptionBuilder().setLabel("✅ Chat İzin (Kanal Ekle)").setValue("chatİzinliler_add").setDescription("ChatGuard filtrelerinden muaf kanallar"),
            new StringSelectMenuOptionBuilder().setLabel("✅ Chat İzin (Kanal Sil)").setValue("chatİzinliler_remove").setDescription("Muaf kanalı listeden çıkar"),
            new StringSelectMenuOptionBuilder().setLabel("🔇 Küfür Muaf (Kanal Ekle)").setValue("kufurEngelMuafKanallar_add").setDescription("Küfür filtresinin devre dışı olduğu kanallar"),
            new StringSelectMenuOptionBuilder().setLabel("🔇 Küfür Muaf (Kanal Sil)").setValue("kufurEngelMuafKanallar_remove").setDescription("Muafiyeti kaldır"),
            new StringSelectMenuOptionBuilder().setLabel("🔕 Spam/Caps İzin (Kanal Ekle)").setValue("spamCapsİzinliKanallar_add").setDescription("Spam/Caps filtresinin çalışmadığı kanallar"),
            new StringSelectMenuOptionBuilder().setLabel("🔕 Spam/Caps İzin (Kanal Sil)").setValue("spamCapsİzinliKanallar_remove").setDescription("İzni kaldır"),
        );

    const row1 = new ActionRowBuilder().addComponents(selectMenu);
    const row2 = new ActionRowBuilder().addComponents(
        btn("cg_back_main", "Ana Menu", ButtonStyle.Secondary, EMOJI.home)
    );
    const content = [
        "Hangi kanal ayarını düzenlemek istediğinizi seçin:",
        "",
        `**Fotograf Kanalı:** ${channelMention(s.photoChatKanalı, guild)}`,
        `**Rol Fotograf Kanalı:** ${channelMention(s.rphotoChatKanalı, guild)}`,
        `**Uzun Mesaj Izin Kanalı:** ${channelMention(s.uzunMesajEngelKanalı, guild)}`,
        `**Chat Izinli Kanallar/Roller/Uyeler:** ${(s.chatİzinliler && s.chatİzinliler.length > 0) ? s.chatİzinliler.slice(0, 5).map(id => `<#${id}> / <@${id}> / <@&${id}>`).join("\n") : "`Ayarlanmamış`"}`,
        `**Kufur Muaf Kanallar:** ${(s.kufurEngelMuafKanallar && s.kufurEngelMuafKanallar.length > 0) ? s.kufurEngelMuafKanallar.map(id => `<#${id}>`).join(", ") : "`Ayarlanmamış`"}`,
        `**Spam/Caps Izin Kanallar:** ${(s.spamCapsİzinliKanallar && s.spamCapsİzinliKanallar.length > 0) ? s.spamCapsİzinliKanallar.map(id => `<#${id}>`).join(", ") : "`Ayarlanmamış`"}`
    ].join("\n");
    return buildV2Panel({ guild, title: "Kanal Ayarlari", description: content, rows: [row1, row2] });
}

function buildKanalSeç(setting, guild) {
    const labels = {
        photoChatKanalı:              "Fotograf Kanalı",
        rphotoChatKanalı:             "Rol Fotograf Kanalı",
        uzunMesajEngelKanalı:         "Uzun Mesaj Izin Kanalı",
        chatİzinliler_add:            "Chat Izin Kanalı Ekle",
        chatİzinliler_remove:         "Chat Izin Kanalı Çıkar",
        kufurEngelMuafKanallar_add:   "Kufur Muaf Kanal Ekle",
        kufurEngelMuafKanallar_remove:"Kufur Muaf Kanal Çıkar",
        spamCapsİzinliKanallar_add:   "Spam/Caps Izin Kanal Ekle",
        spamCapsİzinliKanallar_remove:"Spam/Caps Izin Kanal Çıkar",
    };

    const isRemove = setting.endsWith("_remove");
    const row1 = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId(`cg_kanal_seç:${setting}`)
            .setPlaceholder(isRemove ? "Çıkarılacak kanalı seçin..." : "Eklenecek kanalı seçin...")
            .addChannelTypes(ChannelType.GuildText)
            .setMinValues(1)
            .setMaxValues(1)
    );
    const row2 = new ActionRowBuilder().addComponents(
        btn("cg_back_kanal", "Geri", ButtonStyle.Secondary, EMOJI.home)
    );
    const content = "Aşağıdaki kanallar menüsünden kanalı seçin. Seçim yaptıktan sonra otomatik kaydedilir.";
    return buildV2Panel({ guild, title: `${labels[setting] || setting}`, description: content, rows: [row1, row2] });
}

function buildKufur(s, guild) {
    const row1 = new ActionRowBuilder().addComponents(
        btn("cg_kufur_add", "Kelime Ekle", ButtonStyle.Danger, EMOJI.list),
        btn("cg_kufur_remove", "Kelime Sil", ButtonStyle.Secondary, EMOJI.list),
        btn("cg_kufur_whitelist", "Whitelist Ekle", ButtonStyle.Success, EMOJI.shield),
        btn("cg_kufur_whitelist_remove", "Whitelist Çıkar", ButtonStyle.Secondary, EMOJI.shield),
        btn("cg_back_main", "Ana Menu", ButtonStyle.Secondary, EMOJI.home)
    );

    const stats = getStats();
    const content = [
        "Manuel küfür kelimeleri veya whitelist istisnaları ekleyebilirsiniz.",
        "Butonlara basınca açılan pencereden kelimeleri satır satır ya da virgülle girin.",
        "",
        `**Küfür Filtresi:** ${onOff(s.kufurEngel, guild)}`,
        `**Eklenen Yasaklı Kelimeler (${(s.chatGuardCustomBadWords || []).length}):**`,
        kelimeListesi(s.chatGuardCustomBadWords || []),
        "",
        `**Whitelist Kelimeler (${(s.chatGuardCleanWhitelist || []).length}):**`,
        kelimeListesi(s.chatGuardCleanWhitelist || []),
        "",
        `**Filtre Sözlüğü:** ${stats.vocabSize} terim`
    ].join("\n");

    return buildV2Panel({ guild, title: "Küfür Ayarları", description: content, rows: [row1] });
}

function muafListesi(ids = [], guild, type = "user") {
    if (!Array.isArray(ids) || ids.length === 0) return "`Ayarlanmamış`";
    const mentions = ids.slice(0, 15).map(id => type === "role" ? `<@&${id}>` : `<@${id}>`);
    return `${mentions.join("\n")}${ids.length > 15 ? `\n... +${ids.length - 15} daha` : ""}`;
}

function buildMuafiyet(s, guild) {
    const uyeler = Array.isArray(s.chatGuardMuafUyeler) ? s.chatGuardMuafUyeler : [];
    const roller = Array.isArray(s.chatGuardMuafRoller) ? s.chatGuardMuafRoller : [];

    const row1 = new ActionRowBuilder().addComponents(
        btn("cg_muaf_uye_ekle", "Üye Ekle", ButtonStyle.Success, EMOJI.shield),
        btn("cg_muaf_rol_ekle", "Rol Ekle", ButtonStyle.Success, EMOJI.shield),
        btn("cg_muaf_uye_cikar", "Üye Çıkar", ButtonStyle.Danger, EMOJI.shield),
        btn("cg_muaf_rol_cikar", "Rol Çıkar", ButtonStyle.Danger, EMOJI.shield)
    );
    const row2 = new ActionRowBuilder().addComponents(
        btn("cg_back_main", "Ana Menu", ButtonStyle.Secondary, EMOJI.home)
    );

    const content = [
        "Muaf eklenen üye ve roller ChatGuard'ın hiçbir filtresine (küfür, spam, link, caps vb.) takılmaz.",
        "",
        `**Muaf Üyeler (${uyeler.length}):**`,
        muafListesi(uyeler, guild, "user"),
        "",
        `**Muaf Roller (${roller.length}):**`,
        muafListesi(roller, guild, "role")
    ].join("\n");

    return buildV2Panel({ guild, title: "Muafiyet Ayarları", description: content, rows: [row1, row2] });
}

function buildMuafiyetSeç(type, s, guild) {
    const row2 = new ActionRowBuilder().addComponents(
        btn("cg_back_muafiyet", "Geri", ButtonStyle.Secondary, EMOJI.home)
    );

    if (type === "uye_ekle") {
        const row1 = new ActionRowBuilder().addComponents(
            new UserSelectMenuBuilder()
                .setCustomId("cg_muaf_uye_ekle_select")
                .setPlaceholder("Muaf eklenecek üyeleri seçin...")
                .setMinValues(1)
                .setMaxValues(10)
        );
        return buildV2Panel({ guild, title: "Muaf Üye Ekle", description: "Eklemek istediğiniz üyeleri aşağıdaki menüden seçin.", rows: [row1, row2] });
    }

    if (type === "rol_ekle") {
        const row1 = new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder()
                .setCustomId("cg_muaf_rol_ekle_select")
                .setPlaceholder("Muaf eklenecek rolleri seçin...")
                .setMinValues(1)
                .setMaxValues(10)
        );
        return buildV2Panel({ guild, title: "Muaf Rol Ekle", description: "Eklemek istediğiniz rolleri aşağıdaki menüden seçin.", rows: [row1, row2] });
    }

    if (type === "uye_cikar") {
        const uyeler = Array.isArray(s.chatGuardMuafUyeler) ? s.chatGuardMuafUyeler : [];
        if (!uyeler.length) {
            return buildV2Panel({ guild, title: "Muaf Üye Çıkar", description: "Muaf listesinde hiç üye yok.", rows: [row2] });
        }
        const options = uyeler.slice(0, 25).map(id => {
            const member = guild.members.cache.get(id);
            return new StringSelectMenuOptionBuilder()
                .setLabel((member ? member.user.username : id).slice(0, 100))
                .setValue(id);
        });
        const row1 = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("cg_muaf_uye_cikar_select")
                .setPlaceholder("Çıkarılacak üyeleri seçin...")
                .setMinValues(1)
                .setMaxValues(options.length)
                .addOptions(options)
        );
        return buildV2Panel({ guild, title: "Muaf Üye Çıkar", description: "Çıkarmak istediğiniz üyeleri aşağıdaki menüden seçin.", rows: [row1, row2] });
    }

    if (type === "rol_cikar") {
        const roller = Array.isArray(s.chatGuardMuafRoller) ? s.chatGuardMuafRoller : [];
        if (!roller.length) {
            return buildV2Panel({ guild, title: "Muaf Rol Çıkar", description: "Muaf listesinde hiç rol yok.", rows: [row2] });
        }
        const options = roller.slice(0, 25).map(id => {
            const role = guild.roles.cache.get(id);
            return new StringSelectMenuOptionBuilder()
                .setLabel((role ? role.name : id).slice(0, 100))
                .setValue(id);
        });
        const row1 = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("cg_muaf_rol_cikar_select")
                .setPlaceholder("Çıkarılacak rolleri seçin...")
                .setMinValues(1)
                .setMaxValues(options.length)
                .addOptions(options)
        );
        return buildV2Panel({ guild, title: "Muaf Rol Çıkar", description: "Çıkarmak istediğiniz rolleri aşağıdaki menüden seçin.", rows: [row1, row2] });
    }
}

function buildProfanityModal(type = "profane") {
    const isWhitelist = type === "clean" || type === "remove_clean";
    const isRemove = type === "remove_profane" || type === "remove_clean";
    const modal = new ModalBuilder()
        .setCustomId(
            isRemove
                ? (isWhitelist ? "cg_profanity_clean_remove_modal" : "cg_profanity_bad_remove_modal")
                : (isWhitelist ? "cg_profanity_clean_modal" : "cg_profanity_bad_modal")
        )
        .setTitle(
            isRemove
                ? (isWhitelist ? "Whitelist Kelime Çıkar" : "Yasaklı Kelime Sil")
                : (isWhitelist ? "Whitelist Kelime Girişi" : "Yasaklı Kelime Girişi")
        );

    modal.addComponents(
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("cg_words_input")
                .setLabel(
                    isRemove
                        ? (isWhitelist ? "Whitelistten çıkarılacak kelimeler" : "Silinecek yasaklı kelimeler")
                        : (isWhitelist ? "Whitelist alınacak kelimeler" : "Engellenecek kelimeler")
                )
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder(
                    isRemove
                        ? "kelime1, kelime2 veya alt alta"
                        : (isWhitelist ? "örnek ifade 1, örnek ifade 2" : "küfür1, küfür2 veya alt alta")
                )
                .setRequired(true)
                .setMaxLength(1000)
        )
    );

    return modal;
}

// Modal for flood thresholds
function buildFloodModal(doc) {
    const modal = new ModalBuilder()
        .setCustomId("cg_flood_modal")
        .setTitle("⚙ Flood Eşik Ayarları");

    const floodConfig = (doc && doc.floodConfig) ? doc.floodConfig : {};

    modal.addComponents(
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("floodLimit")
                .setLabel("Flood Limiti (kaç mesaj)")
                .setStyle(TextInputStyle.Short)
                .setValue(String(floodConfig.floodLimit || 3))
                .setPlaceholder("3")
                .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("floodTime")
                .setLabel("Flood Zaman Penceresi (ms)")
                .setStyle(TextInputStyle.Short)
                .setValue(String(floodConfig.floodTime || 10000))
                .setPlaceholder("10000")
                .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("duplicateLimit")
                .setLabel("Tekrar Mesaj Limiti")
                .setStyle(TextInputStyle.Short)
                .setValue(String(floodConfig.duplicateLimit || 3))
                .setPlaceholder("3")
                .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("warnBeforeMute")
                .setLabel("Susturmadan Önce Uyarı Sayısı")
                .setStyle(TextInputStyle.Short)
                .setValue(String(floodConfig.warnBeforeMute || 3))
                .setPlaceholder("3")
                .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId("muteDuration")
                .setLabel("Mute Süresi (ör: 10m, 1h)")
                .setStyle(TextInputStyle.Short)
                .setValue(String(floodConfig.muteDuration || "10m"))
                .setPlaceholder("10m")
                .setRequired(true)
        )
    );

    return modal;
}

// ─────────────────────────────────────────────────────────────
//  COMMAND
// ─────────────────────────────────────────────────────────────

module.exports = {
    Isim: "chatguard",
    Komut: ["chatkoruma", "chatpanel", "cg", "cgpanel"],
    Kullanim: "",
    Aciklama: "ChatGuard yönetim panelini açar.",
    Kategori: "-",
    Extend: true,

    onLoad: function (client) { },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        // Yeteki kontrolü
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için **Yönetici** yetkisine sahip olmanız gerekiyor.` });
        }

        let _set = await getSets(message.guild.id);
        if (!_set) _set = {};

        const guardDoc = await GUARD_SETTINGS.findOne({ guildID: message.guild.id });

        // Ana paneli gönder
        const panelMsg = await message.channel.send(buildMain(_set, message.guild));

        // ─────────────────────────────────────────────────────
        //  COLLECTOR
        // ─────────────────────────────────────────────────────
        const collector = panelMsg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            time: 300000 // 5 dakika
        });

        let currentPanel = "main"; // hangi alt paneldeyiz
        let pendingKanalSetting = null; // hangi kanal ayarı seçildi

        collector.on("collect", async (i) => {
            try {
                // Refresh settings her collect'te
                _set = await getSets(message.guild.id);
                if (!_set) _set = {};

                const id = i.customId;

                // ────────── MODAL GÖSTER ──────────
                if (id === "cg_as_threshold") {
                    const freshGuardDoc = await GUARD_SETTINGS.findOne({ guildID: message.guild.id });
                    return i.showModal(buildFloodModal(freshGuardDoc));
                }
                if (id === "cg_kufur_add") {
                    return i.showModal(buildProfanityModal("profane"));
                }
                if (id === "cg_kufur_remove") {
                    return i.showModal(buildProfanityModal("remove_profane"));
                }
                if (id === "cg_kufur_whitelist") {
                    return i.showModal(buildProfanityModal("clean"));
                }
                if (id === "cg_kufur_whitelist_remove") {
                    return i.showModal(buildProfanityModal("remove_clean"));
                }

                // ────────── KANAL MENÜSÜ SEÇİMİ ──────────
                if (id === "cg_kanal_select") {
                    await i.deferUpdate();
                    pendingKanalSetting = i.values[0];
                    currentPanel = "kanal_seç";
                    return panelMsg.edit(buildKanalSeç(pendingKanalSetting, message.guild));
                }

                // ────────── LOG KANAL SEÇİMİ ──────────
                if (id === "cg_log_channel") {
                    await i.deferUpdate();
                    const secilenKanal = i.values[0];
                    _set.chatGuardLog = secilenKanal;
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    return panelMsg.edit(buildLog(_set, message.guild));
                }

                // ────────── KANAL AYARI SEÇİMİ ──────────
                if (id.startsWith("cg_kanal_seç:")) {
                    await i.deferUpdate();
                    const setting = id.split(":")[1];
                    const secilenKanal = i.values[0];

                    if (setting === "photoChatKanalı" || setting === "rphotoChatKanalı" || setting === "uzunMesajEngelKanalı") {
                        _set[setting] = secilenKanal;
                    } else if (setting.endsWith("_add")) {
                        const field = setting.replace("_add", "");
                        if (!Array.isArray(_set[field])) _set[field] = [];
                        if (!_set[field].includes(secilenKanal)) _set[field].push(secilenKanal);
                    } else if (setting.endsWith("_remove")) {
                        const field = setting.replace("_remove", "");
                        if (Array.isArray(_set[field])) {
                            _set[field] = _set[field].filter(x => x !== secilenKanal);
                        }
                    }

                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    currentPanel = "kanal";
                    return panelMsg.edit(buildKanal(_set, message.guild));
                }

                // ────────── MUAFİYET: ÜYE EKLE (UserSelectMenu) ──────────
                if (id === "cg_muaf_uye_ekle_select") {
                    await i.deferUpdate();
                    if (!Array.isArray(_set.chatGuardMuafUyeler)) _set.chatGuardMuafUyeler = [];
                    for (const userId of i.values) {
                        if (!_set.chatGuardMuafUyeler.includes(userId)) _set.chatGuardMuafUyeler.push(userId);
                    }
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    currentPanel = "muafiyet";
                    return panelMsg.edit(buildMuafiyet(_set, message.guild));
                }

                // ────────── MUAFİYET: ROL EKLE (RoleSelectMenu) ──────────
                if (id === "cg_muaf_rol_ekle_select") {
                    await i.deferUpdate();
                    if (!Array.isArray(_set.chatGuardMuafRoller)) _set.chatGuardMuafRoller = [];
                    for (const roleId of i.values) {
                        if (!_set.chatGuardMuafRoller.includes(roleId)) _set.chatGuardMuafRoller.push(roleId);
                    }
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    currentPanel = "muafiyet";
                    return panelMsg.edit(buildMuafiyet(_set, message.guild));
                }

                // ────────── MUAFİYET: ÜYE ÇIKAR ──────────
                if (id === "cg_muaf_uye_cikar_select") {
                    await i.deferUpdate();
                    if (Array.isArray(_set.chatGuardMuafUyeler)) {
                        _set.chatGuardMuafUyeler = _set.chatGuardMuafUyeler.filter(x => !i.values.includes(x));
                    }
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    currentPanel = "muafiyet";
                    return panelMsg.edit(buildMuafiyet(_set, message.guild));
                }

                // ────────── MUAFİYET: ROL ÇIKAR ──────────
                if (id === "cg_muaf_rol_cikar_select") {
                    await i.deferUpdate();
                    if (Array.isArray(_set.chatGuardMuafRoller)) {
                        _set.chatGuardMuafRoller = _set.chatGuardMuafRoller.filter(x => !i.values.includes(x));
                    }
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    currentPanel = "muafiyet";
                    return panelMsg.edit(buildMuafiyet(_set, message.guild));
                }

                // ────────── Tüm buton işlemleri deferUpdate ──────────
                await i.deferUpdate();

                // ─── PANEL NAVİGASYON ───
                if (id === "cg_back_main") {
                    currentPanel = "main";
                    return panelMsg.edit(buildMain(_set, message.guild));
                }
                if (id === "cg_back_kanal") {
                    currentPanel = "kanal";
                    return panelMsg.edit(buildKanal(_set, message.guild));
                }
                if (id === "cg_korumalar") {
                    currentPanel = "korumalar";
                    return panelMsg.edit(buildKorumalar(_set, message.guild));
                }
                if (id === "cg_antispam") {
                    currentPanel = "antispam";
                    return panelMsg.edit(buildAntiSpam(_set, message.guild));
                }
                if (id === "cg_log") {
                    currentPanel = "log";
                    return panelMsg.edit(buildLog(_set, message.guild));
                }
                if (id === "cg_muafiyet") {
                    currentPanel = "muafiyet";
                    return panelMsg.edit(buildMuafiyet(_set, message.guild));
                }
                if (id === "cg_back_muafiyet") {
                    currentPanel = "muafiyet";
                    return panelMsg.edit(buildMuafiyet(_set, message.guild));
                }
                if (id === "cg_muaf_uye_ekle") {
                    currentPanel = "muafiyet_seç";
                    return panelMsg.edit(buildMuafiyetSeç("uye_ekle", _set, message.guild));
                }
                if (id === "cg_muaf_rol_ekle") {
                    currentPanel = "muafiyet_seç";
                    return panelMsg.edit(buildMuafiyetSeç("rol_ekle", _set, message.guild));
                }
                if (id === "cg_muaf_uye_cikar") {
                    currentPanel = "muafiyet_seç";
                    return panelMsg.edit(buildMuafiyetSeç("uye_cikar", _set, message.guild));
                }
                if (id === "cg_muaf_rol_cikar") {
                    currentPanel = "muafiyet_seç";
                    return panelMsg.edit(buildMuafiyetSeç("rol_cikar", _set, message.guild));
                }
                if (id === "cg_kanal") {
                    currentPanel = "kanal";
                    return panelMsg.edit(buildKanal(_set, message.guild));
                }
                if (id === "cg_kufur_panel") {
                    currentPanel = "kufur";
                    return panelMsg.edit(buildKufur(_set, message.guild));
                }

                // ─── TOGGLE: SİSTEM ───
                if (id === "cg_toggle_system") {
                    _set.chatGuardEnabled = !_set.chatGuardEnabled;
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    return panelMsg.edit(buildMain(_set, message.guild));
                }

                // ─── TOGGLE: KORUMALAR ───
                const korumalarMap = {
                    cg_k_kufur: "kufurEngel",
                    cg_k_reklam: "reklamEngel",
                    cg_k_link: "linkEngel",
                    cg_k_caps: "capsEngel",
                    cg_k_spam: "spamEngel",
                    cg_k_mention: "mentionEngel",
                    cg_k_uzun: "uzunMesajEngel",
                    cg_k_hashtag: "hashtagEngel",
                };
                if (korumalarMap[id]) {
                    const field = korumalarMap[id];
                    const current = _set[field] !== false; // undefined/true → true; false → false
                    _set[field] = !current;
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    return panelMsg.edit(buildKorumalar(_set, message.guild));
                }

                // ─── TOGGLE: ANTI-SPAM ───
                const antiSpamMap = {
                    cg_as_duplicate: "spamEngel",
                    cg_as_emoji: "emojiFloodEngel",
                    cg_as_mention: "mentionEngel",
                    cg_as_satir: "satirFloodEngel",
                    cg_as_yukselenceza: "yukselenCeza",
                };
                if (antiSpamMap[id]) {
                    const field = antiSpamMap[id];
                    const current = _set[field] !== false;
                    _set[field] = !current;
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    return panelMsg.edit(buildAntiSpam(_set, message.guild));
                }

                // ─── TOGGLE: LOG ───
                if (id === "cg_log_toggle") {
                    _set.chatGuardLogEnabled = !_set.chatGuardLogEnabled;
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};
                    return panelMsg.edit(buildLog(_set, message.guild));
                }

            } catch (err) {
                console.error("[ChatGuard Panel]", err);
            }
        });

        // ─────────────────────────────────────────────────────
        //  MODAL SUBMIT
        // ─────────────────────────────────────────────────────
        const modalFilter = i => i.customId === "cg_flood_modal" && i.user.id === message.author.id;
        const modalCollector = message.channel.createMessageComponentCollector({ time: 300000 });

        // Discord modal submit dinleyicisi — client seviyesinde
        const onModalSubmit = async (interaction) => {
            if (!interaction.isModalSubmit()) return;
            if (interaction.user.id !== message.author.id) return;
            if (interaction.guild.id !== message.guild.id) return;

            try {
                if (interaction.customId === "cg_flood_modal") {
                    const toNum = (v, def) => { const n = parseInt(v); return isNaN(n) ? def : n; };
                    const floodLimit = toNum(interaction.fields.getTextInputValue("floodLimit"), 3);
                    const floodTime = toNum(interaction.fields.getTextInputValue("floodTime"), 10000);
                    const duplicateLimit = toNum(interaction.fields.getTextInputValue("duplicateLimit"), 3);
                    const warnBeforeMute = toNum(interaction.fields.getTextInputValue("warnBeforeMute"), 3);
                    const muteDuration = interaction.fields.getTextInputValue("muteDuration").trim() || "10m";

                    await GUARD_SETTINGS.findOneAndUpdate(
                        { guildID: message.guild.id },
                        {
                            $set: {
                                "floodConfig.floodLimit": floodLimit,
                                "floodConfig.floodTime": floodTime,
                                "floodConfig.duplicateLimit": duplicateLimit,
                                "floodConfig.warnBeforeMute": warnBeforeMute,
                                "floodConfig.muteDuration": muteDuration,
                            }
                        },
                        { upsert: true }
                    );

                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};

                    await interaction.reply({
                        content: `${appEmoji("wortex_Onay") || "✅"} Flood eşik ayarları güncellendi!\n> Flood: \`${floodLimit}\` mesaj / \`${floodTime}ms\` | Duplicate: \`${duplicateLimit}\` | Uyarı: \`${warnBeforeMute}\` | Mute: \`${muteDuration}\``,
                        flags: MessageFlags.Ephemeral
                    });

                    panelMsg.edit(buildAntiSpam(_set, message.guild)).catch(() => { });
                    return;
                }

                if (["cg_profanity_bad_modal", "cg_profanity_clean_modal", "cg_profanity_bad_remove_modal", "cg_profanity_clean_remove_modal"].includes(interaction.customId)) {
                    const input = interaction.fields.getTextInputValue("cg_words_input");
                    const words = [...new Set(
                        String(input || "")
                            .split(/[\n,;]+/)
                            .map(x => x.trim().toLowerCase())
                            .filter(x => x.length >= 2)
                    )].slice(0, 30);

                    if (!words.length) {
                        return interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Geçerli en az bir kelime girmelisin.`, flags: MessageFlags.Ephemeral });
                    }

                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};

                    const isRemove = ["cg_profanity_bad_remove_modal", "cg_profanity_clean_remove_modal"].includes(interaction.customId);
                    const isWhitelist = ["cg_profanity_clean_modal", "cg_profanity_clean_remove_modal"].includes(interaction.customId);
                    const settingKey = isWhitelist ? "chatGuardCleanWhitelist" : "chatGuardCustomBadWords";
                    const label = isWhitelist ? "clean" : "profane";
                    const currentWords = Array.isArray(_set[settingKey]) ? _set[settingKey] : [];

                    if (isRemove) {
                        const removedWords = currentWords.filter(word => words.includes(String(word).toLowerCase()));
                        for (const word of removedWords) {
                            await removeTrained(word, label).catch(() => null);
                        }

                        _set[settingKey] = currentWords.filter(word => !words.includes(String(word).toLowerCase()));
                        await saveSets(message.guild.id, _set);
                        _set = await getSets(message.guild.id);
                        if (!_set) _set = {};

                        await interaction.reply({
                            content: `${appEmoji("wortex_Onay") || "✅"} ${removedWords.length} kelime ${isWhitelist ? "whitelistten" : "yasaklı listeden"} çıkarıldı.`,
                            flags: MessageFlags.Ephemeral
                        });

                        panelMsg.edit(buildKufur(_set, message.guild)).catch(() => { });
                        return;
                    }

                    const newWords = words.filter(word => !currentWords.includes(word));

                    for (const word of newWords) {
                        await trainNew(word, label, interaction.user.id, interaction.guild.id).catch(() => null);
                    }

                    _set[settingKey] = [...new Set([...currentWords, ...words])];
                    await saveSets(message.guild.id, _set);
                    _set = await getSets(message.guild.id);
                    if (!_set) _set = {};

                    await interaction.reply({
                        content: `${appEmoji("wortex_Onay") || "✅"} ${newWords.length || words.length} kelime başarıyla ${isWhitelist ? "whiteliste" : "küfür listesine"} eklendi.`,
                        flags: MessageFlags.Ephemeral
                    });

                    panelMsg.edit(buildKufur(_set, message.guild)).catch(() => { });
                    return;
                }
            } catch (err) {
                console.error("[ChatGuard Modal]", err);
                interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
            }
        };

        client.on("interactionCreate", onModalSubmit);

        collector.on("end", () => {
            client.off("interactionCreate", onModalSubmit);
            // Paneli devre dışı bırak
            const expiredPanel = buildV2Panel({
                guild: message.guild,
                title: "ChatGuard Yönetim Paneli",
                description: `${message.guild.emojiGöster(emojiler.Iptal)} Panel süresi doldu. Yeniden açmak için komutu tekrar kullanın.`,
                rows: []
            });
            panelMsg.edit(expiredPanel).catch(() => { });
        });
    }
};

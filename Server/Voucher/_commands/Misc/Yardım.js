const {
    MessageFlags, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorSpacingSize,
    MediaGalleryBuilder, MediaGalleryItemBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle,
    ModalBuilder, TextInputBuilder, TextInputStyle, escapeMarkdown
} = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

const PAGE_SIZE = 8;
const MENU_TTL_MS = 10 * 60 * 1000;   // .yardım mesajının kanalda kalma süresi
const NO_MENTIONS = { parse: [] };
const V2_EPHEMERAL = MessageFlags.Ephemeral | MessageFlags.IsComponentsV2;

// Komutlardaki dağınık Kategori değerleri tek bir kategoriye toplanır (büyük/küçük harf duyarsız)
const CATEGORIES = [
    { key: "diğer", label: "Üye Komutları", description: "Herkesin kullanabileceği genel komutlar", aliases: ["diğer", "user", "misc", "genel"] },
    { key: "fun", label: "Eğlence Komutları", description: "Oyunlar ve eğlence komutları", aliases: ["fun", "eğlence"] },
    { key: "eco", label: "Ekonomi Komutları", description: "Para, market ve ekonomi komutları", aliases: ["eco"] },
    { key: "stat", label: "İstatistik Komutları", description: "Ses, mesaj ve aktiflik istatistikleri", aliases: ["stat"] },
    { key: "teyit", label: "Teyit Komutları", description: "Kayıt ve teyit komutları", aliases: ["teyit"] },
    { key: "yetkili", label: "Yetkili Komutları", description: "Yetkili ekibine özel komutlar", aliases: ["yetkili", "staff"] },
    { key: "talent", label: "Yetenek Komutları", description: "Sunucuya özel rol verme komutları", aliases: [] },
    { key: "yönetim", label: "Yönetim Komutları", description: "Yönetim ekibine özel komutlar", aliases: ["yönetim", "roller"], access: "yönetim" },
    { key: "kurucu", label: "Kurucu Komutları", description: "Kuruculara özel komutlar", aliases: ["kurucu", "owner"], access: "kurucu" },
];
const CATEGORY_BY_KEY = new Map(CATEGORIES.map((c) => [c.key, c]));
const ALIAS_TO_KEY = new Map(CATEGORIES.flatMap((c) => c.aliases.map((a) => [a.toLocaleLowerCase("tr"), c.key])));

const prefix = () => global.sistem?.botSettings?.Prefixs?.[0] || ".";
const hasRole = (member, key) => Array.isArray(global.roller?.[key]) && global.roller[key].some((id) => member.roles.cache.has(id));

function canView(member, category) {
    if (!category.access) return true;
    if (!member) return false;
    if (member.permissions.has(PermissionFlagsBits.Administrator) || hasRole(member, "kurucuRolleri")) return true;
    if (category.access === "yönetim") return ["üstYönetimRolleri", "yönetimRolleri", "altYönetimRolleri"].some((key) => hasRole(member, key));
    return false;
}

/** Kategori anahtarına göre görüntülenecek komut satırlarını üretir. */
async function getEntries(client, key) {
    if (key === "talent") {
        const data = await GUILDS_SETTINGS.findOne({ guildID: global.sistem?.SERVER?.ID }, { talentPerms: 1 }).lean().catch(() => null);
        const perms = Array.isArray(data?.talentPerms) ? data.talentPerms : [];
        return perms.filter((x) => x && x.Commands).map((x) => ({
            id: `talent:${x.Commands}`,
            usage: `${prefix()}${x.Commands} <@arven/ID>`,
            description: Array.isArray(x.Roles) && x.Roles.length ? `Verdiği rol: ${x.Roles.map((id) => `<@&${id}>`).join(", ")}` : null,
            aliases: [],
            search: String(x.Commands).toLocaleLowerCase("tr"),
        }));
    }
    const dugmeliKayit = Boolean(global.ayarlar?.dugmeliKayit);
    const seen = new Set();
    const entries = [];
    for (const cmd of client.commands.values()) {
        if (!cmd || cmd.Extend === false || seen.has(cmd.Isim)) continue;
        if (ALIAS_TO_KEY.get(String(cmd.Kategori || "").toLocaleLowerCase("tr")) !== key) continue;
        if (dugmeliKayit && cmd.Isim === "erkek") continue;
        seen.add(cmd.Isim);
        let usage = String(cmd.Kullanim || cmd.Isim || "").trim().replace(/^[.!?]/, "");
        if (dugmeliKayit) usage = usage.replace("kadın", "kayıt");
        const aliases = (Array.isArray(cmd.Komut) ? cmd.Komut : []).filter((a) => a && a !== cmd.Isim);
        entries.push({
            id: cmd.Isim,
            usage: `${prefix()}${usage}`,
            description: cmd.Aciklama && String(cmd.Aciklama).trim().length > 1 ? String(cmd.Aciklama).trim() : null,
            aliases,
            search: [cmd.Isim, ...aliases, usage].join(" ").toLocaleLowerCase("tr"),
        });
    }
    return entries.sort((a, b) => a.usage.localeCompare(b.usage, "tr"));
}

function formatEntry(e) {
    const extra = [e.description, e.aliases.length ? `Diğer adlar: ${e.aliases.slice(0, 4).join(", ")}` : null].filter(Boolean).join(" · ");
    return `**\`${e.usage.slice(0, 80)}\`**${extra ? `\n-# ${extra.slice(0, 160)}` : ""}`;
}

function visibleCategories(member) {
    return CATEGORIES.filter((c) => canView(member, c));
}

async function buildSelect(client, member, ownerId, current) {
    // Komutu olmayan kategoriler (ör. tanımlanmamış yetenek komutları) menüde gösterilmez
    const cats = [];
    for (const c of visibleCategories(member)) if (c.key === current || (await getEntries(client, c.key)).length) cats.push(c);
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`help:select:${ownerId}`)
            .setPlaceholder("Bir kategori seç")
            .addOptions(cats.map((c) => ({ label: c.label, description: c.description, value: c.key, default: c.key === current })))
    );
}

async function buildHome(client, guild, member, ownerId) {
    const cats = visibleCategories(member);
    const total = (await Promise.all(cats.map((c) => getEntries(client, c.key)))).reduce((sum, list) => sum + list.length, 0);
    const owner = (global.sistem?.OWNERS || [])[0] || guild.ownerId;
    const icon = guild.iconURL({ size: 256 }) || client.user.displayAvatarURL({ size: 256 });

    const container = new ContainerBuilder()
        .addSectionComponents(new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent([
                "## Yardım Menüsü",
                `**${escapeMarkdown(guild.name)}** sunucusunda kullanabileceğin tüm komutlar burada.`,
                `-# ${total} komut · Ön ek \`${prefix()}\``
            ].join("\n")))
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(icon)));

    const banner = guild.bannerURL({ size: 1024 });
    if (banner) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(banner)));

    container
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Large))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent([
            "### Nasıl kullanılır?",
            "**1.** Aşağıdaki menüden bir kategori seç.",
            "**2.** Aradığın komutu bulamazsan **Komut Ara** ile adını yazman yeterli.",
            "**3.** Çalışmayan veya hatalı bir komut görürsen **Komut Bildir** ile bize ilet."
        ].join("\n")))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Large))
        .addActionRowComponents(
            await buildSelect(client, member, ownerId, null),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`help:search:${ownerId}`).setLabel("Komut Ara").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`help:report:${ownerId}`).setLabel("Komut Bildir").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`help:close:${ownerId}`).setLabel("Kapat").setStyle(ButtonStyle.Secondary)
            )
        )
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `-# Bir hata görürsen <@${owner}> ile iletişime geçebilirsin.`
        ));
    return { components: [container], allowedMentions: NO_MENTIONS };
}

async function buildCategory(client, member, ownerId, key, page) {
    const category = CATEGORY_BY_KEY.get(key);
    const entries = await getEntries(client, key);
    const pages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
    const current = Math.min(Math.max(0, page), pages - 1);
    const slice = entries.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

    const body = slice.length
        ? slice.map(formatEntry).join("\n")
        : (key === "talent" ? "Bu sunucuda henüz yetenek komutu tanımlanmamış." : "Bu kategoride henüz komut bulunmuyor.");

    const container = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${category.label}\n-# ${category.description} · ${entries.length} komut`))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(body.slice(0, 3900)))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(
            await buildSelect(client, member, ownerId, key),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`help:page:${key}:${current - 1}:${ownerId}`).setLabel("Önceki").setStyle(ButtonStyle.Secondary).setDisabled(current === 0),
                new ButtonBuilder().setCustomId(`help:pageinfo:${ownerId}`).setLabel(`Sayfa ${current + 1}/${pages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                new ButtonBuilder().setCustomId(`help:page:${key}:${current + 1}:${ownerId}`).setLabel("Sonraki").setStyle(ButtonStyle.Secondary).setDisabled(current >= pages - 1),
                new ButtonBuilder().setCustomId(`help:home:${ownerId}`).setLabel("Ana Menü").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`help:report:${ownerId}`).setLabel("Komut Bildir").setStyle(ButtonStyle.Secondary)
            )
        );
    return { components: [container], allowedMentions: NO_MENTIONS };
}

async function buildSearch(client, member, ownerId, query) {
    const q = query.toLocaleLowerCase("tr").trim();
    const results = [];
    for (const c of visibleCategories(member)) {
        for (const e of await getEntries(client, c.key)) if (e.search.includes(q)) results.push({ ...e, category: c.label });
    }
    const shown = results.slice(0, 10);
    const body = shown.length
        ? shown.map((e) => `${formatEntry(e)}\n-# Kategori: ${e.category}`).join("\n")
        : `"${escapeMarkdown(query)}" ile eşleşen bir komut bulunamadı.`;
    const container = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## Arama Sonuçları\n-# "${escapeMarkdown(query.slice(0, 50))}" için ${results.length} sonuç${results.length > shown.length ? ` · ilk ${shown.length} gösteriliyor` : ""}`))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(body.slice(0, 3900)))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(
            await buildSelect(client, member, ownerId, null),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`help:search:${ownerId}`).setLabel("Yeniden Ara").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`help:home:${ownerId}`).setLabel("Ana Menü").setStyle(ButtonStyle.Secondary)
            )
        );
    return { components: [container], allowedMentions: NO_MENTIONS };
}

// ───────────── Komut bildirimi ─────────────
const REPORT_COOLDOWN_MS = 2 * 60 * 1000;
const REPORT_DRAFT_TTL_MS = 10 * 60 * 1000;
const reportDrafts = new Map();    // userId -> { entry, category, at }
const reportCooldown = new Map();  // userId -> son bildirim zamanı

function reportCategoryView(member, userId, categories) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent("## Komut Bildir\nBildirmek istediğin komutun kategorisini seç."))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`help:rcat:${userId}`)
                .setPlaceholder("Kategori seç")
                .addOptions(categories.map((c) => ({ label: c.label, description: c.description, value: c.key })))
        ));
    return { components: [container], allowedMentions: NO_MENTIONS };
}

async function reportCommandView(client, userId, key) {
    const category = CATEGORY_BY_KEY.get(key);
    const entries = (await getEntries(client, key)).slice(0, 100);
    const container = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## Komut Bildir\n**${category.label}** kategorisinden bildirmek istediğin komutu seç.`))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small));
    // Select menü en fazla 25 seçenek alır; kalabalık kategoriler birden fazla menüye bölünür
    for (let start = 0, n = 0; start < entries.length; start += 25, n++) {
        const chunk = entries.slice(start, start + 25);
        container.addActionRowComponents(new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`help:rcmd:${key}:${n}:${userId}`)
                .setPlaceholder(entries.length > 25 ? `Komut seç (${start + 1}-${start + chunk.length})` : "Komut seç")
                .addOptions(chunk.map((e) => ({ label: e.usage.slice(0, 100), description: (e.description || category.label).slice(0, 100), value: e.id.slice(0, 100) })))
        ));
    }
    container.addActionRowComponents(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`help:rback:${userId}`).setLabel("Geri").setStyle(ButtonStyle.Secondary)
    ));
    return { components: [container], allowedMentions: NO_MENTIONS };
}

async function sendReport(client, i, draft, reason) {
    const owners = [...new Set((global.sistem?.OWNERS || []).map(String).filter((id) => /^\d{17,20}$/.test(id)))];
    const lines = [
        "## Komut Bildirimi",
        `**Komut:** \`${draft.entry.usage.slice(0, 80)}\``,
        `**Kategori:** ${draft.category}`,
        `**Bildiren:** <@${i.user.id}> (${escapeMarkdown(i.user.username)} · ${i.user.id})`,
        `**Sunucu:** ${escapeMarkdown(i.guild.name)}`,
        i.channelId ? `**Kanal:** <#${i.channelId}>` : null,
        `**Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`,
    ].filter(Boolean).join("\n");
    const payload = {
        components: [new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines))
            .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Neden:**\n${escapeMarkdown(reason).slice(0, 1500)}`))],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: NO_MENTIONS,
    };
    const results = await Promise.all(owners.map(async (id) => {
        const user = await client.users.fetch(id).catch(() => null);
        if (!user) return false;
        return user.send(payload).then(() => true).catch(() => false);
    }));
    return { delivered: results.filter(Boolean).length, total: owners.length };
}

async function handleReport(client, i, action, parts, userId) {
    if (action === "report") {
        const last = reportCooldown.get(i.user.id) || 0;
        if (Date.now() - last < REPORT_COOLDOWN_MS) {
            const wait = Math.ceil((REPORT_COOLDOWN_MS - (Date.now() - last)) / 1000);
            return i.reply({ content: `Yeni bir bildirim için **${wait}** saniye beklemelisin.`, flags: MessageFlags.Ephemeral });
        }
        const cats = [];
        for (const c of visibleCategories(i.member)) if ((await getEntries(client, c.key)).length) cats.push(c);
        // Rapor akışı kişiye özel (ephemeral) yürür; sahiplik tıklayanın kimliğine bağlanır
        return i.reply({ ...reportCategoryView(i.member, i.user.id, cats), flags: V2_EPHEMERAL });
    }
    if (action === "rback") {
        const cats = [];
        for (const c of visibleCategories(i.member)) if ((await getEntries(client, c.key)).length) cats.push(c);
        return i.update(reportCategoryView(i.member, userId, cats));
    }
    if (action === "rcat") {
        const key = i.values[0];
        if (await denyIfLocked(i, i.member, key)) return;
        return i.update(await reportCommandView(client, userId, key));
    }
    if (action === "rcmd") {
        const key = parts[2];
        if (await denyIfLocked(i, i.member, key)) return;
        const entry = (await getEntries(client, key)).find((e) => e.id.slice(0, 100) === i.values[0]);
        if (!entry) return i.reply({ content: "Bu komut artık bulunamadı.", flags: MessageFlags.Ephemeral });
        reportDrafts.set(i.user.id, { entry, category: CATEGORY_BY_KEY.get(key).label, at: Date.now() });
        return i.showModal(new ModalBuilder()
            .setCustomId(`help:rmodal:${userId}`)
            .setTitle("Komut Bildir")
            .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder()
                .setCustomId("reason").setLabel(`${entry.usage}`.slice(0, 45)).setStyle(TextInputStyle.Paragraph)
                .setPlaceholder("Komutta ne sorun var? Ne yaptığında hangi hatayı aldın?")
                .setMinLength(10).setMaxLength(1000).setRequired(true))));
    }
    if (action === "rmodal" && i.isModalSubmit()) {
        const draft = reportDrafts.get(i.user.id);
        reportDrafts.delete(i.user.id);
        if (!draft || Date.now() - draft.at > REPORT_DRAFT_TTL_MS) {
            return i.reply({ content: "Bildirimin süresi doldu, lütfen komutu yeniden seç.", flags: MessageFlags.Ephemeral });
        }
        await i.deferUpdate();
        reportCooldown.set(i.user.id, Date.now());
        const { delivered, total } = await sendReport(client, i, draft, i.fields.getTextInputValue("reason"));
        const text = delivered > 0
            ? `## Bildirimin İletildi\n\`${draft.entry.usage.slice(0, 80)}\` komutu için bildirimin yetkililere ulaştırıldı. Teşekkürler!`
            : "## Bildirim İletilemedi\nŞu anda yetkililere ulaşılamadı, lütfen daha sonra tekrar dene.";
        if (!delivered) reportCooldown.delete(i.user.id);
        if (total && delivered < total) console.warn(`[YARDIM] Komut bildirimi ${total} kişiden ${delivered} kişiye iletilebildi (DM kapalı olabilir).`);
        return i.editReply({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(text))], allowedMentions: NO_MENTIONS });
    }
}

async function denyIfLocked(i, member, key) {
    const category = CATEGORY_BY_KEY.get(key);
    if (!category) {
        await i.reply({ content: "Bu kategori artık mevcut değil.", flags: MessageFlags.Ephemeral });
        return true;
    }
    if (!canView(member, category)) {
        await i.reply({ content: `Bu kategoriyi görüntülemek için **${category.access === "kurucu" ? "Kurucu" : "Yönetim"}** yetkisine sahip olmalısın.`, flags: MessageFlags.Ephemeral });
        return true;
    }
    return false;
}

async function handleInteraction(client, i) {
    // Kurulum panelindeki kalıcı yardım menüsü: herkese özel (ephemeral) sayfa açar
    if (i.isStringSelectMenu() && i.customId === "wortex_yardim") {
        const key = i.values[0];
        if (await denyIfLocked(i, i.member, key)) return;
        return i.reply({ ...(await buildCategory(client, i.member, "0", key, 0)), flags: V2_EPHEMERAL });
    }

    if (!i.customId?.startsWith("help:")) return;
    const parts = i.customId.split(":");
    const action = parts[1];
    const ownerId = parts[parts.length - 1];
    if (ownerId !== "0" && i.user.id !== ownerId) {
        return i.reply({ content: `Bu menü başka birine ait. Kendi yardım menünü açmak için \`${prefix()}yardım\` yazabilirsin.`, flags: MessageFlags.Ephemeral });
    }
    const member = i.member;

    if (["report", "rback", "rcat", "rcmd", "rmodal"].includes(action)) return handleReport(client, i, action, parts, ownerId);

    if (action === "select") {
        const key = i.values[0];
        if (await denyIfLocked(i, member, key)) return;
        return i.update(await buildCategory(client, member, ownerId, key, 0));
    }
    if (action === "page") {
        const key = parts[2];
        if (await denyIfLocked(i, member, key)) return;
        return i.update(await buildCategory(client, member, ownerId, key, Number(parts[3]) || 0));
    }
    if (action === "home") return i.update(await buildHome(client, i.guild, member, ownerId));
    if (action === "close") {
        if (ownerId === "0") return i.update({ components: [new TextDisplayBuilder().setContent("Yardım menüsü kapatıldı.")] });
        await i.deferUpdate();
        return i.message.delete().catch(() => { });
    }
    if (action === "search") {
        return i.showModal(new ModalBuilder()
            .setCustomId(`help:query:${ownerId}`)
            .setTitle("Komut Ara")
            .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder()
                .setCustomId("query").setLabel("Komut adı veya kısaltması").setStyle(TextInputStyle.Short)
                .setPlaceholder("Örn: ship, çekiliş, stat").setMinLength(1).setMaxLength(50).setRequired(true))));
    }
    if (action === "query" && i.isModalSubmit()) {
        const payload = await buildSearch(client, member, ownerId, i.fields.getTextInputValue("query"));
        return i.isFromMessage() ? i.update(payload) : i.reply({ ...payload, flags: V2_EPHEMERAL });
    }
}

module.exports = {
    Isim: "yardım",
    Komut: ["help", "yardim"],
    Kullanim: "yardım",
    Aciklama: "Kullanabileceğin tüm komutları kategorilere ayrılmış şekilde gösterir.",
    Kategori: "Misc",
    Extend: false,

    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        if (client.__helpMenuBound) return;
        client.__helpMenuBound = true;
        client.on("interactionCreate", (i) => {
            if (!i.inGuild() || !(i.isStringSelectMenu() || i.isButton() || i.isModalSubmit())) return;
            if (i.customId !== "wortex_yardim" && !i.customId?.startsWith("help:")) return;
            handleInteraction(client, i).catch((err) => {
                if (![10008, 10062, 40060].includes(err?.code)) console.error("[YARDIM] Etkileşim hatası:", err?.message || err);
                if (i.isRepliable() && !i.replied && !i.deferred) i.reply({ content: "İşlem sırasında bir hata oluştu, lütfen tekrar dene.", flags: MessageFlags.Ephemeral }).catch(() => { });
            });
        });
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        try {
            const sent = await message.reply({ ...(await buildHome(client, message.guild, message.member, message.author.id)), flags: MessageFlags.IsComponentsV2 });
            setTimeout(() => sent.delete().catch(() => { }), MENU_TTL_MS);
        } catch (err) {
            console.error("[YARDIM] Menü oluşturulamadı:", err?.message || err);
            message.reply({ content: "Yardım menüsü oluşturulurken bir hata oluştu, lütfen tekrar dene.", allowedMentions: NO_MENTIONS }).catch(() => { });
        }
    },

    // Test ve diğer modüller için
    _internal: { CATEGORIES, getEntries, canView, buildHome, buildCategory, buildSearch, handleInteraction }
};

const crypto = require("crypto");
const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
    StringSelectMenuBuilder, ChannelSelectMenuBuilder, RoleSelectMenuBuilder, ChannelType, PermissionFlagsBits, MessageFlags
} = require("discord.js");
const Giveaways = require("../../Databases/Schemas/Others/Giveaway.Button");

/** Kullanıcıya olduğu gibi gösterilebilecek hata. */
class UserError extends Error { }

const TICK_MS = 5000;               // Bitiş kontrolü ve mesaj güncelleme aralığı
const DRAFT_TTL_MS = 10 * 60 * 1000; // Oluşturma taslağının geçerlilik süresi
const PANEL_TTL_MS = 10 * 60 * 1000; // Yönetim panelinin kanalda kalma süresi
const MIN_DURATION = 30 * 1000;
const MAX_DURATION = 60 * 24 * 60 * 60 * 1000;
const MAX_WINNERS = 20;
const LIST_PREVIEW = 30;

const COLOR_ACTIVE = 0x5865F2;
const COLOR_ENDED = 0x2B2D31;
const COLOR_CANCELLED = 0xED4245;

const EPHEMERAL = MessageFlags.Ephemeral;
const NO_MENTIONS = { parse: [] };

const DURATION_UNITS = {
    s: 1000, sn: 1000, sec: 1000, saniye: 1000,
    m: 60000, dk: 60000, dak: 60000, dakika: 60000, min: 60000,
    h: 3600000, sa: 3600000, saat: 3600000, hour: 3600000,
    d: 86400000, g: 86400000, gun: 86400000, day: 86400000,
    w: 604800000, hf: 604800000, hafta: 604800000, week: 604800000,
};

/**
 * "1g 2sa 30dk", "90m", "1d" gibi süreleri milisaniyeye çevirir. Birimsiz sayı dakika kabul edilir.
 * Geçersiz girdide null döner.
 */
function parseDuration(input) {
    const text = String(input || "").toLowerCase()
        .replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c").replace(/ğ/g, "g")
        .trim();
    if (!text) return null;
    if (/^\d+$/.test(text)) return Number(text) * 60000;

    let total = 0;
    let consumed = "";
    for (const match of text.matchAll(/(\d+(?:[.,]\d+)?)\s*([a-z]+)/g)) {
        const unit = DURATION_UNITS[match[2]];
        if (!unit) return null;
        total += parseFloat(match[1].replace(",", ".")) * unit;
        consumed += match[0];
    }
    if (!total || consumed.replace(/\s/g, "") !== text.replace(/\s/g, "")) return null;
    return Math.round(total);
}

function formatDuration(ms) {
    const parts = [];
    const units = [["gün", 86400000], ["saat", 3600000], ["dakika", 60000], ["saniye", 1000]];
    for (const [name, size] of units) {
        const value = Math.floor(ms / size);
        if (value > 0) { parts.push(`${value} ${name}`); ms -= value * size; }
    }
    return parts.slice(0, 2).join(" ") || "0 saniye";
}

/** Kriptografik olarak güvenli Fisher-Yates karıştırma (kopya döner). */
function secureShuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

const ts = (ms, style) => `<t:${Math.floor(ms / 1000)}:${style}>`;

class ButtonGiveawaySystem {
    /**
     * @param {import('discord.js').Client} client
     */
    constructor(client) {
        this.client = client;
        this.drafts = new Map();     // draftId -> taslak
        this.dirty = new Set();      // katılımcı sayısı değişen çekiliş mesajları
        this.ending = new Set();     // aynı süreçte eşzamanlı bitirmeyi engeller
        this.ticking = false;
        this.timer = null;

        if (!client.__buttonGiveawayBound) {
            client.__buttonGiveawayBound = true;
            client.on("interactionCreate", (interaction) => {
                if (!interaction.customId || !interaction.customId.startsWith("gw:")) return;
                this.handleInteraction(interaction).catch((err) => this.replyError(interaction, err));
            });
        }

        if (client.isReady()) this.startLoop();
        else client.once("clientReady", () => this.startLoop());
    }

    // ───────────────────────── Yetki ─────────────────────────

    isAuthorized(member) {
        if (!member || !member.permissions) return false;
        if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
        const sistem = global.sistem || {};
        if ((sistem.OWNERS || []).includes(member.id)) return true;
        const roller = global.roller || {};
        const has = (list) => Array.isArray(list) && list.some((id) => member.roles.cache.has(id));
        return has(roller.kurucuRolleri) || has(roller.çekilişHakkı);
    }

    // ───────────────────────── Döngü ─────────────────────────

    startLoop() {
        if (this.timer) return;
        this.timer = setInterval(() => this.tick(), TICK_MS);
        this.tick();
    }

    async tick() {
        if (this.ticking || global.__shuttingDown) return;
        this.ticking = true;
        try {
            const due = await Giveaways.find({ ended: false, endAt: { $lte: Date.now() } }, { _id: 1 }).limit(10).lean();
            for (const doc of due) await this.end(doc._id).catch((err) => console.error("[Çekiliş] Bitirme hatası:", err?.message || err));

            const pending = [...this.dirty].slice(0, 10);
            for (const messageId of pending) {
                this.dirty.delete(messageId);
                const doc = await Giveaways.findOne({ messageId }, { participants: 0 }).lean();
                if (doc && !doc.ended) await this.refreshMessage(doc);
            }

            const now = Date.now();
            for (const [id, draft] of this.drafts) if (draft.expiresAt <= now) this.drafts.delete(id);
        } catch (err) {
            console.error("[Çekiliş] Döngü hatası:", err?.message || err);
        } finally {
            this.ticking = false;
        }
    }

    // ───────────────────────── Görünüm ─────────────────────────

    buildGiveawayMessage(doc) {
        const guild = this.client.guilds.cache.get(doc.guildId);
        const embed = new EmbedBuilder().setTitle(doc.prize.slice(0, 256));
        if (guild) embed.setAuthor({ name: guild.name, iconURL: guild.iconURL() || undefined });

        const fields = [];
        let content;
        let components;

        if (doc.cancelled) {
            content = "**ÇEKİLİŞ İPTAL EDİLDİ**";
            embed.setColor(COLOR_CANCELLED).setDescription("Bu çekiliş yetkili tarafından iptal edildi, kazanan belirlenmedi.");
            fields.push({ name: "Düzenleyen", value: `<@${doc.hostId}>`, inline: true });
            components = [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("gw:closed").setLabel("Çekiliş İptal Edildi").setStyle(ButtonStyle.Secondary).setDisabled(true)
            )];
        } else if (doc.ended) {
            content = "**ÇEKİLİŞ SONA ERDİ**";
            const winners = (doc.winnerIds || []).map((id) => `<@${id}>`).join(", ");
            embed.setColor(COLOR_ENDED).setDescription(doc.description ? doc.description.slice(0, 1000) : null);
            fields.push(
                { name: (doc.winnerIds || []).length > 1 ? "Kazananlar" : "Kazanan", value: winners || "Yeterli katılım olmadığı için kazanan belirlenemedi." },
                { name: "Katılımcı", value: String(doc.participantCount || 0), inline: true },
                { name: "Düzenleyen", value: `<@${doc.hostId}>`, inline: true },
                { name: "Bitiş", value: ts(doc.endedAt || doc.endAt, "f"), inline: true }
            );
            components = [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("gw:closed").setLabel("Çekiliş Sona Erdi").setStyle(ButtonStyle.Secondary).setDisabled(true),
                new ButtonBuilder().setCustomId("gw:entrants").setLabel("Katılımcılar").setStyle(ButtonStyle.Secondary)
            )];
        } else {
            content = "**ÇEKİLİŞ**";
            const desc = [doc.description ? doc.description.slice(0, 1000) : null, "Katılmak için aşağıdaki **Katıl** butonuna tıkla."].filter(Boolean).join("\n\n");
            embed.setColor(COLOR_ACTIVE).setDescription(desc);
            fields.push(
                { name: "Bitiş", value: `${ts(doc.endAt, "R")} (${ts(doc.endAt, "f")})` },
                { name: "Kazanan Sayısı", value: String(doc.winnerCount), inline: true },
                { name: "Katılımcı", value: String(doc.participantCount || 0), inline: true },
                { name: "Düzenleyen", value: `<@${doc.hostId}>`, inline: true }
            );
            if (doc.requiredRoleId) fields.push({ name: "Katılım Şartı", value: `<@&${doc.requiredRoleId}> rolüne sahip olmak` });
            components = [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("gw:join").setLabel(`Katıl (${doc.participantCount || 0})`).setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId("gw:entrants").setLabel("Katılımcılar").setStyle(ButtonStyle.Secondary)
            )];
        }

        embed.addFields(fields).setFooter({ text: doc.ended ? "Çekiliş tamamlandı" : "Çekiliş bitiş zamanı" }).setTimestamp(doc.ended ? (doc.endedAt || doc.endAt) : doc.endAt);
        return { content, embeds: [embed], components, allowedMentions: NO_MENTIONS };
    }

    async fetchGiveawayMessage(doc) {
        const channel = this.client.channels.cache.get(doc.channelId) || await this.client.channels.fetch(doc.channelId).catch(() => null);
        if (!channel || !channel.isTextBased()) return { channel: null, message: null };
        const message = await channel.messages.fetch(doc.messageId).catch(() => null);
        return { channel, message };
    }

    async refreshMessage(doc) {
        const { message } = await this.fetchGiveawayMessage(doc);
        if (message) await message.edit(this.buildGiveawayMessage(doc)).catch(() => { });
    }

    // ───────────────────────── İşlemler ─────────────────────────

    async create({ channel, hostId, prize, description, winnerCount, duration, requiredRoleId }) {
        const me = channel.guild.members.me;
        const perms = me ? channel.permissionsFor(me) : null;
        const needed = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
        if (!perms || !perms.has(needed)) throw new UserError(`${channel} kanalında mesaj gönderme veya bağlantı yerleştirme yetkim yok.`);

        const now = Date.now();
        const draftDoc = {
            guildId: channel.guild.id, channelId: channel.id, hostId, prize, description: description || null,
            winnerCount, requiredRoleId: requiredRoleId || null, startAt: now, endAt: now + duration,
            ended: false, cancelled: false, participantCount: 0, winnerIds: []
        };

        const message = await channel.send(this.buildGiveawayMessage(draftDoc));
        try {
            return await Giveaways.create({ ...draftDoc, messageId: message.id });
        } catch (err) {
            await message.delete().catch(() => { });
            throw err;
        }
    }

    /** Çekilişi bitirir ve kazananları duyurur. Zaten bitmişse null döner. */
    async end(id) {
        const key = String(id);
        if (this.ending.has(key)) return null;
        this.ending.add(key);
        try {
            // Koşullu güncelleme: yalnızca bir çağrı çekilişi bitirebilir
            const doc = await Giveaways.findOneAndUpdate(
                { _id: id, ended: false },
                { $set: { ended: true, endedAt: Date.now() } },
                { new: true }
            ).lean();
            if (!doc) return null;

            const guild = this.client.guilds.cache.get(doc.guildId);
            const winners = guild ? await this.pickWinners(guild, doc, doc.winnerCount, []) : [];
            await Giveaways.updateOne({ _id: doc._id }, { $set: { winnerIds: winners } });
            doc.winnerIds = winners;
            this.dirty.delete(doc.messageId);

            const { channel, message } = await this.fetchGiveawayMessage(doc);
            if (message) await message.edit(this.buildGiveawayMessage(doc)).catch(() => { });
            if (channel) await this.announce(channel, message, doc, winners, false);
            return doc;
        } finally {
            this.ending.delete(key);
        }
    }

    async reroll(messageId, mode) {
        const doc = await Giveaways.findOne({ messageId }).lean();
        if (!doc) throw new UserError("Çekiliş bulunamadı.");
        if (!doc.ended || doc.cancelled) throw new UserError("Yalnızca sona ermiş çekilişlerde yeniden çekim yapılabilir.");

        const guild = this.client.guilds.cache.get(doc.guildId);
        if (!guild) throw new UserError("Çekilişin yapıldığı sunucuya erişilemiyor.");

        const count = mode === "one" ? 1 : doc.winnerCount;
        const newWinners = await this.pickWinners(guild, doc, count, doc.winnerIds || []);
        if (!newWinners.length) throw new UserError("Yeni kazanan seçilebilecek uygun katılımcı kalmadı.");

        const winnerIds = mode === "one" ? [...(doc.winnerIds || []), ...newWinners] : newWinners;
        await Giveaways.updateOne({ _id: doc._id }, { $set: { winnerIds } });
        doc.winnerIds = winnerIds;

        const { channel, message } = await this.fetchGiveawayMessage(doc);
        if (message) await message.edit(this.buildGiveawayMessage(doc)).catch(() => { });
        if (channel) await this.announce(channel, message, doc, newWinners, true);
        return newWinners;
    }

    async cancel(messageId) {
        const doc = await Giveaways.findOneAndUpdate(
            { messageId, ended: false },
            { $set: { ended: true, cancelled: true, endedAt: Date.now() } },
            { new: true }
        ).lean();
        if (!doc) throw new UserError("Çekiliş bulunamadı veya zaten sona ermiş.");
        this.dirty.delete(doc.messageId);
        await this.refreshMessage(doc);
        return doc;
    }

    /**
     * Katılımcılar arasından güvenli rastgele kazanan seçer. Sunucudan ayrılanlar, botlar
     * ve (varsa) gerekli rolü kaybedenler elenir.
     */
    async pickWinners(guild, doc, count, exclude) {
        const excluded = new Set(exclude);
        const pool = secureShuffle((doc.participants || []).filter((id) => !excluded.has(id)));
        const winners = [];
        for (const userId of pool) {
            if (winners.length >= count) break;
            const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
            if (!member || member.user.bot) continue;
            if (doc.requiredRoleId && !member.roles.cache.has(doc.requiredRoleId)) continue;
            winners.push(userId);
        }
        return winners;
    }

    async announce(channel, message, doc, winners, isReroll) {
        let content;
        if (!winners.length) {
            content = `**${doc.prize}** çekilişi sona erdi, ancak yeterli katılım olmadığı için kazanan belirlenemedi.`;
        } else {
            const mentions = winners.map((id) => `<@${id}>`).join(", ");
            content = isReroll
                ? `**${doc.prize}** çekilişi için yeniden çekim yapıldı. Tebrikler ${mentions}!`
                : `Tebrikler ${mentions}! **${doc.prize}** çekilişini kazandın${winners.length > 1 ? "ız" : ""}.`;
        }
        const payload = { content: content.slice(0, 2000), allowedMentions: { users: winners } };
        if (message) payload.reply = { messageReference: message.id, failIfNotExists: false };
        await channel.send(payload).catch(() => { });
    }

    // ───────────────────────── Panel ─────────────────────────

    async buildPanel(guild, userId) {
        const active = await Giveaways.countDocuments({ guildId: guild.id, ended: false });
        const embed = new EmbedBuilder()
            .setColor(COLOR_ACTIVE)
            .setAuthor({ name: guild.name, iconURL: guild.iconURL() || undefined })
            .setTitle("Çekiliş Yönetimi")
            .setDescription([
                "Aşağıdaki butonlarla çekiliş oluşturabilir, erken bitirebilir, yeniden çekim yapabilir veya iptal edebilirsin.",
                "",
                `**Aktif çekiliş:** ${active}`,
                `Bu panel ${ts(Date.now() + PANEL_TTL_MS, "R")} kaldırılacak.`
            ].join("\n"));
        const row1 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`gw:p:create:${userId}`).setLabel("Çekiliş Oluştur").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`gw:p:list:${userId}`).setLabel("Çekilişleri Görüntüle").setStyle(ButtonStyle.Secondary)
        );
        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`gw:p:end:${userId}`).setLabel("Erken Bitir").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`gw:p:reroll:${userId}`).setLabel("Yeniden Çek").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`gw:p:cancel:${userId}`).setLabel("İptal Et").setStyle(ButtonStyle.Danger)
        );
        return { embeds: [embed], components: [row1, row2], allowedMentions: NO_MENTIONS };
    }

    async sendPanel(message) {
        const panel = await message.reply(await this.buildPanel(message.guild, message.author.id));
        setTimeout(() => panel.delete().catch(() => { }), PANEL_TTL_MS);
        return panel;
    }

    // ───────────────────────── Etkileşimler ─────────────────────────

    async handleInteraction(i) {
        if (!i.inGuild() || !i.guild) return;
        const [, scope, action, arg] = i.customId.split(":");

        // Çekiliş mesajındaki herkese açık butonlar
        if (scope === "join") return this.onJoin(i);
        if (scope === "leave") return this.onLeave(i, action);
        if (scope === "entrants") return this.onEntrants(i);
        if (scope === "closed") return i.deferUpdate().catch(() => { });
        if (scope === "abort") return i.update({ content: "İşlem iptal edildi.", components: [] });

        // Buradan sonrası yalnızca yetkililer içindir
        if (!this.isAuthorized(i.member)) {
            return i.reply({ content: "Bu işlem için yetkin bulunmuyor.", flags: EPHEMERAL });
        }

        if (scope === "p") {
            if (arg && arg !== i.user.id) return i.reply({ content: "Bu panel başka bir yetkili tarafından açıldı. Kendi panelini açmak için komutu kullan.", flags: EPHEMERAL });
            if (action === "create") return i.showModal(this.buildCreateModal(i.user.id));
            if (action === "list") return this.onList(i);
            if (action === "end" || action === "cancel") return this.onPickActive(i, action);
            if (action === "reroll") return this.onPickEnded(i);
        }
        if (scope === "m" && action === "create") return this.onCreateSubmit(i);
        if (scope === "d") return this.onDraft(i, action, arg);
        if (scope === "s") return this.onSelect(i, action);
        if (scope === "c" && action === "cancel") return this.onCancelConfirm(i, arg);
        if (scope === "r") return this.onReroll(i, action, arg);
    }

    async onJoin(i) {
        await i.deferReply({ flags: EPHEMERAL });
        const doc = await Giveaways.findOne({ messageId: i.message.id }, { participants: 0 }).lean();
        if (!doc) return i.editReply("Bu çekilişin kaydı bulunamadı.");
        if (doc.ended || doc.endAt <= Date.now()) return i.editReply("Bu çekiliş sona erdi.");
        if (doc.requiredRoleId && !i.member.roles.cache.has(doc.requiredRoleId)) {
            return i.editReply({ content: `Bu çekilişe katılmak için <@&${doc.requiredRoleId}> rolüne sahip olmalısın.`, allowedMentions: NO_MENTIONS });
        }

        const res = await Giveaways.updateOne(
            { _id: doc._id, ended: false, participants: { $ne: i.user.id } },
            { $addToSet: { participants: i.user.id }, $inc: { participantCount: 1 } }
        );
        if (res.modifiedCount) {
            this.dirty.add(doc.messageId);
            return i.editReply(`**${doc.prize}** çekilişine katıldın. Bol şans!`);
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`gw:leave:${doc.messageId}`).setLabel("Çekilişten Ayrıl").setStyle(ButtonStyle.Danger)
        );
        return i.editReply({ content: "Bu çekilişe zaten katıldın. Ayrılmak istersen aşağıdaki butonu kullanabilirsin.", components: [row] });
    }

    async onLeave(i, messageId) {
        const res = await Giveaways.updateOne(
            { messageId, ended: false, participants: i.user.id },
            { $pull: { participants: i.user.id }, $inc: { participantCount: -1 } }
        );
        if (res.modifiedCount) this.dirty.add(messageId);
        return i.update({
            content: res.modifiedCount ? "Çekilişten ayrıldın." : "Çekiliş sona ermiş veya zaten katılımcı değilsin.",
            components: []
        });
    }

    async onEntrants(i) {
        await i.deferReply({ flags: EPHEMERAL });
        const doc = await Giveaways.findOne({ messageId: i.message.id }, { participants: { $slice: LIST_PREVIEW } }).lean();
        if (!doc) return i.editReply("Bu çekilişin kaydı bulunamadı.");
        const joined = await Giveaways.countDocuments({ _id: doc._id, participants: i.user.id });

        const total = doc.participantCount || 0;
        const lines = [
            `**${doc.prize}**`,
            `Toplam katılımcı: **${total}**`,
            `Durumun: ${joined ? "Katıldın" : "Katılmadın"}`,
        ];
        if (doc.ended && !doc.cancelled) lines.push(`Kazanan${(doc.winnerIds || []).length > 1 ? "lar" : ""}: ${(doc.winnerIds || []).map((id) => `<@${id}>`).join(", ") || "Belirlenemedi"}`);
        if (total) {
            lines.push("", `**Katılımcılar${total > LIST_PREVIEW ? ` (ilk ${LIST_PREVIEW})` : ""}:**`);
            lines.push(doc.participants.map((id) => `<@${id}>`).join(", "));
        }
        return i.editReply({ content: lines.join("\n").slice(0, 2000), allowedMentions: NO_MENTIONS });
    }

    buildCreateModal(userId) {
        return new ModalBuilder()
            .setCustomId(`gw:m:create:${userId}`)
            .setTitle("Çekiliş Oluştur")
            .addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder()
                    .setCustomId("prize").setLabel("Ödül").setStyle(TextInputStyle.Short)
                    .setPlaceholder("Örn: Discord Nitro").setMaxLength(200).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder()
                    .setCustomId("winners").setLabel(`Kazanan Sayısı (1-${MAX_WINNERS})`).setStyle(TextInputStyle.Short)
                    .setPlaceholder("Örn: 1").setValue("1").setMaxLength(2).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder()
                    .setCustomId("duration").setLabel("Süre").setStyle(TextInputStyle.Short)
                    .setPlaceholder("Örn: 30dk, 2sa, 1g, 1g 12sa").setMaxLength(30).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder()
                    .setCustomId("description").setLabel("Açıklama (isteğe bağlı)").setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder("Çekilişle ilgili ek bilgi veya kurallar").setMaxLength(1000).setRequired(false))
            );
    }

    async onCreateSubmit(i) {
        const prize = i.fields.getTextInputValue("prize").trim();
        const winnersRaw = i.fields.getTextInputValue("winners").trim();
        const durationRaw = i.fields.getTextInputValue("duration").trim();
        const description = (i.fields.getTextInputValue("description") || "").trim();

        const winnerCount = Number(winnersRaw);
        const duration = parseDuration(durationRaw);
        const errors = [];
        if (!prize) errors.push("Ödül boş olamaz.");
        if (!Number.isInteger(winnerCount) || winnerCount < 1 || winnerCount > MAX_WINNERS) errors.push(`Kazanan sayısı 1 ile ${MAX_WINNERS} arasında bir tam sayı olmalı.`);
        if (!duration) errors.push("Süre anlaşılamadı. Örnek kullanımlar: `30dk`, `2sa`, `1g`, `1g 12sa`.");
        else if (duration < MIN_DURATION || duration > MAX_DURATION) errors.push("Süre en az 30 saniye, en fazla 60 gün olabilir.");
        if (errors.length) return i.reply({ content: errors.join("\n"), flags: EPHEMERAL });

        const draftId = crypto.randomBytes(6).toString("hex");
        const defaultChannel = i.channel && [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(i.channel.type) ? i.channelId : null;
        this.drafts.set(draftId, {
            ownerId: i.user.id, prize, winnerCount, duration, description,
            channelId: defaultChannel, roleId: null, expiresAt: Date.now() + DRAFT_TTL_MS
        });
        return i.reply({ ...this.buildDraftView(draftId), flags: EPHEMERAL });
    }

    buildDraftView(draftId) {
        const d = this.drafts.get(draftId);
        const channelSelect = new ChannelSelectMenuBuilder()
            .setCustomId(`gw:d:channel:${draftId}`)
            .setPlaceholder("Çekilişin yapılacağı kanalı seç")
            .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setMinValues(1).setMaxValues(1);
        if (d.channelId) channelSelect.setDefaultChannels(d.channelId);

        const roleSelect = new RoleSelectMenuBuilder()
            .setCustomId(`gw:d:role:${draftId}`)
            .setPlaceholder("Katılım için gerekli rol (isteğe bağlı)")
            .setMinValues(0).setMaxValues(1);
        if (d.roleId) roleSelect.setDefaultRoles(d.roleId);

        const content = [
            "**Çekiliş Önizlemesi**",
            `Ödül: **${d.prize}**`,
            `Kazanan sayısı: **${d.winnerCount}**`,
            `Süre: **${formatDuration(d.duration)}**`,
            `Kanal: ${d.channelId ? `<#${d.channelId}>` : "Seçilmedi"}`,
            `Gerekli rol: ${d.roleId ? `<@&${d.roleId}>` : "Yok"}`,
            "",
            "Kanalı ve isteğe bağlı rolü seçtikten sonra **Başlat** butonuna bas."
        ].join("\n");

        return {
            content,
            allowedMentions: NO_MENTIONS,
            components: [
                new ActionRowBuilder().addComponents(channelSelect),
                new ActionRowBuilder().addComponents(roleSelect),
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`gw:d:start:${draftId}`).setLabel("Başlat").setStyle(ButtonStyle.Success).setDisabled(!d.channelId),
                    new ButtonBuilder().setCustomId(`gw:d:discard:${draftId}`).setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
                )
            ]
        };
    }

    async onDraft(i, action, draftId) {
        const d = this.drafts.get(draftId);
        if (!d) return i.update({ content: "Bu taslağın süresi doldu. Paneli kullanarak yeniden oluşturabilirsin.", components: [] });
        if (d.ownerId !== i.user.id) return i.reply({ content: "Bu taslak sana ait değil.", flags: EPHEMERAL });

        if (action === "channel") { d.channelId = i.values[0] || null; return i.update(this.buildDraftView(draftId)); }
        if (action === "role") { d.roleId = i.values[0] || null; return i.update(this.buildDraftView(draftId)); }
        if (action === "discard") { this.drafts.delete(draftId); return i.update({ content: "Çekiliş oluşturma iptal edildi.", components: [] }); }

        if (action === "start") {
            const channel = d.channelId && (i.guild.channels.cache.get(d.channelId) || await i.guild.channels.fetch(d.channelId).catch(() => null));
            if (!channel) return i.update({ ...this.buildDraftView(draftId), content: "Seçilen kanal bulunamadı, lütfen başka bir kanal seç." });
            if (d.roleId && !i.guild.roles.cache.has(d.roleId)) d.roleId = null;

            this.drafts.delete(draftId);
            await i.update({ content: "Çekiliş başlatılıyor...", components: [] });
            try {
                const doc = await this.create({
                    channel, hostId: i.user.id, prize: d.prize, description: d.description,
                    winnerCount: d.winnerCount, duration: d.duration, requiredRoleId: d.roleId
                });
                const link = `https://discord.com/channels/${doc.guildId}/${doc.channelId}/${doc.messageId}`;
                return i.editReply({ content: `Çekiliş ${channel} kanalında başlatıldı. Bitiş: ${ts(doc.endAt, "R")}\n${link}`, allowedMentions: NO_MENTIONS });
            } catch (err) {
                const reason = err instanceof UserError ? err.message : "Çekiliş başlatılırken beklenmeyen bir hata oluştu.";
                if (!(err instanceof UserError)) console.error("[Çekiliş] Oluşturma hatası:", err?.message || err);
                return i.editReply({ content: reason, allowedMentions: NO_MENTIONS });
            }
        }
    }

    async onList(i) {
        await i.deferReply({ flags: EPHEMERAL });
        const projection = { participants: 0 };
        const [active, ended] = await Promise.all([
            Giveaways.find({ guildId: i.guild.id, ended: false }, projection).sort({ endAt: 1 }).limit(15).lean(),
            Giveaways.find({ guildId: i.guild.id, ended: true }, projection).sort({ endedAt: -1 }).limit(10).lean()
        ]);
        const link = (d) => `https://discord.com/channels/${d.guildId}/${d.channelId}/${d.messageId}`;
        const lines = ["**Aktif Çekilişler**"];
        lines.push(active.length
            ? active.map((d, n) => `\`${n + 1}.\` [${d.prize}](${link(d)}) - ${d.participantCount} katılımcı - bitiş ${ts(d.endAt, "R")}`).join("\n")
            : "Şu anda aktif çekiliş yok.");
        lines.push("", "**Son Biten Çekilişler**");
        lines.push(ended.length
            ? ended.map((d, n) => {
                const result = d.cancelled ? "iptal edildi" : ((d.winnerIds || []).map((id) => `<@${id}>`).join(", ") || "kazanan yok");
                return `\`${n + 1}.\` [${d.prize}](${link(d)}) - ${result} - ${ts(d.endedAt || d.endAt, "R")}`;
            }).join("\n")
            : "Henüz biten çekiliş yok.");
        return i.editReply({ content: lines.join("\n").slice(0, 2000), allowedMentions: NO_MENTIONS });
    }

    async onPickActive(i, action) {
        const list = await Giveaways.find({ guildId: i.guild.id, ended: false }, { participants: 0 }).sort({ endAt: 1 }).limit(25).lean();
        if (!list.length) return i.reply({ content: "Şu anda aktif çekiliş yok.", flags: EPHEMERAL });
        const menu = new StringSelectMenuBuilder()
            .setCustomId(`gw:s:${action}`)
            .setPlaceholder(action === "end" ? "Erken bitirilecek çekilişi seç" : "İptal edilecek çekilişi seç")
            .addOptions(list.map((d) => ({
                label: d.prize.slice(0, 100),
                description: `${d.participantCount} katılımcı - ${formatDuration(Math.max(0, d.endAt - Date.now()))} kaldı`.slice(0, 100),
                value: d.messageId
            })));
        return i.reply({ content: action === "end" ? "Hangi çekiliş şimdi bitirilsin?" : "Hangi çekiliş iptal edilsin?", components: [new ActionRowBuilder().addComponents(menu)], flags: EPHEMERAL });
    }

    async onPickEnded(i) {
        const list = await Giveaways.find({ guildId: i.guild.id, ended: true, cancelled: false }, { participants: 0 }).sort({ endedAt: -1 }).limit(25).lean();
        if (!list.length) return i.reply({ content: "Yeniden çekim yapılabilecek biten bir çekiliş yok.", flags: EPHEMERAL });
        const menu = new StringSelectMenuBuilder()
            .setCustomId("gw:s:reroll")
            .setPlaceholder("Yeniden çekim yapılacak çekilişi seç")
            .addOptions(list.map((d) => ({
                label: d.prize.slice(0, 100),
                description: `${d.participantCount} katılımcı - ${(d.winnerIds || []).length} kazanan`.slice(0, 100),
                value: d.messageId
            })));
        return i.reply({ content: "Hangi çekiliş için yeniden çekim yapılsın?", components: [new ActionRowBuilder().addComponents(menu)], flags: EPHEMERAL });
    }

    async onSelect(i, action) {
        const messageId = i.values[0];
        const doc = await Giveaways.findOne({ messageId, guildId: i.guild.id }, { participants: 0 }).lean();
        if (!doc) return i.update({ content: "Çekiliş bulunamadı.", components: [] });

        if (action === "end") {
            if (doc.ended) return i.update({ content: "Bu çekiliş zaten sona ermiş.", components: [] });
            await i.update({ content: `**${doc.prize}** çekilişi bitiriliyor...`, components: [] });
            const ended = await this.end(doc._id);
            if (!ended) return i.editReply({ content: "Bu çekiliş zaten bitirilmiş." });
            const result = ended.winnerIds.length ? `Kazanan${ended.winnerIds.length > 1 ? "lar" : ""}: ${ended.winnerIds.map((id) => `<@${id}>`).join(", ")}` : "Yeterli katılım olmadığı için kazanan belirlenemedi.";
            return i.editReply({ content: `**${doc.prize}** çekilişi bitirildi. ${result}`, allowedMentions: NO_MENTIONS });
        }

        if (action === "cancel") {
            if (doc.ended) return i.update({ content: "Bu çekiliş zaten sona ermiş.", components: [] });
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`gw:c:cancel:${messageId}`).setLabel("Evet, İptal Et").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId("gw:abort").setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
            );
            return i.update({ content: `**${doc.prize}** çekilişi iptal edilecek ve kazanan belirlenmeyecek. Emin misin?`, components: [row] });
        }

        if (action === "reroll") {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`gw:r:one:${messageId}`).setLabel("1 Yeni Kazanan Çek").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`gw:r:all:${messageId}`).setLabel("Tüm Kazananları Yeniden Çek").setStyle(ButtonStyle.Secondary)
            );
            const current = (doc.winnerIds || []).map((id) => `<@${id}>`).join(", ") || "yok";
            return i.update({ content: `**${doc.prize}**\nMevcut kazananlar: ${current}\n\nYeniden çekim türünü seç. Önceki kazananlar yeni çekime dahil edilmez.`, components: [row], allowedMentions: NO_MENTIONS });
        }
    }

    async onCancelConfirm(i, messageId) {
        await i.update({ content: "Çekiliş iptal ediliyor...", components: [] });
        const doc = await this.cancel(messageId);
        return i.editReply({ content: `**${doc.prize}** çekilişi iptal edildi.` });
    }

    async onReroll(i, mode, messageId) {
        await i.update({ content: "Yeniden çekim yapılıyor...", components: [] });
        const winners = await this.reroll(messageId, mode === "one" ? "one" : "all");
        return i.editReply({ content: `Yeniden çekim tamamlandı. Yeni kazanan${winners.length > 1 ? "lar" : ""}: ${winners.map((id) => `<@${id}>`).join(", ")}`, allowedMentions: NO_MENTIONS });
    }

    async replyError(i, err) {
        const isUser = err instanceof UserError;
        if (!isUser && ![10062, 40060].includes(err?.code)) console.error("[Çekiliş] Etkileşim hatası:", err?.message || err);
        if (!i.isRepliable()) return;
        const content = isUser ? err.message : "İşlem sırasında beklenmeyen bir hata oluştu, lütfen tekrar dene.";
        if (i.deferred || i.replied) await i.editReply({ content, components: [] }).catch(() => { });
        else await i.reply({ content, flags: EPHEMERAL }).catch(() => { });
    }
}

module.exports = { ButtonGiveawaySystem, parseDuration, formatDuration };

const {
    MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorSpacingSize, MediaGalleryBuilder, MediaGalleryItemBuilder,
    ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, escapeMarkdown
} = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const Shops = require('../../../../Global/Databases/Schemas/Others/Economy.Shop.Items');
const { renderShipCard, THEMES } = require('../../../../Global/Plugins/Ship/ShipCard');

const CHANNEL_KEYWORD = "ship";             // Komut yalnızca adında bu kelime geçen kanallarda çalışır
const BLOCKED_TARGETS = ["485837416670953484"]; // Bu kullanıcılarla ship yapılamaz
const COOLDOWN_MS = 5000;
const SESSION_MS = 5 * 60 * 1000;           // Butonların aktif kalma süresi
const PROPOSAL_MS = 60 * 1000;              // Evlenme teklifinin geçerlilik süresi
const MARRY_MIN_PERCENT = 70;
const NO_MENTIONS = { parse: [], repliedUser: false };

const cooldown = new Set();
const marriageLocks = new Set();            // Aynı anda iki teklifin kabul edilmesini engeller
let ringNameCache = { names: [], at: 0 };

function createContent(num) {
    if (num < 10) return 'Bizden olmaz...';
    if (num < 20) return 'Çok farklıyız...';
    if (num < 30) return 'Eksik bir şeyler var...';
    if (num < 40) return 'Sıradan biri gibi...';
    if (num < 50) return 'Aslında hoş biri...';
    if (num < 60) return 'Fena değil...';
    if (num < 70) return 'Bir kahveye ne dersin?';
    if (num < 80) return 'Çiğköfte & milkshake yapalım mı?';
    if (num < 90) return 'Beraber film izleyelim mi?';
    return 'Mükemmel uyum!';
}

function makeShipName(first, second) {
    const clean = (text) => String(text || '').replace(/[^A-Za-zĞÜŞİÖÇğüşıöç0-9]/g, '');
    const a = clean(first);
    const b = clean(second);
    const cutA = a.slice(0, Math.max(2, Math.ceil(a.length / 2)));
    const cutB = b.slice(Math.max(0, Math.floor(b.length / 2)));
    return (cutA + cutB) || `${a.slice(0, 3)}${b.slice(0, 3)}` || 'Aşk';
}

/** Yüksek oranlara ağırlıklı uyum yüzdesi (önceki sürümle aynı dağılım). */
function rollPercent() {
    const rand = Math.random();
    if (rand < 0.15) return Math.floor(Math.random() * 21) + 40;
    if (rand < 0.35) return Math.floor(Math.random() * 21) + 60;
    if (rand < 0.60) return Math.floor(Math.random() * 16) + 80;
    if (rand < 0.85) return Math.floor(Math.random() * 5) + 95;
    return 100;
}

async function getRingNames() {
    if (Date.now() - ringNameCache.at < 60000) return ringNameCache.names;
    const rings = await Shops.find({ type: "ring" }, { name: 1 }).lean();
    ringNameCache = { names: rings.map(r => String(r.name).toLowerCase()), at: Date.now() };
    return ringNameCache.names;
}

const itemName = (item) => (item && typeof item === 'object') ? String(item.Name || item.name || '') : '';

/** Envanterdeki ilk yüzüğün adını döner (yoksa null). */
async function findRing(userId) {
    const [names, user] = await Promise.all([getRingNames(), Users.findOne({ _id: userId }, { Inventory: 1 }).lean()]);
    const inv = user?.Inventory;
    if (!inv || !names.length) return null;
    const list = Array.isArray(inv) ? inv : Object.values(inv);
    const ring = list.find(item => names.includes(itemName(item).toLowerCase()));
    return ring ? itemName(ring) : null;
}

/**
 * Envanterden YALNIZCA BİR yüzük düşer (aynı isimli diğer yüzükler korunur).
 * İyimser eşzamanlılık: envanter okunduğu andan beri değiştiyse yeniden denenir.
 */
async function consumeRing(userId) {
    const names = await getRingNames();
    for (let attempt = 0; attempt < 3; attempt++) {
        const user = await Users.findOne({ _id: userId }, { Inventory: 1 }).lean();
        const inv = user?.Inventory;
        if (!inv) return null;
        if (Array.isArray(inv)) {
            const index = inv.findIndex(item => names.includes(itemName(item).toLowerCase()));
            if (index === -1) return null;
            const next = inv.slice(0, index).concat(inv.slice(index + 1));
            const res = await Users.updateOne({ _id: userId, Inventory: inv }, { $set: { Inventory: next } });
            if (res.modifiedCount) return itemName(inv[index]);
        } else {
            const key = Object.keys(inv).find(k => names.includes(itemName(inv[k]).toLowerCase()));
            if (!key) return null;
            const path = `Inventory.${key}`;
            const res = await Users.updateOne({ _id: userId, [path]: { $exists: true } }, { $unset: { [path]: "" } });
            if (res.modifiedCount) return itemName(inv[key]);
        }
    }
    return null;
}

const findMarriage = (userId, guildId) => Marriage.findOne({ $or: [{ userID: userId }, { partnerID: userId }], guildID: guildId }).lean();

function pickRandomPartner(message) {
    const roller = global.roller || {};
    const kayitsiz = roller.kayıtsızRolleri || [];
    const erkek = roller.erkekRolleri || [];
    const kadin = roller.kadınRolleri || [];
    const hasAny = (member, list) => list.some(id => member.roles.cache.has(id));

    const base = message.guild.members.cache.filter(m => m.id !== message.author.id && !m.user.bot && !BLOCKED_TARGETS.includes(m.id) && !hasAny(m, kayitsiz));
    let pool = base;
    if (hasAny(message.member, erkek)) pool = base.filter(m => hasAny(m, kadin));
    else if (hasAny(message.member, kadin)) pool = base.filter(m => hasAny(m, erkek));
    return (pool.size ? pool : base).random() || null;
}

module.exports = {
    Isim: "ship",
    Komut: ["ship", "love", "sanal8"],
    Kullanim: "ship <@arven/ID>",
    Aciklama: "İki üyenin aşk uyumunu polaroid tarzı bir kartla gösterir.",
    Kategori: "eco",
    Extend: true,

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        const tempReply = (content, ms = 6000) => message.reply({ content, allowedMentions: NO_MENTIONS })
            .then(x => setTimeout(() => x.delete().catch(() => { }), ms)).catch(() => { });

        if (!message.channel.name || !message.channel.name.includes(CHANNEL_KEYWORD)) {
            const channels = message.guild.channels.cache.filter(x => x.isTextBased() && x.name.includes(CHANNEL_KEYWORD)).map(x => x.toString());
            return tempReply(channels.length ? `Bu komutu sadece ${channels.slice(0, 5).join(", ")} kanallarında kullanabilirsin.` : "Bu komut için adında \"ship\" geçen bir kanal bulunmuyor.");
        }
        if (cooldown.has(message.author.id)) return tempReply(`Bu komutu **${COOLDOWN_MS / 1000}** saniyede bir kullanabilirsin.`);
        cooldown.add(message.author.id);
        setTimeout(() => cooldown.delete(message.author.id), COOLDOWN_MS);

        // Hedef: etiket > ID > yanıtlanan mesajın sahibi > rastgele
        let target = message.mentions.members.first() || (args[0] && message.guild.members.cache.get(args[0])) || null;
        if (!target && message.reference?.messageId) {
            const ref = await message.fetchReference().catch(() => null);
            if (ref?.member && ref.author.id !== message.author.id) target = ref.member;
        }
        if (target?.user.bot) return tempReply("Botlarla ship yapamazsın.");
        if (target && BLOCKED_TARGETS.includes(target.id)) return tempReply("Bu kullanıcıyla ship yapılamaz.");
        if (!target || target.id === message.author.id) target = pickRandomPartner(message);
        if (!target) return tempReply("Eşleşecek kimse bulunamadı.");

        target._views?.().catch(() => { });

        const authorId = message.author.id;
        const targetId = target.id;
        const state = {
            left: message.member,
            right: target,
            percent: rollPercent(),
            themeIndex: Math.floor(Math.random() * THEMES.length),
            rerolled: false,
            proposed: false,
            married: false,
            buffer: null,
        };

        const [authorMarriage, targetMarriage] = await Promise.all([findMarriage(authorId, message.guild.id), findMarriage(targetId, message.guild.id)]);
        const bothSingle = !authorMarriage && !targetMarriage;

        const draw = async () => {
            state.buffer = await renderShipCard({
                percent: state.percent,
                themeIndex: state.themeIndex,
                left: { name: state.left.displayName, avatarURL: state.left.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }) },
                right: { name: state.right.displayName, avatarURL: state.right.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }) },
                shipName: makeShipName(state.left.displayName, state.right.displayName),
                comment: createContent(state.percent),
            });
        };

        const buildPayload = (disabled = false) => {
            const canMarry = bothSingle && !state.proposed && !state.married && state.percent >= MARRY_MIN_PERCENT;
            const a = escapeMarkdown(state.left.displayName);
            const b = escapeMarkdown(state.right.displayName);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `### Aşk Uyumu\n**${a}** & **${b}** — \`#${makeShipName(state.left.displayName, state.right.displayName)}\`\n**%${state.percent}** · ${createContent(state.percent)}`
                ))
                .addSeparatorComponents(s => s.setSpacing(SeparatorSpacingSize.Small))
                .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://ship.png')))
                .addSeparatorComponents(s => s.setSpacing(SeparatorSpacingSize.Small))
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('ship:reroll').setLabel(state.rerolled ? 'Hak Kullanıldı' : 'Yeniden Dene').setStyle(ButtonStyle.Primary).setDisabled(disabled || state.rerolled),
                        new ButtonBuilder().setCustomId('ship:swap').setLabel('Yer Değiştir').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
                        new ButtonBuilder().setCustomId('ship:theme').setLabel(`Tema: ${THEMES[state.themeIndex].name}`).setStyle(ButtonStyle.Secondary).setDisabled(disabled)
                    ),
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('ship:marry').setLabel(state.married ? 'Evlendiler' : 'Evlenme Teklif Et').setStyle(ButtonStyle.Success).setDisabled(disabled || !canMarry),
                        new ButtonBuilder().setCustomId('ship:delete').setLabel('Sil').setStyle(ButtonStyle.Danger).setDisabled(disabled)
                    )
                );
            return { components: [container], files: [new AttachmentBuilder(state.buffer, { name: 'ship.png' })], allowedMentions: NO_MENTIONS };
        };

        let sent;
        try {
            await draw();
            sent = await message.reply({ ...buildPayload(), flags: MessageFlags.IsComponentsV2 });
        } catch (err) {
            console.error('[SHIP] Kart oluşturulamadı:', err?.message || err);
            return tempReply("Ship kartı oluşturulurken bir hata oluştu, lütfen tekrar dene.");
        }

        let busy = false;
        const collector = sent.createMessageComponentCollector({ time: SESSION_MS });

        collector.on('collect', async (i) => {
            try {
                const isAuthor = i.user.id === authorId;
                if (i.customId === 'ship:delete') {
                    if (!isAuthor && i.user.id !== targetId) return i.reply({ content: "Bu kartı yalnızca eşleşen kişiler silebilir.", flags: MessageFlags.Ephemeral });
                    collector.stop('deleted');
                    return sent.delete().catch(() => { });
                }
                if (!isAuthor) return i.reply({ content: "Bu butonları yalnızca komutu kullanan kişi kullanabilir.", flags: MessageFlags.Ephemeral });

                if (i.customId === 'ship:marry') return propose(i);

                // Görsel güncellemeleri sıraya alınmaz: güncelleme sürerken gelen tıklama yok sayılır
                if (busy) return i.deferUpdate().catch(() => { });
                busy = true;
                try {
                    await i.deferUpdate();
                    if (i.customId === 'ship:reroll' && !state.rerolled) {
                        state.percent = rollPercent();
                        state.rerolled = true;
                    } else if (i.customId === 'ship:swap') {
                        [state.left, state.right] = [state.right, state.left];
                    } else if (i.customId === 'ship:theme') {
                        state.themeIndex = (state.themeIndex + 1) % THEMES.length;
                    }
                    await draw();
                    await i.editReply({ ...buildPayload(), attachments: [] });
                } finally {
                    busy = false;
                }
            } catch (err) {
                if (![10008, 10062, 40060].includes(err?.code)) console.error('[SHIP] Buton hatası:', err?.message || err);
            }
        });

        collector.on('end', (_, reason) => {
            if (reason === 'deleted' || !state.buffer) return;
            sent.edit({ ...buildPayload(true), attachments: [] }).catch(() => { });
        });

        async function propose(i) {
            if (state.proposed || state.married) return i.reply({ content: "Bu kart için zaten bir evlenme teklifi yapıldı.", flags: MessageFlags.Ephemeral });
            await i.deferReply({ flags: MessageFlags.Ephemeral });

            const member = message.guild.members.cache.get(targetId) || await message.guild.members.fetch(targetId).catch(() => null);
            if (!member) return i.editReply("Teklif edeceğin kişi artık sunucuda değil.");
            const [m1, m2, ring] = await Promise.all([findMarriage(authorId, message.guild.id), findMarriage(targetId, message.guild.id), findRing(authorId)]);
            if (m1 || m2) return i.editReply(m1 ? "Zaten evlisin." : `${escapeMarkdown(member.displayName)} zaten evli.`);
            if (!ring) return i.editReply("Evlenme teklif etmek için envanterinde bir **yüzük** olmalı. `.mağaza` komutundan satın alabilirsin.");

            state.proposed = true;
            sent.edit({ ...buildPayload(), attachments: [] }).catch(() => { });

            const row = (disabled) => new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ship:accept').setLabel('Kabul Et').setStyle(ButtonStyle.Success).setDisabled(disabled),
                new ButtonBuilder().setCustomId('ship:decline').setLabel('Reddet').setStyle(ButtonStyle.Danger).setDisabled(disabled)
            );
            const proposal = await sent.reply({
                content: `${member}, **${escapeMarkdown(message.member.displayName)}** sana **${escapeMarkdown(ring)}** ile evlenme teklif ediyor. Kabul ediyor musun?`,
                components: [row(false)],
                allowedMentions: { users: [targetId], repliedUser: false }
            }).catch(() => null);
            if (!proposal) {
                state.proposed = false;
                return i.editReply("Teklif mesajı gönderilemedi.");
            }
            await i.editReply("Teklifin gönderildi. Karşı tarafın cevabı bekleniyor.");

            const pc = proposal.createMessageComponentCollector({ time: PROPOSAL_MS });
            pc.on('collect', async (btn) => {
                try {
                    if (btn.user.id !== targetId) return btn.reply({ content: "Bu teklife yalnızca teklif edilen kişi cevap verebilir.", flags: MessageFlags.Ephemeral });
                    if (btn.customId === 'ship:decline') {
                        pc.stop('answered');
                        return btn.update({ content: `**${escapeMarkdown(member.displayName)}**, **${escapeMarkdown(message.member.displayName)}** kullanıcısının evlenme teklifini reddetti.`, components: [], allowedMentions: NO_MENTIONS });
                    }
                    if (marriageLocks.has(authorId) || marriageLocks.has(targetId)) {
                        return btn.reply({ content: "Şu anda başka bir evlilik işlemi sürüyor, birkaç saniye sonra tekrar dene.", flags: MessageFlags.Ephemeral });
                    }
                    pc.stop('answered');
                    marriageLocks.add(authorId);
                    marriageLocks.add(targetId);
                    try {
                        await btn.deferUpdate();
                        const [c1, c2] = await Promise.all([findMarriage(authorId, message.guild.id), findMarriage(targetId, message.guild.id)]);
                        if (c1 || c2) return btn.editReply({ content: "Taraflardan biri bu sırada başka biriyle evlendi, teklif geçersiz.", components: [] });
                        const usedRing = await consumeRing(authorId);
                        if (!usedRing) return btn.editReply({ content: `**${escapeMarkdown(message.member.displayName)}** kullanıcısının envanterinde artık yüzük yok, teklif geçersiz.`, components: [], allowedMentions: NO_MENTIONS });
                        await Marriage.create({
                            userID: authorId, partnerID: targetId, guildID: message.guild.id,
                            ringUsed: true, ringItemName: usedRing, marriedAt: Date.now(), lastInteraction: Date.now()
                        });
                        state.married = true;
                        sent.edit({ ...buildPayload(), attachments: [] }).catch(() => { });
                        return btn.editReply({ content: `Tebrikler! **${escapeMarkdown(message.member.displayName)}** ve **${escapeMarkdown(member.displayName)}** evlendi.`, components: [], allowedMentions: NO_MENTIONS });
                    } finally {
                        marriageLocks.delete(authorId);
                        marriageLocks.delete(targetId);
                    }
                } catch (err) {
                    if (![10008, 10062, 40060].includes(err?.code)) console.error('[SHIP] Teklif hatası:', err?.message || err);
                }
            });
            pc.on('end', (_, reason) => {
                if (reason === 'answered') return;
                proposal.edit({ content: `Evlenme teklifi cevaplanmadığı için zaman aşımına uğradı.`, components: [], allowedMentions: NO_MENTIONS }).catch(() => { });
            });
        }
    }
};

const {
    ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder,
    SeparatorBuilder, SeparatorSpacingSize, MessageFlags
} = require("discord.js");

const GUILDS_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings');
const emojiler = require('../Settings/_emojis.json');

// Kadın Sohbet Yönetim Sistemi — sabit rol ID'leri
const KADIN_ROLU = "1435639742866657382";
const ERKEK_ROLU = "1499074391265509406";

const SAAT_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function saatGecerliMi(deger) {
    return typeof deger === "string" && SAAT_REGEX.test(deger.trim());
}

function turkiyeSaati() {
    const simdi = new Date();
    const parcalar = new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).formatToParts(simdi);
    const saat = parcalar.find(p => p.type === "hour").value;
    const dakika = parcalar.find(p => p.type === "minute").value;
    return `${saat}:${dakika}`;
}

function turkiyeTarihi() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

async function getSets(guildID) {
    const doc = await GUILDS_SETTINGS.findOne({ guildID });
    return doc ? (doc.Ayarlar || {}) : {};
}

async function saveSets(guildID, patch) {
    const set = {};
    for (const [key, value] of Object.entries(patch)) set[`Ayarlar.${key}`] = value;
    await GUILDS_SETTINGS.findOneAndUpdate({ guildID }, { $set: set }, { upsert: true });
}

function buildDuyuru({ guild, acilis }) {
    const kadinEmoji = guild.emojiGöster(emojiler.kadınTepkiID) || "💗";
    const saatEmoji = guild.emojiGöster(emojiler.saat) || "🕐";
    const durumEmoji = acilis ? (guild.emojiGöster(emojiler.Onay) || "✅") : (guild.emojiGöster(emojiler.Iptal) || "🔒");

    const baslik = acilis ? "Kadın Sohbet Kanalı Açıldı" : "Kadın Sohbet Kanalı Kapatıldı";
    const aciklama = acilis
        ? `${kadinEmoji} <@&${KADIN_ROLU}> Kadın sohbet kanalı şu an aktif, sohbet edebilirsiniz!`
        : `${durumEmoji} Kadın sohbet kanalı şu an için kapatıldı, bir sonraki açılışı bekleyin.`;

    const section = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## ${durumEmoji} ${baslik}\n\n${aciklama}\n\n${saatEmoji} ${turkiyeSaati()} \`(TR)\``)
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder({
                media: { url: guild.iconURL({ dynamic: true, size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png" }
            })
        );

    const container = new ContainerBuilder().addSectionComponents(section);
    return { content: null, components: [container], flags: MessageFlags.IsComponentsV2 };
}

/**
 * Kadın sohbet kanalını açar/kapatır. Manuel panel ve otomatik zamanlayıcı tarafından ortak kullanılır.
 * @param {import('discord.js').Guild} guild
 * @param {Object} _set - güncel Ayarlar
 * @param {boolean} acilis
 * @param {Object} opts - { duyuruGonder }
 */
async function setKadinSohbetDurumu(guild, _set, acilis, opts = {}) {
    const { duyuruGonder = true } = opts;
    if (!_set.kadinSohbetKanali) return { ok: false, error: "kanal-yok" };

    const kanal = guild.channels.cache.get(_set.kadinSohbetKanali);
    if (!kanal) return { ok: false, error: "kanal-bulunamadi" };

    await kanal.permissionOverwrites.edit(KADIN_ROLU, { SendMessages: acilis }).catch(() => {});

    await saveSets(guild.id, { kadinSohbetAcik: acilis });

    if (duyuruGonder) {
        await kanal.send(buildDuyuru({ guild, acilis })).catch(() => {});
    }

    return { ok: true, kanal };
}

module.exports = {
    KADIN_ROLU,
    ERKEK_ROLU,
    saatGecerliMi,
    turkiyeSaati,
    turkiyeTarihi,
    getSets,
    saveSets,
    buildDuyuru,
    setKadinSohbetDurumu
};

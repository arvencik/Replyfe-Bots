const { PermissionFlagsBits, ChannelType } = require("discord.js");

const DURATION_MS = 60 * 1000;   // Toplam troll süresi
const MOVE_INTERVAL_MS = 1000;   // Kanallar arası bekleme (rate limit güvenliği)
const NO_MENTIONS = { parse: [], repliedUser: false };

// Aynı üyeye aynı anda birden fazla troll başlatılmasını engeller: memberId -> { stop }
const active = new Map();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = {
    Isim: "troll",
    Komut: ["troll"],
    Kullanim: "troll <@arven/ID> | troll dur <@arven/ID>",
    Aciklama: "Sesteki bir üyeyi 1 dakika boyunca ses kanalları arasında gezdirir.",
    Kategori: "kurucu",
    Extend: true,

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        // camera.js ile aynı yetki: yalnızca Yönetici izni olanlar
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: "Bu komutu sadece Sunucu Sahipleri kullanabilir!", allowedMentions: NO_MENTIONS })
                .then((x) => setTimeout(() => x.delete().catch(() => { }), 3000))
                .catch(() => { });
        }

        const stopMode = ["dur", "durdur", "stop"].includes(String(args[0] || "").toLowerCase());
        const lookup = stopMode ? args[1] : args[0];
        const member = message.mentions.members.first() || (lookup && message.guild.members.cache.get(lookup)) ||
            (lookup && /^\d{17,20}$/.test(lookup) ? await message.guild.members.fetch(lookup).catch(() => null) : null);

        if (!member) return message.reply({ content: "Bir kullanıcı belirtmelisin. Kullanım: `.troll @arven` veya `.troll dur @arven`", allowedMentions: NO_MENTIONS }).catch(() => { });

        if (stopMode) {
            const session = active.get(member.id);
            if (!session) return message.reply({ content: `${member} için aktif bir troll yok.`, allowedMentions: NO_MENTIONS }).catch(() => { });
            session.stop();
            return message.reply({ content: `${member} kullanıcısının trollü durduruldu.`, allowedMentions: NO_MENTIONS }).catch(() => { });
        }

        if (member.user.bot) return message.reply({ content: "Botlar trollenemez.", allowedMentions: NO_MENTIONS }).catch(() => { });
        if (active.has(member.id)) return message.reply({ content: `${member} zaten trolleniyor. Durdurmak için: \`.troll dur @arven\``, allowedMentions: NO_MENTIONS }).catch(() => { });
        if (!member.voice.channelId) return message.reply({ content: `${member} şu anda bir ses kanalında değil.`, allowedMentions: NO_MENTIONS }).catch(() => { });

        const me = message.guild.members.me;
        if (!me.permissions.has(PermissionFlagsBits.MoveMembers)) {
            return message.reply({ content: "Üyeleri taşımak için **Üyeleri Taşı** yetkim yok.", allowedMentions: NO_MENTIONS }).catch(() => { });
        }

        // Yalnızca botun görebildiği, bağlanabildiği ve üye taşıyabildiği kanallar
        const channels = [...message.guild.channels.cache.filter((ch) =>
            (ch.type === ChannelType.GuildVoice || ch.type === ChannelType.GuildStageVoice) &&
            ch.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.MoveMembers])
        ).values()];
        if (channels.length < 2) return message.reply({ content: "Trollemek için erişebildiğim en az 2 ses kanalı olmalı.", allowedMentions: NO_MENTIONS }).catch(() => { });

        const originalChannelId = member.voice.channelId;
        let stopped = false;
        active.set(member.id, { stop: () => { stopped = true; } });

        await message.reply({ content: `${member} kullanıcısını 1 dakika boyunca ses kanalları arasında gezdiriyorum. Durdurmak için: \`.troll dur @arven\``, allowedMentions: NO_MENTIONS }).catch(() => { });

        // Komutu bekletmeden arka planda çalışır
        (async () => {
            const endAt = Date.now() + DURATION_MS;
            let index = 0;
            let moves = 0;
            try {
                while (!stopped && Date.now() < endAt) {
                    // Üye sesten çıktıysa veya sunucudan ayrıldıysa dur (boş döngüde API'ye yüklenme olmaz)
                    const current = message.guild.members.cache.get(member.id);
                    if (!current || !current.voice.channelId) break;

                    const channel = channels[index++ % channels.length];
                    if (channel.id !== current.voice.channelId) {
                        const ok = await current.voice.setChannel(channel.id, "Troll komutu").then(() => true).catch(() => false);
                        if (ok) moves++;
                    }
                    await sleep(MOVE_INTERVAL_MS);
                }

                // Hâlâ sesteyse ilk bulunduğu kanala geri taşı
                const current = message.guild.members.cache.get(member.id);
                if (current?.voice.channelId && current.voice.channelId !== originalChannelId && message.guild.channels.cache.has(originalChannelId)) {
                    await current.voice.setChannel(originalChannelId, "Troll komutu sona erdi").catch(() => { });
                }
            } catch (err) {
                console.error("[TROLL] İşlem hatası:", err?.message || err);
            } finally {
                active.delete(member.id);
                message.channel.send({ content: `${member} kullanıcısının trollü sona erdi (${moves} kez taşındı).`, allowedMentions: NO_MENTIONS }).catch(() => { });
            }
        })();
    }
};

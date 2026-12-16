const { Client, Message, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const Friendship = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Friendships');
const { generateWrapped } = require('../../../../Global/Functions/WrappedCard');
const { genEmbed } = require('../../../../Global/Init/Embed');

module.exports = {
    Isim: "wrapped",
    Komut: ["wrapped", "rapor"],
    Kullanim: "wrapped [@arven]",
    Aciklama: "Geçen ayın Arven Wrapped raporunu gösterir (Spotify, ses, arkadaşlar, kişilik).",
    Kategori: "diğer",
    Extend: true,

    onLoad: function (client) {
        // Otomatik DM gönderme kaldırıldı
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const guild = message.guild;
        const target = message.mentions.members.first()
            || (args[0] ? await guild.members.fetch(args[0]).catch(() => null) : null)
            || message.member;

        if (!target || target.user.bot) {
            return message.reply({ content: `${cevaplar.prefix} Geçerli bir üye belirt.` })
                .then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
        }

        // Başka birinin raporuna bakmak için yetkili gerekir
        if (target.id !== message.author.id) {
            const enAltYetkiliRolü = guild.roles.cache.get(roller.başlangıçYetki);
            const isStaff = enAltYetkiliRolü && message.member.roles.highest.position >= enAltYetkiliRolü.position;
            if (!isStaff) {
                return message.reply({ content: `${cevaplar.prefix} Yalnızca kendi raporunu görebilirsin.` })
                    .then(x => setTimeout(() => x.delete().catch(() => { }), 5000));
            }
        }

        const loadMsg = await message.reply({ content: `${guild.emojiGöster(emojiler.loading)} **${target.displayName}** için rapor hazırlanıyor...`, allowedMentions: { parse: [] } });

        try {
            const slides = await buildSlides(client, target, guild);

            loadMsg.delete().catch(() => { });
            await sendPaginatedSlides(message, target, slides, guild);
        } catch (err) {
            console.error('[Wrapped]', err);
            loadMsg.edit({ content: `${cevaplar.prefix} Rapor oluşturulurken bir hata oluştu.` }).catch(() => { });
        }
    }
};

async function buildSlides(client, member, guild) {
    const [userData, statsData, friendData] = await Promise.all([
        Users.findById(member.id).lean(),
        Stats.findOne({ guildID: guild.id, userID: member.id }).lean(),
        Friendship.findOne({ guildID: guild.id, userID: member.id }).lean()
    ]);

    const coin = userData?.Coin || 0;

    return generateWrapped({
        member,
        guild,
        userData: userData || {},
        statsData: statsData || {},
        friendData: friendData || null,
        coin
    });
}

async function sendPaginatedSlides(message, target, slides, guild) {
    const totalSlides = slides.length;
    let page = 0;

    const emojiResolvable = (key, fallback) => {
        const e = guild.emojiGöster(key);
        return e ? { id: e.id, name: e.name, animated: e.animated } : fallback;
    };

    const buildRow = (p) => {
        return new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('wrapped_prev')
                .setEmoji(emojiResolvable(emojiler.geri, '⬅️'))
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(p === 0),
            new ButtonBuilder()
                .setCustomId('wrapped_page')
                .setLabel(`${p + 1} / ${totalSlides}`)
                .setStyle(ButtonStyle.Primary)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId('wrapped_next')
                .setEmoji(emojiResolvable(emojiler.SagArrow, '➡️'))
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(p === totalSlides - 1)
        );
    };

    const toAttachment = (buf) => new AttachmentBuilder(buf, { name: 'wrapped.png' });

    const sent = await message.reply({
        content: `${guild.emojiGöster(emojiler.Konfeti)} **${target.displayName}**'ın Wrapped raporu!`,
        files: [toAttachment(slides[page])],
        components: [buildRow(page)],
        allowedMentions: { parse: [] }
    });

    const collector = sent.createMessageComponentCollector({
        componentType: ComponentType.Button,
        filter: i => i.user.id === message.author.id,
        time: 3 * 60 * 1000,
        idle: 3 * 60 * 1000
    });

    collector.on('collect', async (i) => {
        if (i.customId === 'wrapped_prev') page = Math.max(0, page - 1);
        if (i.customId === 'wrapped_next') page = Math.min(totalSlides - 1, page + 1);

        await i.update({
            files: [toAttachment(slides[page])],
            components: [buildRow(page)]
        });
    });

    collector.on('end', () => {
        sent.edit({ components: [] }).catch(() => { });
    });
}


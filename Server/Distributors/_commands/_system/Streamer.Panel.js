const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits, ThumbnailBuilder, SectionBuilder } = require("discord.js");
const { genEmbed } = require('../../../../Global/Init/Embed');
const StreamerSession = require('../../../../Global/Databases/Schemas/Plugins/Streamer.Session');

module.exports = {
    Isim: "streamerpanel",
    Komut: ["streamerpanel", "yayınpaneli", "sp"],
    Kullanim: ".streamerpanel",
    Aciklama: "Streamer kontrol panelini manuel olarak kanala gönderir.",
    Kategori: "-",
    Extend: true,
    /** * @param {Client} client */
    onLoad: function (client) {
        // ...
    },
    /** * @param {Client} client * @param {Message} message * @param {Array<String>} args */
    onRequest: async function (client, message, args) {
        const isStaff = message.member.permissions.has(PermissionFlagsBits.Administrator) ||
            (roller.kurucuRolleri && roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)));
        if (!isStaff) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için yetkiniz yok!`, flags: MessageFlags.Ephemeral });
        }
        // Emojiler _emojis.json'dan alınır; sunucuda bulunamazsa yedek emoji kullanılır
        const emoji = (key, yedek) => {
            const bulunan = message.guild.emojiGöster(emojiler[key]);
            return typeof bulunan === 'object' && bulunan?.id ? bulunan.id : yedek;
        };
        const row1 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('streamer_allow_add').setLabel('İzin Ver').setStyle(ButtonStyle.Secondary).setEmoji(emoji('plus', '➕')),
            new ButtonBuilder().setCustomId('streamer_allow_remove').setLabel('İzin Al').setStyle(ButtonStyle.Secondary).setEmoji(emoji('eksi', '➖')),
            new ButtonBuilder().setCustomId('streamer_request').setLabel('İzin İste').setStyle(ButtonStyle.Secondary).setEmoji(emoji('pls', '🙏'))
        );
        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('streamer_mute').setLabel('Mute').setStyle(ButtonStyle.Secondary).setEmoji(emoji('sesSusturuldu', '🔇')),
            new ButtonBuilder().setCustomId('streamer_kick').setLabel('Kick').setStyle(ButtonStyle.Secondary).setEmoji(emoji('Iptal', '👢')),
            new ButtonBuilder().setCustomId('streamer_allowed_list').setLabel('İzinliler').setStyle(ButtonStyle.Secondary).setEmoji(emoji('uye', '📋')),
            new ButtonBuilder().setCustomId('streamer_transfer').setLabel('Devret').setStyle(ButtonStyle.Danger).setEmoji(emoji('reply', '🔁'))
        );
        const panelContent = `## ${message.guild.emojiGöster(emojiler.pc)} Streamer Kontrol Paneli
        
${message.guild.emojiGöster(emojiler.wortexx)} **Streamer Sahiplenme Hakkında:**
Streamer rolü üzerinizde olması lazım. Eğer yoksa yukarıdaki streamer başvuru butonundan alabilirsiniz.

${message.guild.emojiGöster(emojiler.tac)} **Oda Sahipliği:**
Odada yayın açarak oda sahibi olabilirsiniz. Yayın açtıktan sonra odada oda sahibi siz olursunuz.

${message.guild.emojiGöster(emojiler.tac)} **Yönetim Hakları:**
Oda sahibi olarak odada istediğiniz kişiye mute atabilir veya odadan uzaklaştırabilirsiniz. Sadece yayını veren (oda sahibi) bu yetkilere sahiptir.

${message.guild.emojiGöster(emojiler.tac)} **Sıfırlama:**
Odanın izinleri yayın kapandıktan hemen sonra eski ayarlarına döner.

*${message.guild.emojiGöster(emojiler.plus)} İzin Ver: Odanızda bulunan bir kişiye yayın açabilme izni vermeniz için.
${message.guild.emojiGöster(emojiler.eksi)} İzin Al: Yayın açabilme izni verdiğiniz kişiden izni almanız için.
${message.guild.emojiGöster(emojiler.pls)} İzin İste: Bulunduğunuz odanın mevcut sahibinden yayın açabilme izni istemek için.
${message.guild.emojiGöster(emojiler.reply)} Devret: Oda sahipliğini odadaki başka bir kullanıcıya devretmek için.
__Butonları kullanabilmek için odada bulunmanız ve streamer rolüne sahip olmanız gerekmektedir.__*`;
        const panelSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(panelContent)
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: {
                        url: client.user.displayAvatarURL({ size: 512 })
                    }
                })
            )
        const panelComponents = [
            new ContainerBuilder()
                .addSectionComponents(panelSection)
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(row1)
                .addActionRowComponents(row2)
        ];
        await message.channel.send({ content: '', components: panelComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    }
};

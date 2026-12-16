const { Client, Message, EmbedBuilder, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Coins = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
  Isim: "zenginler",
  Komut: ["topcoin", "top-coin", "zenginlistesi"],
  Kullanim: "topcoin",
  Aciklama: "24 Saatte bir belirli bir coin ödülü alırsınız.",
  Kategori: "eco",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {

  },

  /**
  * @param {Client} client
  * @param {Message} message
  * @param {Array<String|Number>} args
  * @returns {Promise<void>}
  */

  onRequest: async function (client, message, args) {
    const data = await Coins.find({}, { _id: 1, Gold: 1, Coin: 1 }).lean();
    const botOwners = [
      message.guild?.ownerId,
      ...(global.sistem?.OWNERS || []),
      "485837416670953484"
    ].filter(Boolean);

    const Zenginler = data.filter(x => {
      const member = message.guild.members.cache.get(x._id);
      if (!member || member.user.bot) return false;
      if (ayarlar.staff.includes(x._id) && !botOwners.includes(x._id)) return false;
      return true;
    }).sort((a, b) => Number((b.Gold * client.dovizAltın) + b.Coin) - Number((a.Gold * client.dovizAltın) + a.Coin));

    const liste = Zenginler.slice(0, 30).map((x, index) => {
      const medal = index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `\`${index + 1}\``;
      const member = message.guild.members.cache.get(x._id);
      const siz = x._id === message.member.id ? ` **(Siz)**` : ``;
      return `${medal} ${member || `<@${x._id}>`} \`${global.formatNumberComma(x.Coin || 0)}\` ${message.guild.emojiGöster(emojiler.Görev.Para)} | \`${x.Gold || 0}\` ${message.guild.emojiGöster(emojiler.Görev.golds)}${siz}`;
    }).join("\n");

    // Kullanıcının sırası (top 30 dışındaysa)
    let findedIndex = '';
    const userIdx = Zenginler.findIndex(x => x._id === message.member.id);
    if (userIdx >= 30) {
      const u = Zenginler[userIdx];
      findedIndex = `\n\n\`${userIdx + 1}\` ${message.member} \`${global.formatNumberComma(u.Coin || 0)}\` ${message.guild.emojiGöster(emojiler.Görev.Para)} | \`${u.Gold || 0}\` ${message.guild.emojiGöster(emojiler.Görev.golds)} **(Siz)**`;
    }

    const content = `## ${appEmoji("para") || "💰"} Zengin Sıralaması\n\nAşağıdaki sıralama altın ve para bazından **${Math.min(30, Zenginler.length)}** üye listelenmektedir.\n\n${liste || "Veri bulunamadı."}${findedIndex}`;

    const section = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
      .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 }) } }));

    const closeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("zengin_kapat").setLabel("Kapat").setStyle(ButtonStyle.Danger),
    );

    const components = [
      new ContainerBuilder()
        .addSectionComponents(section)
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(closeRow)
    ];

    const msg = await message.reply({ components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });

    const filter = (i) => i.user.id === message.author.id && i.customId === "zengin_kapat";
    const collector = msg.createMessageComponentCollector({ filter, time: 2 * 60 * 1000, max: 1 });
    collector.on('collect', async (i) => {
      await i.deferUpdate().catch(() => { });
      msg.edit({ components: [] }).catch(() => { });
    });
    collector.on('end', (collected) => {
      if (collected.size === 0) msg.edit({ components: [] }).catch(() => { });
    });
  }
};
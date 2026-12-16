const { Client, Message, EmbedBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
module.exports = {
  Isim: "topyetkili",
  Komut: ["topyetkililer"],
  Kullanim: "topyetkili",
  Aciklama: "",
  Kategori: "stat",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {

  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    let findedIndex = '';
    let data = await Users.find({}, { _id: 1, Staffs: 1 }).lean();
    let topTagli = data.filter(x => x.Staffs && message.guild.members.cache.has(x._id)).sort((a, b) => b.Staffs.length - a.Staffs.length).map((m, index) => {
      const cnt = m.Staffs.length;
      if (m._id == message.author.id && (index + 1) > 20) findedIndex = `\`${index + 1}.\` <@${m._id}>: \` ${cnt} Yetkili \` **(Siz)**`;
      const medal = index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `\`${index + 1}.\``;
      return `${medal} <@${m._id}>: \` ${cnt} Yetkili \` ${m._id == message.member.id ? `**(Siz)**` : ``}`;
    }).slice(0, 20).join('\n');

    const content = `## ${appEmoji("UnLock") || "🔑"} Genel Yetkili Sıralaması\n\nAşağıda **${message.guild.name}** sunucusunun en iyi yetki çekenlerin sıralaması belirtilmiştir.\n\n${topTagli ? `${topTagli}\n${findedIndex}` : `Yetkili bilgileri bulunamadı.`}`;

    const closeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("topstaff_kapat").setLabel("Kapat").setStyle(ButtonStyle.Danger),
    );

    const components = [
      new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(closeRow)
    ];

    const msg = await message.reply({ components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });

    const filter = (i) => i.user.id === message.author.id && i.customId === "topstaff_kapat";
    const collector = msg.createMessageComponentCollector({ filter, time: 2 * 60 * 1000, max: 1 });
    collector.on('collect', async (i) => {
      await i.deferUpdate().catch(() => {});
      msg.edit({ components: [] }).catch(() => {});
    });
    collector.on('end', (collected) => {
      if (collected.size === 0) msg.edit({ components: [] }).catch(() => {});
    });
  }
};


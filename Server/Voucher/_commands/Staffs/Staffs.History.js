const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const Invites = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const Unleash = require('../../../../Global/Databases/Schemas/Plugins/Guıild.Remove.Staffs');
const moment = require('moment');
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "yetki-geçmiş",
  Komut: ["yetkigeçmişi", "yetkigecmis", "yükseltimler", "yukseltimler", "yetki-gecmis", "laststaff", "yetkigecmisi", "yetkiligeçmişi", "yetkiligecmisi", "yetkiligecmis", "yetkiligeçmiş"],
  Kullanim: "yükseltimler <@arven/ID>",
  Aciklama: "Belirlenen yetkilinin sunucu içerisinde ki bilgileri gösterir ve yükseltir düşürür.",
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
    let embed = new genEmbed()
    if (!roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.yükselticiRoller.some(x => message.member.roles.cache.has(x)) && !roller.limitliYükselticiRolleri.some(x => message.member.roles.cache.has(x))) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let kullanıcı = message.mentions.users.first() || (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null)?.user : null)
    if (!kullanıcı) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let uye = message.guild.members.cache.get(kullanıcı.id) || await message.guild.members.fetch(kullanıcı.id).catch(() => null);
    if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    const button1 = new ButtonBuilder()
      .setCustomId('geri')
      .setLabel('◀ Geri')
      .setStyle(ButtonStyle.Primary);
    const buttonkapat = new ButtonBuilder()
      .setCustomId('kapat')
      .setLabel('❌')
      .setStyle(ButtonStyle.Secondary);
    const button2 = new ButtonBuilder()
      .setCustomId('ileri')
      .setLabel('İleri ▶')
      .setStyle(ButtonStyle.Primary);
    Users.findOne({ _id: uye.id }, async (err, res) => {
      if (!res) {
        const avatarURL = uye.user.avatarURL({});
        return message.reply({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500));
      }
      if (!res.StaffLogs) {
        const avatarURL = uye.user.avatarURL({});
        return message.reply({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500));
      }
      let pages = res.StaffLogs.sort((a, b) => b.Date - a.Date).chunk(10);
      var currentPage = 1
      if (!pages && !pages.length || !pages[currentPage - 1]) {
        const avatarURL = uye.user.avatarURL({});
        return message.reply({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500));
      }
      const avatarURL = uye.user.avatarURL({});
      const iconURL = message.guild.iconURL({});
      let embed = new genEmbed().setColor("White").setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: avatarURL }).setFooter({ text: `${ayarlar.serverName ? ayarlar.serverName : message.guild.name} • ${currentPage} / ${pages.length}`, iconURL: iconURL })
      const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);

      const curPage = await message.channel.send({
        embeds: [embed.setDescription(`${pages[currentPage - 1].map((x, index) => `\` ${index + 1} \` ${message.guild.roles.cache.get(x.Role) ? message.guild.roles.cache.get(x.Role) : "@Rol Bulunamadı"} <t:${Number(String(x.Date).substring(0, 10))}:R> [**${x.Process}**] (<@${x.Author}>)`).join("\n")}`)],
        components: [row],
        fetchReply: true,
        allowedMentions: { parse: [] }
      }).catch(err => { });

      const filter = (i) => i.user.id === message.member.id

      const collector = await curPage.createMessageComponentCollector({
        filter,
        time: 30000,
      });

      collector.on("collect", async (i) => {
        switch (i.customId) {
          case "ileri":
            if (currentPage == pages.length) break;
            currentPage++;
            break;
          case "geri":
            if (currentPage == 1) break;
            currentPage--;
            break;
          default:
            break;
          case "kapat":
            i.deferUpdate().catch(err => { });
            curPage.delete().catch(err => { })
            return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);
        }
        await i.deferUpdate();
        const footerIconURL = message.guild.iconURL({});
        await curPage.edit({
          embeds: [embed.setFooter({ text: `${ayarlar.serverName ? ayarlar.serverName : message.guild.name} • ${currentPage} / ${pages.length} `, iconURL: footerIconURL }).setDescription(`${pages[currentPage - 1].map((x, index) => `\` ${index + 1} \` ${message.guild.roles.cache.get(x.Role) ? message.guild.roles.cache.get(x.Role) : "@Rol Bulunamadı"} <t:${Number(String(x.Date).substring(0, 10))}:R> [**${x.Process}**] (<@${x.Author}>) `).join("\n")}`)],
          allowedMentions: { parse: [] }
        }).catch(err => { });
        collector.resetTimer();
      });
      collector.on("end", () => {
        if (curPage) {
          const endIconURL = message.guild.iconURL({});
          curPage.edit({
            embeds: [embed.setFooter({ text: `${ayarlar.serverName ? ayarlar.serverName : message.guild.name}`, iconURL: endIconURL }).setDescription(`${uye} isimli yetkilinin toplamda \`${res.StaffLogs.length || 0}\` adet yükseltim geçmiş bilgisi mevcut.`)],
            components: [],
            allowedMentions: { parse: [] }
          }).catch(err => { });
        }
      })
    })


  }
};


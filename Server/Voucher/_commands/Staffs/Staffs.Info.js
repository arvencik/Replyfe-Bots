const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "yetkililerim",
  Komut: ["yetkililerim", "yetkilibilgisi"],
  Kullanim: "yetkilibilgisi <@arven/ID>",
  Aciklama: "Belirlenen veya komutu kullanan kişi belirlediği yetkili sayısını ve en son belirlediği yetkili sayısını gösterir.",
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
    if (!roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (ayarlar.oryantasyonZorunluluğu && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && (roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) || roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) || roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) || roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)))) {
      const executorUpstaff = await Upstaff.findOne({ _id: message.member.id }).lean().catch(() => null);
      const orientationStartTimestamp = Number(ayarlar.oryantasyonZorunluBaslamaTarihi || 0);
      const memberStaffStart = executorUpstaff ? Number(executorUpstaff.Rolde || executorUpstaff.Baslama || 0) : 0;
      const isOldStaff = orientationStartTimestamp && memberStaffStart > 0 && memberStaffStart < orientationStartTimestamp;
      if (!isOldStaff && (!executorUpstaff || !executorUpstaff.Orientation || executorUpstaff.Orientation.status !== 'completed')) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oryantasyon tamamlanmadan yetkili komutlarını kullanamazsın.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      }
    }
    let uye = message.mentions.users.first() || message.guild.members.cache.get(args[0]) || message.member;
    if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    uye = message.guild.members.cache.get(uye.id)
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
        return message.channel.send({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli üyenin yetkili bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500));
      }
      if (!res.Staffs) {
        const avatarURL = uye.user.avatarURL({});
        return message.channel.send({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli üyenin yetkili bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500));
      }
      let pages = res.Staffs.sort((a, b) => b.Date - a.Date).chunk(10);
      var currentPage = 1
      if (!pages && !pages.length || !pages[currentPage - 1]) {
        const avatarURL = uye.user.avatarURL({});
        return message.channel.send({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli üyenin yetkili bilgisi bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500));
      }
      const avatarURL = uye.user.avatarURL({});
      const iconURL = message.guild.iconURL({});
      let embed = new genEmbed().setColor("White").setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: avatarURL }).setFooter({ text: `${ayarlar.serverName ? ayarlar.serverName : message.guild.name} • ${currentPage} / ${pages.length} • Yetkili: ${res.Staffs.length || 0}`, iconURL: iconURL })
      const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);
      const curPage = await message.channel.send({
        embeds: [embed.setDescription(`${pages[currentPage - 1].map((value, index) => `\` ${index + 1} \` ${message.guild.members.cache.get(value.id) ? message.guild.members.cache.get(value.id) : `<@${value.id}>`} <t:${Number(String(value.Date).substring(0, 10))}:F>`).join("\n")} `)],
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
            if (currentPage === pages.length) break;
            currentPage++;
            break;
          case "geri":
            if (currentPage === 1) break;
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
          embeds: [embed.setFooter({ text: `${ayarlar.serverName ? ayarlar.serverName : message.guild.name} • ${currentPage} / ${pages.length} • Yetkili: ${res.Staffs.length || 0}`, iconURL: footerIconURL }).setDescription(`${pages[currentPage - 1].map((value, index) => `\` ${index + 1} \` ${message.guild.members.cache.get(value.id) ? message.guild.members.cache.get(value.id) : `<@${value.id}>`} <t:${Number(String(value.Date).substring(0, 10))}:F>`).join("\n")}`)],
          allowedMentions: { parse: [] }
        }).catch(err => { });
        collector.resetTimer();
      });
      collector.on("end", () => {
        if (curPage) {
          const endIconURL = message.guild.iconURL({});
          curPage.edit({
            embeds: [embed.setFooter({ text: `${ayarlar.serverName ? ayarlar.serverName : message.guild.name}`, iconURL: endIconURL }).setDescription(`${uye} isimli üyesinin toplamda \`${res.Staffs.length || 0}\` adet yetkilisi mevcut.`)],
            components: [],
            allowedMentions: { parse: [] }
          }).catch(err => { });
        }
      })
    })
  }
};


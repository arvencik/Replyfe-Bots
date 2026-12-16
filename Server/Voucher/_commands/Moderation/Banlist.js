const Discord = require("discord.js");
const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ChannelType } = Discord;
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Kalkmaz = require('../../../../Global/Databases/Schemas/Punitives.Forcebans');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require('../../../../Global/Init/Embed');
const getLimit = new Map();

module.exports = {
  Isim: "banlist",
  Komut: ["banlistesi", "yasaklamalar", "ban-list"],
  Kullanim: "yasaklamalar",
  Aciklama: "Belirlenen üyeyi sunucudan uzaklaştırır.",
  Kategori: "yetkili",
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
    const banned = await message.guild.bans.fetch();
    if (!ayarlar && !roller && !roller.banHammer || !roller.üstYönetimRolleri || !roller.yönetimRolleri || !roller.kurucuRolleri || !roller.altYönetimRolleri) return message.reply(cevaplar.notSetup)
    if (!roller.banHammer.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let toplamBan = 0;
    try {
      toplamBan = banned.size;
    } catch (err) {
      toplamBan = 0;
    }
    const ButonicinEmoji = (emojiValue) => {
      if (!emojiValue) return null;
      const emoji = message.guild.emojiGöster(emojiValue);
      if (!emoji) return null;

      if (typeof emoji === 'string') {
        const match = emoji.match(/:(\d+)>/);
        if (match) return { id: match[1] };
        if (/^\d+$/.test(emoji)) return { id: emoji };
        if (emoji.startsWith(":") || emoji.length <= 1) return null;
        return emoji;
      }

      if (typeof emoji === 'object') {
        if (emoji.id) return { id: emoji.id };
        if (emoji.name && !emoji.name.startsWith(":")) return { name: emoji.name };
      }
      return null;
    };

    const yasakEmoji = ButonicinEmoji(emojiler.Yasaklandı);
    const banyok = ButonicinEmoji(emojiler.red);

    let bansButton = new ButtonBuilder()
      .setCustomId("bans")
      .setLabel(" Yasaklama")
      .setDisabled(toplamBan > 0 ? false : true)
      .setStyle(ButtonStyle.Secondary);
    if (toplamBan > 0) bansButton.setEmoji(yasakEmoji); else bansButton.setEmoji(banyok);

    let buttons = [bansButton];

    let kalkmazYasaklama = await Kalkmaz.find()
    let forceBanList = '';
    if (kalkmazYasaklama && kalkmazYasaklama.length > 0) {
      let forcebansButton = new ButtonBuilder()
        .setCustomId("forcebans")
        .setLabel(" Kalkmaz Yasaklama")
        .setDisabled(kalkmazYasaklama.length > 0 ? false : true)
        .setStyle(ButtonStyle.Secondary);
      if (kalkmazYasaklama.length > 0)
        forcebansButton.setEmoji(yasakEmoji);
      else
        forcebansButton.setEmoji(banyok);
      buttons.push(forcebansButton);
      for (const uye of kalkmazYasaklama) {
        let hesap = await client.getUser(uye._id)
        if (hesap) {
          forceBanList += `#${uye.No} | ${hesap.tag || hesap.username} (${hesap.id})\n`
        }
      }

    }
    let Row = new ActionRowBuilder().addComponents(buttons)
    let banList = '';
    if (toplamBan > 0) {
      for (const [userId, ban] of banned) {
        let cezaBul = await Punitives.findOne({ Member: ban.user.id, Type: "Yasaklama" })
        banList += `${cezaBul ? `#${cezaBul.No} |` : "Sağ-Tık |"} ${ban.user.tag || ban.user.username} (${ban.user.id})\n`
      }
    }
    await message.reply({ content: `${message.guild.emojiGöster(emojiler.Cezalandırıldı)} Aşağı da \`${message.guild.name}\` sunucusuna ait kalkmaz yasaklama ve yasaklamalar listelenmektedir.\n\n`, components: [Row], allowedMentions: { parse: [] } }).then(async (msg) => {
      const filter = i => i.user.id == message.member.id
      const collector = msg.createMessageComponentCollector({ filter, errors: ["time"], time: 60000 })
      collector.on("collect", async (i) => {
        if (i.customId == "bans") {
          const chunks = client.splitMessage(banList, 2000);
          for (let index = 0; index < chunks.length; index++) {
            if (index === 0) {
              await i.reply({ content: `> ${message.guild.emojiGöster(emojiler.miniicon)} Yasaklılar Listesi (**${toplamBan}**)\n\`\`\`${chunks[index]}\`\`\``, flags: [64] });
            } else {
              await i.followUp({ content: `\`\`\`${chunks[index]}\`\`\``, flags: [64] });
            }
          }
        }

        if (i.customId == "forcebans") {
          const chunks = client.splitMessage(forceBanList, 2000);
          for (let index = 0; index < chunks.length; index++) {
            if (index === 0) {
              await i.reply({ content: `> ${message.guild.emojiGöster(emojiler.miniicon)} Kalkmaz Yasaklılar Listesi (**${kalkmazYasaklama.length}**)\n\`\`\`${chunks[index]}\`\`\``, flags: [64] });
            } else {
              await i.followUp({ content: `\`\`\`${chunks[index]}\`\`\``, flags: [64] });
            }
          }
        }
      });
      collector.on("end", i => {
        msg.delete().catch(err => { })
      })
    });
  }
};


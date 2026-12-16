const Discord = require("discord.js");
const { EmbedBuilder, PermissionFlagsBits, ChannelType } = Discord;
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const InviteData = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const { genEmbed } = require("../../../../Global/Init/Embed");
const moment = require('moment');
require('moment-duration-format');
require('moment-timezone');
module.exports = {
  Isim: "public",
  Komut: ["public", "publicodalar"],
  Kullanim: "public <@rol/ID>",
  Aciklama: "Belirlenen role sahip üyelerin public, register ve genel ses denetimini sağlar.",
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
    if (!roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    const rol = message.mentions.roles.first() || message.guild.roles.cache.get(args[0]);
    if (!rol) return message.reply({ content: `${cevaplar.prefix} Denetleyebilmem için lütfen bir rol belirtiniz.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000))
    if (rol.members.size === 0) return message.reply({ content: `${cevaplar.prefix} Belirtilen rolde üye bulunamadığından işlem iptal edildi.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000)), message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
    let Sesdenetim = await Stats.find({ guildID: message.guild.id });
    Sesdenetim = Sesdenetim.filter(s => message.guild.members.cache.has(s.userID) && message.guild.members.cache.get(s.userID)?.roles.cache.has(rol.id));
    let veriler = []

    let PublicListele = Sesdenetim.sort((uye1, uye2) => {
      let uye2Toplam = 0;
      uye2.voiceStats.forEach((x, key) => {
        if (key == kanallar.publicKategorisi) uye2Toplam += x
      });
      let uye1Toplam = 0;
      uye1.voiceStats.forEach((x, key) => {
        if (key == kanallar.publicKategorisi) uye1Toplam += x
      });
      return uye2Toplam - uye1Toplam;
    }).map((m, index) => {
      let uyeToplam = 0;
      m.voiceStats.forEach((x, key) => { if (key == kanallar.publicKategorisi) uyeToplam += x });
      veriler.push(m.userID)
      return `\` ${index + 1}. \` ${message.guild.members.cache.get(m.userID).toString()} \`${client.sureCevir(uyeToplam)}\``;
    }).join('\n');
    let verisizler = rol.members.filter(x => !veriler.includes(x.id))
    let text = `Aşağı da <@&${rol.id}> rolüne ait haftalık **Public (Genel Ses Odaları)** kategori istatistikleri listelendirilmiştir.
──────────────────────
${PublicListele}${verisizler.size > 0 ? `
──────────────────────
<@&${rol.id}> rolüne ait **Public (Genel Ses Odaları)** kategorisine ait verileri bulunmayan kullanıcılar şunlardır:
${verisizler.map(x => x).join(", ")}` : ``}`
    message.reply({ content: `${text}`, allowedMentions: { parse: [] } }).catch(err => {
      // Mesaj bölme fonksiyonu (Discord.js v14'te Util.splitMessage kaldırıldı)
      function splitMessage(text, maxLength = 1950) {
        if (!text || text.length <= maxLength) return [text];
        const parts = [];
        const lines = text.split('\n');
        let currentPart = '';
        for (const line of lines) {
          const lineWithNewline = line + '\n';
          if ((currentPart + lineWithNewline).length > maxLength) {
            if (currentPart) {
              parts.push(currentPart.trim());
              currentPart = '';
            }
            if (line.length > maxLength) {
              for (let i = 0; i < line.length; i += maxLength - 3) {
                parts.push(line.substring(i, i + maxLength - 3) + '...');
              }
            } else {
              currentPart = lineWithNewline;
            }
          } else {
            currentPart += lineWithNewline;
          }
        }
        if (currentPart.trim()) {
          parts.push(currentPart.trim());
        }
        return parts.length > 0 ? parts : [text];
      }
      const arr = splitMessage(`${text}`, 1950);
      for (const element of arr) {
        message.channel.send({ content: `${element}`, allowedMentions: { parse: [] } }).catch(err => { });
      }
    })
  }
};
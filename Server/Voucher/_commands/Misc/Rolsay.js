const Discord = require("discord.js"); const { ChannelType, codeBlock, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "rolsay",
  Komut: ["rol-say"],
  Kullanim: "rolsay <Rol-ID>",
  Aciklama: "Belirtilen roldeki üyeleri sayar.",
  Kategori: "yönetim",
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
    if (!roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    const role = message.mentions.roles.first() || message.guild.roles.cache.get(args[0])
    if (!role) return message.reply({ content: `${cevaplar.prefix} Sayabilmem için lütfen bir rol belirtiniz.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000))
    const member = role.members.map(e => `<@!${e.id}>`).join(",")
    message.member.Leaders("rol", 0.01, { type: "ROLE", role: role.id, channel: message.channel.id })
    await message.channel.send({ content: codeBlock("js", `Sunucumuzda ${role.name} | ${role.id} rolünde ${role.members.size < 1 ? "kimse bulunmuyor" : role.members.size + " kişi bulunuyor"}`), allowedMentions: { parse: [] } })
    if (role.members.size >= 1) {
      // Mesaj bölme fonksiyonu (Discord.js v14'te Util.splitMessage kaldırıldı)
      function splitMessage(text, maxLength = 1950) {
        if (!text || text.length <= maxLength) return [text];
        const parts = [];
        const items = text.split(',');
        let currentPart = '';
        for (const item of items) {
          const itemWithComma = item + ',';
          if ((currentPart + itemWithComma).length > maxLength) {
            if (currentPart) {
              parts.push(currentPart.trim().replace(/,$/, ''));
              currentPart = '';
            }
            if (item.length > maxLength) {
              for (let i = 0; i < item.length; i += maxLength - 3) {
                parts.push(item.substring(i, i + maxLength - 3) + '...');
              }
            } else {
              currentPart = itemWithComma;
            }
          } else {
            currentPart += itemWithComma;
          }
        }
        if (currentPart.trim()) {
          parts.push(currentPart.trim().replace(/,$/, ''));
        }
        return parts.length > 0 ? parts : [text];
      }
      const arr = splitMessage(member, 1950);
      for (const element of arr) {
        await message.channel.send({ content: codeBlock("js", element), allowedMentions: { parse: [] } }).catch(err => { });
      }
    }
  }
};
const Discord = require("discord.js"); const { ChannelType, PermissionFlagsBits, codeBlock } = require("discord.js");

module.exports = {
    Isim: "emojilistele",
    Komut: ["emojiid", "emojiler"],
    Kullanim: "emojilistele",
    Aciklama: "",
    Kategori: "kurucu",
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
    if(!ayarlar.staff.includes(message.member.id) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return;
    let veri = message.guild.emojis.cache.map(emoji => `(${emoji.id}) ${emoji.toString()}`).join('\n')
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
    const arr = splitMessage(veri, 1950);
    for (const element of arr) {
      message.channel.send(codeBlock("diff", element)).catch(err => {});
    }
  }
};
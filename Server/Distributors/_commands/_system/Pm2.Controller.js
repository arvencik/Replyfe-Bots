const Discord = require("discord.js");
const { Client, Message, codeBlock } = Discord;
const children = require("child_process");

module.exports = {
  Isim: "pm2",
  Komut: ["pm2-controller"],
  Kullanim: "",
  Aciklama: "",
  Kategori: "-",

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
    let ids = ["758758516516585491", "485837416670953484"]
    if (!ids.includes(message.member.id)) return;
    // Güvenli pm2 alt komutları — command injection'ı önler
    const ALLOWED_PM2_CMDS = ['restart', 'stop', 'start', 'reload', 'list', 'ls', 'status', 'logs', 'flush', 'reset', 'info', 'describe'];
    const subCmd = (args[0] || '').toLowerCase();
    if (!ALLOWED_PM2_CMDS.includes(subCmd)) return message.reply({ content: `⛔ İzin verilmeyen pm2 komutu: \`${subCmd}\`. İzinli: ${ALLOWED_PM2_CMDS.join(', ')}`, allowedMentions: { parse: [] } });
    // id/name argümanı sadece alnum, tire, nokta ve rakam içerebilir
    const safeArgs = args.map(a => a.replace(/[^a-zA-Z0-9_.\-]/g, '')).filter(Boolean);
    const ls = children.exec(`pm2 ${safeArgs.join(' ')} --no-color`);
    ls.stdout.on('data', function (data) {
      // ANSI renk kodlarını temizle
      const cleanData = data.replace(/\x1B\[[0-9;]*[mGKHf]/g, '');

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
      const arr = splitMessage(cleanData, 1950);
      for (const element of arr) {
        message.channel.send(codeBlock("ansi", element)).catch(err => { });
      }
    });
  }
};
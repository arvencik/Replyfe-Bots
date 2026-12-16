const Discord = require("discord.js"); const { ChannelType, codeBlock, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "roldenetle",
  Komut: ["rol-denetle", "roldenetim", "rol-denetim"],
  Kullanim: "roldenetim <Rol-ID>",
  Aciklama: "Belirtilen bir rolün üyelerinin seste olup olmadığını ve rol bilgilerini gösterir.",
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
    const role = message.mentions.roles.first() || message.guild.roles.cache.get(args[0]) || message.guild.roles.cache.find(x => x.name.includes(args[0])) || message.guild.rolBul(args[0])
    if (!role) return message.reply({ content: `${cevaplar.prefix} Denetleyebilmem için lütfen bir rol belirtiniz.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000))
    let unVoice = role.members.filter(member => !member.voice.channel);
    let list = 1
    let veri = `${tarihsel(Date.now())} Tarihinde ${message.member.user.tag} tarafından istenmiştir!\n` + role.members.map((e) => e ? `#${list++} ••❯ ID: ${e.id} - İsim: ${e.displayName} - ${e.voice.channel ? "Seste" : "Seste Değil"}` : "sa").join("\n")
    message.member.Leaders("rol", 0.01, { type: "ROLE", role: role.id, channel: message.channel.id })
    await message.channel.send({
      content: `\` ••❯ \` Aşağıda <t:${String(Date.now()).slice(0, 10)}:R> istenen **${role.name}** isimli rol bilgisi ve rol denetimi belirtilmiştir. (**Dosya içerisinde genel seste olan olmayan olarak üyeleri listelenmiştir.**)
${codeBlock("fix", "Rol: " + role.name + " | " + role.id + " | " + role.members.size + " Toplam Üye | " + unVoice.size + " Seste Olmayan Üye")}`,
      files: [{
        attachment: Buffer.from(veri),
        name: `${role.id}-genelbilgisi.txt`
      }],
      allowedMentions: { parse: [] }
    })
    message.channel.send({ content: `Aşağıda **${role.name}** (\`${role.id}\`) isimli rolünün seste olmayan üyeleri sıralandırılmıştır.`, allowedMentions: { parse: [] } }).then(xx => {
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
      const arr = splitMessage(`${unVoice.map(e => `<@${e.id}>`).join(", ")}`, 1950);
      for (const element of arr) {
        message.channel.send({ content: codeBlock("diff", element), allowedMentions: { parse: [] } }).catch(err => { });
      }
    })
  }
};
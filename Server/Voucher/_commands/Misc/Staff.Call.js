const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "yetkili-mesaj",
  Komut: ["seseçağır", "yetkiliçağır", "yetkili-çağır", "sesçağır", "ytçağır"],
  Kullanim: "yetkiliçağır",
  Aciklama: "Seste olmayan yetkilileri çağırır.",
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
    if (!ayarlar.staff.includes(message.member.id) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let embed = new genEmbed()
    // _staffs hiyerarşisindeki yetkili rollerini al
    const staffRoles = (ayarlar._staffs || []).map(s => s.rol).filter(Boolean);
    if (staffRoles.length === 0) return message.reply({ content: 'Yetkili rolleri ayarlanmamış!', allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let yetkililer = message.guild.members.cache.filter(uye => !uye.user.bot && staffRoles.some(r => uye.roles.cache.has(r)) && !uye.voice.channel)
    if (yetkililer.size == 0) return message.reply({ content: 'Aktif olup, seste olmayan yetkili bulunmuyor. Maşallah!', allowedMentions: { parse: [] } });
    let mesaj = await message.channel.send({ content: `**${yetkililer.size}** yetkiliye sese gelme çağırısı yapılıyor`, allowedMentions: { parse: [] } });
    var filter = m => m.author.id === message.author.id && m.author.id !== client.user.id && !m.author.bot;
    yetkililer.forEach((yetkili) => {
      setTimeout(() => {
        yetkili.send(message.guild.name + ' Sunucusunda yetkin var ancak seste değilsin. Eğer sese girmez isen yetki yükseltimin göz önünde bulundurulacaktır.').then(x => mesaj.edit({ embeds: [embed.setDescription(`${yetkili} yetkilisine özelden mesaj atıldı!`)], allowedMentions: { parse: [] } })).catch(err => message.channel.send({ content: `${yetkili}, Sunucusunda yetkin var ancak seste değilsin. Eğer sese girmez isen yetki yükseltimin göz önünde bulundurulacaktır. Ayrıca dm'ni aç mesaj atamıyorum.`, allowedMentions: { parse: [] } }).then(x => mesaj.edit({ embeds: [embed.setDescription(`${yetkili} yetkilisine özelden mesaj atılamadığı için kanalda etiketlendi!`)], allowedMentions: { parse: [] } })));
      }, 4 * 1000);
    });
  }
};
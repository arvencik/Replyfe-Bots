const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "toplantıçağır",
  Komut: ["toplantı-çağır", "meeting-call"],
  Kullanim: "toplantıçağır",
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
    let enAltYetkiliRolü = message.guild.roles.cache.get(roller.başlangıçYetki);
    let yetkililer = message.guild.members.cache.filter(uye => !uye.user.bot && uye.roles.highest.position >= enAltYetkiliRolü.position && !uye.voice.channel)
    if (yetkililer.length == 0) return message.reply({ content: 'Aktif olup, seste olmayan yetkili bulunmuyor. Maşallah!', allowedMentions: { parse: [] } });
    let mesaj = await message.channel.send({ content: `**${yetkililer.size}** yetkiliye sese gelme çağırısı yapılıyor`, allowedMentions: { parse: [] } });
    var filter = m => m.author.id === message.author.id && m.author.id !== client.user.id && !m.author.bot;

    // Node.js setTimeout maksimum değeri: 2147483647ms (~24.8 gün)
    const MAX_TIMEOUT_MS = 2147483647;
    const BASE_DELAY = 2000; // 2 saniye

    yetkililer.forEach((yetkili, index) => {
      // Her yetkili için artan delay (2s, 4s, 6s, ...)
      const delay = BASE_DELAY * (index + 1);

      // Maksimum değer kontrolü
      if (delay > MAX_TIMEOUT_MS) {
        console.error(`[MEETING CALL] Delay çok büyük: ${delay}ms, maksimum: ${MAX_TIMEOUT_MS}ms`);
        return;
      }

      setTimeout(() => {
        yetkili.send(message.guild.name + ' Sunucusunda toplantı başladı. Yetkili olduğun halde toplantıda değilsin. Eğer toplantıya girmezsen yetkilerin alınacaktır.')
          .then(x => mesaj.edit({ embeds: [embed.setDescription(`${yetkili} yetkilisine özelden mesaj atıldı!`)], allowedMentions: { parse: [] } }))
          .catch(err => {
            message.channel.send({ content: `${yetkili}, Sunucusunda toplantı başladı. Yetkili olduğun halde toplantıda değilsin. Eğer toplantıya girmezsen yetkilerin alınacaktır.`, allowedMentions: { parse: [] } })
              .then(x => mesaj.edit({ embeds: [embed.setDescription(`${yetkili} yetkilisine özelden mesaj atılamadığı için kanalda etiketlendi!`)], allowedMentions: { parse: [] } }))
              .catch(() => { });
          });
      }, delay);
    });
  }
};
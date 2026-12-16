const { Client, Message, Util } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives')
const Users = require('../../../../Global/Databases/Schemas/Client.Users')
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings')
const { genEmbed } = require('../../../../Global/Init/Embed')
module.exports = {
  Isim: "staff",
  Komut: ["tester", "developer"],
  Kullanim: "",
  Aciklama: "",
  Kategori: "-",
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
    const allowedIds = ["485837416670953484"];
    const botOwners = ["485837416670953484"]; // Bot Developer (Owner) olarak eklemek istediğiniz ID'ler

    if (!allowedIds.includes(message.member.id)) return;

    let embed = new genEmbed();
    let data = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
    let ayar = data.Ayarlar;

    if (args[0] == "update") {
      let uye = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
      if (!uye) { const _em0 = message.guild.emojiGöster(emojiler.Iptal); if (_em0?.id) message.react(_em0.id).catch(() => { }); return; }

      if (ayar.staff.includes(uye.id)) {
        await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "Ayarlar.staff": uye.id } }, { upsert: true });
        message.channel.send({
          embeds: [
            embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üye, <t:${String(Date.now()).slice(0, 10)}:R> bottan kaldırıldı.`),
          ],
        }).then(x => {
          setTimeout(() => {
            x.delete().catch(err => { });
          }, 7500);
        });
        const _em1 = message.guild.emojiGöster(emojiler.Onay); if (_em1?.id) message.react(_em1.id).catch(() => { });
      } else {
        await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "Ayarlar.staff": uye.id } }, { upsert: true });
        message.channel.send({
          embeds: [
            embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üye, <t:${String(Date.now()).slice(0, 10)}:R> bot'a \`Tester\` olarak eklendi.`),
          ],
        }).then(x => {
          setTimeout(() => {
            x.delete().catch(err => { });
          }, 7500);
        });
        const _em2 = message.guild.emojiGöster(emojiler.Onay); if (_em2?.id) message.react(_em2.id).catch(() => { });
      }
    } else {
      embed.setColor("White")
      embed.setDescription(
        `🛠 Aşağıda bot yöneticileri listelenmiştir. Botların yönetiminden sorumludurlar, ayrıca botların güvenliğini sağlarlar.\n\n` +
        "```fix\nBot Developer (Owner)\n```" +
        `${botOwners.map((id, index) => `${message.guild.emojiGöster(emojiler.AsagiList)} \` ${index + 1} \` ${message.guild.members.cache.get(id) || id} (\`👑\`)`).join("\n")}\n\n` +
        "```fix\nTester (all)\n```" +
        `${ayar.staff ? ayar.staff.filter(x => !botOwners.includes(x)).map((x, index) => `${message.guild.emojiGöster(emojiler.AsagiList)} \` ${index + 1} \` ${message.guild.members.cache.get(x) || x}`).join("\n") : `${message.guild.emojiGöster(emojiler.Iptal)} Tester Bulunamadı.`}`
      );

      return message.channel.send({ embeds: [embed] });
    }
  }
};
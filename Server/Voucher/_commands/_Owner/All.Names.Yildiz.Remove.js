const { Client, Message, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "yıldızkaldır",
    Komut: ["yildizkaldir", "yıldız-kaldır", "yildiz-kaldir"],
    Kullanim: "yıldızkaldır",
    Aciklama: "İsminin başında ✯ sembolü olan tüm üyelerin isminden bu sembolü kaldırır.",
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
    const botOwners = (global.sistem && global.sistem.OWNERS) || [];
    if (!botOwners.includes(message.member.id) && !ayarlar.staff.includes(message.member.id) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => {}), 5000));

    let yıldızlılar = message.guild.members.cache.filter(x => x.displayName.startsWith("✯"));
    for (const uye of yıldızlılar.values()) {
        await uye.setNickname(uye.displayName.replace(/^✯\s*/, "")).catch(err => {});
    }

    message.channel.send({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \`${yıldızlılar.size}\` üyenin isminin başındaki **✯** sembolü kaldırıldı.`)] }).then(x => {
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        setTimeout(() => {
            x.delete()
        }, 17500);
    })
}
};

const { EmbedBuilder } = require("discord.js");
const moment = require('moment');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
require('moment-duration-format');
require('moment-timezone');

module.exports = {
  Isim: "yetkipuan",
  Komut: ["altyetkipuan", "yetkipuanekle"],
  Kullanim: "yetkipuan <@arven/ID> <Puan>",
  Aciklama: "Belirlenen üyeyi terfi sistemine senkronize eder.",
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
    let embed = new genEmbed()
    if (!ayarlar.staff.includes(message.member.id) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return;
    let kullArray = message.content.split(" ");
    let kullArgs = kullArray.slice(0);
    let uye = message.mentions.members.first() || message.guild.members.cache.get(kullArgs[1]) || message.guild.members.cache.find(x => x.user.username.toLowerCase() === kullArgs.slice(1).join(" ") || x.user.username === kullArgs[1])
    if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (message.author.id === uye.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    // Tag/Badge kontrolü
    const hasNameTag = ayarlar.tag && uye.user.username.includes(ayarlar.tag);
    let hasPrimaryGuild = false;
    try {
      const memberData = await client.rest.get(`/guilds/${message.guild.id}/members/${uye.id}`);
      const primaryGuildData = memberData?.user?.primary_guild || {};
      const primaryGuildId = primaryGuildData.identity_guild_id || null;
      const identityEnabled = primaryGuildData.identity_enabled ?? null;
      hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
    } catch (err) { }

    if (ayarlar.type && ayarlar.guildtag) {
      if (!(hasNameTag || hasPrimaryGuild)) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirtilen kullanıcının isminde **${ayarlar.tag}** bulunmamakta veya guild badge Bulunamadı!` }).then(x => setTimeout(() => x.delete().catch(err => { }), 7500));
      }
    } else if (ayarlar.type && !ayarlar.guildtag) {
      if (!hasNameTag) {
        return message.reply(cevaplar.taglıalım).then(x => setTimeout(() => x.delete().catch(err => { }), 7500));
      }
    } else if (!ayarlar.type && ayarlar.guildtag) {
      if (!hasPrimaryGuild) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirlenen üyenin guild badge (primary guild) bulunmamakta!` }).then(x => setTimeout(() => x.delete().catch(err => { }), 7500));
      }
    }
    if ((ayarlar && ayarlar.yetkiliYasaklıTag) && ayarlar.yetkiliYasaklıTag.filter(x => x != ayarlar.tag).some(x => uye.user.username.includes(x))) return message.reply({
      content: `Belirtilen üyenin üzerinde bir tag bulunmakta! Bu nedenden dolayı yetki işlemine devam edilemiyor. ${cevaplar.prefix}`
    }).then(x => {
      setTimeout(() => {
        x.delete().catch(err => { })
      }, 7500);
    })
    let yetkiKodu = parseInt(args[1]);
    if (isNaN(yetkiKodu)) return message.reply(cevaplar.argümandoldur).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    await client.Upstaffs.addPoint(uye.id, yetkiKodu, "Bonus")
    let terfiEmbed = embed.setDescription(`${message.member} (\`${message.member.id}\`) isimli yönetici ${uye} (\`${uye.id}\`) isimli üyeye \`${yetkiKodu}\` yetki bonusu ekledi.`);
    sendLog({ guildID: message.guild.id, channelName: "terfi-log", content: { embeds: [terfiEmbed] }, type: "embed" }).catch(() => { });
    message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
  }
};
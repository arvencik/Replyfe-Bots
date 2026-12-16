const { Message, EmbedBuilder, ChannelType, PermissionFlagsBits } = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require("../../../../Global/Init/Embed");

/**
* @param {Message} message 
*/

module.exports = async (message) => {

  // Cache'deki global ayarları kullan
  const client = message.client;
  let ayarlar = client._settings = global.ayarlar || {};
  let kanallar = client._channels = global.kanallar || {};
  let roller = client._roles = global.roller || {};
  let emojiler = client._emojis = global.emojiler || {};
  let cevaplar = client._reply = global.cevaplar || {};

  const allowedCommandChannels = (Array.isArray(kanallar.izinliKanallar) ? kanallar.izinliKanallar : [])
    .map((item) => {
      if (typeof item === "string") return item.replace(/[<#>]/g, "").trim();
      if (item && typeof item.id === "string") return item.id;
      return null;
    })
    .filter((id) => /^\d{5,25}$/.test(String(id || "")));

  if (message.author.bot || !global.sistem.botSettings.Prefixs.some(x => message.content.startsWith(x)) || !message.channel || message.channel.type === ChannelType.DM) return;
  const prefix = global.sistem.botSettings.Prefixs.find(x => message.content.startsWith(x)) || "";
  let args = message.content.substring(prefix.length).trim().split(" ");
  let komutcuklar = args[0].toLocaleLowerCase()
  let Arven = message.client;
  args = args.splice(1);
  let calistirici;

  if (message.member && message.member.roles && (message.member.roles.cache.has(roller.jailRolü) || message.member.roles.cache.has(roller.şüpheliRolü) || message.member.roles.cache.has(roller.underworldRolü) || message.member.roles.cache.has(roller.yasaklıTagRolü) || (roller.kayıtsızRolleri && roller.kayıtsızRolleri.some(rol => message.member.roles.cache.has(rol))))) return;

  if (Arven.commands.has(komutcuklar) || Arven.aliases.has(komutcuklar)) {
    if (false && (allowedCommandChannels.length > 0 && !allowedCommandChannels.includes(message.channel.id)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(message.member.id)) {
      const suggestedChannel = allowedCommandChannels.map((id) => message.guild.channels.cache.get(id)).find(Boolean);
      const retryText = suggestedChannel ? `${suggestedChannel} kanalında` : "izinli bir kanalda";
      return message.reply(`${cevaplar.prefix} Belirtilen komut bu kanalda kullanıma izin verilemiyor, lütfen ${retryText} tekrar deneyin.`).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.delete().catch(err => { })
      }, 10000));
    }
    try {
      client.logger.log(`${message.author.username} (${message.author.id}) komut kullandı "${komutcuklar}" kullandığı kanal "${message.channel.name}"`, "cmd");
      calistirici = Arven.commands.get(komutcuklar) || Arven.aliases.get(komutcuklar);
      if (calistirici) {
        if ((calistirici.Permissions && calistirici.Permissions.length && !calistirici.Permissions.some((id) => message.member.roles.cache.has(id) || message.member.permissions.has(id) || message.member.id == id)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(message.author.id)) {
          return message.reply({ embeds: [new genEmbed().setDescription(`Bu komutu kullanmak için ${calistirici.Permissions ? calistirici.Permissions.filter(x => message.guild.roles.cache.get(x)).map(x => message.guild.roles.cache.get(x)).join(", ") + " rol(lerine) sahip olmalısın!" : "yeterli yetkiye sahip değilsin."} ${cevaplar.prefix}`)] }).then(x => {
            setTimeout(() => {
              x.delete().catch(err => { })
            }, 7500);
          });
        }
        calistirici.onRequest(Arven, message, args);
      }
    } catch (err) {
      client.logger.log(`${komutcuklar} isimli komut çalıştırılırken hata oluştu: ${err.message}`, "error")
      // Kullanıcı isteği üzerine hatalar artık mesaja yansıtılmıyor
    }
  }

};

module.exports.config = {
  Event: "messageCreate"
};


const { Message, ChannelType, PermissionFlagsBits } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
const commandBlocks = require('../../../../Global/Databases/Schemas/Others/Users.Command.Blocks');
const ms = require('ms');
const spamCommandCount = new Map();
const commandBlockCache = new Map();
const COMMAND_BLOCK_CACHE_TTL = 10 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [userId, data] of commandBlockCache) {
    if (!data || data.expiresAt <= now) commandBlockCache.delete(userId);
  }
}, 60 * 1000).unref?.();

async function isCommandBlockedCached(userId) {
  const now = Date.now();
  const cached = commandBlockCache.get(userId);
  if (cached && cached.expiresAt > now) return cached.blocked;

  const blockedDoc = await commandBlocks.findOne({ _id: userId }).lean().catch(() => null);
  const blocked = !!blockedDoc;
  commandBlockCache.set(userId, { blocked, expiresAt: now + COMMAND_BLOCK_CACHE_TTL });
  return blocked;
}

/**
* @param {Message} message 
*/

module.exports = async (message) => {
  if (message.author.bot || !message.channel || message.channel.type === ChannelType.DM) return;

  const prefixes = Array.isArray(global.sistem?.botSettings?.Prefixs) ? global.sistem.botSettings.Prefixs : [];
  const prefix = prefixes.find(x => message.content.startsWith(x));
  if (!prefix) return;

  let args = message.content.substring(prefix.length).trim().split(" ");
  const rawCommand = args[0];
  if (!rawCommand) return;

  const komutcuklar = rawCommand.toLocaleLowerCase();
  const wortex = message.client;
  const calistirici = wortex.commands.get(komutcuklar) || wortex.aliases.get(komutcuklar);
  if (!calistirici) return;

  // Stats botu sadece Stats kategorisindeki komutları çalıştırsın (Voucher ile çakışmasın)
  if (calistirici.Kategori && calistirici.Kategori != "stats" && calistirici.Kategori != "stat") return;

  args = args.splice(1);

  const ayarlar = global.ayarlar || {};
  const kanallar = global.kanallar || {};
  const roller = global.roller || {};
  const emojiler = global.emojiler || {};
  const cevaplar = global.cevaplar || {};

  const allowedCommandChannels = (Array.isArray(kanallar.izinliKanallar) ? kanallar.izinliKanallar : [])
    .map((item) => {
      if (typeof item === "string") return item.replace(/[<#>]/g, "").trim();
      if (item && typeof item.id === "string") return item.id;
      return null;
    })
    .filter((id) => /^\d{5,25}$/.test(String(id || "")));

  const staffIds = Array.isArray(ayarlar.staff) ? ayarlar.staff : [];
  const kurucuRolleri = Array.isArray(roller.kurucuRolleri) ? roller.kurucuRolleri : [];
  const kayitsizRolleri = Array.isArray(roller.kayıtsızRolleri) ? roller.kayıtsızRolleri : [];

  if (
    message.member.roles.cache.has(roller.jailRolü) ||
    message.member.roles.cache.has(roller.şüpheliRolü) ||
    message.member.roles.cache.has(roller.underworldRolü) ||
    message.member.roles.cache.has(roller.yasaklıTagRolü) ||
    kayitsizRolleri.some(rol => message.member.roles.cache.has(rol))
  ) return;

  if (
    false &&
    allowedCommandChannels.length > 0 &&
    !allowedCommandChannels.includes(message.channel.id) &&
    !message.member.permissions.has(PermissionFlagsBits.Administrator) &&
    !staffIds.includes(message.member.id) &&
    !["temizle", "sil", "booster", "b", "snipe", "afk", "kilit", "çekiliş", "spo"].some(x => komutcuklar == x)
  ) {
    const suggestedChannel = allowedCommandChannels.map((id) => message.guild.channels.cache.get(id)).find(Boolean);
    const retryText = suggestedChannel ? `${suggestedChannel} kanalında` : "izinli bir kanalda";
    return message.reply({ content: `${cevaplar.prefix} Belirtilen komut bu kanalda kullanıma izin verilemiyor, lütfen ${retryText} tekrar deneyin.`, failIfNotExists: false }).then(x => setTimeout(() => {
      x.delete().catch(() => { });
      message.delete().catch(() => { });
    }, 10000)).catch(() => { });
  }

  const isPrivileged = message.member.permissions.has(PermissionFlagsBits.Administrator) || kurucuRolleri.some(x => message.member.roles.cache.has(x));
  if (!staffIds.includes(message.member.id) && !isPrivileged) {
    const cBlock = await isCommandBlockedCached(message.member.id);
    if (cBlock) return;

    let spamDedection = spamCommandCount.get(message.author.id) || [];
    let cmd = { lastContent: message.content, Channel: message.channel.id, Command: komutcuklar };
    spamDedection.push(cmd);
    spamCommandCount.set(message.author.id, spamDedection);
    if (spamDedection.length >= 15) {
      let kanalBul = message.guild.kanalBul("safe-command-log");
      if (kanalBul) kanalBul.send({
        embeds: [new genEmbed()
          .setDescription(`${message.author} isimli üye sürekli komut kullanımı sebebiyle bot tarafından otomatik yasaklandı, bu yasaklanmanın itirazını Sunucu sahibi ve bot sahibine iletmelidir.`)
          .addFields(
            { name: `Son Gönderilen İçerikler`, value: `${spamDedection.map(x => `\`${x.lastContent}\``).join("\n")}`, inline: true },
            { name: "Son Kullanılan Komutlar", value: `${spamDedection.map((x, index) => `\`${index + 1}.\` \`${sistem.botSettings.Prefixs[0]}${x.Command}\` (${message.guild.channels.cache.get(x.Channel)})`).join("\n")}`, inline: true }
          )
        ]
      }).catch(() => { });

      message.channel.send(`${message.guild.emojiGöster(emojiler.chatSusturuldu)} ${message.author} Sürekli olarak komut kullanımı sebebiyle bot tarafından komut kullanımınız \`Devre-Dışı\` bırakıldı.`).then(x => {
        setTimeout(() => {
          x.delete().catch(() => { });
        }, 7500);
      }).catch(() => { });

      await commandBlocks.updateOne({ _id: message.member.id }, { $set: { Date: Date.now(), lastData: spamDedection } }, { upsert: true });
      commandBlockCache.set(message.member.id, { blocked: true, expiresAt: Date.now() + ms("10m") });
      if (spamCommandCount.has(message.author.id)) spamCommandCount.delete(message.author.id);
    }

    setTimeout(() => {
      if (spamCommandCount.has(message.author.id)) spamCommandCount.delete(message.author.id);
    }, ms("1m"));
  }

  try {
    Users.updateOne({ _id: message.author.id }, { $push: { "CommandsLogs": { Komut: komutcuklar, Kanal: message.channel.id, Tarih: Date.now() } } }, { upsert: true }).catch(() => { });
    wortex.logger.log(`${message.author.tag} (${message.author.id}) komut kullandı "${komutcuklar}" kullandığı kanal "${message.channel.name}"`, "cmd");

    if (
      calistirici.Permissions &&
      calistirici.Permissions.length &&
      !calistirici.Permissions.some((id) => message.member.roles.cache.has(id) || message.member.permissions.has(id) || message.member.id == id) &&
      !kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) &&
      !message.member.permissions.has(PermissionFlagsBits.Administrator) &&
      !staffIds.includes(message.author.id)
    ) {
      return message.reply({
        embeds: [new genEmbed().setDescription(`Bu komutu kullanmak için ${calistirici.Permissions ? calistirici.Permissions.filter(x => message.guild.roles.cache.get(x)).map(x => message.guild.roles.cache.get(x)).join(", ") + " rol(lerine) sahip olmalısın!" : "yeterli yetkiye sahip değilsin."} ${cevaplar.prefix}`)],
        failIfNotExists: false
      }).then(x => {
        setTimeout(() => {
          x.delete().catch(() => { });
        }, 7500);
      }).catch(() => { });
    }

    await calistirici.onRequest(wortex, message, args);
  } catch (err) {
    wortex.logger.log(`${komutcuklar} isimli komut çalıştırılırken hata oluştu: ${err.message}`, "error");
  }
};

module.exports.config = {
  Event: "messageCreate"
};

const { Message, EmbedBuilder, ChannelType, PermissionFlagsBits } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require("../../../../Global/Init/Embed");
const commandBlocks = require('../../../../Global/Databases/Schemas/Others/Users.Command.Blocks');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const ms = require('ms');
const spamCommandCount = new Map()
const commandBlockCache = new Map();
const upstaffCache = new Map();
let talentPermCacheSource = null;
let talentPermCacheMap = new Map();
const COMMAND_BLOCK_CACHE_TTL = 10 * 1000;
const UPSTAFF_CACHE_TTL = 15 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [userId, data] of commandBlockCache) {
    if (!data || data.expiresAt <= now) commandBlockCache.delete(userId);
  }
  for (const [userId, data] of upstaffCache) {
    if (!data || data.expiresAt <= now) upstaffCache.delete(userId);
  }
}, 60 * 1000).unref?.();

function getTalentPermByCommand(commandName) {
  const talentPerms = Array.isArray(global.Data?.talentPerms) ? global.Data.talentPerms : null;
  if (!talentPerms || !commandName) return null;

  if (talentPermCacheSource !== talentPerms) {
    const nextMap = new Map();
    for (const perm of talentPerms) {
      const commands = Array.isArray(perm?.Commands) ? perm.Commands : [perm?.Commands];
      for (const command of commands) {
        if (typeof command === 'string' && command.trim()) {
          nextMap.set(command.toLocaleLowerCase(), perm);
        }
      }
    }
    talentPermCacheSource = talentPerms;
    talentPermCacheMap = nextMap;
  }

  return talentPermCacheMap.get(commandName) || null;
}

async function isCommandBlockedCached(userId) {
  const now = Date.now();
  const cached = commandBlockCache.get(userId);
  if (cached && cached.expiresAt > now) return cached.blocked;

  const blockedDoc = await commandBlocks.findOne({ _id: userId }).lean().catch(() => null);
  const blocked = !!blockedDoc;
  commandBlockCache.set(userId, { blocked, expiresAt: now + COMMAND_BLOCK_CACHE_TTL });
  return blocked;
}

async function getUpstaffCached(userId) {
  const now = Date.now();
  const cached = upstaffCache.get(userId);
  if (cached && cached.expiresAt > now) return cached.data;

  const data = await Upstaff.findOne({ _id: userId }).lean().catch(() => null);
  upstaffCache.set(userId, { data, expiresAt: now + UPSTAFF_CACHE_TTL });
  return data;
}

/**
* @param {Message} message 
*/

module.exports = async (message) => {

  // Cache'deki global ayarları kullan (Settings.js change stream ile otomatik güncelleniyor)
  let ayarlar = global.ayarlar || {};
  let kanallar = global.kanallar || {};
  let roller = global.roller || {};
  let emojiler = global.emojiler || {};
  let cevaplar = global.cevaplar || {};

  const allowedCommandChannels = (Array.isArray(kanallar.izinliKanallar) ? kanallar.izinliKanallar : [])
    .map((item) => {
      if (typeof item === "string") return item.replace(/[<#>]/g, "").trim();
      if (item && typeof item.id === "string") return item.id;
      return null;
    })
    .filter((id) => /^\d{5,25}$/.test(String(id || "")));

  let _statSystem = global._statSystem;

  // Bot mesajlarını ve DM'leri yoksay
  if (message.author.bot || !message.channel || message.channel.type === ChannelType.DM) return;

  // Selamlama sistemi için global Map
  let selamlananlar = global.selamlananlar || new Map();
  global.selamlananlar = selamlananlar;

  // Selamlananlar map'ini periyodik temizle (5 dakikadan eski kayıtları sil)
  if (!global._selamCleanupStarted) {
    global._selamCleanupStarted = true;
    setInterval(() => {
      const now = Date.now();
      for (const [id, zaman] of selamlananlar) {
        if (now - zaman > 300000) selamlananlar.delete(id);
      }
    }, 60000);
  }

  // Selamlama kontrolü (prefix olmadan da çalışır)
  const selamKelimeler = ['sa', 'sea', 'selamın aleyküm', 'selamun aleyküm', 'selamın aleykum', 'selamun aleykum', 'selam'];
  const mesajIcerik = message.content.toLowerCase().trim();

  if (selamKelimeler.some(kelime => mesajIcerik === kelime || mesajIcerik.startsWith(kelime + ' '))) {
    const sonSelamZamani = selamlananlar.get(message.author.id);
    const simdi = Date.now();

    // 5 dakikada bir selamlama (spam önleme)
    if (!sonSelamZamani || simdi - sonSelamZamani > 300000) {
      selamlananlar.set(message.author.id, simdi);
      return message.reply('Aleyküm Selam Dostum Hoş Geldin!').then(x => {
        setTimeout(() => {
          x.delete().catch(() => { });
        }, 10000);
      }).catch(() => { });
    }
  }

  // Prefix kontrolü - komutlar için
  const prefixes = Array.isArray(global.sistem?.botSettings?.Prefixs) ? global.sistem.botSettings.Prefixs : [];
  const prefix = prefixes.find(x => message.content.startsWith(x));
  if (!prefix) return;
  let args = message.content.substring(prefix.length).trim().split(" ");
  const rawCommand = args[0];
  if (!rawCommand) return;
  let komutcuklar = rawCommand.toLocaleLowerCase()
  let arven = message.client;
  args = args.splice(1);
  let calistirici;
  const TalentPerms = getTalentPermByCommand(komutcuklar);
  if (ayarlar.type && [".tag", "!tag"].includes(message.content.toLowerCase())) {
    if ((!message.mentions.members.first() || !message.guild.members.cache.get(args[0]))) return ayarlar.tag ? message.reply(`${ayarlar.tag}`) : message.channel.send(`\`❌\` Bu sunucuya ait veritabanında tag ayarı bulunamadı. Lütfen tag belirleyiniz...`).then(x => {
      client.logger.log("Bu sunucuya ait veritabanında tag ayarı bulunamadı. Lütfen tag belirleyiniz...", "error")
      setTimeout(() => {
        x.delete()
      }, 7500);
    })
  }


  if (message.member.roles.cache.has(roller.jailRolü) || message.member.roles.cache.has(roller.şüpheliRolü) || message.member.roles.cache.has(roller.underworldRolü) || message.member.roles.cache.has(roller.yasaklıTagRolü) || (roller.kayıtsızRolleri && roller.kayıtsızRolleri.some(rol => message.member.roles.cache.has(rol)))) return;

  const commandRef = arven.commands.get(komutcuklar) || arven.aliases.get(komutcuklar);

  if (commandRef || TalentPerms) {
    const staffIds = Array.isArray(ayarlar.staff) ? ayarlar.staff : [];
    const kurucuRolleri = Array.isArray(roller.kurucuRolleri) ? roller.kurucuRolleri : [];
    const staffRoleKeys = [
      "Yetkiler", "üstYönetimRolleri", "yönetimRolleri", "altYönetimRolleri", "teyitciRolleri", "yükselticiRoller", "limitliYükselticiRolleri",
      "banHammer", "jailHammer", "warnHammer", "streamerSorumlusu", "vkSorumlusu", "dcSorumlusu", "etkinlikSorumlusu", "sorunÇözmeciler", "sorunCozmeciler"
    ];
    const isStaffRoleMember = staffRoleKeys.some(key => Array.isArray(roller[key]) && roller[key].some(id => message.member.roles.cache.has(id)));
    const isStaffMember = staffIds.includes(message.member.id) || isStaffRoleMember;
    const isPrivileged = message.member.permissions.has(PermissionFlagsBits.Administrator) || kurucuRolleri.some(x => message.member.roles.cache.has(x));
    const orientationCommands = ["oryantasyon", "oryantasyonbaslat", "oryantasyon-baslat", "oryantasyonbitir", "oryantasyon-bitir"];
    const rawOrientationRoller = Array.isArray(ayarlar.oryantasyonZorunluRoller) ? ayarlar.oryantasyonZorunluRoller : [];
    const orientationRequiredRoleIds = Array.from(new Set(rawOrientationRoller.flatMap(item => {
      if (typeof item === "string" && roller[item] && Array.isArray(roller[item])) {
        return roller[item];
      }
      return typeof item === "string" ? [item] : [];
    })));
    let orientationStartTimestamp = Number(ayarlar.oryantasyonZorunluBaslamaTarihi || 0);
    if (ayarlar.oryantasyonZorunluluğu && !orientationStartTimestamp) {
      orientationStartTimestamp = Date.now();
      ayarlar.oryantasyonZorunluBaslamaTarihi = orientationStartTimestamp;
      await GUILDS_SETTINGS.updateOne({ guildID: message.guild.id }, { $set: { 'Ayarlar.oryantasyonZorunluBaslamaTarihi': orientationStartTimestamp } }, { upsert: true });
    }

    const isOrientationRequiredMember = ayarlar.oryantasyonZorunluluğu && (
      orientationRequiredRoleIds.length > 0
        ? orientationRequiredRoleIds.some(id => message.member.roles.cache.has(id))
        : isStaffMember
    );

    if (isOrientationRequiredMember && !isPrivileged && !orientationCommands.includes(komutcuklar)) {
      const executorUpstaff = await getUpstaffCached(message.author.id);
      const memberStaffStart = executorUpstaff ? Number(executorUpstaff.Rolde || executorUpstaff.Baslama || 0) : 0;
      const isOldStaff = orientationStartTimestamp && memberStaffStart > 0 && memberStaffStart < orientationStartTimestamp;
      if (!isOldStaff) {
        const isOryantasyonTamamlandi = executorUpstaff && executorUpstaff.Orientation && executorUpstaff.Orientation.status === "completed";
        if (!isOryantasyonTamamlandi) {
          return message.reply({ content: `${cevaplar.prefix} Yetkili olduğun için tüm komutları kullanabilmek adına oryantasyonun tamamlanması gerekiyor. Lütfen oryantasyon sorumlularına ulaşın.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete().catch(() => { }) }, 10000));
        }
      }
    }

    if (false && (allowedCommandChannels.length > 0 && !allowedCommandChannels.includes(message.channel.id)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !staffIds.includes(message.member.id) && !["temizle", "sil", "booster", "b", "snipe", "afk", "kilit", "çekiliş", "spo"].some(x => komutcuklar == x)) {
      const suggestedChannel = allowedCommandChannels.map((id) => message.guild.channels.cache.get(id)).find(Boolean);
      const retryText = suggestedChannel ? `${suggestedChannel} kanalında` : "izinli bir kanalda";
      return message.reply(`${cevaplar.prefix} Belirtilen komut bu kanalda kullanıma izin verilemiyor, lütfen ${retryText} tekrar deneyin.`).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.delete().catch(err => { })
      }, 10000));;
    }
    if (!staffIds.includes(message.member.id)) {
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator) && !kurucuRolleri.some(x => message.member.roles.cache.has(x))) {
        const cBlock = await isCommandBlockedCached(message.member.id);
        if (cBlock) return;
        let spamDedection = spamCommandCount.get(message.author.id) || []
        let cmd = { lastContent: message.content, Channel: message.channel.id, Command: komutcuklar }
        spamDedection.push(cmd)
        spamCommandCount.set(message.author.id, spamDedection)
        if (spamDedection.length >= 15) {
          let safeCommandEmbed = new genEmbed()
            .setDescription(`${message.author} isimli üye sürekli komut kullanımı sebebiyle bot tarafından otomatik yasaklandı, bu yasaklanmanın itirazını Sunucu sahibi ve bot sahibine iletmelidir.`)
            .addFields(
              { name: `Son Gönderilen İçerikler`, value: `${spamDedection.map(x => `\`${x.lastContent}\``).join("\n")}`, inline: true },
              { name: "Son Kullanılan Komutlar", value: `${spamDedection.map((x, index) => `\`${index + 1}.\` \`${sistem.botSettings.Prefixs[0]}${x.Command}\` (${message.guild.channels.cache.get(x.Channel)})`).join("\n")}`, inline: true }
            )
          sendLog({ guildID: message.guild.id, channelName: "safe-command-log", content: { embeds: [safeCommandEmbed] }, type: "embed" }).catch(() => { });
          message.channel.send(`${message.guild.emojiGöster(emojiler.chatSusturuldu)} ${message.author} Sürekli olarak komut kullanımı sebebiyle bot tarafından komut kullanımınız \`Devre-Dışı\` bırakıldı.`).then(x => {
            setTimeout(() => {
              x.delete()
            }, 7500);
          })

          await commandBlocks.updateOne({ _id: message.member.id }, { $set: { Date: Date.now(), lastData: spamDedection } }, { upsert: true })
          commandBlockCache.set(message.member.id, { blocked: true, expiresAt: Date.now() + ms("10m") });
          if (spamCommandCount.has(message.author.id)) spamCommandCount.delete(message.author.id);
        }
        setTimeout(() => { if (spamCommandCount.has(message.author.id)) { spamCommandCount.delete(message.author.id) } }, ms("1m"))
      }
    }
    try {
      // Komut logunu async olarak kaydet (cevap bekleme)
      Users.updateOne({ _id: message.author.id }, { $push: { "CommandsLogs": { $each: [{ Komut: komutcuklar, Kanal: message.channel.id, Tarih: Date.now() }], $slice: -100 } } }, { upsert: true }).catch(() => { })
      arven.logger.log(`${message.author.tag} (${message.author.id}) komut kullandı "${komutcuklar}" kullandığı kanal "${message.channel.name}"`, "cmd");
      if (TalentPerms) {
        let embed = new genEmbed()
        var rolismi = TalentPerms.Name || "Belirsiz"
        let uye = message.mentions.members.first() || message.guild.members.cache.get(args[0]);

        // Dinamik Rol Çözümleme Fonksiyonu
        const resolveDynamic = (roles) => {
          let resolved = [];
          roles.forEach(roleId => {
            if (global.roller && global.roller[roleId]) {
              const val = global.roller[roleId];
              if (Array.isArray(val)) resolved.push(...val);
              else resolved.push(val);
            } else if (global.ayarlar && global.ayarlar[roleId]) {
              const val = global.ayarlar[roleId];
              if (Array.isArray(val)) resolved.push(...val);
              else resolved.push(val);
            } else {
              resolved.push(roleId);
            }
          });
          return [...new Set(resolved)];
        };

        // Rol verme listesi: sadece geçerli rolleri kabul eder
        const targetRoles = resolveDynamic(TalentPerms.Roles || []).filter(x => message.guild.roles.cache.has(x));
        // Kullanım izni listesi: hem rol hem de doğrudan üye ID'si geçerlidir (Mentionable Select).
        // Üye cache'te olmasa da yetki kontrolü id karşılaştırmasıyla çalıştığı için filtre uygulanmaz.
        const targetPerms = resolveDynamic(TalentPerms.Permission || []);

        if ((targetPerms.length && !targetPerms.some((id) => message.member.roles.cache.has(id) || message.member.permissions.has(id) || message.member.id == id)) && !kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !staffIds.includes(message.author.id)) {
          return message.reply({
            embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Bu komutu kullanabilmek için ${targetPerms.filter(x => message.guild.roles.cache.get(x)).map(x => message.guild.roles.cache.get(x)).join(", ") + " rollerine sahip olmalısın!"}`)],
            allowedMentions: { parse: [] }
          });
        }
        if (!uye) return message.channel.send({
          embeds: [new genEmbed().setDescription(`${targetRoles.map(x => message.guild.roles.cache.get(x)).join(", ")} ${targetRoles.length > 1 ? 'rollerini' : "rolü"} verebilmem için lütfen bir üyeyi etiketle __Örn:__ \`${global.sistem.botSettings.Prefixs[0]}${komutcuklar} @arven \`! ${cevaplar.prefix}`)],
          allowedMentions: { parse: [] }
        }).then(x => setTimeout(() => { x.delete().catch(() => { }) }, 7500));

        if (targetRoles.some(role => uye.roles.cache.has(role))) {
          await Users.updateOne({ _id: uye.id }, { $push: { "Roles": { rol: targetRoles, mod: message.author.id, tarih: Date.now(), state: "Kaldırma" } } }, { upsert: true })
          targetRoles.forEach(x => uye.roles.remove(x).catch(() => { }));
          message.reply({
            embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye}, isimli üyeden ${targetRoles.map(x => message.guild.roles.cache.get(x)).join(", ")} ${targetRoles.length > 1 ? 'rolleri' : "rolü"} geri alındı.`)],
            allowedMentions: { parse: [] }
          }).catch().then(x => setTimeout(() => { x.delete().catch(() => { }) }, 7500));

          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : "✅").catch(() => { });
          let rolAlEmbed = new genEmbed().setDescription(`${uye} isimli üyeden <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından ${targetRoles.map(x => message.guild.roles.cache.get(x)).join(", ")} adlı ${targetRoles.length > 1 ? 'rolleri' : "rol"} geri alındı.`);
          sendLog({ guildID: message.guild.id, channelName: "rol-al-log", content: { embeds: [rolAlEmbed] }, type: "embed" }).catch(() => { });
        }
        else {
          await Users.updateOne({ _id: uye.id }, { $push: { "Roles": { rol: targetRoles, mod: message.author.id, tarih: Date.now(), state: "Ekleme" } } }, { upsert: true })
          uye.roles.add(targetRoles).catch(() => { });
          message.reply({
            embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye}, isimli üyeye ${targetRoles.map(x => message.guild.roles.cache.get(x)).join(", ")} ${targetRoles.length > 1 ? 'rolleri' : "rolü"} verildi.`)],
            allowedMentions: { parse: [] }
          }).catch().then(x => setTimeout(() => { x.delete().catch(() => { }) }, 7500));

          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : "✅").catch(() => { });
          let rolVerEmbed = new genEmbed().setDescription(`${uye} isimli üyeye <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından ${targetRoles.map(x => message.guild.roles.cache.get(x)).join(", ")} adlı ${targetRoles.length > 1 ? 'rolleri' : "rol"} verildi.`);
          sendLog({ guildID: message.guild.id, channelName: "rol-ver-log", content: { embeds: [rolVerEmbed] }, type: "embed" }).catch(() => { });
        }
      }
      calistirici = commandRef;
      if (calistirici) {
        if ((calistirici.Permissions && calistirici.Permissions.length && !calistirici.Permissions.some((id) => message.member.roles.cache.has(id) || message.member.permissions.has(id) || message.member.id == id)) && !kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !staffIds.includes(message.author.id)) {
          return message.reply({ embeds: [new genEmbed().setDescription(`Bu komutu kullanmak için ${calistirici.Permissions ? calistirici.Permissions.filter(x => message.guild.roles.cache.get(x)).map(x => message.guild.roles.cache.get(x)).join(", ") + " rol(lerine) sahip olmalısın!" : "yeterli yetkiye sahip değilsin."} ${cevaplar.prefix}`)] }).then(x => {
            setTimeout(() => {
              x.delete().catch(err => { })
            }, 7500);
          });
        }
        await calistirici.onRequest(arven, message, args);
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

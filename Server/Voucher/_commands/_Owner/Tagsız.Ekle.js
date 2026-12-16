const { Client, Message, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = {
  Isim: "tagsız-ekle",
  Komut: ["tagsızekle", "tagsizekle", "tagsızver", "tagsizver"],
  Kullanim: "tagsız-ekle",
  Aciklama: "Tagsızsistem açıkken başında tagsız simgesi olmayanlara tagsız simgesi ekler.",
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
    if (!global.ayarlar) return message.reply("Sunucu ayarları yüklenemedi, lütfen botun yetkileriyle ilgili bir sorunu olmadığından emin olun.").then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (!global.roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(global.cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    // Tagsızsistem kontrolü
    if (!global.ayarlar.Tagsızsistem || !global.ayarlar.tagsiz) {
      return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(global.emojiler.Iptal)} Tagsızsistem kapalı veya tagsız simgesi ayarlanmamış!`)] }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    }

    // İşlem başladı mesajı
    let islemMesaji = await message.reply({ embeds: [new genEmbed().setDescription(`İşlem başladı, üyeler topluca çekiliyor (bu işlem saniyeler sürebilir)...\nTagsızsistem açık: Başında tagsız simgesi olmayanlara tagsız simgesi eklenecek`)] });

    // Yönetici, kurucu ve botları hariç tutma; ismi değiştirilemeyenleri atla
    const kontrolEt = (uye) => {
      return !uye.user.bot &&
        !uye.permissions.has(PermissionFlagsBits.Administrator) &&
        !(global.roller.kurucuRolleri || []).some(rol => uye.roles.cache.has(rol)) &&
        uye.manageable;
    };

    let allMembersData = [];
    let after = null;

    // Tüm üyeleri API'den topluca çek (primary_guild bilgisiyle)
    try {
      do {
        const query = after ? `?limit=1000&after=${after}` : `?limit=1000`;
        const fetchedMembers = await client.rest.get(`/guilds/${message.guild.id}/members${query}`);
        if (!fetchedMembers || fetchedMembers.length === 0) break;
        allMembersData = allMembersData.concat(fetchedMembers);
        after = fetchedMembers.length === 1000 ? fetchedMembers[fetchedMembers.length - 1].user.id : null;
      } while (after);
    } catch (err) {
      return client.logger.log(`Tagsız ekle işleminde hata: ${err.message}`, "error");
    }

    let isimDuzeltilenler = 0;
    let hataSayisi = 0;
    const toplamUye = allMembersData.length;

    // Tüm üyeleri kontrol et
    for (const memberData of allMembersData) {
      if (memberData.user.bot) continue;
      const member = message.guild.members.cache.get(memberData.user.id);
      if (!member) continue;
      if (!kontrolEt(member)) continue;

      try {
        let currentName = member.displayName || member.user.username;

        // Eğer başında tagsız simgesi varsa atla
        if (currentName.startsWith(global.ayarlar.tagsiz)) continue;

        const primaryGuildData = memberData.user?.primary_guild || {};
        const primaryGuildId = primaryGuildData.identity_guild_id || null;
        const identityEnabled = primaryGuildData.identity_enabled ?? false;
        const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);

        // Eğer guildtag açıksa badge kontrolü yap
        if (global.ayarlar.guildtag && hasPrimaryGuild) {
          // Badge varsa tag ekle (tagsız değil)
          if (global.ayarlar.tag && !currentName.startsWith(global.ayarlar.tag)) {
            // Mevcut tag ve tagsız sembollerini temizle
            let cleanName = currentName.replace(new RegExp(`^(?:${global.ayarlar.tag}|${global.ayarlar.tagsiz})+\\s*`, "gi"), "").trim();
            if (!cleanName || cleanName.length === 0) cleanName = member.user.username;
            let yeniNick = `${global.ayarlar.tag} ${cleanName}`.substring(0, 32).trim();
            if (member.displayName !== yeniNick) {
              await member.setNickname(yeniNick).catch(() => { });
              isimDuzeltilenler++;
            }
          }
          continue; // Badge varsa tagsız ekleme
        }

        // Eğer normal tag sistemi açıksa ve kullanıcının tag'ı varsa atla
        if (global.ayarlar.type && global.ayarlar.tag && member.user.username.includes(global.ayarlar.tag)) {
          continue; // Taglı kullanıcılar tagsız almayacak
        }

        // Eğer isimde tag varsa önce temizle
        let cleanName = currentName;
        if (global.ayarlar.tag) {
          cleanName = currentName.replace(new RegExp(`^(?:${global.ayarlar.tag})+\\s*`, "gi"), "").trim();
        }
        if (!cleanName || cleanName.length === 0) cleanName = member.user.username;

        // Tagsız ekle
        let yeniNick = `${global.ayarlar.tagsiz} ${cleanName}`.substring(0, 32).trim();

        // İsim değiştiyse güncelle
        if (member.displayName !== yeniNick) {
          await member.setNickname(yeniNick).catch(() => { });
          isimDuzeltilenler++;
        }

      } catch (err) {
        hataSayisi++;
      }
    }

    // İşlem bitti mesajı
    let bitisEmbed = new genEmbed()
      .setDescription(`İşlem tamamlandı!

\`•\` Tagsız simgesi eklenen üye sayısı: \`${isimDuzeltilenler}\`
\`•\` Hata sayısı: \`${hataSayisi}\``)
      .setFooter({ text: 'bu işlem biraz zaman alabilir.' });

    if (islemMesaji) {
      await islemMesaji.edit({ embeds: [bitisEmbed] }).catch(err => { });
      setTimeout(() => {
        islemMesaji.delete().catch(err => { });
      }, 7500);
    } else {
      message.channel.send({ embeds: [bitisEmbed] }).then(x => setTimeout(() => {
        x.delete().catch(err => { });
      }, 7500));
    }

    message.react(message.guild.emojiGöster(global.emojiler.Onay) ? message.guild.emojiGöster(global.emojiler.Onay).id : undefined).catch(err => { });
  }
};


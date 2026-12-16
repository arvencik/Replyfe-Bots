/*
const { Client, Message, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Mutes = require('../../../../Global/Databases/Schemas/Punitives.Mutes');
const {VK, DC, STREAM} = require('../../../../Global/Databases/Schemas/Punitives.Activitys');

// Tag prefix belirleme fonksiyonu (guildMemberAdd.js'den alındı)
async function getTagPrefix(member, _set, client) {
    let tagPrefix = "";
    
    // Type açıkken tag kontrolü yap
    if(_set.type) {
        // Tag ayarlı değilse direkt tagsız ekle
        if(!_set.tag) {
            if(_set.tagsiz) {
                tagPrefix = _set.tagsiz;
            }
        } else {
            // Username'de tag var mı veya tag rolü var mı kontrol et
            const hasTagInUsername = member.user.username.includes(_set.tag);
            const hasTagRole = _set.tagRolü && member.roles.cache.has(_set.tagRolü);
            
            // Guildtag açıksa primary guild kontrolü de yap
            let hasPrimaryGuild = false;
            if(_set.guildtag) {
                try {
                    const memberData = await client.rest.get(`/guilds/${member.guild.id}/members/${member.id}`);
                    const primaryGuildData = memberData?.user?.primary_guild || {};
                    const primaryGuildId = primaryGuildData.identity_guild_id || null;
                    const identityEnabled = primaryGuildData.identity_enabled ?? null;
                    hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                } catch (err) {
                    // Hata olursa devam et
                }
            }
            
            if(hasTagInUsername || hasTagRole || hasPrimaryGuild) {
                // Tag varsa taglı ekle
                tagPrefix = _set.tag;
            } else {
                // Tag yoksa tagsız ekle (Tagsızsistem açık olmasa bile, type açıksa tagsız olmalı)
                if(_set.tagsiz) {
                    tagPrefix = _set.tagsiz;
                }
            }
        }
    } else {
        // Type kapalıysa
        // Guildtag açıksa primary guild kontrolü yap
        let hasPrimaryGuild = false;
        if(_set.guildtag) {
            try {
                const memberData = await client.rest.get(`/guilds/${member.guild.id}/members/${member.id}`);
                const primaryGuildData = memberData?.user?.primary_guild || {};
                const primaryGuildId = primaryGuildData.identity_guild_id || null;
                const identityEnabled = primaryGuildData.identity_enabled ?? null;
                hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
            } catch (err) {
                // Hata olursa devam et
            }
        }
        
        if(hasPrimaryGuild) {
            // Primary guild varsa tag ekle
            tagPrefix = _set.tag || "";
        } else if(_set.Tagsızsistem && _set.tagsiz) {
            // Primary guild yoksa ve tagsızsistem açıksa tagsız ekle
            tagPrefix = _set.tagsiz;
        }
    }
    
    return tagPrefix ? tagPrefix + " " : "";
}

// Rol tanımlama fonksiyonu (guildMemberAdd.js'den alındı, kayıtsız için uyarlandı)
async function rolTanımlama(üye, rol, _set) {
    let Mute = await Mutes.findOne({ _id: üye.id });
    let Vk = await VK.findOne({_id: üye.id});
    let Dc = await DC.findOne({_id: üye.id});
    let Stream = await STREAM.findOne({_id: üye.id});
    let startRoles = [...rol]

    if(Mute) startRoles.push(_set.muteRolü)
    if(_set.vkCezalıRolü && Vk) startRoles.push(_set.vkCezalıRolü)
    if(_set.dcCezalıRolü && Dc) startRoles.push(_set.dcCezalıRolü)
    if(_set.streamerCezalıRolü && Stream) startRoles.push(_set.streamerCezalıRolü)
    if(_set.type && üye.user.username.includes(_set.tag) && _set.tagRolü) startRoles.push(_set.tagRolü)
    await üye.roles.set(startRoles).then(async (wortex) => {})
}

module.exports = {
    Isim: "siktiringidin",
    Komut: ["siktiringidin", "herkesikayitsiz"],
    Kullanim: "siktiringidin",
    Aciklama: "Tüm kayıtlı üyeleri kayıtsıza atar, isimlerini düzenler ve rollerini kayıtsız yapar.",
    Kategori: "-",
    Extend: true,
    
   // @param {Client} client 
  onLoad: function (client) {

  },

   // @param {Client} client 
   // @param {Message} message 
   // @param {Array<String>} args 
  onRequest: async function (client, message, args) {
    // Ayarları çek (önce ayarları çekmemiz gerekiyor çünkü staff listesi orada)
    const _findServer = await Settings.findOne({ guildID: global.sistem.SERVER.ID });
    if (!_findServer) {
      return message.reply({ 
        embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Sunucu ayarları bulunamadı!`)] 
      }).then(s => setTimeout(() => s.delete().catch(err => {}), 5000));
    }
    
    const _set = _findServer.Ayarlar;
    
    // Bot owner ve staff kontrolü
    const botOwners = [
      message.guild?.ownerId,
      ...(global.sistem?.OWNERS || [])
    ].filter(Boolean);
    
    const isBotOwner = botOwners.includes(message.author.id);
    const isStaff = _set && _set.staff && Array.isArray(_set.staff) && _set.staff.includes(message.member.id);
    
    if (!isBotOwner && !isStaff) {
      return message.reply({ 
        embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu sadece bot sahibi ve staff kullanabilir.`)] 
      }).then(s => setTimeout(() => s.delete().catch(err => {}), 5000));
    }
    if (!_set || !_set.kayıtsızRolleri || !Array.isArray(_set.kayıtsızRolleri) || _set.kayıtsızRolleri.length === 0) {
      return message.reply({ 
        embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Kayıtsız rolleri ayarlanmamış!`)] 
      }).then(s => setTimeout(() => s.delete().catch(err => {}), 5000));
    }

    // Tüm üyeleri önbelleğe al
    await message.guild.members.fetch().catch(() => {});

    // Kayıtlı üyeleri bul (erkekRolleri veya kadınRolleri olanlar)
    let kayitliUyeler = message.guild.members.cache.filter(uye => {
      if (uye.user.bot) return false;
      if (!uye.manageable) return false;
      
      const hasErkekRol = _set.erkekRolleri && Array.isArray(_set.erkekRolleri) && _set.erkekRolleri.some(r => uye.roles.cache.has(r));
      const hasKadinRol = _set.kadınRolleri && Array.isArray(_set.kadınRolleri) && _set.kadınRolleri.some(r => uye.roles.cache.has(r));
      
      return hasErkekRol || hasKadinRol;
    });

    if (kayitliUyeler.size === 0) {
      return message.reply({ 
        embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Kayıtlı üye bulunamadı!`)] 
      }).then(s => setTimeout(() => s.delete().catch(err => {}), 5000));
    }

    const toplamUye = kayitliUyeler.size;
    let islenenUye = 0;
    let basarili = 0;
    let hataSayisi = 0;

    // Progress bar fonksiyonu
    function progressBar(value, maxValue, size, veri) {
        const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
        const emptyProgress = size - progress > 0 ? size - progress : 0;
        let progressStart;
        if(veri == 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlangıçBar)}`
        if(veri > 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlamaBar)}`
        const progressText = `${message.guild.emojiGöster(emojiler.Terfi.doluBar)}`.repeat(progress);
        const emptyProgressText = `${message.guild.emojiGöster(emojiler.Terfi.boşBar)}`.repeat(emptyProgress)
        const bar = progressStart + progressText + emptyProgressText + `${emptyProgress == 0 ? `${message.guild.emojiGöster(emojiler.Terfi.doluBitişBar)}` : `${message.guild.emojiGöster(emojiler.Terfi.boşBitişBar)}`}`;
        return bar;
    }

    const getProgressBar = (current, total) => {
      const percentage = Math.round((current / total) * 100);
      const bar = progressBar(current, total, 10, current);
      return `${bar} **${percentage}%**`;
    };

    // İşlem başladı mesajı (progress bar ile)
    let islemMesaji = await message.reply({ 
      embeds: [new genEmbed()
        .setDescription(`İşlem başladı, tüm kayıtlı üyeler kayıtsıza atılıyor...\n\n${getProgressBar(0, toplamUye)}\n\`•\` İşlenen: \`0/${toplamUye}\`\n\`•\` Başarılı: \`0\`\n\`•\` Hata: \`0\``)
        .setColor("Red")
      ] 
    });

    // Tüm kayıtlı üyeleri işle
    for (const [memberId, member] of kayitliUyeler) {
      islenenUye++;

      try {
        // İsim düzenleme - getTagPrefix kullan
        if (member && member.manageable) {
          let tagPrefix = await getTagPrefix(member, _set, client);
          let yeniIsim = _set.isimyas ? `${tagPrefix}İsim | Yaş` : `${tagPrefix}Kayıtsız`;
          await member.setNickname(yeniIsim).catch(() => {});
        }

        // Rolleri kayıtsız yap - rolTanımlama fonksiyonunu kullan
        await rolTanımlama(member, _set.kayıtsızRolleri, _set);
        
        basarili++;
      } catch (err) {
        hataSayisi++;
        console.error(`[SIKTIRINGIDIN] Hata (${member.user.username}):`, err.message);
      }

      // Her 10 üyede bir veya son üyede progress bar'ı güncelle
      if (islenenUye % 10 === 0 || islenenUye === toplamUye) {
        try {
          await islemMesaji.edit({
            embeds: [new genEmbed()
              .setDescription(`İşlem devam ediyor...\nTüm kayıtlı üyeler kayıtsıza atılıyor.\n\n${getProgressBar(islenenUye, toplamUye)}\n\`•\` İşlenen: \`${islenenUye}/${toplamUye}\`\n\`•\` Başarılı: \`${basarili}\`\n\`•\` Hata: \`${hataSayisi}\``)
              .setColor("Red")
            ]
          }).catch(() => {});
        } catch (err) {
          // Mesaj düzenleme hatası sessizce geç
        }
      }
    }

    // İşlem bitti mesajı (progress bar ile)
    let bitisEmbed = new genEmbed()
      .setDescription(`İşlem tamamlandı!\n\n${getProgressBar(islenenUye, toplamUye)}\n\`•\` Toplam işlenen üye: \`${islenenUye}\`\n\`•\` Başarılı: \`${basarili}\`\n\`•\` Hata: \`${hataSayisi}\``)
      .setColor("Green")
      .setFooter({text: 'Tüm kayıtlı üyeler kayıtsıza atıldı.'});

    if (islemMesaji) {
      await islemMesaji.edit({ embeds: [bitisEmbed] }).catch(err => {});
      setTimeout(() => {
        islemMesaji.delete().catch(err => {});
      }, 10000);
    } else {
      message.channel.send({ embeds: [bitisEmbed] }).then(x => setTimeout(() => {
        x.delete().catch(err => {});
      }, 10000));
    }

    message.react(message.guild.emojiGöster(global.emojiler.Onay) ? message.guild.emojiGöster(global.emojiler.Onay).id : undefined).catch(err => {});
  }
};
*/

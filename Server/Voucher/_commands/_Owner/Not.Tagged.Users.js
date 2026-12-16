const { Client, Message, EmbedBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = {
  Isim: "tagsızver",
  Komut: ["tagsızlarver"],
  Kullanim: "tagsızver",
  Aciklama: "",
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

    let familyRole = message.guild.roles.cache.get(global.roller.tagRolü);
    if (!familyRole) return message.reply('Tag rolü bulunamadı!').then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    const generateProgressBar = (p) => {
      const totalMiddle = 10;
      const emojilerArr = global.emojiler || {};
      const emptyStart = message.guild.emojiGöster(emojilerArr.Terfi?.başlangıçBar) || "░";
      const emptyMiddle = message.guild.emojiGöster(emojilerArr.Terfi?.boşBar) || "░";
      const emptyEnd = message.guild.emojiGöster(emojilerArr.Terfi?.boşBitişBar) || "░";
      const filledStart = message.guild.emojiGöster(emojilerArr.Terfi?.başlamaBar) || "█";
      const filledMiddle = message.guild.emojiGöster(emojilerArr.Terfi?.doluBar) || "█";
      const filledEnd = message.guild.emojiGöster(emojilerArr.Terfi?.doluBitişBar) || "█";

      if (p <= 0) return emptyStart + emptyMiddle.repeat(totalMiddle) + emptyEnd;
      if (p >= 1) return filledStart + filledMiddle.repeat(totalMiddle) + filledEnd;

      const filledCount = Math.floor(p * (totalMiddle + 2));
      let bar = "";
      for (let i = 0; i < (totalMiddle + 2); i++) {
        if (i === 0) bar += i < filledCount ? filledStart : emptyStart;
        else if (i === (totalMiddle + 1)) bar += i < filledCount ? filledEnd : emptyEnd;
        else bar += i < filledCount ? filledMiddle : emptyMiddle;
      }
      return bar;
    };

    // İşlem başladı mesajı
    let islemMesaji = await message.reply({
      embeds: [new genEmbed()
        .setAuthor({ name: "Senkronizasyon Başlatıldı", iconURL: client.user.displayAvatarURL() })
        .setDescription(`\n${generateProgressBar(0)} **%0**\n\n${message.guild.emojiGöster(emojiler.miniicon)} Üyeler API üzerinden taranıyor...\n${global.ayarlar.type ? "Tag sistemi açık: Taglı/Tagsız ayrımı yapılacak" : "Tag sistemi kapalı: Herkese tagsız verilecek"}`)
        .setColor("Gold")
      ],
      allowedMentions: { parse: [] }
    });

    let isimDuzeltilenler = 0;
    let rolVerilenler = 0;
    let rolAlinanlar = 0;
    let badgeEklenenler = 0;
    let badgeCikaranlar = 0;
    let lastTaggedMemberId = null;

    // Yönetici ve botları hariç tutma fonksiyonu
    const kontrolEt = (uye) => {
      return !uye.user.bot && // Bot değilse
        !uye.permissions.has(PermissionFlagsBits.Administrator) && // Yönetici yetkisi yoksa
        !global.roller.kurucuRolleri.some(rol => uye.roles.cache.has(rol)) // Kurucu rolü yoksa
    }

    let allMembersData = [];
    let after = null;

    // Tüm üyeleri API'den topluca çek
    try {
      do {
        const query = after ? `?limit=1000&after=${after}` : `?limit=1000`;
        const fetchedMembers = await client.rest.get(`/guilds/${message.guild.id}/members${query}`);
        if (!fetchedMembers || fetchedMembers.length === 0) break;
        allMembersData = allMembersData.concat(fetchedMembers);
        after = fetchedMembers.length === 1000 ? fetchedMembers[fetchedMembers.length - 1].user.id : null;
      } while (after);
    } catch (err) {
      return client.logger.log(`Üyeler çekilirken bir hata oluştu: ${err.message}`, "error");
    }

    const toplamUye = allMembersData.length;
    let kontrolEdilen = 0;
    const badgeMembers = new Set();
    const { getPrimaryGuild } = require("../../../../Global/Functions/PrimaryGuild");

    // Üyeleri 100'erli gruplar halinde işle (Hız ve rate limit dengesi için)
    const CHUNK_SIZE = 100;
    for (let i = 0; i < allMembersData.length; i += CHUNK_SIZE) {
      const chunk = allMembersData.slice(i, i + CHUNK_SIZE);

      await Promise.all(chunk.map(async (memberData) => {
        kontrolEdilen++;
        if (memberData.user.bot) return;

        const member = message.guild.members.cache.get(memberData.user.id);
        if (!member) return;
        if (!kontrolEt(member)) return;

        try {
          const { primaryGuildId, primaryGuildData } = getPrimaryGuild(memberData);
          const identityEnabled = primaryGuildData.identity_enabled ?? false;

          const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
          const hasTagRole = member.roles.cache.has(global.roller.tagRolü);

          // ========== BADGE SENKRONİZASYONU ==========
          if (global.ayarlar.guildtag) {
            // Badge var ama rol yok - ROL VER
            if (hasPrimaryGuild && !hasTagRole) {
              if (!(global.roller.jailRolü && member.roles.cache.has(global.roller.jailRolü)) &&
                !(global.roller.yasaklıTagRolü && member.roles.cache.has(global.roller.yasaklıTagRolü)) &&
                !(global.roller.underworldRolü && member.roles.cache.has(global.roller.underworldRolü))) {

                try {
                  if (global.roller.tagRolü) {
                    await member.roles.add(global.roller.tagRolü);
                  }
                  rolVerilenler++;
                } catch (err) { }

                // İsim değiştirme
                if (global.ayarlar.tag && member.manageable) {
                  try {
                    let currentName = member.displayName || member.user.username;
                    let cleanName = currentName.replace(new RegExp(`^(?:${global.ayarlar.tag}|${global.ayarlar.tagsiz})+\\s*`, "gi"), "").trim();
                    if (!cleanName || cleanName.length === 0) cleanName = member.user.username;
                    let yeniNick = `${global.ayarlar.tag} ${cleanName}`.substring(0, 32).trim();
                    if (member.displayName !== yeniNick) {
                      await member.setNickname(yeniNick);
                      isimDuzeltilenler++;
                    }
                  } catch (err) { }
                }
                lastTaggedMemberId = member.id;
                badgeEklenenler++;
                badgeMembers.add(member.id);
              }
            }
            // Badge yok ama rol var - ROL ÇEK
            else if (!hasPrimaryGuild && hasTagRole) {
              if (!(global.roller.jailRolü && member.roles.cache.has(global.roller.jailRolü)) &&
                !(global.roller.yasaklıTagRolü && member.roles.cache.has(global.roller.yasaklıTagRolü)) &&
                !(global.roller.underworldRolü && member.roles.cache.has(global.roller.underworldRolü))) {

                if (!(global.ayarlar.type && global.ayarlar.tag && member.user.username.includes(global.ayarlar.tag))) {
                  // İsim değiştirme
                  if (global.ayarlar.tagsiz && member.manageable) {
                    try {
                      let currentName = member.displayName || member.user.username;
                      let cleanName = currentName.replace(new RegExp(`^(?:${global.ayarlar.tag}|${global.ayarlar.tagsiz})+\\s*`, "gi"), "").trim();
                      if (!cleanName || cleanName.length === 0) cleanName = member.user.username;
                      let newName = `${global.ayarlar.tagsiz} ${cleanName}`.substring(0, 32).trim();
                      if (member.displayName !== newName) {
                        await member.setNickname(newName);
                        isimDuzeltilenler++;
                      }
                    } catch (err) { }
                  }

                  // ROL AL
                  try {
                    if (typeof member.removeTagged === 'function') member.removeTagged();
                    if (global.ayarlar.yetkiliTaglıAlım === true) {
                      if (typeof member.removeStaff === 'function') member.removeStaff();
                      if (global.ayarlar.taglıalım && !member.roles.cache.has(global.roller.boosterRolü)) {
                        await member.voice.disconnect().catch(() => { });
                        if (global.roller.kayıtsızRolleri) await member.setRoles(global.roller.kayıtsızRolleri).catch(() => { });
                      } else {
                        let tagRol = message.guild.roles.cache.get(global.roller.tagRolü);
                        if (tagRol) {
                          let yuksekRoller = member.roles.cache.filter(rol => tagRol.position <= rol.position && rol.id !== global.roller.boosterRolü);
                          if (yuksekRoller.size > 0) await member.roles.remove(yuksekRoller).catch(() => { });
                        }
                      }
                    }
                    if (global.roller.tagRolü) await member.roles.remove(global.roller.tagRolü);
                    rolAlinanlar++;
                  } catch (err) { }
                  badgeCikaranlar++;
                }
              }
            } else if (hasPrimaryGuild) {
              badgeMembers.add(member.id);
            }
          }

          // ========== NORMAL TAG KONTROLÜ ==========
          if (global.ayarlar.type) {
            if (!badgeMembers.has(member.id)) {
              // Tagı olup ismi tagsız olanlar
              if (member.user.username.includes(global.ayarlar.tag) && (!member.displayName.includes(global.ayarlar.tag) || member.displayName.includes(global.ayarlar.tagsiz))) {
                let yeniIsim = member.displayName.replace(global.ayarlar.tagsiz, "");
                if (!yeniIsim.includes(global.ayarlar.tag)) yeniIsim = `${global.ayarlar.tag} ${yeniIsim}`;
                await member.setNickname(yeniIsim.substring(0, 32).trim()).catch(() => { });
                if (!member.roles.cache.has(global.roller.tagRolü)) {
                  await member.roles.add(global.roller.tagRolü).catch(() => { });
                  rolVerilenler++;
                }
                isimDuzeltilenler++;
              }
              // Tagı olmayıp ismi taglı olanlar
              else if (!member.user.username.includes(global.ayarlar.tag) && (member.displayName.includes(global.ayarlar.tag) || !member.displayName.includes(global.ayarlar.tagsiz))) {
                if (!hasPrimaryGuild) {
                  let yeniIsim = member.displayName.replace(global.ayarlar.tag, "").trim();
                  if (!yeniIsim.includes(global.ayarlar.tagsiz)) yeniIsim = `${global.ayarlar.tagsiz} ${yeniIsim}`;
                  await member.setNickname(yeniIsim.substring(0, 32).trim()).catch(() => { });
                  if (member.roles.cache.has(global.roller.tagRolü)) {
                    await member.roles.remove(global.roller.tagRolü).catch(() => { });
                    rolAlinanlar++;
                  }
                  isimDuzeltilenler++;
                }
              }
              // Tagı olup rolü olmayanlar
              else if (member.user.username.includes(global.ayarlar.tag) && !member.roles.cache.has(global.roller.tagRolü)) {
                await member.roles.add(global.roller.tagRolü).catch(() => { });
                rolVerilenler++;
              }
              // Tagı olmayıp rolü olanlar
              else if (!member.user.username.includes(global.ayarlar.tag) && member.roles.cache.has(global.roller.tagRolü)) {
                if (!hasPrimaryGuild) {
                  await member.roles.remove(global.roller.tagRolü).catch(() => { });
                  rolAlinanlar++;
                }
              }
            }
          } else {
            // Tag sistemi kapalı - Herkese tagsız ver
            if (!hasPrimaryGuild && (!member.displayName.includes(global.ayarlar.tagsiz) || member.displayName.includes(global.ayarlar.tag))) {
              let yeniIsim = member.displayName.replace(global.ayarlar.tag, "").trim();
              if (!yeniIsim.includes(global.ayarlar.tagsiz)) yeniIsim = `${global.ayarlar.tagsiz} ${yeniIsim}`;
              await member.setNickname(yeniIsim.substring(0, 32).trim()).catch(() => { });
              if (member.roles.cache.has(global.roller.tagRolü)) {
                await member.roles.remove(global.roller.tagRolü).catch(() => { });
                rolAlinanlar++;
              }
              isimDuzeltilenler++;
            }
          }
        } catch (err) { }
      }));

      // Her chunk sonunda mesajı güncelle ve ilerleme çubuğu göster
      const perc = (kontrolEdilen / toplamUye);
      await islemMesaji.edit({
        embeds: [new genEmbed()
          .setTitle("🔍 Senkronizasyon Devam Ediyor...")
          .setDescription(`\n${generateProgressBar(perc)} **%${(perc * 100).toFixed(1)}**\n\n**İstatistikler:**\n\` • \` İncelenen: \` ${kontrolEdilen} / ${toplamUye} \` üye\n\` • \` İsim Düzeltilen: \` ${isimDuzeltilenler} \` kişi\n\` • \` Rol Verilen: \` ${rolVerilenler} \` kişi\n\` • \` Rol Alınan: \` ${rolAlinanlar} \` kişi`)
          .setColor("Gold")
        ],
        allowedMentions: { parse: [] }
      }).catch(() => { });
    }

    // Son olarak lastTagged güncellemesini tek seferde yap
    if (lastTaggedMemberId) {
      await GUILD_SETTINGS.updateOne({ guildID: message.guild.id }, { $set: { [`Caches.lastTagged`]: lastTaggedMemberId } }, { upsert: true });
    }

    // İşlem bitti mesajı
    let bitisEmbed = new genEmbed()
      .setTitle("✅ Senkronizasyon Tamamlandı")
      .setDescription(`${global.ayarlar.type ? "Tag sistemi açık olduğu için taglı/tagsız ayrımı yapıldı." : "Tag sistemi kapalı olduğu için herkese tagsız verildi."}

\`•\` İsimleri düzeltilen üye sayısı: \`${isimDuzeltilenler}\`
\`•\` Family rolü verilen üye sayısı: \`${rolVerilenler}\`
\`•\` Family rolü alınan üye sayısı: \`${rolAlinanlar}\`${global.ayarlar.guildtag ? `\n\`•\` Badge kontrolü - Eklenen: \`${badgeEklenenler}\`, Çıkarılan: \`${badgeCikaranlar}\`` : ''}`)
      .setColor("Green")
      .setFooter({ text: 'Tüm üyeler başarıyla tarandı.' });

    await islemMesaji.edit({ embeds: [bitisEmbed], allowedMentions: { parse: [] } }).catch(err => { });
    setTimeout(() => {
      islemMesaji.delete().catch(err => { });
    }, 15000);

    let onayEmoji = message.guild.emojiGöster(global.emojiler.Onay);
    message.react(onayEmoji.id ? onayEmoji.id : "✅").catch(err => { });
  }
};
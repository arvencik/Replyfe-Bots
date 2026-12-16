const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits, ChannelType, MediaGalleryBuilder, ThumbnailBuilder, SectionBuilder, ComponentType } = require("discord.js");
const { genEmbed } = require('../../../../Global/Init/Embed');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Invite = require('../../../../Global/Databases/Schemas/Global.Guild.Invites')
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs')
const Heykeller = require('../../../../Global/Databases/Schemas/Others/Middle.Heykels')
let statConfig;
const moment = require('moment');
require("moment-duration-format");
const saatDakikaCevir = (date) => moment.duration(date).format("H [saat,] m [dakika]");

// Rol menülerini gönderir. Discord geçersiz emoji yüzünden reddederse hatayı loglar,
// botun erişemediği özel emojileri çıkarıp menüyü tekrar gönderir.
async function menuGonder(channel, payload) {
  try {
    return await channel.send(payload);
  } catch (err) {
    if (err?.code !== 50035) {
      console.error('[seçenek] Menü gönderilemedi:', err?.message);
      return null;
    }
    console.error('[seçenek] Menü reddedildi, erişilemeyen emojiler çıkarılıp tekrar deneniyor:', err.message);
    const temizle = (node) => {
      if (Array.isArray(node)) return node.map(temizle);
      if (!node || typeof node !== 'object') return node;
      const kopya = {};
      for (const [k, v] of Object.entries(node)) {
        if (k === 'emoji' && v?.id && !channel.client.application?.emojis?.cache?.has(v.id)) continue;
        kopya[k] = temizle(v);
      }
      return kopya;
    };
    const components = payload.components.map(c => temizle(typeof c.toJSON === 'function' ? c.toJSON() : c));
    return channel.send({ ...payload, components }).catch(e => {
      console.error('[seçenek] Menü tekrar denemede de gönderilemedi:', e?.message);
      return null;
    });
  }
}
require("moment-timezone");
const table = require('table');
const dcmodal = require('discord-modals');
const {
  Modal,
  TextInputComponent,
  showModal
} = dcmodal;dcmodal(client)

let özellikler = [
  { name: "oğlak", type: "burç" },
  { name: "kova", type: "burç" },
  { name: "balık", type: "burç" },
  { name: "koç", type: "burç" },
  { name: "boğa", type: "burç" },
  { name: "ikizler", type: "burç" },
  { name: "yengeç", type: "burç" },
  { name: "aslan", type: "burç" },
  { name: "başak", type: "burç" },
  { name: "terazi", type: "burç" },
  { name: "akrep", type: "burç" },
  { name: "yay", type: "burç" },

  { name: "lovers", type: "ilişki" },
  { name: "alone", type: "ilişki" },

  { name: "pembe", type: "renkler" },
  { name: "mavi", type: "renkler" },
  { name: "turuncu", type: "renkler" },
  { name: "kırmızı", type: "renkler" },
  { name: "mor", type: "renkler" },
  { name: "beyaz", type: "renkler" },
  { name: "sarı", type: "renkler" },
  { name: "yeşil", type: "renkler" },
  { name: "siyah", type: "renkler" },

  { name: "dc", type: "oyun" },
  { name: "vk", type: "oyun" },

  { name: "bestFriendRolü", type: "diğer" },

  { name: "fenerbahçe", type: "takım" },
  { name: "beşiktaş", type: "takım" },
  { name: "galatasaray", type: "takım" },
  { name: "trabzonspor", type: "takım" },



  // Tekil, Rol, Kanal, Roller, Acmali, Cogul
];
module.exports = {
  Isim: "seçenek",
  Komut: ["seçeneksistem"],
  Kullanim: "",
  Aciklama: "",
  Kategori: "-",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    client.on('modalSubmit', async (modal) => {
      statConfig = require('../../../../Global/Plugins/Staff/Sources/_settings')
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) {
        await modal.deferReply({ flags: MessageFlags.Ephemeral })
        return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
      }
      let uye = guild.members.cache.get(modal.user.id)
      if (!uye) {
        await modal.deferReply({ flags: MessageFlags.Ephemeral })
        return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
      }
      if (modal.customId == "istekoneri") {
        const text = modal.getTextInputValue('textIstekOneri');
        let logKanalı = guild.kanalBul("istek-öneri-log")
        if (!logKanalı) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
          return await modal.followUp({ content: `İstek-Öneri kanalı bulunmadığından dolayı, işleminize devam edemiyoruz. ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
        await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
        let embed = new genEmbed().setFooter({ text: `${uye.user.username} • Yeni ${ayarlar.serverName} İstek/Öneri`, iconURL: uye.user.avatarURL({}) })
        let Etiket;
        if (roller && roller.Buttons && roller.Buttons.istekÖneriŞikayetSorumlusu) Etiket = `${uye.guild.roles.cache.get(roller.Buttons.istekÖneriŞikayetSorumlusu)}`
        logKanalı.send({
          content: Etiket ? Etiket : null, embeds: [embed.setDescription(`**Merhaba!** ${ayarlar.serverName} Yönetimi
${uye} isimli üyenin <t:${String(Date.now()).slice(0, 10)}:F> tarihinde aşağıda istek veya önerisi belirtilmiştir.`)
            .addFields({ name: `İçerik`, value: `${text}` })
          ]
        }).catch(err => { })
        await modal.followUp({ content: `Başarıyla istek veya öneriniz yönetime iletilmiştir. Teşekkür Ederiz! ${guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral }).catch(() => { });
      }
      if (modal.customId == "botsorun") {
        const text = modal.getTextInputValue('textsorun');
        let logKanalı = guild.kanalBul("bot-sorun-log")
        if (!logKanalı) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
          return await modal.followUp({ content: `Bot sorun kanalı bulunmadığından dolayı, işleminize devam edemiyoruz. ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
        await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
        let embed = new genEmbed().setFooter({ text: `${uye.user.username} • Yeni Bot Sorun Bildirimi`, iconURL: uye.user.avatarURL({}) })
        logKanalı.send({
          content: `<@1131970165152698388>`, embeds: [embed.setDescription(`**Merhaba!** ${ayarlar.serverName} Yönetimi
${uye} isimli üyenin <t:${String(Date.now()).slice(0, 10)}:F> tarihinde aşağıda bot sorunu bildirdi.`)
            .addFields({ name: `İçerik`, value: `${text}` })
          ]
        }).catch(err => { })
        await modal.followUp({ content: `Başarıyla bot sorunu arven'e iletilmiştir. Teşekkür Ederiz! ${guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral }).catch(() => { });
      }
      if (modal.customId == "soruncozmecagir") {
        const sorun = modal.getTextInputValue('sorun');
        const hakkında = modal.getTextInputValue('hakkında');
        let logKanalı = guild.kanalBul("şikayet-log")
        if (!logKanalı) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
          return await modal.followUp({ content: `Şikayet kanalı bulunmadığından dolayı, işleminize devam edemiyoruz. ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
        await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
        let yetkiliRol = uye.guild.roles.cache.get(roller.altilkyetki);
        let uyeUstRol = uye.guild.roles.cache.get(uye.roles.highest.id)

        let embed = new genEmbed().setFooter({ text: `${uye.user.username} • Yeni ${ayarlar.serverName} Sorun Çözme Çağırma Formu`, iconURL: uye.user.avatarURL({}) })
        logKanalı.send({
          content: `${roller.sorunÇözmeciler.map(x => uye.guild.roles.cache.get(x)).join(", ")}`, embeds: [embed.setDescription(`${uye} isimli cezalı bir üye sorun çözme çağırmak istiyor. Aktif olan sorun çözmecilerimizin bu olaya bakmasını istiyorum.`)
            .addFields(
              { name: "Sorun Tipi", value: `> ${sorun}` },
              { name: "Sorun", value: `> ${hakkında}` }
            )
          ]
        }).catch(err => { })
        await modal.followUp({ content: `Başarıyla sorun çözmeye hatalı bildiri iletilmiştir. Teşekkür Ederiz! ${guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral }).catch(() => { });
      }
      if (modal.customId == "ybasvuru") {
        const isimyas = modal.getTextInputValue('isimyas');
        const refernas = modal.getTextInputValue('referans');
        const aktiflik = modal.getTextInputValue('aktiflik');
        const yarar = modal.getTextInputValue('yarar');
        const hakkında = modal.getTextInputValue('hakkında');

        let logKanalı = guild.kanalBul("başvuru-log")
        if (!logKanalı) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
          return await modal.followUp({ content: `Başvuru kanalı bulunmadığından dolayı, işleminize devam edemiyoruz. ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
        await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
        let Database = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        let ayarlar2 = (Database && Database.Ayarlar) ? Database.Ayarlar : ayarlar
        let yetkiliRol = uye.guild.roles.cache.get(roller.altilkyetki);
        let uyeUstRol = uye.guild.roles.cache.get(uye.roles.highest.id)
        if (yetkiliRol && yetkiliRol.rawPosition < uyeUstRol.rawPosition) {
          return await modal.followUp({ content: `Yetkili olduğunuzdan dolayı, işleminize devam edemiyoruz. ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
        if (!yetkiliRol) {
          console.log(`⚠️ Uyarı: Yetkili rol sistemi henüz ayarlanmamış. (roller.altilkyetki bulunamadı)`)
        }

        // Tag/Badge kontrolü - Başvuru yapabilme kontrolü
        const hasNameTag = ayarlar2.tag && uye.user.username.includes(ayarlar2.tag);
        let hasPrimaryGuild = false;
        try {
          const memberData = await client.rest.get(`/guilds/${guild.id}/members/${uye.id}`);
          const primaryGuildData = memberData?.user?.primary_guild || {};
          const primaryGuildId = primaryGuildData.identity_guild_id || null;
          const identityEnabled = primaryGuildData.identity_enabled ?? null;
          const isIdentityActive = identityEnabled === true;
          const matchesGuild = global.isGuildTagPrimaryGuildId(primaryGuildId);
          hasPrimaryGuild = isIdentityActive && matchesGuild;
        } catch (err) {
          // Hata durumunda sessizce devam et
        }

        // tagsızsistem ve guildtag açıksa: Sadece primary guild kontrolü (öncelikli)
        if (ayarlar2.Tagsızsistem && ayarlar2.guildtag) {
          if (!hasPrimaryGuild) {
            return await modal.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Başvuru yapabilmek için guild badge (primary guild) ayarlanmış olmalıdır! ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
          }
        }
        // type AÇIK + guildtag AÇIK: Primary guild eşleşmesi VEYA isimde tag olmalı
        else if (ayarlar2.type && ayarlar2.guildtag) {
          const canApply = hasNameTag || hasPrimaryGuild;
          if (!canApply) {
            return await modal.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Başvuru yapabilmek için isminizde **${ayarlar2.tag}** bulunmalı veya guild badge (primary guild) ayarlanmış olmalıdır! ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
          }
        }
        // type KAPALI + guildtag AÇIK: Sadece primary guild kontrolü
        else if (!ayarlar2.type && ayarlar2.guildtag) {
          if (!hasPrimaryGuild) {
            return await modal.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Başvuru yapabilmek için guild badge (primary guild) ayarlanmış olmalıdır! ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral }).catch(() => { });
          }
        }
        let embed = new genEmbed().setFooter({ text: `${uye.user.username} • Yeni ${ayarlar2.serverName} Yetkili Başvurusu`, iconURL: uye.user.avatarURL({}) })
        let Etiket;
        // Önce yükselticiRoller kontrol et, yoksa kurucuRolleri kullan
        if (roller && roller.yükselticiRoller && roller.yükselticiRoller.length > 0) {
          Etiket = roller.yükselticiRoller.map(x => guild.roles.cache.get(x)).filter(Boolean);
        } else if (roller && roller.kurucuRolleri && roller.kurucuRolleri.length > 0) {
          Etiket = roller.kurucuRolleri.map(x => guild.roles.cache.get(x)).filter(Boolean);
        }
        // Eğer Buttons rolleri varsa onları da ekle
        if (ayarlar2 && roller.Buttons) {
          const genelSorumlular = Array.isArray(roller.Buttons.genelSorumlular) ? roller.Buttons.genelSorumlular : [];
          const sorumlulukSorumlusu = Array.isArray(roller.Buttons.sorumlulukSorumlusu) ? roller.Buttons.sorumlulukSorumlusu : [];
          const buttonRolleri = [...genelSorumlular, ...sorumlulukSorumlusu].map(x => guild.roles.cache.get(x)).filter(Boolean);
          if (buttonRolleri.length > 0) Etiket = Etiket ? [...Etiket, ...buttonRolleri] : buttonRolleri;
        }
        logKanalı.send({
          content: `${Etiket && Etiket.length > 0 ? Etiket.join(", ") : ""}`, embeds: [embed.setDescription(`**Merhaba!** ${Etiket && Etiket.length > 0 ? Etiket.join(", ") : ayarlar2.serverName}

${uye} (**\`${isimyas}\`**) isimli üyesinin yaptığı <t:${String(Date.now()).slice(0, 10)}:F> tarihindeki yetkili başvurusunun detayları aşağıda görüntülenmiştir.`)
            .addFields(
              { name: `Referans Bilgisi`, value: `${refernas ? `${guild.members.cache.find(x => (x.user.displayName || x.user.username) == refernas || x.user.username.includes(refernas) || x.id == refernas) ? guild.members.cache.find(x => (x.user.displayName || x.user.username) == refernas || x.user.username.includes(refernas) || x.id == refernas) : `${refernas}`}` : "Bir referans belirtilmemiş."}` },
              { name: `Yetkilik Geçmiş Bilgisi`, value: `${aktiflik}` },
              { name: `Yaptırım Bilgisi`, value: `${yarar}` },
              { name: `Hakkında`, value: `${hakkında}` }
            )
          ]
        }).catch(err => { })
        await modal.followUp({ content: `Başarıyla yetkili başvuru kaydınız alınmıştır en kısa süreçte sizlere ulaşacağız, lütfen özel mesaj kutunuzu herkese açık yapın. ${guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral }).catch(() => { });
      }
    });

    client.on('interactionCreate', async interaction => {
      // Sadece button interaction'ları işle
      if (!interaction.isButton()) return;

      let GameMap = new Map([
        ["cezaListesi", roller.teyitciRolleri],
        ["lastPunitives", roller.teyitciRolleri],
        ["cezaPuanim", roller.teyitciRolleri],
        ["II", "123"],
        ["III", "123"],
        ["IV", "123"],
        ["V", "123"],
        ["VI", "123"],
        ["VII", "123"],
        ["VIII", "123"],
        ["IX", "123"],
        ["bestFriend", roller.Buttons ? roller.Buttons.bestFriendRolü ? roller.Buttons.bestFriendRolü : "123" : "123"],

      ])
      let name = interaction.customId
      let guild = client.guilds.cache.get(sistem.SERVER.ID)
      if (!guild) return;
      let member = guild.members.cache.get(interaction.user.id)
      if (!GameMap.has(name) || !member) return;
      let panelAck = false;
      try {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        panelAck = true;
      } catch (e) {
        if (e.code === 10062) return;
        console.error(`[BUTTON_CREATE_PANEL] deferReply hatası:`, e);
      }
      let Cezalar = await Punitives.find({ Member: member.id })
      let InviteData = await Invite.findOne({ guildID: member.guild.id, userID: member.user.id });
      let returnText;
      if (name == "bestFriend") {
        let heykelKontrol = await Heykeller.findOne({ _id: member.id })
        if (!heykelKontrol) {
          returnText = `**Üzgünüm!** Yakın arkadaş  listesine girebilmek için listeye eklenmen gerekli. Lütfen daha sonra tekrar deneyin! ${member.guild.emojiGöster(emojiler.Iptal)}`
        } else if (heykelKontrol) {
          if (roller.Buttons.bestFriendRolü && member.roles.cache.has(roller.Buttons.bestFriendRolü)) {
            returnText = `${member.guild.emojiGöster(emojiler.Iptal)} **Alınmış!** Daha önce alındığı için 00:00 Saatini beklemelisin.`
          } else if (roller.Buttons.bestFriendRolü && !member.roles.cache.has(roller.Buttons.bestFriendRolü)) {
            member.roles.add(roller.Buttons.bestFriendRolü)
            returnText = `**Başarılı!** Artık Sende Bir Yakın Arkadaş Oldun!  ${member.guild.emojiGöster(emojiler.Onay)}`
          }
        }

      }
      if (name == "cezaListesi") {
        let data = [["ID", "🔵", "Ceza Tarihi", "Ceza Türü", "Ceza Sebebi"]];
        data = data.concat(Cezalar.map(value => {
          return [
            `#${value.No}`,
            `${value.Active == true ? `${appEmoji("wortexonay")}` : `${member.guild.emojiGöster(emojiler.Onay)}`}`,
            `${tarihsel(value.Date)}`,
            `${value.Type}`,
            `${value.Reason}`
          ]
        }));
        let veriler = table.table(data, {
          columns: { 0: { paddingLeft: 1 }, 1: { paddingLeft: 1 }, 2: { paddingLeft: 1 }, 3: { paddingLeft: 1, paddingRight: 1 }, },
          border: table.getBorderCharacters(`void`),
          drawHorizontalLine: function (index, size) {
            return index === 0 || index === 1 || index === size;
          }
        });
        returnText = `\`\`\`fix
${await Punitives.findOne({ Member: member.id }) ? veriler : `Tebrikler! ${member.guild.name} sunucusun da sana ait ceza bilgisine ulaşılamadı.`}\`\`\``
      }

      if (name == "lastPunitives") {
        let sesMute = await Punitives.find({ Member: member.id, Active: true, Type: "Ses Susturulma" })
        let chatMute = await Punitives.find({ Member: member.id, Active: true, Type: "Metin Susturulma" })
        let Cezali = await Punitives.find({ Member: member.id, Active: true, Type: "Cezalandırılma" })
        let aktifCezalarList = []
        if (Cezali) Cezali.forEach(ceza => {
          aktifCezalarList.push({
            No: ceza.No,
            Tip: ceza.Type,
            Yetkili: ceza.Staff ? member.guild.members.cache.get(ceza.Staff) ? member.guild.members.cache.get(ceza.Staff) : `<@${ceza.Staff}>` : ayarlar.serverName,
            Atılan: ceza.Duration ? moment.duration(ceza.Duration - Date.now()).format("H [Saat], m [Dakika] s [Saniye]") : "Kalıcı",
            Kalkma: `${moment.duration(ceza.Duration - Date.now()).format("H [saat], m [dakika] s [saniye]")} kaldı.`
          })
        })
        if (sesMute) sesMute.forEach(ceza => {
          aktifCezalarList.push({
            No: ceza.No,
            Tip: ceza.Type,
            Yetkili: ceza.Staff ? member.guild.members.cache.get(ceza.Staff) ? member.guild.members.cache.get(ceza.Staff) : `<@${ceza.Staff}>` : ayarlar.serverName,
            Atılan: ceza.Duration ? moment.duration(ceza.Duration - Date.now()).format("H [Saat], m [Dakika] s [Saniye]") : "Kalıcı",
            Kalkma: `${moment.duration(ceza.Duration - Date.now()).format("H [saat], m [dakika] s [saniye]")} kaldı.`
          })
        })
        if (chatMute) chatMute.forEach(ceza => {
          aktifCezalarList.push({
            No: ceza.No,
            Tip: ceza.Type,
            Yetkili: ceza.Staff ? member.guild.members.cache.get(ceza.Staff) ? member.guild.members.cache.get(ceza.Staff) : `<@${ceza.Staff}>` : ayarlar.serverName,
            Atılan: ceza.Duration ? moment.duration(ceza.Duration - Date.now()).format("H [Saat], m [Dakika] s [Saniye]") : "Kalıcı",
            Kalkma: `${ceza.Duration ? moment.duration(ceza.Duration - Date.now()).format("H [Saat], m [Dakika] s [Saniye]") : "Kalıcı"}`
          })
        })

        returnText = `${aktifCezalarList ?
          aktifCezalarList.map(x => `${member.guild.emojiGöster(emojiler.Iptal)} ${x.Yetkili} tarafından **${x.Atılan}** süresince işlenen "__#${x.No}__" numaralı "__${x.Tip}__" türündeki cezalandırmanın kalkmasına **${x.Kalkma}** kaldı.`).join("\n")
          : `${member.guild.emojiGöster(emojiler.Onay)} Tebrikler! \`${member.guild.name}\` sunucusunda size ait aktif aktif cezaya ulaşılamadı.`}`
      }

      if (name == "cezaPuanim") {
        let cezaPuanı = await member.cezaPuan()
        returnText = `${member.guild.name} sunucunda **${await member.cezaPuan()}** ceza puanın bulunmakta.`
      }
      // Önce deferReply ile token uzatıldı; ağır işlerden sonra editReply (10062 önlemi)
      try {
        const finalText = returnText ? returnText : `${member.guild.emojiGöster(emojiler.Onay)} Tebrikler! \`${member.guild.name}\` sunucusunda size ait aktif cezaya ulaşılamadı.`;
        const slice = finalText.length > 2000 ? finalText.slice(0, 1997) + '...' : finalText;
        if (panelAck) {
          await interaction.editReply({ content: slice }).catch(err => {
            if (err.code !== 10062) console.error(`[BUTTON_CREATE_PANEL] editReply hatası:`, err);
          });
        } else if (interaction.replied || interaction.deferred) {
          await interaction.followUp({ content: slice, flags: MessageFlags.Ephemeral }).catch(err => {
            console.error(`[BUTTON_CREATE_PANEL] followUp hatası:`, err);
          });
        } else {
          await interaction.reply({ content: slice, flags: MessageFlags.Ephemeral }).catch(err => {
            console.error(`[BUTTON_CREATE_PANEL] reply hatası:`, err);
          });
        }
      } catch (err) {
        console.error(`[BUTTON_CREATE_PANEL] Interaction yanıt hatası:`, err);
      }

    });
    client.on('interactionCreate', async (i) => {
      let member = await i.guild.members.cache.get(i.user.id)
      if (i.customId == "canlidestek") {
        let canlıDestekBul = i.guild.kanalBul("canlı-destek")
        if (!canlıDestekBul) return i.reply({ flags: MessageFlags.Ephemeral, content: `Canlı destek sistemi kurulu olmadığından dolayı işleminize devam edilemiyor. ${cevaplar.prefix}` })
        const canlıDestekKategorisi = canlıDestekBul.parentId
        let canlıDestekRolü = []
        Array.from(i.guild.roles.cache.values()).filter(x => x.name.includes("Canlı Destek")).map(x => canlıDestekRolü.push(x.id))

        const evet = new ButtonBuilder()
          .setCustomId("evt")
          .setLabel("Evet")
          .setStyle(ButtonStyle.Success)

        const hayır = new ButtonBuilder()
          .setCustomId("hyr")
          .setLabel("Hayır")
          .setStyle(ButtonStyle.Danger)

        const onay = new ButtonBuilder()
          .setCustomId("onayla")
          .setLabel("Canlı Desteği Onayla")
          .setStyle(ButtonStyle.Success)

        const red = new ButtonBuilder()
          .setCustomId("reddet")
          .setLabel("Reddet")
          .setStyle(ButtonStyle.Danger)

        const dk = new ButtonBuilder()
          .setCustomId("kapatCanliDestek")
          .setLabel("Desteği Sonlandır")
          .setStyle(ButtonStyle.Secondary)
          .setEmoji("🎫")

        const row2 = new ActionRowBuilder()
          .addComponents([evet, hayır])

        const row3 = new ActionRowBuilder()
          .addComponents([onay, red])

        const row31 = new ActionRowBuilder()
          .addComponents([dk])

        await i.reply({ embeds: [new genEmbed().setDescription(`Canlı desteğe bağlanmak istediğinize emin misiniz?`).setFooter(`gereksiz isteklerde yaptırım uygulanacaktır.`)], components: [row2], flags: MessageFlags.Ephemeral });
        var filter = (c) => c.user.id && i.user.id
        let collector = i.channel.createMessageComponentCollector({ filter: filter, max: 1, time: 30000 })
        collector.on('collect', async (collect) => {
          if (collect.customId == "evt") {
            await i.editReply({ embeds: [new genEmbed().setDescription(`Canlı destek ekibimize bildirdik, sizi canlı destek ekibine aktarıyorum. Lütfen bekleyin!`)], components: [], flags: MessageFlags.Ephemeral });
            let logKanalı = i.guild.kanalBul("canlı-destek")
            if (logKanalı) logKanalı.send({ content: `${canlıDestekRolü.map(x => i.guild.roles.cache.get(x)).join(", ")}`, embeds: [new genEmbed().setDescription(`${member} üyesi canlı desteğe bağlanmak istiyor. Kabul ediyor musunuz?`)], components: [row3] }).then(async (msg) => {
              var filter = (i) => {
                let uyecik = i.guild.members.cache.get(i.user.id)
                return canlıDestekRolü.some(x => uyecik.roles.cache.has(x))
              }
              let collector2 = msg.createMessageComponentCollector({ componentType: ComponentType.Button, max: 1 });
              collector2.on("collect", async (interaction) => {
                if (interaction.customId == "onayla") {
                  msg.edit({
                    content: null,
                    embeds: [new genEmbed().setDescription(`${member} üyesinin canlı desteği <t:${String(Date.now()).slice(0, 10)}:F> tarihinde ${interaction.user} tarafından onaylandı. ${member.guild.emojiGöster(emojiler.Onay)}`)],
                    components: []
                  })

                  member.guild.channels.create({
                    name: `${member.user.username}-destek`,
                    parent: canlıDestekKategorisi,
                    topic: member.id,
                    permissionOverwrites: [{
                      id: member,
                      allow: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.ViewChannel],
                    },

                    {
                      id: interaction.user,
                      allow: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.ViewChannel],
                    },
                    {
                      id: member.guild.roles.everyone,
                      deny: [PermissionFlagsBits.ViewChannel],
                    },
                    ],
                    type: 'text',
                  }).then(async c => {
                    c.send({
                      embeds: [new genEmbed().setDescription(`Canlı destek kanalı başarıyla oluşturuldu.
**NOT:** Canlı destek almaktan vaz geçerseniz veya destek bitti ise aşağıda ki düğmeyi kullanabilirsiniz.`).setFooter(`bu canlı destek 5 dakika sonra kapatılacaktır.`)],
                      components: [row31]
                    }).then(async (cmsg) => {
                      let collectorcuk = cmsg.createMessageComponentCollector({ time: 60000 * 5 })
                      collectorcuk.on('collect', async (inte) => {
                        if (inte.customId == "kapatCanliDestek") {
                          inte.deferUpdate().catch(err => { })
                          cmsg.edit({ embeds: [new genEmbed().setDescription(`${cmsg.guild.emojiGöster(emojiler.Onay)} ${inte.user} tarafından canlı destek kapatıldı. 10 Saniye içerisinde kanal yok olacaktır.`)], components: [] })
                          setTimeout(() => {
                            c.delete().catch(err => { })
                          }, 10000);
                        }
                      })
                      collectorcuk.on('end', async (kapat) => {
                        c.delete().catch(err => { })
                      })
                    })
                    interaction.reply({ content: `[ONAYLANDI] Canlı destek kanalı oluşturuldu.`, flags: MessageFlags.Ephemeral })
                    member.send({
                      content: `Canlı destek isteğiniz başarıyla onaylandı!\nSunucumuzda bulunan <#${c.id}> kanalını ziyaret ediniz.`
                    }).catch(err => { });

                  })

                }
                if (interaction.customId == "reddet") {
                  member.send(`Canlı destek isteğiniz, ${interaction.user} tarafından reddedildi. ${cevaplar.prefix}`).catch(err => { })
                  msg.edit({ content: null, embeds: [new genEmbed().setDescription(`${cevaplar.prefix} ${member} üyesinin canlı destek isteği <t:${String(Date.now()).slice(0, 10)}:R> ${interaction.user} tarafından reddedildi.`)], components: [] }).catch(err => { })
                  await interaction.reply({ flags: MessageFlags.Ephemeral, content: `${member.guild.emojiGöster(emojiler.Onay)} Başarıyla ${member} üyesinin, canlı desteğini iptal ettin.` })
                  setTimeout(() => {
                    msg.delete().catch(err => { })
                  }, 10000);
                }
              })
            })

          }
          if (collect.customId == "hyr") {
            await i.editReply({ content: `${member.guild.emojiGöster("support")} Canlı destek bağlantısını iptal ettiniz. İyi günler!`, components: [], flags: MessageFlags.Ephemeral })
          }
        })
      }
      if (i.customId == "şüphelidenÇık") {
        const iptalEm = i.guild.emojiGöster(emojiler.Iptal);
        const iptalStr = iptalEm && iptalEm !== "#EmojiBulunamadı" ? ` ${iptalEm}` : "";
        if (roller.yasaklıTagRolü && member.roles.cache.has(roller.yasaklıTagRolü)) {
          return i.reply({ content: `Yasaklı tag cezalısıyken şüpheliden çıkamazsın; önce tagı kaldır.${iptalStr}`, flags: MessageFlags.Ephemeral });
        }
        if (roller.jailRolü && member.roles.cache.has(roller.jailRolü)) {
          return i.reply({ content: `Aktif jail cezan varken şüpheliden çıkamazsın.${iptalStr}`, flags: MessageFlags.Ephemeral });
        }
        if (roller.underworldRolü && member.roles.cache.has(roller.underworldRolü)) {
          return i.reply({ content: `Underworld cezalısıyken şüpheliden çıkamazsın.${iptalStr}`, flags: MessageFlags.Ephemeral });
        }
        let checkWeek = Date.now() - member.user.createdTimestamp <= 1000 * 60 * 60 * 24 * 7;
        let cezaPuan = await member.cezaPuan()
        const eUye = Number(ayarlar?.cezaEsigiUye) || 50;
        const eYet = Number(ayarlar?.cezaEsigiYetkili) || 50;
        const staffHere = roller?.Yetkiler && Array.isArray(roller.Yetkiler) && roller.Yetkiler.some((r) => member.roles.cache.has(r));
        const cezaEsikCikis = staffHere ? eYet : eUye;
        if (cezaPuan >= cezaEsikCikis) {
          return i.reply({
            content: `Ceza puanın **${cezaEsikCikis}** ve üzeri olduğu için şüpheliden çıkamazsın; şüpheli rolün kalır. (Anlık: \`${cezaPuan}\`)${iptalStr}`,
            flags: MessageFlags.Ephemeral,
          });
        }
        if (checkWeek) {
          return i.reply({ content: `Hesabın 7 günden yeni olduğu için şu an şüpheliden çıkamazsın; daha sonra tekrar dene.${iptalStr}`, flags: MessageFlags.Ephemeral });
        }
        if (!member.roles.cache.has(roller.şüpheliRolü)) {
          return i.reply({ content: "Şüpheli değilsin ki!", flags: MessageFlags.Ephemeral });
        }
        await member.setRoles(roller.kayıtsızRolleri).catch(() => { });
        member.send(`Şüpheli olmadığınız belirlendi. Kayıtsız olarak sunucumuza hoş geldiniz.`).catch(() => { });
        return i.reply({ content: "Başarıyla şüpheliden çıkartıldın.", flags: MessageFlags.Ephemeral });
      }

      if (i.customId == "sorunÇözmeci") {
        const modal = new Modal()
          .setCustomId('soruncozmecagir')
          .setTitle('Sorun Çözme Çağır')
          .addComponents(
            new TextInputComponent()
              .setCustomId('sorun')
              .setLabel('Sorun çeşiti?')
              .setStyle('SHORT')
              .setMinLength(5)
              .setMaxLength(100)
              .setPlaceholder('Örn: Yetkili şikayeti')
              .setRequired(true),
            new TextInputComponent()
              .setCustomId('hakkında')
              .setLabel('Sorunu anlatır mısınız?')
              .setStyle("LONG")
              .setMinLength(5)
              .setMaxLength(500)
              .setPlaceholder('Örn: Sebepsiz yere karantinaya düştüm, böyle böyle vs.')
              .setRequired(true)
          );
        showModal(modal, {
          client: client,
          interaction: i
        })
      }
      if (i.customId == "ytbasvur") {
        const uye = member;
        if (!uye) {
          return i.reply({ content: `Üye bilgisi alınamadı, lütfen tekrar deneyiniz.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }

        // Üyenin zaten yetkili olup olmadığını kontrol et
        let yetkiliRol = uye.guild.roles.cache.get(roller.altilkyetki);
        let uyeUstRol = uye.guild.roles.cache.get(uye.roles.highest.id);
        if (yetkiliRol && uyeUstRol && yetkiliRol.rawPosition < uyeUstRol.rawPosition) {
          return i.reply({ content: `Zaten yetkili olduğunuzdan dolayı bu işlemi gerçekleştiremezsiniz.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }

        // Mesaj ve ses istatistiklerini kontrol et
        if (!statConfig) statConfig = require('../../../../Global/Plugins/Staff/Sources/_settings');
        let userStats = await Stats.findOne({ guildID: sistem.SERVER.ID, userID: uye.id });
        let totalMessages = userStats ? (userStats.totalChatStats || 0) : 0;
        let totalVoice = userStats ? (userStats.totalVoiceStats || 0) : 0;
        let saatCevir = totalVoice / 3600000; // ms to hours

        if (totalMessages < 700 || saatCevir < 3) {
          return i.reply({ content: `Yetkili olabilmek için en az **700 mesaj** ve **3 saat ses** istatistiğine sahip olmalısınız.\n\n> Mevcut durumunuz: **${totalMessages}** mesaj, **${saatCevir.toFixed(1)}** saat ses`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }

        // 700+ mesaj ve 3+ saat ses var → direkt yetkili yap
        await i.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });

        // Tag/Badge kontrolü
        let Database = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
        let ayarlar2 = Database ? Database.Ayarlar : ayarlar;
        const hasNameTag = ayarlar2.tag && uye.user.username.includes(ayarlar2.tag);
        let hasPrimaryGuild = false;
        try {
          const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
          const primaryGuildData = memberData?.user?.primary_guild || {};
          const primaryGuildId = primaryGuildData.identity_guild_id || null;
          const identityEnabled = primaryGuildData.identity_enabled ?? null;
          hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
        } catch (err) { }

        if (ayarlar2.Tagsızsistem && ayarlar2.guildtag) {
          if (!hasPrimaryGuild) {
            return i.followUp({ content: `Guild badge (primary guild) ayarlanmış olmalıdır!`, flags: MessageFlags.Ephemeral }).catch(() => { });
          }
        } else if (ayarlar2.type && ayarlar2.guildtag) {
          if (!hasNameTag && !hasPrimaryGuild) {
            return i.followUp({ content: `İsminizde **${ayarlar2.tag}** bulunmalı veya guild badge ayarlanmış olmalıdır!`, flags: MessageFlags.Ephemeral }).catch(() => { });
          }
        } else if (!ayarlar2.type && ayarlar2.guildtag) {
          if (!hasPrimaryGuild) {
            return i.followUp({ content: `Guild badge (primary guild) ayarlanmış olmalıdır!`, flags: MessageFlags.Ephemeral }).catch(() => { });
          }
        }

        // En baştaki (ilk) yetki rolünü bul
        let staffList = statConfig.staffs || [];
        if (!staffList.length) {
          return i.followUp({ content: `Yetki sistemi henüz ayarlanmamış.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
        let rolBul = staffList.reduce((min, s) => (s.No < min.No ? s : min), staffList[0]);

        // Zaten yetkili mi kontrol et
        let mevcutUpstaff = await Upstaff.findOne({ _id: uye.id });
        if (mevcutUpstaff) {
          return i.followUp({ content: `Zaten yetkili olduğunuzdan dolayı bu işlemi gerçekleştiremezsiniz.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }

        // Rolleri ayarla - mevcut rolleri koru, staff rollerini temizle, yeni rolü ekle
        let newRoles = [];
        let checkRoles = [];
        staffList.forEach(x => {
          if (x.rol) checkRoles.push(x.rol);
          if (x.exrol) x.exrol.forEach(ex => checkRoles.push(ex));
        });
        uye.roles.cache.filter(x => !checkRoles.includes(x.id)).forEach(x => newRoles.push(x.id));
        if (rolBul.rol) {
          newRoles.push(rolBul.rol);
          if (rolBul.exrol && rolBul.exrol.length >= 1) newRoles.push(...rolBul.exrol);
        }

        await uye.roles.set(newRoles).catch(err => { });

        // İsim güncelleme
        if (uye.manageable) {
          if (ayarlar2.guildtag && ayarlar2.Tagsızsistem) {
            if (hasPrimaryGuild && ayarlar2.tag) {
              let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar2.tag}|${ayarlar2.tagsiz})+\\s*`), "");
              uye.setNickname(`${ayarlar2.tag} ${currentName}`.trim()).catch(() => { });
            } else if (ayarlar2.Tagsızsistem && ayarlar2.tagsiz) {
              let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar2.tag}|${ayarlar2.tagsiz})+\\s*`), "");
              uye.setNickname(`${ayarlar2.tagsiz} ${currentName}`.trim()).catch(() => { });
            }
          } else if (ayarlar2.tag && ayarlar2.type) {
            let currentName = uye.displayName;
            if (!currentName.startsWith(ayarlar2.tag)) {
              uye.setNickname(ayarlar2.tag + currentName.replace(ayarlar2.tagsiz, '')).catch(() => { });
            }
          } else if (ayarlar2.Tagsızsistem && ayarlar2.tagsiz) {
            let currentName = uye.displayName;
            if (!currentName.startsWith(ayarlar2.tagsiz)) {
              uye.setNickname(ayarlar2.tagsiz + currentName).catch(() => { });
            }
          }
        }

        // Veritabanı güncellemeleri
        await Users.updateOne({ _id: uye.id }, {
          $set: { "Staff": true, "StaffGiveAdmin": "Otomatik Başvuru" },
          $push: {
            "StaffLogs": {
              Date: Date.now(),
              Process: "BAŞLATILMA",
              Role: rolBul.rol,
              Author: "Otomatik Başvuru"
            }
          }
        }, { upsert: true });

        await Upstaff.updateOne({ _id: uye.id }, {
          $set: {
            "Baslama": Date.now(),
            "Yönetim": false,
            "Rolde": Date.now(),
            "Point": 0,
            "staffNo": Number(rolBul.No) + 1,
            "staffExNo": rolBul.No,
            "Yetkili": 0,
            "Görev": 0,
            "Invite": 0,
            "Tag": 0,
            "Register": 0,
            "Ses": new Map(),
            "Mesaj": 0,
            "Bonus": 0,
            "Toplantı": 0,
            "Etkinlik": 0,
            "Responsibilitys": {},
            "InviteBase": 0,
            "Mission": {
              Tagged: 0, Register: 0, Invite: 0, Staff: 0,
              Sorumluluk: 0, CompletedSorumluluk: false,
              completedMission: 0, CompletedStaff: false,
              CompletedInvite: false, CompletedAllVoice: false,
              CompletedPublicVoice: false, CompletedTagged: false,
              CompletedRegister: false,
            }
          }
        }, { upsert: true });

        await Stats.updateOne({ guildID: uye.guild.id, userID: uye.id }, {
          $set: { "taskVoiceStats": new Map(), "upstaffVoiceStats": new Map(), "upstaffChatStats": new Map(), "upstaffStreamingStats": 0 }
        }, { upsert: true });

        // Log gönder
        let yetkiliLog = uye.guild.kanalBul("yetki-ver-log");
        if (yetkiliLog && rolBul) {
          const yetkiBaslatEmbed = new genEmbed()
            .setDescription(`${uye} isimli üye **${moment(Date.now()).format("DD.MM.YYYY HH:mm:ss")}** tarihinde otomatik başvuru ile ${uye.guild.roles.cache.get(rolBul.rol)} rolüne yetkili olarak başlatıldı. (**${totalMessages}** mesaj, **${saatCevir.toFixed(1)}** saat ses)`);
          yetkiliLog.send({ embeds: [yetkiBaslatEmbed] }).catch(() => { });
        }

        await i.followUp({ content: `Başarıyla yetkili olarak atandınız! ${uye.guild.roles.cache.get(rolBul.rol)} rolü verildi. ${uye.guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral }).catch(() => { });
      }
      if (i.customId == "soruniletcik") {
        const modal = new Modal()
          .setCustomId('botsorun')
          .setTitle('Sorunları İlet')
          .addComponents(
            new TextInputComponent()
              .setCustomId('textsorun')
              .setLabel('Sorunu anlatır mısınız?')
              .setStyle("LONG")
              .setMinLength(5)
              .setMaxLength(500)
              .setPlaceholder('Örn: Kayıt ederken bir hata oluştu ve kayıt edemiyorum.')
              .setRequired(true)
          );
        showModal(modal, {
          client: client,
          interaction: i
        })
      }
      if (i.customId == "istekoneri") {
        const istekOneri = new Modal()
          .setCustomId('istekoneri')
          .setTitle('İstek & Öneri Formu')
          .addComponents(
            new TextInputComponent()
              .setCustomId('textIstekOneri')
              .setLabel('İstek veya öneriniz nedir?')
              .setStyle('LONG')
              .setMinLength(10)
              .setMaxLength(980)
              .setPlaceholder('İsteğinizi ve önerinizi bizlere iletin..')
              .setRequired(true)
          );
        showModal(istekOneri, {
          client: client,
          interaction: i
        })
      }
    })

    client.on('interactionCreate', async (i) => {
      if (i.customId == "kpaneli") {
        let member = await i.guild.members.cache.get(i.user.id)
        if (!member) return;
        let Cezalar = await Punitives.find({ Member: member.id })
        let InviteData = await Invite.findOne({ guildID: member.guild.id, userID: member.user.id });
        let name = i.values
        const total = InviteData ? InviteData.total ? InviteData.total : 0 : 0;
        const regular = InviteData ? InviteData.regular ? InviteData.regular : 0 : 0;
        const bonus = InviteData ? InviteData.bonus ? InviteData.bonus : 0 : 0;
        const leave = InviteData ? InviteData.leave ? InviteData.leave : 0 : 0;
        const fake = InviteData ? InviteData.fake ? InviteData.fake : 0 : 0;
        const invMember = await Invite.find({ Inviter: member.user.id });
        const bazıları = invMember ? invMember.filter(value => member.guild.members.cache.get(value.userID)).slice(0, 7).map((value, index) => `\` • \`${member.guild.members.cache.get(value.userID)} (\`${value.userID}\`)`).join("\n") : undefined
        const daily = invMember ? member.guild.members.cache.filter((usr) => invMember.some((x) => x.userID === usr.user.id) && Date.now() - usr.joinedTimestamp < 1000 * 60 * 60 * 24).size : 0;
        const weekly = invMember ? member.guild.members.cache.filter((usr) => invMember.some((x) => x.userID === usr.user.id) && Date.now() - usr.joinedTimestamp < 1000 * 60 * 60 * 24 * 7).size : 0;
        let toplamMesaj = 0
        let toplamSes = 0
        let statData = await Stats.findOne({ guildID: member.guild.id, userID: member.id })
        if (statData && statData.voiceStats) statData.voiceStats.forEach(c => toplamSes += c);
        if (statData && statData.chatStats) statData.chatStats.forEach(c => toplamMesaj += c);
        let returnText;
        if (name == "I") returnText = `**${member.guild.name}** Sunucusuna <t:${Number(String(Date.parse(member.joinedAt)).substring(0, 10))}:R> katılmışsınız.`
        if (name == "II") returnText = `Üstünüzde bulunan rol(ler) şunlardır:
${member.roles.cache.filter(x => x.name != "@everyone" || x.id != roller.boosterRolü).map(x => `${x} (\`${x.id}\`)`).join("\n")} 
Üzeriniz de **${member.roles.cache.size}** adet rol(ler) bulunmaktadır.`
        if (name == "XX") {
          let rol = []
          if (roller.Buttons && roller.Buttons.vk && member.roles.cache.has(roller.Buttons.vk)) rol.push(roller.Buttons.vk)
          if (roller.Buttons && roller.Buttons.dc && member.roles.cache.has(roller.Buttons.dc)) rol.push(roller.Buttons.dc)
          if (roller.etkinlikKatılımcısı && member.roles.cache.has(roller.etkinlikKatılımcısı)) rol.push(roller.etkinlikKatılımcısı)
          if (roller.cekilisKatılımcısı && member.roles.cache.has(roller.cekilisKatılımcısı)) rol.push(roller.cekilisKatılımcısı)
          member.roles.remove(rol).catch(err => { })
          returnText = "Üzerinizde bulunan etkinlik ve diğer roller temizlendi."
        }
        if (name == "III") returnText = `Hesabını <t:${Number(String(Date.parse(member.user.createdAt)).substring(0, 10))}:F> tarihinde <t:${Number(String(Date.parse(member.user.createdAt)).substring(0, 10))}:R> açılmış.`
        if (name == "IV") returnText = `Aşağı da davet bilgileri detaylı bir şekilde listelendirilmiştir.

\`•\` **Toplam**: \` ${total + bonus} \` (**Bonus**: \` +${bonus} \`)
\`•\` **Girenler**: \` +${regular} \` (**Sahte**: \`${fake}\`, **Ayrılmış**: \` -${leave} \`)
\`•\` **Günlük**: \` +${daily} \`
\`•\` **Haftalık**: \` +${weekly} \`

${bazıları ? `\` ••❯ \` Davet edilen bazı kullanıcılar: 
${bazıları}` : ''}`
        if (name == "V") returnText = `**${member.guild.name}** sunucunda **${await member.cezaPuan()}** ceza puanın bulunmakta.`
        if (name == "VI") returnText = `**${member.guild.name}** Sunucusunun Bilgisi
Sunucumuz da **${global.sayılıEmoji(member.guild.memberCount)}** üye bulunmakta.
Sunucumuz da **${global.sayılıEmoji(member.guild.members.cache.filter(m => m.presence && m.presence.status !== "offline").size)}** aktif üye bulunmakta.`

        if (name == "VII") {
          let isimveri = await Users.findById(member.id)
          if (isimveri && isimveri.Names) {
            let isimler = isimveri.Names.length > 0 ? isimveri.Names.reverse().map((value, index) => `\` • \` ${value.Name}  ${value.Staff ? "(<@" + value.Staff + ">)" : ""} (<t:${Number(String(value.Date).substring(0, 10))}:R>) [${value.State}]
──────────────────────`).join("\n") : "";
            returnText = `
Aşağıda sunucu içerisinde ki isimleriniz (**${isimveri.Names.length || 0}**) sıralandırılmıştır:
──────────────────────
${isimler}`
          } else {
            returnText = `${member.guild.name} sunucusunda isim kaydınız bulunamadı.`
          }
        }
        if (name == "VIII") returnText = `**Merhaba! ${member.user.username}** 
Haftalık toplamda **${saatDakikaCevir(toplamSes)}** boyunca zaman geçirmişsin.
Haftalık toplamda **${toplamMesaj} mesaj** istatistiğiniz bulunuyor.`

        if (name == "isimGuncelleme") {
          let modal = new Modal()
            .setCustomId('isimDüzenleme')
            .setTitle('İsim Güncelleme')
            .addComponents(
              new TextInputComponent()
                .setCustomId('isim')
                .setLabel('Yeni İsim')
                .setStyle('SHORT')
                .setPlaceholder('Yeni isminizi belirtin.')
                .setRequired(true),


            );
          if (!member.roles.cache.has(roller.boosterRolü) && (roller.özelRoller && !roller.özelRoller.some(x => member.roles.cache.has(x))) && !member.permissions.has(PermissionFlagsBits.Administrator) && !member.permissions.has(PermissionFlagsBits.ManageRoles)) {

            return await i.reply({ content: `Sunucumuza **boost** basmanız gerekmektedir.`, flags: MessageFlags.Ephemeral })
          }
          return showModal(modal, {
            client: client,
            interaction: i,
          });
        }
        await i.reply({ content: `${returnText}`, flags: MessageFlags.Ephemeral })
      }

    })
    client.on("interactionCreate", async (interaction) => {
      let menu = interaction.customId
      if (!["renks", "valantines", "games", "horoscope", "etkinliks", "takimlar"].includes(menu) || !interaction.isStringSelectMenu()) return;

      try {
        const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
        if (!member) return;
        let Database = await GUILD_SETTINGS.findOne({ guildID: interaction.guildId })
        if (!Database || !Database.Ayarlar) return;
        const data = Database.Ayarlar.Buttons || {}
        const ayarlar = Database.Ayarlar
        const roller = Database.Ayarlar // roller as alias for ease of use in legacy blocks

        if (menu === "renks") {
          let color = new Map([
            ["kirmizi", data.kırmızı],
            ["turuncu", data.turuncu],
            ["mavi", data.mavi],
            ["mor", data.mor],
            ["pembe", data.pembe],
            ["beyaz", data.beyaz],
            ["yeşil", data.yeşil],
            ["sarı", data.sarı],
            ["siyah", data.siyah],
          ])
          let role = color.get(interaction.values[0])
          let renkroller = [data.kırmızı, data.turuncu, data.mavi, data.mor, data.pembe, data.yeşil, data.sarı, data.siyah, data.beyaz].filter(Boolean)
          if (!member.roles.cache.has(roller.tagRolü) && !member.roles.cache.has(roller.boosterRolü) && !member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: `Sadece sunucumuza boost basmış ${ayarlar.type ? `veya taglı` : ``} üyeler renk rolü seçebilir. `, flags: MessageFlags.Ephemeral })
          } else {
            if (interaction.values[0] === "rolsil") {
              if (renkroller.length > 0) await member.roles.remove(renkroller)
            } else if (role) {
              if (renkroller.some(m => member.roles.cache.has(m))) {
                if (renkroller.length > 0) await member.roles.remove(renkroller)
              }
              await member.roles.add(role)
            }
            return interaction.reply({ content: `Rolleriniz güncellendi.`, flags: MessageFlags.Ephemeral })
          }
        } else if (menu === "valantines") {
          let relationship = new Map([
            ["couple", data.lovers],
            ["single", data.alone]
          ])
          let role = relationship.get(interaction.values[0])
          let roles = [data.lovers, data.alone].filter(Boolean)
          if (interaction.values[0] === "rolsil") {
            if (roles.length > 0) await member.roles.remove(roles)
          } else if (role) {
            if (roles.some(m => member.roles.cache.has(m))) {
              if (roles.length > 0) await member.roles.remove(roles)
            }
            await member.roles.add(role)
          }
          return interaction.reply({ content: "Rolleriniz güncellendi.", flags: MessageFlags.Ephemeral })
        } else if (menu === "games") {
          let GameMap = new Map([
            ["lol", data.lol],
            ["csgo", data.csgo],
            ["minecraft", data.minecraft],
            ["valorant", data.valorant],
            ["fortnite", data.fortnite],
            ["gta5", data.gta5],
            ["pubg", data.pubg],
            ["wildrift", data.wildrift],
            ["fivem", data.fivem],
            ["mlbb", data.mobilelegends],
            ["brawlhalla", data.brawlhalla],
            ["pubgmobile", data.pubgmobile],
            ["rust", data.rust],
          ])

          let roles = [
            data.rust, data.pubgmobile, data.brawlhalla, data.lol, data.csgo, data.minecraft, data.valorant,
            data.fortnite, data.gta5, data.pubg, data.wildrift, data.fivem, data.mobilelegends
          ].filter(Boolean)

          var role = []
          for (let index = 0; index < interaction.values.length; index++) {
            let ids = interaction.values[index]
            let den = GameMap.get(ids)
            if (den) role.push(den)
          }

          if (!interaction.values.length) {
            if (roles.length > 0) await member.roles.remove(roles)
          } else {
            if (roles.length > 0) await member.roles.remove(roles)
            if (role.length > 0) await member.roles.add(role)
          }
          return interaction.reply({ content: "Rolleriniz güncellendi.", flags: MessageFlags.Ephemeral })
        } else if (menu === "horoscope") {
          let HorosCope = new Map([
            ["koç", data.koç], ["boğa", data.boğa], ["ikizler", data.ikizler], ["yengeç", data.yengeç],
            ["aslan", data.aslan], ["başak", data.başak], ["terazi", data.terazi], ["akrep", data.akrep],
            ["yay", data.yay], ["oğlak", data.oğlak], ["kova", data.kova], ["balık", data.balık],
          ])
          let roles = [data.koç, data.boğa, data.ikizler, data.yengeç, data.aslan, data.başak, data.terazi, data.akrep, data.yay, data.oğlak, data.kova, data.balık].filter(Boolean)
          let role = HorosCope.get(interaction.values[0])
          if (interaction.values[0] === "rolsil") {
            if (roles.length > 0) await member.roles.remove(roles)
          } else if (role) {
            if (roles.some(m => member.roles.cache.has(m))) {
              if (roles.length > 0) await member.roles.remove(roles)
            }
            await member.roles.add(role)
          }
          return interaction.reply({ content: "Rolleriniz güncellendi.", flags: MessageFlags.Ephemeral })

        } else if (menu === "takimlar") {
          let takimMap = new Map([
            ["fenerbahce", data.fenerbahçe],
            ["besiktas", data.beşiktaş],
            ["galatasaray", data.galatasaray],
            ["trabzonspor", data.trabzonspor],
          ])
          let roles = [data.fenerbahçe, data.beşiktaş, data.galatasaray, data.trabzonspor].filter(Boolean)
          let role = takimMap.get(interaction.values[0])
          if (interaction.values[0] === "rolsil") {
            if (roles.length > 0) await member.roles.remove(roles)
          } else if (role) {
            if (roles.some(m => member.roles.cache.has(m))) {
              if (roles.length > 0) await member.roles.remove(roles)
            }
            await member.roles.add(role)
          }
          return interaction.reply({ content: "Rolleriniz güncellendi.", flags: MessageFlags.Ephemeral })
        } else if (menu === "etkinliks") {
          let eventsMap = new Map([
            ["etkinlik", roller.etkinlikKatılımcısı],
            ["cekilis", roller.cekilisKatılımcısı],
          ])
          let roles = [roller.etkinlikKatılımcısı, roller.cekilisKatılımcısı].filter(Boolean)
          var roleArr = []
          for (let index = 0; index < interaction.values.length; index++) {
            let ids = interaction.values[index]
            let den = eventsMap.get(ids)
            if (den) roleArr.push(den)
          }
          if (!interaction.values.length) {
            if (roles.length > 0) await member.roles.remove(roles)
          } else {
            if (roles.length > 0) await member.roles.remove(roles)
            if (roleArr.length > 0) await member.roles.add(roleArr)
          }

          return interaction.reply({ content: "Rolleriniz güncellendi.", flags: MessageFlags.Ephemeral })
        }
      } catch (err) {
        console.error(`[INTERACTION_ERROR] Menu: ${menu}`, err);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
      }
    })

    client.on("interactionCreate", async (i) => {
      let menu = i.customId
      const member = await client.guilds.cache.get(sistem.SERVER.ID).members.fetch(i.member.user.id)
      if (!member) return;
      if (menu == "KONTROLPANEL") {
        if (!statConfig) statConfig = require('../../../../Global/Plugins/Staff/Sources/_settings');
        let info = [
          {
            header: "Yükseltim Nedir? Nasıl Yetki Atlanır?", description: `
Sunucumuz da yetki atlamak için hali hazırda Upstaff (**Terfi**) dediğimiz yani diğer adıyla Yükseltim (\` ${global.sistem.botSettings.Prefixs[0]}yetkim \`) sistemi bulunmaktadır.
Ayrıca sizin rolünüze uygun haftalık görevleriniz var ise \` ${global.sistem.botSettings.Prefixs[0]}görev \` komutu ile görevlerinizi görüntüleyebilirsiniz. Sistem üzerinden ayrıca ${ayarlar.serverName ? ayarlar.serverName : i.guild.name} Parası elde edebilirsiniz.
    
Seste kaldıkça, mesaj attıkça, taglı görevi yaptıkça, davet görevi yaptıkça, kayıt yaptıkça sistem üzerinden belirli bir puan elde ederek otomatik olarak adil bir şekilde yetki atlamanıza yarar fakat Sesteyseniz kulaklığınız kapalı ise hiç bir şekilde puan alamazsınız veya da ses süreniz devam etmez ayrıca mikrofonunuz kapalıysa sizi AFK algılayıp örnek olarak 15 puan vericekse o puan 3/1 olarak bölünecektir. AFK odasında AFK olarak algılanırsanız 3/1 değil 3/2 olarak puan belirlenecektir. 2 Hafta içerisinde hiç bir etkinliğiniz olmaz ise otomatik olarak yetkiniz çekilir ayrıca Toplantı zamanları Mazeretli değilseniz 2 toplantıya üst üste katılmazsanız sistemsel olarak yetkiniz tekrardan çekilir.`
            , image: "https://cdn.discordapp.com/attachments/921409976336007218/942299463253372988/unknown.png", category: "yukseltim"
          },
          {
            header: "Nasıl Kayıt Yapılır?", description: `\` 1. Adım \` Sunucumuz da doğru bir kayıt için öncelikle teyit kanalarında bulunmalısın ve gelen kayıtsız bir üyeye direk isim yaş sormak yerine onunla sohbet ederek ismini ve yaşını sormalısın.
    
\` 2. Adım \` Kayıt yapmak için \`.kayıt <@arven/ID> <İsim> <Yaş>\` komutu ile kayıt işlemine başlarsın orda konuştuğun üyenin cinsiyetini belirleyerek kayıt işlemini gerçekleştirirsin ve **5 Saniye** sonra Sohbet odalarına otomatik olarak üyeyi taşıma işlemi yapar.
                
\` ❯ \` Yükseltim sisteminde ki puanınıza (\` +${statConfig && statConfig.points && statConfig.points.record ? statConfig.points.record : 0} Puan Etkisi \`) puan olarak ekler fakat kayıt ettiğiniz kişi kayıtsıza atılırsa veya sunucudan çıkarsa size verilen puan geri düşer.
\` ❯ \` Ayrıca kayıt ettiğiniz üye sunucumuzda yetkili olur ise onun kayıt ettiği, taglıya çektiği, davet ettiği ve yetkili başlattığı kadar sizde bonus alırsınız.
    
**Örnek Görsel**`, image: "https://cdn.discordapp.com/attachments/919637452648493116/942304484120461382/unknown.png", category: "kayıt"
          },
          {
            header: "Nasıl Davet Yapılır?", description: `\` DAVET (Invite) \` Sunucumuza bir üye davet etmek için öncelikle davet bağlantısı almanız gerekmekte, aldığınız davet bağlantısını davet etmek istediğiniz üyeye atarak sunucuda davet işlemini gerçekleştirirsiniz veya da sunucumuzun resmine basılı tutarak İnsanları Davet Et buttonunu kullanarak, arkadaşlarını davet edebilirsin ve davet ettiğin üye sayısını öğrenmek için \`${global.sistem.botSettings.Prefixs[0]}invite\` komutunu kullanabilirsin.
    
\` ❯ \` Her bir davet size yükseltim sisteminde \` +${statConfig && statConfig.points && statConfig.points.invite ? statConfig.points.invite : 0} Puan Etkisi \` ekleyecektir. Davet ettiğiniz üye sunucudan ayrılırsa davetinizden üye miktarı düşer ve yükseltim sisteminden kazandığınız (\` -${statConfig && statConfig.points && statConfig.points.invite ? statConfig.points.invite : 0} Puan Etkisi \`) olarak sisteminize yansır.
    
**Örnek Görsel**`, image: "https://cdn.discordapp.com/attachments/919637452648493116/942305761902592010/unknown.png", category: "davet"
          },
          {
            header: "Kaç Puan Kazanıyorum?", description: `Sunucumuz da yükseltim sisteminden kaç puan aldığınızı ve nereler de kaç puan aldığınızı aşağıda tabloda belirtilmektedir. 
Aşağı da verilen görsel de ise hangi işlemlerde toplam kaç puan kazandığınızı veya da hangi kategori ve kanalda kaç puan aldığınızı gösteren tablolar bulunmaktadır.
    
\` ❯ \` **Puan Bilgileri Ve Puanlamalar**
${ayarlar.type ? `\` • \` **Taglı**: \` +${statConfig && statConfig.points && statConfig.points.tagged ? statConfig.points.tagged : 0} Puan Etkisi \`\n` : ``}\` • \` **Davet**: \` +${statConfig && statConfig.points && statConfig.points.invite ? statConfig.points.invite : 0} Puan Etkisi \`
\` • \` **Kayıt**: \` +${statConfig && statConfig.points && statConfig.points.record ? statConfig.points.record : 0} Puan Etkisi \`
\` • \` **Mesaj**: \` +${statConfig && statConfig.points && statConfig.points.message ? statConfig.points.message : 0} Puan Etkisi \`
Gereksiz kısa ve random mesajlar algılanarak puan verilmesini engeller ve ceza etkisi olarak size geri yaptırım uygular.
\` • \` **Etkinlik Katılımı**: \`Saatlik +${3600 * Number(ayarlar.etkinlikPuan ? ayarlar.etkinlikPuan : 0.01)} Puan Etkisi\`
${ayarlar.etkinlikIzinliler && Array.isArray(ayarlar.etkinlikIzinliler) ? `\` • \` Sadece etkinlik kategorileri ve kanallarında bu puan elde edilmektedir, kanal ve kategoriler şunlardır: \`${ayarlar.etkinlikIzinliler.filter(x => i.guild.channels.cache.get(x)).map(x => i.guild.channels.cache.get(x).name).join(", ")}\`` : ""}

\` ❯ \` **Ses Puanlama Bilgisi**
Öne çıkan kategoriler ve kanallar şunlardır: \`${statConfig && statConfig.fullPointChannels && Array.isArray(statConfig.fullPointChannels) ? statConfig.fullPointChannels.filter(x => i.guild.channels.cache.get(x)).map(x => i.guild.channels.cache.get(x).name).join(", ") : "Belirtilmemiş"}\`      
Ortalama olarak bu kategori ve kanallardan \` +%${statConfig && statConfig.points && statConfig.points.voice ? (statConfig.points.voice - 2.4) : 0} \` puan kazanırsınız. Bu puan sizin afk, kulaklık ve mikrofon kapatmanız halinde yaptırımla beraber değişmektedir.
Yukarda belirtilen kategori ve __kanallar dışında ki diğer kanallardan__ ortalama olarak \` +%${statConfig && statConfig.points && statConfig.points.halfVoice ? statConfig.points.halfVoice : 0} \` puan kazanırsınız. Bu puan sizin afk, kulaklık ve mikrofon kapatmanız halinde yaptırımla beraber değişmektedir.
    
**Puan Detay Bilgisi Görseli**`, image: "https://cdn.discordapp.com/attachments/919637452648493116/942310714989772841/unknown.png", category: "kaçpuan"
          }

        ]
        if (ayarlar.type) info.push({
          header: "Taglı Nasıl Kullanılır?", description: `\` TAGLI (Tagged) \` Sunucumuz da davet ettiğin, kayıt ettiğin ve arkadaşlarını taga davet edebilirsin ettiğin arkadaşların ile puan kazanmak istemez misin? Ozaman \`${global.sistem.botSettings.Prefixs[0]}tag <<@arven/ID>>\` komutu ile taglı daveti gönderebilirsin ama ondan önce kesinlikle isminin ister başına ister sonuna \` ${ayarlar.tag} \` sembolünü koymalıdır ayrıca taga davet ettiğin üyeleri \`${global.sistem.botSettings.Prefixs[0]}taglılarım\` komutu ile görüntüleyebilirsin.
    
\` ❯ \` Taga davet ettiğiniz üye başına (\` +${statConfig && statConfig.points && statConfig.points.tagged ? statConfig.points.tagged : 0} Puan Etkisi \`) eklenir ve tagı saldığında size verilen puan otomatik olarak geri düşer.
                
**Örnek Görsel**`, image: "https://cdn.discordapp.com/attachments/919637452648493116/942309234245263391/unknown.png", category: "taglı"
        })

        let kategori = i.values
        if (!kategori) return;
        let getInfo = info.find(x => i.values == x.category)
        if (getInfo) {
          let embed = new genEmbed().setTitle(getInfo.header).setDescription(getInfo.description)
          if (getInfo.image) embed.setImage(getInfo.image)
          i.reply({ embeds: [embed], flags: MessageFlags.Ephemeral })
        }
      }
    })
  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {

    const embed = new genEmbed()
    let Database = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
    const data = Database.Ayarlar.Buttons
    let secim = args[0];
    let ozelliklerListe = Object.keys(data || {}).filter(a => özellikler.find(v => v.name == a))

    // Bir işlem seçin... dropdown menüsü
    const islemSelectMenu = new ActionRowBuilder()
      .addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('seçenek_islem')
          .setPlaceholder('Bir işlem seçin...')
          .setOptions(
            {
              label: 'Seçenek(ler) Kur',
              description: 'Rol menü ve düğme sistemini kur',
              value: 'etkinlikçekilişkur',
              emoji: "wortexasaa"
            },
            {
              label: 'Otomatik Oluştur',
              description: 'Otomatik rol ve ayar listesi oluştur',
              value: 'otomatikkur',
              emoji: "pc"
            },
            {
              label: 'Yardım Kur',
              description: 'Yardım menüsünü kur',
              value: 'yardimkur',
              emoji: "uye"
            },
            {
              label: 'Ayarları Görüntüle',
              description: 'Mevcut ayarları görüntüle',
              value: 'ayarlar',
              emoji: "ayarlar"
            },
            {
              label: 'Paneli Kapat',
              description: 'Paneli kapat',
              value: 'kapatcik',
              emoji: "Wortexred"
            }
          )
      );

    // Bir panel seçin... dropdown menüsü
    const panelSelectMenu = new ActionRowBuilder()
      .addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('seçenek_panel')
          .setPlaceholder('Bir panel seçin...')
          .setOptions(
            {
              label: 'İstek-Paneli',
              description: 'İstek ve öneri paneli',
              value: 'isteklerimiiletcemamk',
              emoji: "uye"
            },
            {
              label: 'Ceza Paneli',
              description: 'Ceza paneli oluştur',
              value: 'cezapanelikur',
              emoji: "Shield"
            },
            {
              label: 'Yetkili Paneli',
              description: 'Yetkili moderasyon paneli',
              value: 'yetkiliPaneli',
              emoji: "Members"
            },
            {
              label: 'Yönetici Paneli',
              description: 'Yönetici işlemleri paneli',
              value: 'yöneticiPaneli',
              emoji: "staffscik"
            },
            {
              label: 'Özel Menü',
              description: 'Özel menü oluştur',
              value: 'özelmenü',
              emoji: "wortex"
            }
          )
      );

    // Kullanıcı panelini seçin... dropdown menüsü
    const kullaniciPanelSelectMenu = new ActionRowBuilder()
      .addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('seçenek_kullanici')
          .setPlaceholder('Kullanıcı panelini seçin...')
          .setOptions(
            {
              label: 'Kullanıcı Menü',
              description: 'Kullanıcı bilgileri menüsü',
              value: 'kpaneli',
              emoji: "uye"
            },
            {
              label: 'Sorun Çözme Paneli',
              description: 'Sorun çözme bildirimi',
              value: 'soruncoz',
              emoji: "uye"
            },
            {
              label: 'Yetki Başvuru Paneli',
              description: 'Yetkili başvuru paneli',
              value: 'ytbasvur',
              emoji: "Members"
            },
            {
              label: 'Canlıdestek Paneli',
              description: 'Canlı destek paneli',
              value: 'canlidestek',
              emoji: "Members"
            },
            {
              label: 'Bot Sorun Paneli',
              description: 'Bot sorun bildirimi',
              value: 'soruniletcik',
              emoji: "Members"
            }
          )
      );

    // Otomatik kurulum butonları (otomatikkur menüsünde kullanılacak)
    const sywss = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('otomatikaylikuye')
        .setLabel('Aylık Üye Sistemi')
        .setEmoji("SafeMember")
        .setDisabled(ayarlar.aylikUye && ayarlar.birAy && message.guild.roles.cache.get(ayarlar.birAy) ? true : false)

        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('otomatiksesrozet')
        .setLabel('Ses Rozeti Sistemi')
        .setEmoji("SafeMember")
        .setDisabled(ayarlar.statRozet && ayarlar.statRozetOne && message.guild.roles.cache.get(ayarlar.statRozetOne) ? true : false)

        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('otomatiktakım')
        .setLabel('Otomatik Takım Kurulumu')
        .setDisabled(ayarlar.Buttons && ayarlar.Buttons.fenerbahçe && message.guild.roles.cache.get(ayarlar.Buttons.fenerbahçe) ? true : false)
        .setEmoji("uye")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('hepsiniKur')
        .setLabel('Hepsini Kur')
        .setEmoji("uye")
        .setStyle(ButtonStyle.Primary),
    )
    const buttcuk = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('otomatikrenk')
        .setLabel('Otomatik Renk Kurulumu')
        .setDisabled(ayarlar.Buttons && ayarlar.Buttons.kırmızı && message.guild.roles.cache.get(ayarlar.Buttons.kırmızı) ? true : false)
        .setEmoji("uye")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('otomatikoyun')
        .setLabel('Otomatik Oyun Kurulumu')
        .setDisabled(ayarlar.Buttons && ayarlar.Buttons.csgo && message.guild.roles.cache.get(ayarlar.Buttons.csgo) ? true : false)
        .setEmoji("uye")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('otomatikburç')
        .setLabel('Otomatik Burç Kurulumu')
        .setDisabled(ayarlar.Buttons && ayarlar.Buttons.aslan && message.guild.roles.cache.get(ayarlar.Buttons.aslan) ? true : false)
        .setEmoji("uye")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('otomatikilişki')
        .setLabel('Otomatik Etkinlik & İlişki Kurulumu')
        .setDisabled(ayarlar.Buttons && ayarlar.Buttons.lovers && message.guild.roles.cache.get(ayarlar.Buttons.lovers) ? true : false)
        .setEmoji("uye")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('geriii')
        .setLabel('Geri Dön')
        .setEmoji("geri")
        .setStyle(ButtonStyle.Primary),
    )
    let satir3 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('geriii')
        .setLabel('Geri Dön')
        .setEmoji("geri")
        .setStyle(ButtonStyle.Primary),
    )


    if (!secim || typeof secim !== 'string' || !özellikler || !Array.isArray(özellikler) || !özellikler.some(ozellik => ozellik && ozellik.name && ozellik.name.toLowerCase() === secim.toLowerCase())) {
      let panelContent = `Merhaba **${message.member.user.tag}** (${message.member}) ${ayarlar.serverName ? ayarlar.serverName : message.guild.name} sunucusuna ait rol menü, düğme ve liste menü sistemi ayarları bu komut ile yapılmaktadır. Bu komut ile isteğe bağlı anlık güncelleme işlemini yapabilirsiniz.

\` ••❯ \` **Örn**: \`${global.sistem.botSettings.Prefixs[0]}seçenek <[Özellik İsmi]> <[Rol ID | @Rol Etiket]>\`

\` ••❯ \` **Özellikler Şunlardır**: ${özellikler && Array.isArray(özellikler) ? özellikler.map(x => x && x.name ? x.name : '').filter(Boolean).join(", ") : "Belirtilmemiş"}`;

      const panelComponents = [
        new ContainerBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(panelContent),
          )
          .addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
          )
          .addActionRowComponents(islemSelectMenu)
          .addActionRowComponents(panelSelectMenu)
          .addActionRowComponents(kullaniciPanelSelectMenu),
      ];

      return message.channel.send({ components: panelComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(async (x) => {
        const filter = i => i.user.id === message.member.id;

        const collector = await x.createMessageComponentCollector({ filter: filter, time: 30000 });

        // Otomatik kur içeriği için değişken
        let otomatikKurContent = `Aşağıda ki düğmeleri kullanarak otomatik rol ve otomatik ayar listesini oluşturabilirsiniz. Hiç bir komutla veya da hiç bir rol ile uğraşmanıza gerek kalmaz.

**Discord API** kurallarına uyduğunuza emin olunuz.
Gün içerisinde fazla denerseniz rol oluşturmanız ve silmeniz geçici olarak engellenebilir.`;

        collector.on('collect', async i => {
          // Dropdown menü seçimlerini handle et
          if (i.isStringSelectMenu()) {
            try {
              await i.deferUpdate();
            } catch (err) {
              // Interaction zaten yanıtlanmış olabilir, devam et
            }
            const selectedValue = i.values[0];

            // Bir işlem seçin... menüsü
            if (i.customId === 'seçenek_islem') {
              if (selectedValue === 'etkinlikçekilişkur') {
                // Etkinlik çekiliş kur işlemi
                await x.delete().catch(err => { });

                let mainContent = `**${ayarlar.serverName ? ayarlar.serverName : message.guild.name}** Sunucusuna ait alınabilecek roller aşağı da listelenmektedir. ${message.guild.emojiGöster(emojiler.Konfeti)}
Sunucu içerisinde **\`@everyone\`**, **\`@here\`** ve gereksiz etiketlerden sizleri rahatsız etmek istemiyoruz.
Düzenlenecek etkinlikler, konserler, turnuvalar ve daha fazlasından haberdar olmak için  ${roller ? roller.etkinlikKatılımcısı ? message.guild.roles.cache.get(roller.etkinlikKatılımcısı) ? message.guild.roles.cache.get(roller.etkinlikKatılımcısı) : `@Rol Bulunamadı!` : `@Rol Bulunamadı!` : `@Rol Bulunamadı!`} 
Çekilişlerden ve ürünlerden (${message.guild.emojiGöster(emojiler.boostluNitro)}, ${message.guild.emojiGöster(emojiler.Exxen)}, ${message.guild.emojiGöster(emojiler.Netflix)}, ${message.guild.emojiGöster(emojiler.Spotify)}, ${message.guild.emojiGöster(emojiler.Youtube)}) haberdar olmak için ${roller ? roller.cekilisKatılımcısı ? message.guild.roles.cache.get(roller.cekilisKatılımcısı) ? message.guild.roles.cache.get(roller.cekilisKatılımcısı) : `@Rol Bulunamadı!` : `@Rol Bulunamadı!` : `@Rol Bulunamadı!`} rolünü alabilirsiniz.`;

                const etkinlikSelectMenu = new ActionRowBuilder()
                  .addComponents(
                    new StringSelectMenuBuilder()
                      .setCustomId("etkinliks")
                      .setPlaceholder("Etkinlik Ve Çekiliş Rolleri")
                      .setMinValues(0)
                      .setMaxValues(2)
                      .setOptions(
                        {
                          label: "Etkinlik Katılımcısı",
                          description: "Etkinliklerden haberdar olmak için",
                          value: "etkinlik",
                          emoji: "bildirim"
                        },
                        {
                          label: "Çekiliş Katılımcısı",
                          description: "Çekilişlerden haberdar olmak için",
                          value: "cekilis",
                          emoji: "gift"
                        }
                      )
                  );

                let allSelectMenus = [etkinlikSelectMenu];

                // Oyun menüsü
                if (ayarlar.Buttons && ayarlar.Buttons.csgo && message.guild.roles.cache.get(ayarlar.Buttons.csgo)) {
                  const oyunSelectMenu = new ActionRowBuilder()
                    .addComponents(
                      new StringSelectMenuBuilder()
                        .setCustomId("games")
                        .setPlaceholder("Oyun Ve Eğlence Rolleri")
                        .setMinValues(0)
                        .setMaxValues(13)
                        .setOptions(
                          { label: "League of Legends", value: "lol", emoji: "LeagueOfLegends" },
                          { label: "CS:GO", value: "csgo", emoji: "CSGO" },
                          { label: "Minecraft", value: "minecraft", emoji: "Minecraft" },
                          { label: "Valorant", value: "valorant", emoji: "Valorant" },
                          { label: "Fortnite", value: "fortnite", emoji: "Fortnite" },
                          { label: "Gta V", value: "gta5", emoji: "Gta" },
                          { label: "PUBG", value: "pubg", emoji: "PUBG" },
                          { label: "Wild Rift", value: "wildrift", emoji: "LeagueOfLegends" },
                          { label: "PUBG: MOBILE", value: "pubgmobile", emoji: "PUBG" },
                          { label: "Rust", value: "rust", emoji: "Rust" },
                          { label: "Brawlhalla", value: "brawlhalla", emoji: "pc" },
                          { label: "FiveM", value: "fivem", emoji: "Gta" },
                          { label: "Mobile Legends", value: "mlbb", emoji: "pc" }
                        )
                    );
                  allSelectMenus.push(oyunSelectMenu);
                }

                // Burç menüsü
                if (ayarlar.Buttons && ayarlar.Buttons.aslan && message.guild.roles.cache.get(ayarlar.Buttons.aslan)) {
                  const burcSelectMenu = new ActionRowBuilder()
                    .addComponents(
                      new StringSelectMenuBuilder()
                        .setCustomId("horoscope")
                        .setPlaceholder("Burç Rolleri")
                        .setMinValues(1)
                        .setMaxValues(1)
                        .setOptions(
                          { label: "Koç", value: "koç", emoji: "Aries" },
                          { label: "Boğa", value: "boğa", emoji: "Taurus" },
                          { label: "İkizler", value: "ikizler", emoji: "Gemini" },
                          { label: "Yengeç", value: "yengeç", emoji: "Cancer" },
                          { label: "Aslan", value: "aslan", emoji: "Leo" },
                          { label: "Başak", value: "başak", emoji: "Virgo" },
                          { label: "Terazi", value: "terazi", emoji: "Libra" },
                          { label: "Akrep", value: "akrep", emoji: "Scorpio" },
                          { label: "Yay", value: "yay", emoji: "Sagittarius" },
                          { label: "Oğlak", value: "oğlak", emoji: "Capricorn" },
                          { label: "Kova", value: "kova", emoji: "Aquarius" },
                          { label: "Balık", value: "balık", emoji: "Pisces" },
                          { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                        )
                    );
                  allSelectMenus.push(burcSelectMenu);
                }

                // Renk menüsü
                if (ayarlar.Buttons && ayarlar.Buttons.mavi && message.guild.roles.cache.get(ayarlar.Buttons.mavi)) {
                  const renkSelectMenu = new ActionRowBuilder()
                    .addComponents(
                      new StringSelectMenuBuilder()
                        .setCustomId("renks")
                        .setPlaceholder("Renk Rolleri")
                        .setMinValues(1)
                        .setMaxValues(1)
                        .setOptions(
                          { label: "Kırmızı", value: "kirmizi", emoji: { name: "🍒" } },
                          { label: "Turuncu", value: "turuncu", emoji: { name: "🥕" } },
                          { label: "Mavi", value: "mavi", emoji: { name: "🌊" } },
                          { label: "Mor", value: "mor", emoji: { name: "🍇" } },
                          { label: "Pembe", value: "pembe", emoji: { name: "🌸" } },
                          { label: "Yeşil", value: "yeşil", emoji: { name: "🥝" } },
                          { label: "Sarı", value: "sarı", emoji: { name: "🍋" } },
                          { label: "Siyah", value: "siyah", emoji: { name: "🕷️" } },
                          { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                        )
                    );
                  allSelectMenus.push(renkSelectMenu);
                }

                // İlişki menüsü
                if (ayarlar.Buttons && ayarlar.Buttons.alone && message.guild.roles.cache.get(ayarlar.Buttons.alone)) {
                  const iliskiSelectMenu = new ActionRowBuilder()
                    .addComponents(
                      new StringSelectMenuBuilder()
                        .setCustomId("valantines")
                        .setPlaceholder("İlişki Rolleri")
                        .setMinValues(1)
                        .setMaxValues(1)
                        .setOptions(
                          { label: "Sevgilim Var", value: "couple", emoji: "Heart" },
                          { label: "Sevgilim Yok", value: "single", emoji: "Broken" },
                          { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                        )
                    );
                  allSelectMenus.push(iliskiSelectMenu);
                }

                // Takım menüsü
                if (ayarlar.Buttons && ayarlar.Buttons.fenerbahçe && message.guild.roles.cache.get(ayarlar.Buttons.fenerbahçe)) {
                  const takimSelectMenu = new ActionRowBuilder()
                    .addComponents(
                      new StringSelectMenuBuilder()
                        .setCustomId("takimlar")
                        .setPlaceholder("Takım Rolleri")
                        .setMinValues(1)
                        .setMaxValues(1)
                        .setOptions(
                          { label: "Fenerbahçe", value: "fenerbahce", emoji: "FB" },
                          { label: "Beşiktaş", value: "besiktas", emoji: "BJK" },
                          { label: "Galatasaray", value: "galatasaray", emoji: "Gs" },
                          { label: "Trabzonspor", value: "trabzonspor", emoji: "tS" },
                          { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                        )
                    );
                  allSelectMenus.push(takimSelectMenu);
                }

                let containerBuilder = new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(mainContent),
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                  );

                allSelectMenus.forEach(menu => {
                  containerBuilder.addActionRowComponents(menu);
                });

                await menuGonder(message.channel, {
                  components: [containerBuilder],
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                  allowedMentions: { parse: [] }
                });

                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'otomatikkur') {
                // Otomatik kur işlemi
                otomatikKurContent = `Aşağıda ki düğmeleri kullanarak otomatik rol ve otomatik ayar listesini oluşturabilirsiniz. Hiç bir komutla veya da hiç bir rol ile uğraşmanıza gerek kalmaz.

**Discord API** kurallarına uyduğunuza emin olunuz.
Gün içerisinde fazla denerseniz rol oluşturmanız ve silmeniz geçici olarak engellenebilir.`;

                const otomatikKurComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(otomatikKurContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(buttcuk)
                    .addActionRowComponents(sywss),
                ];

                await x.edit({ content: null, components: otomatikKurComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { });
                return;
              } else if (selectedValue === 'yardimkur') {
                // Yardım kur işlemi
                let Rowck = new ActionRowBuilder().addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("arven_yardim")
                    .setPlaceholder("Benden yardım almak ister misin?")
                    .setOptions(
                      { label: "Üye Komutları", description: "Genel tüm komutları içerir.", value: "diğer" },
                      { label: "Ekonomi Komutları", description: "Genel tüm ekonomi komutlarını içerir.", value: "eco" },
                      { label: "İstatistik Komutları", description: "Genel tüm stat komutlarını içerir.", value: "stat" },
                      { label: "Teyit Komutları", description: "Genel tüm kayıt komutlarını içerir.", value: "teyit" },
                      { label: "Yetkili Komutları", description: "Genel tüm yetkili komutlarını içerir.", value: "yetkili" },
                      { label: "Yetenek ve Diğer Komutlar", description: "Genel tüm yetenek ve diğer komutlar içerir.", value: "talent" },
                      { label: "Yönetim Komutları", description: "Genel tüm yönetim komutlarını içerir.", value: "yönetim" },
                      { label: "Kurucu Komutları", description: "Genel tüm kurucu komutlarını içerir.", value: "kurucu" }
                    )
                )
                allBots.forEach(async (cl) => {
                  if (cl.token == sistem.TOKENS.Voucher) {
                    let kanal = cl.channels.cache.get(message.channel.id)
                    kanal.send({ content: `**Merhaba!** Yardım almak ister misin?\nAşağıda bulunan menüden yardım almak istediğiniz kategoriyi seçin. :tada:`, components: [Rowck] })
                  }
                })
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'ayarlar') {
                // Ayarları görüntüle işlemi
                let ozelliklerListe = Object.keys(data || {}).filter(a => özellikler && Array.isArray(özellikler) && özellikler.find(v => v && v.name == a)).map(o => {
                  let element = data[o]
                  let ozellik = özellikler && Array.isArray(özellikler) ? özellikler.find(z => z && z.name == o) : null;
                  if (!ozellik || !ozellik.type) return null;
                  if (ozellik.type == "diğer") return `[**Sorumluluk & Diğer**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
                  if (ozellik.type == "oyun") return `[**Oyunlar**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
                  if (ozellik.type == "burç") return `[**Burçlar**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
                  if (ozellik.type == "ilişki") return `[**İlişkiler**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
                  if (ozellik.type == "renkler") return `[**Renkler**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
                  if (ozellik.type == "takım") return `[**Takımlar**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
                  return null;
                }).filter(Boolean).join('\n');

                let ayarlarContent = `${ozelliklerListe}\n\n*Yapılan ayar listesi şöyle sıralandı.*`;

                const ayarlarComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(ayarlarContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(satir3),
                ];

                await x.edit({ content: null, components: ayarlarComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { });
                return;
              } else if (selectedValue === 'kapatcik') {
                await x.delete().catch(err => { })
                return;
              }
            }

            // Bir panel seçin... menüsü
            if (i.customId === 'seçenek_panel') {
              if (selectedValue === 'isteklerimiiletcemamk') {
                await x.delete().catch(err => { });

                let istekContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
            
     İsteklerinizi bizimle paylaşmak mı istiyorsunuz?

İstek İlet seçeneği ile aklınızdaki tüm düşünceleri bize ulaştırabilirsiniz.

Her türlü öneri ve görüşünüz bizim için önemli!

Ekibimiz, geri bildirimlerinizi en kısa sürede değerlendirecek.

Sizden gelecek iyileştirmelerle daha da iyi bir deneyim sunmak için buradayız!`;

                const istekButton = new ActionRowBuilder()
                  .addComponents(
                    new ButtonBuilder()
                      .setCustomId("istekoneri")
                      .setLabel("İsteklerimi İletmek İstiyorum")
                      .setEmoji("support")
                      .setStyle(ButtonStyle.Secondary)
                  );

                const istekComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(istekContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(istekButton),
                ];

                await message.channel.send({
                  components: istekComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });

                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'cezapanelikur') {
                await x.delete().catch(err => { });

                let cezaContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
Aşağıda ki düğmelerden cezalarınız hakkında detaylı bilgi alabilirsiniz. Şüpheliyseniz "Şüpheliden Çık!" düğmesi ile çıkabilirsiniz.`;

                const cezaButtons = new ActionRowBuilder()
                  .addComponents(
                    new ButtonBuilder()
                      .setCustomId("cezaPuanim")
                      .setLabel("Ceza Puanım")
                      .setEmoji("info")
                      .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                      .setCustomId("cezaListesi")
                      .setLabel("Cezalarım")
                      .setEmoji("Manage")
                      .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                      .setCustomId("lastPunitives")
                      .setLabel("Kalan Zamanım?")
                      .setEmoji("saat")
                      .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                      .setCustomId("şüphelidenÇık")
                      .setLabel("Şüpheliden Çık!")
                      .setEmoji("clock")
                      .setStyle(ButtonStyle.Secondary)
                  );

                const cezaComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(cezaContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(cezaButtons),
                ];

                await message.channel.send({
                  components: cezaComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });

                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'yetkiliPaneli') {
                let opt = [
                  { label: "Uyar", emoji: "aven_turuncuok", description: "Belirtilen üyeyi belirtilen sebepte uyarabilirsin.", value: "uyari" },
                  { label: "Sustur", emoji: "aven_turuncuok", description: "Belirtilen üyeyi seste ve metin kanallarında susturursun.", value: "gg3" },
                  { label: "Reklam", emoji: "aven_turuncuok", description: "Belirtilen üyeyi reklam yapmaktan cezalandırırsın.", value: "reklam" },
                  { label: "Cezalandır", emoji: "aven_turuncuok", description: "Belirtilen üyeyi karantinaya gönderirsin.", value: "gg" },
                  { label: "Underworld", emoji: "aven_turuncuok", description: "Belirtilen üyeyi Underworld'e gönderirsin.", value: "underworld" },
                  { label: "Ceza Bilgileri", emoji: "aven_turuncuok", description: "Belirtilen üyenin son 10 cezasını listelersiniz.", value: "cezakontrol" },
                  { label: "Ceza Kontrolü", emoji: "aven_turuncuok", description: "Belirtilen ceza numarası ile ceza bilgisini görüntülersiniz.", value: "cezabilgisi" },
                  { label: "Yükseltim Nedir? Nasıl Yetki Atlanır?", emoji: "aven_turuncuok", value: "yukseltim", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
                  { label: "Puanlama Bilgisi Nedir?", emoji: "aven_turuncuok", value: "kaçpuan", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
                  { label: "Kayıt Nasıl Yapılır?", emoji: "aven_turuncuok", value: "kayıt", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
                  { label: "Davet Nasıl Yapılır?", emoji: "aven_turuncuok", value: "davet", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
                ]
                if (ayarlar.type) opt.push({ label: "Taglı Nasıl Kullanılır?", emoji: "aven_turuncuok", value: "taglı", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" })
                let Row = new ActionRowBuilder().addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("KONTROLPANEL")
                    .setPlaceholder("Yetkili işlemleri şunlardır...")
                    .setOptions(
                      [
                        ...opt,
                        { label: "Yetki Detayı", emoji: "aven_turuncuok", description: "Belirtilen üyenin yetkili geçmişini görüntüler.", value: "ygeçmiş" },
                        { label: "İstifa", emoji: "aven_turuncuok", description: "Basıldığı zaman üzerinizdeki tüm yetkileri bırakırsınız.", value: "istifa" }
                      ]
                    )
                )

                let yetkiliContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
Aşağı listede yetkili moderasyon işlemleri belirtilmiştir, uygulamak istediğiniz moderasyon işlemini aşağıda ki menüden seçiniz.`;

                const yetkiliComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(yetkiliContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(Row),
                ];

                await message.channel.send({
                  components: yetkiliComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });
                await x.edit({ content: null, components: [], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { });
                setTimeout(() => x.delete().catch(err => { }), 1000);
                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'yöneticiPaneli') {
                let konser = client.channels.cache.find(x => x.type == ChannelType.GuildCategory && x.name.includes("Konser") || x.name.includes("KONSER"))
                let etkınlik = client.channels.cache.find(x => x.type == ChannelType.GuildCategory && x.name.includes("Etkinlik") || x.name.includes("ETKİNLİK") || x.name.includes("Etkinlık") || x.name.includes("ETKINLIK"))
                let vkKategori = etkınlik ? etkınlik.id : undefined
                let dcKategori = konser ? konser.id : undefined

                let Row = new ActionRowBuilder().addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("Arvenöneticipaneli")
                    .setPlaceholder("Yönetici işlemleri şunlardır...")
                    .setOptions(
                      { label: "Sunucu Güncelle", emoji: "aven_turuncuok", description: "Sunucu üzerinde herhangi bir değişiklik yapabilirsiniz.", value: "sunucuduzenle" },
                      { label: "Rolsüz Ver", emoji: "aven_turuncuok", description: "Sunucu üzerinde rolü bulunmayanlara kayıtsız vermeyi sağlar.", value: "rolsüzver" },
                      { label: "Özel Karakter Temizle", emoji: "aven_turuncuok", description: "Sunucu üzerinde isminde ünlem, sembol vs. bulunanları temizler.", value: "özelkarakter" },
                      { label: "Public Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncpublic" },
                      { label: "Streamer Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncstreamer" },
                      { label: "Teyit Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncregister" },
                      { label: "Sorun Çözme Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncsç" },
                      { label: "Diğer Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncother" },
                      { label: "Genel Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncguild" },
                    )
                )
                let everyone = message.guild.roles.cache.find(a => a.name === "@everyone");
                const vkKanal = vkKategori ? message.guild.kanalBul(vkKategori) : null;
                const dcKanal = dcKategori ? message.guild.kanalBul(dcKategori) : null;
                const vkGörünür = vkKanal && everyone ? vkKanal.permissionsFor(everyone)?.has(PermissionFlagsBits.ViewChannel) : false;
                const dcGörünür = dcKanal && everyone ? dcKanal.permissionsFor(everyone)?.has(PermissionFlagsBits.ViewChannel) : false;
                let RowTwo = new ActionRowBuilder().addComponents(
                  new ButtonBuilder()
                    .setLabel(`Etkinlik Odası (${vkGörünür ? "Gösterme" : "Göster"})`)
                    .setCustomId("vkgoster")
                    .setStyle(vkGörünür ? ButtonStyle.Secondary : ButtonStyle.Danger),
                  new ButtonBuilder()
                    .setLabel(`Konser Odası (${dcGörünür ? "Gösterme" : "Göster"})`)
                    .setCustomId("konsergoster")
                    .setStyle(dcGörünür ? ButtonStyle.Secondary : ButtonStyle.Danger),
                )

                let yoneticiContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
Aşağıda bulunan menü aracılığı ile "${ayarlar.serverName}" sunucusunun üzerinde değişiklilik ve kontrolleri sağlayabilirsin, bu sizin için kolaylık sağlar.`;

                const yoneticiComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(yoneticiContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(Row)
                    .addActionRowComponents(RowTwo),
                ];

                await message.channel.send({
                  components: yoneticiComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });
                await x.edit({ content: null, components: [], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { });
                setTimeout(() => x.delete().catch(err => { }), 1000);
                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'özelmenü') {
                let kom = client.commands.find(x => x.Isim == "menü")
                if (kom) kom.onRequest(client, message, args)
                await x.delete().catch(err => { })
                return;
              }
            }

            // Kullanıcı panelini seçin... menüsü
            if (i.customId === 'seçenek_kullanici') {
              if (selectedValue === 'kpaneli') {
                let opt = []

                let Row = new ActionRowBuilder().addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("kpaneli")
                    .setPlaceholder("Kullancı")
                    .setOptions(
                      { label: "Ceza Puanı", emoji: "uye", description: "Sunucu içerisinde ki ceza puanım.", value: "V" },
                      { label: "İsim Bilgisi", emoji: "uye", description: "Sunucudaki eski isim bilgilerinizi görüntüleyin.", value: "VII" },
                      { label: "Hesap Tarihi", emoji: "uye", description: "Hesabınızın açılış tarihini öğrenin.", value: "III" },
                      { label: "Davet Bilgisi", emoji: "uye", description: "Davet bilgilerinizi öğrenin.", value: "IV" },
                      { label: "Katılım Tarihi", emoji: "uye", description: "Sunucuya giriş tarihinizi öğrenin.", value: "I" },
                      { label: "İsim Güncelleme", emoji: "uye", description: "Sunucuya takviye bastıysanız buradan isim güncellemesi gerçekleştirebilirsiniz.", value: "isimGuncelleme" },
                      { label: "Haftalık İstatistikler", emoji: "uye", description: "Sunucudaki haftalık ses ve mesaj bilgilerinizi görüntüleyin.", value: "VIII" },
                      { label: "Gereksiz Rol Temizle", emoji: "uye", description: "Üstünüzde bulunan etkinlik ve diğer rolleri üzerinizden anında temizleyebilirsiniz.", value: "XX" },
                      { label: "Sunucu Bilgisi", emoji: "uye", description: "Sunucunun anlık aktif listesini görüntüleyin.", value: "VI" },
                      { label: "Rol Bilgisi", emoji: "uye", description: "Üstünüzde bulunan rollerin listesini alın.", value: "II" },
                    )
                )

                let kullaniciContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
${message.guild.emojiGöster(emojiler.tac)} Aşağıdaki Menüden:
${message.guild.emojiGöster(emojiler.wortexx)}Sunduğumuz Bilgilerle Daha Fazla İçgörü Elde Edebilirsiniz.

${message.guild.emojiGöster(emojiler.miniicon)} Gereksiz ve Aşırı Olan Rollerden Kolayca Kurtulabilirsiniz.
${message.guild.emojiGöster(emojiler.miniicon)} Bu metin, sizi bilgilendirmek ve sürecinizi daha akıcı bir hale getirmek için hazırlandı.

${message.guild.emojiGöster(emojiler.tac)} Hedefimiz:
${message.guild.emojiGöster(emojiler.miniicon)} İş yükünüzü hafifletmek,
${message.guild.emojiGöster(emojiler.miniicon)} Karar verme süreclerinizi kolaylaştırmaktır.  

**${message.guild.emojiGöster(emojiler.AsagiList)} 1. Ceza Puanı**
**${message.guild.emojiGöster(emojiler.AsagiList)} 2. Rol Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 3. İsim Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 4. Hesap Tarihi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 5. Davet Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 6. Katılım Tarihi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 7. Sunucu Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 8. İsim Güncelleme**
**${message.guild.emojiGöster(emojiler.AsagiList)} 9. Gereksiz Rol Temizle**
**${message.guild.emojiGöster(emojiler.AsagiList)} 10.Haftalık İstatistikler**`;

                const kullaniciComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(kullaniciContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(Row),
                ];

                await message.channel.send({
                  components: kullaniciComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });
                x.delete().catch(err => { })
                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'soruncoz') {
                await x.delete().catch(err => { });

                let sorunCozContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}

Cezanıza itiraz mı etmek istiyorsunuz?

"Sorun Çözme Bildir!" düğmesi ile durumu bize iletebilirsiniz.

Yaşadığınız durumu bizimle paylaşın; ekibimiz hızlıca yardımcı olmak için burada!

Sorununuza çözüm bulmak için hemen tıklayın!`;

                const sorunCozButton = new ActionRowBuilder()
                  .addComponents(
                    new ButtonBuilder()
                      .setCustomId("sorunÇözmeci")
                      .setLabel("Sorun Çözme Bildir!")
                      .setEmoji("support")
                      .setStyle(ButtonStyle.Primary)
                  );

                const sorunCozComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(sorunCozContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(sorunCozButton),
                ];

                await message.channel.send({
                  components: sorunCozComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });

                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'ytbasvur') {
                await x.delete().catch(err => { });

                let ytBasvurContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}

Sunucumuzda yetkili olabilmek için ilk aşama burasıdır. Aşağıda bulunan butona tıklayarak yetkili başvurusunda bulunabilirsiniz. Yetkili başvuruları yöneticilerimiz tarafından değerlendirilecek ve buna uygun olarak size dönüş yapılacaktır.
Sunucumuzda gösterdiğiniz emek, ilgi ve içtenlikten dolayı sizlere müteşekkiriz. 

Yeni başvuru oluşturmak ve aramıza katılmak için "Yetkili Olmak İstiyorum" butonuna tıklayınız! 

Yetkili başvurularınızı burada bekliyoruz! Sunucumuza katkıda bulunmak ve ekibimize katılmak için lütfen aşağıdaki butona basıp formu doldurun. İyi şanslar!`;

                // Sunucunun banner'ını al, yoksa varsayılan banner'ı kullan
                const guildBannerURL = message.guild.bannerURL({ size: 1024 });
                const bannerURL = guildBannerURL || "https://cdn.discordapp.com/banners/1146105154211418264/81669e9599c10bcde91d9f91ae42a320.webp?size=1024";

                // Banner varsa MediaGalleryBuilder ile ekle
                const bannerGallery = new MediaGalleryBuilder()
                  .addItems([
                    {
                      media: {
                        url: bannerURL
                      }
                    }
                  ]);

                const ytBasvurButton = new ActionRowBuilder()
                  .addComponents(
                    new ButtonBuilder()
                      .setCustomId("ytbasvur")
                      .setLabel("Yetkili Olmak İstiyorum")
                      .setEmoji("uye")
                      .setStyle(ButtonStyle.Secondary)
                  );

                const ytBasvurComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(ytBasvurContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addMediaGalleryComponents(bannerGallery)
                    .addActionRowComponents(ytBasvurButton),
                ];

                await message.channel.send({
                  components: ytBasvurComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });

                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'canlidestek') {
                await x.delete().catch(err => { });

                let canliDestekContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
Canlı destek ekibimize itiraz etmek mi istiyorsunuz?

"Canlı Destek ile İtiraz Et!" butonuna tıklayarak, yaşadığınız durumu bizimle paylaşabilirsiniz.

Ekibimiz, sorununuzu hızlıca çözmek için burada!

Destek almak hiç bu kadar kolay olmamıştı!`;

                const canliDestekButton = new ActionRowBuilder()
                  .addComponents(
                    new ButtonBuilder()
                      .setCustomId("canlidestek")
                      .setLabel("Canlı Destek !")
                      .setEmoji("support")
                      .setStyle(ButtonStyle.Secondary)
                  );

                const canliDestekComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(canliDestekContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(canliDestekButton),
                ];

                await message.channel.send({
                  components: canliDestekComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });

                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              } else if (selectedValue === 'soruniletcik') {
                await x.delete().catch(err => { });

                let sorunIletContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
      
Bir sorun mu yaşıyorsunuz?

Sorun İlet seçeneği ile bize bildirebilirsiniz.

Yaşadığınız durumu iletmek için hemen tıklayın; ekibimiz sizin için burada!

Destek almak için yapmanız gereken tek şey bu!`;

                const sorunIletButton = new ActionRowBuilder()
                  .addComponents(
                    new ButtonBuilder()
                      .setCustomId("soruniletcik")
                      .setLabel("Sorunlarımı İletmek İstiyorum")
                      .setEmoji("Shield")
                      .setStyle(ButtonStyle.Secondary)
                  );

                const sorunIletComponents = [
                  new ContainerBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(sorunIletContent),
                    )
                    .addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(sorunIletButton),
                ];

                await message.channel.send({
                  components: sorunIletComponents,
                  flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(err => { });

                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                return;
              }
            }
          }

          // Eski buton handler'ları (geriye dönük uyumluluk için)
          if (i.customId == "yardimkur") {
            let Rowck = new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId("arven_yardim")
                .setPlaceholder("Benden yardım almak ister misin?")
                .setOptions(
                  { label: "Üye Komutları", description: "Genel tüm komutları içerir.", value: "diğer" },
                  { label: "Ekonomi Komutları", description: "Genel tüm ekonomi komutlarını içerir.", value: "eco" },
                  { label: "İstatistik Komutları", description: "Genel tüm stat komutlarını içerir.", value: "stat" },
                  { label: "Teyit Komutları", description: "Genel tüm kayıt komutlarını içerir.", value: "teyit" },
                  { label: "Yetkili Komutları", description: "Genel tüm yetkili komutlarını içerir.", value: "yetkili" },
                  { label: "Yetenek ve Diğer Komutlar", description: "Genel tüm yetenek ve diğer komutlar içerir.", value: "talent" },
                  { label: "Yönetim Komutları", description: "Genel tüm yönetim komutlarını içerir.", value: "yönetim" },
                  { label: "Kurucu Komutları", description: "Genel tüm kurucu komutlarını içerir.", value: "kurucu" }
                )
            )
            allBots.forEach(async (cl) => {
              if (cl.token == sistem.TOKENS.Voucher) {
                let kanal = cl.channels.cache.get(message.channel.id)
                kanal.send({ content: `**Merhaba!** Yardım almak ister misin?\nAşağıda bulunan menüden yardım almak istediğiniz kategoriyi seçin. :tada:`, components: [Rowck] })
              }
            })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }
          if (i.customId == "kapatcik") {
            await x.delete().catch(err => { })
            await i.deferUpdate().catch(err => { })
          }
          if (i.customId == "özelmenü") {
            let kom = client.commands.find(x => x.Isim == "menü")
            if (kom) kom.onRequest(client, message, args)
            await x.delete().catch(err => { })
            await i.deferUpdate().catch(err => { })
          }
          if (i.customId == "otomatiksesrozet") {
            if (ayarlar.statRozet && ayarlar.statRozetOne && message.guild.roles.cache.get(roller.statRozetOne)) return await i.reply({ content: `${cevaplar.prefix} Otomatik kurulum sistemini aktif etmek için, aktif bir rol bulunmaması gerekir.`, flags: MessageFlags.Ephemeral });
            await i.deferUpdate().catch(err => { })
            let aylıkSistem = [
              { isim: "Bronz 🥉", renk: "#ca9501", sheet: "statRozetOne" },
              { isim: "Gümüş 🥈", renk: "#7c818d", sheet: "statRozetTwo" },
              { isim: "Altın 🥇", renk: "#efff5d", sheet: "statRozetThree" },
              { isim: "Elmas ✨", renk: "#30b7c5", sheet: "statRozetFour" },
              { isim: "Şampiyon 🏆", renk: "#fff02d", sheet: "statRozetFive" },
            ]
            aylıkSistem.forEach(async (data) => {
              let rol = message.guild.roles.cache.find(x => x.name == data.isim)
              if (rol) {
                await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
              } else {
                const burçRolü = await message.guild.roles.create({
                  name: data.isim,
                  color: data.renk,
                  reason: "Otomatik Ses Rozet Sistemi!"
                }).then(async (rol) => {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                })
              }
            })

            await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.statRozet`]: true } }, { upsert: true }).catch(e => console.log(e))

            // Buton durumunu güncelle
            let updatedData = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let updatedAyarlar = updatedData ? updatedData.Ayarlar : ayarlar
            sywss.components[1].setDisabled(updatedAyarlar.statRozet && updatedAyarlar.statRozetOne && message.guild.roles.cache.get(updatedAyarlar.statRozetOne) ? true : false)
            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(otomatikKurContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "otomatikaylikuye") {
            if (ayarlar.aylikUye && ayarlar.birAy && message.guild.roles.cache.get(ayarlar.birAy)) return await i.reply({ content: `${cevaplar.prefix} Otomatik kurulum sistemini aktif etmek için, aktif bir rol bulunmaması gerekir.`, flags: MessageFlags.Ephemeral });
            await i.deferUpdate().catch(err => { })
            let aylıkSistem = [
              { isim: "1 Aylık Üye", renk: "#96963d", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996913946747470004/image-removebg-preview_1.png", sheet: "birAy" },
              { isim: "3 Aylık Üye", renk: "#aaaa54", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914106298810429/image-removebg-preview_2.png", sheet: "ucAy" },
              { isim: "6 Aylık Üye", renk: "#d1d16d", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914232090169534/image-removebg-preview_3.png", sheet: "altiAy" },
              { isim: "9 Aylık Üye", renk: "#f8f825", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914374918803486/image-removebg-preview_4.png", sheet: "dokuzAy" },
              { isim: "+1 Yıllık Üye", renk: "#1ad8d3", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914881225830410/image-removebg-preview_5.png", sheet: "birYil" },
            ]

            aylıkSistem.forEach(async (data) => {
              let rol = message.guild.roles.cache.find(x => x.name == data.isim)
              if (rol) {
                await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
              } else {
                const burçRolü = await message.guild.roles.create({
                  name: data.isim,
                  color: data.renk,
                  //  icon: data.icon,
                  reason: "Otomatik Aylık Üyelik Sistemi!"
                }).then(async (rol) => {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                })
              }
            })
            await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.aylikUye`]: true } }, { upsert: true }).catch(e => console.log(e))

            // Buton durumunu güncelle
            let updatedData2 = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let updatedAyarlar2 = updatedData2 ? updatedData2.Ayarlar : ayarlar
            sywss.components[0].setDisabled(updatedAyarlar2.aylikUye && updatedAyarlar2.birAy && message.guild.roles.cache.get(updatedAyarlar2.birAy) ? true : false)
            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(otomatikKurContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "otomatikburç") {
            if (ayarlar.Buttons && ayarlar.Buttons.aslan && message.guild.roles.cache.get(ayarlar.Buttons.aslan)) return await i.reply({ content: `${cevaplar.prefix} Otomatik kurulum sistemini aktif etmek için, aktif bir rol bulunmaması gerekir.`, flags: MessageFlags.Ephemeral });
            await i.deferUpdate().catch(err => { })
            let burçSistemi = [
              { isim: "Koç", renk: "#09040d", sheet: "koç" },
              { isim: "Boğa", renk: "#09040d", sheet: "boğa" },
              { isim: "İkizler", renk: "#09040d", sheet: "ikizler" },
              { isim: "Yengeç", renk: "#09040d", sheet: "yengeç" },
              { isim: "Aslan", renk: "#09040d", sheet: "aslan" },
              { isim: "Başak", renk: "#09040d", sheet: "başak" },
              { isim: "Terazi", renk: "#09040d", sheet: "terazi" },
              { isim: "Akrep", renk: "#09040d", sheet: "akrep" },
              { isim: "Yay", renk: "#09040d", sheet: "yay" },
              { isim: "Oğlak", renk: "#09040d", sheet: "oğlak" },
              { isim: "Kova", renk: "#09040d", sheet: "kova" },
              { isim: "Balık", renk: "#09040d", sheet: "balık" },
            ]


            burçSistemi.forEach(async (data) => {
              let rol = message.guild.roles.cache.find(x => x.name == data.isim)
              if (rol) {
                await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
              } else {

                const burçRolü = await message.guild.roles.create({
                  name: data.isim,
                  color: data.renk,
                  reason: "Otomatik Burç Kurulum Sistemi!"
                }).then(async (rol) => {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                })
              }
            })

            // Buton durumunu güncelle
            let updatedData3 = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let updatedAyarlar3 = updatedData3 ? updatedData3.Ayarlar : ayarlar
            buttcuk.components[2].setDisabled(updatedAyarlar3.Buttons && updatedAyarlar3.Buttons.aslan && message.guild.roles.cache.get(updatedAyarlar3.Buttons.aslan) ? true : false)
            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(otomatikKurContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "otomatikilişki") {
            if (ayarlar.Buttons && ayarlar.Buttons.lovers && message.guild.roles.cache.get(ayarlar.Buttons.lovers)) return await i.reply({ content: `${cevaplar.prefix} Otomatik kurulum sistemini aktif etmek için, aktif bir rol bulunmaması gerekir.`, flags: MessageFlags.Ephemeral });
            await i.deferUpdate().catch(err => { })
            let iliskiSistemi = [
              { isim: "💕 Lovers", renk: "#f1479a", sheet: "lovers" },
              { isim: "💔 Alone", renk: "#1b0404", sheet: "alone" },
              { isim: "Etkinlik Katılımcısı", renk: "#ffffff", sheet: "etkinlik", sheetcik: "etkinlikKatılımcısı" },
              { isim: "Çekiliş Katılımcısı", renk: "#ffffff", sheet: "cekilis", sheetcik: "cekilisKatılımcısı" }
            ]
            iliskiSistemi.forEach(async (data) => {
              let rol = message.guild.roles.cache.find(x => x.name == data.isim)
              if (rol) {
                await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                if (data.sheetcik) await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheetcik}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
              } else {

                const iliskiRolü = await message.guild.roles.create({
                  name: data.isim,
                  color: data.renk,
                  reason: "Otomatik İlişki & Etkinlik Kurulum Sistemi!"
                }).then(async (rol) => {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  if (data.sheetcik) await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheetcik}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                })
              }
            })

            // Buton durumunu güncelle
            let updatedData4 = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let updatedAyarlar4 = updatedData4 ? updatedData4.Ayarlar : ayarlar
            buttcuk.components[3].setDisabled(updatedAyarlar4.Buttons && updatedAyarlar4.Buttons.lovers && message.guild.roles.cache.get(updatedAyarlar4.Buttons.lovers) ? true : false)
            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(otomatikKurContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "otomatikoyun") {
            if (ayarlar.Buttons && ayarlar.Buttons.csgo && message.guild.roles.cache.get(ayarlar.Buttons.csgo)) return await i.reply({ content: `${cevaplar.prefix} Otomatik kurulum sistemini aktif etmek için, aktif bir rol bulunmaması gerekir.`, flags: MessageFlags.Ephemeral });
            await i.deferUpdate().catch(err => { })
            let oyunSistemi = [
              { isim: "League Of Legends", renk: "#ffffff", sheet: "lol" },
              { isim: "Counter-Strike: Global Offensive", renk: "#ffffff", sheet: "csgo" },
              { isim: "Minecraft", renk: "#ffffff", sheet: "minecraft" },
              { isim: "Valorant", renk: "#ffffff", sheet: "valorant" },
              { isim: "Fortnite", renk: "#ffffff", sheet: "fortnite" },
              { isim: "Grand Theft Auto V", renk: "#ffffff", sheet: "gta5" },
              { isim: "PUBG", renk: "#ffffff", sheet: "pubg" },
              { isim: "Wild Rift", renk: "#ffffff", sheet: "wildrift" },
              { isim: "Mobile Legends", renk: "#ffffff", sheet: "mobilelegends" },
              { isim: "FiveM", renk: "#ffffff", sheet: "fivem" },
              { isim: "PUBG: MOBILE", renk: "#ffffff", sheet: "pubgmobile" },
              { isim: "Rust", renk: "#ffffff", sheet: "rust" },
              { isim: "Brawlhalla", renk: "#ffffff", sheet: "brawlhalla" },
            ]
            oyunSistemi.forEach(async (data) => {
              let rol = message.guild.roles.cache.find(x => x.name == data.isim)
              if (rol) {
                await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
              } else {
                const oyunRolü = await message.guild.roles.create({
                  name: data.isim,
                  color: data.renk,
                  reason: "Otomatik Oyun Kurulum Sistemi!"
                }).then(async (rol) => {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                })
              }
            })

            // Buton durumunu güncelle
            let updatedData5 = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let updatedAyarlar5 = updatedData5 ? updatedData5.Ayarlar : ayarlar
            buttcuk.components[1].setDisabled(updatedAyarlar5.Buttons && updatedAyarlar5.Buttons.csgo && message.guild.roles.cache.get(updatedAyarlar5.Buttons.csgo) ? true : false)
            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(otomatikKurContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "otomatikrenk") {
            if (ayarlar.Buttons && ayarlar.Buttons.kırmızı && message.guild.roles.cache.get(ayarlar.Buttons.kırmızı)) return await i.reply({ content: `${cevaplar.prefix} Otomatik kurulum sistemini aktif etmek için, aktif bir rol bulunmaması gerekir.`, flags: MessageFlags.Ephemeral });
            await i.deferUpdate().catch(err => { })
            let renkSistemi = [
              { isim: "Kırmızı", renk: "#e43200", sheet: "kırmızı" },
              { isim: "Turuncu", renk: "#e4b400", sheet: "turuncu" },
              { isim: "Mavi", renk: "#0055e4", sheet: "mavi" },
              { isim: "Mor", renk: "#7c00f8", sheet: "mor" },
              { isim: "Pembe", renk: "#f866c1", sheet: "pembe" },
              { isim: "Beyaz", renk: "#e9e4e7", sheet: "beyaz" },
              { isim: "Yeşil", renk: "#0fc708", sheet: "yeşil" },
              { isim: "Sarı", renk: "#d8e244", sheet: "sarı" },
              { isim: "Siyah", renk: "#181817", sheet: "siyah" }
            ]
            renkSistemi.forEach(async (data) => {
              let rol = message.guild.roles.cache.find(x => x.name == data.isim)
              if (rol) {
                await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
              } else {
                const renkRolü = await message.guild.roles.create({
                  name: data.isim,
                  color: data.renk,
                  reason: "Otomatik Renk Kurulum Sistemi!"
                }).then(async (rol) => {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                })
              }
            })

            // Buton durumunu güncelle
            let updatedData6 = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let updatedAyarlar6 = updatedData6 ? updatedData6.Ayarlar : ayarlar
            buttcuk.components[0].setDisabled(updatedAyarlar6.Buttons && updatedAyarlar6.Buttons.kırmızı && message.guild.roles.cache.get(updatedAyarlar6.Buttons.kırmızı) ? true : false)
            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(otomatikKurContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "otomatiktakım") {
            if (ayarlar.Buttons && ayarlar.Buttons.fenerbahçe && message.guild.roles.cache.get(ayarlar.Buttons.fenerbahçe)) return await i.reply({ content: `${cevaplar.prefix} Otomatik kurulum sistemini aktif etmek için, aktif bir rol bulunmaması gerekir.`, flags: MessageFlags.Ephemeral });
            await i.deferUpdate().catch(err => { })
            let takımSistemi = [
              { isim: "Fenerbahçe", renk: "#FFED00", sheet: "fenerbahçe" },
              { isim: "Beşiktaş", renk: "#000000", sheet: "beşiktaş" },
              { isim: "Galatasaray", renk: "#FF0000", sheet: "galatasaray" },
              { isim: "Trabzonspor", renk: "#861414", sheet: "trabzonspor" },
            ]
            takımSistemi.forEach(async (data) => {
              let rol = message.guild.roles.cache.find(x => x.name == data.isim)
              if (rol) {
                await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
              } else {
                const takımRolü = await message.guild.roles.create({
                  name: data.isim,
                  color: data.renk,
                  reason: "Otomatik Takım Kurulum Sistemi!"
                }).then(async (rol) => {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                })
              }
            })

            // Buton durumunu güncelle
            let updatedData7 = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let updatedAyarlar7 = updatedData7 ? updatedData7.Ayarlar : ayarlar
            sywss.components[2].setDisabled(updatedAyarlar7.Buttons && updatedAyarlar7.Buttons.fenerbahçe && message.guild.roles.cache.get(updatedAyarlar7.Buttons.fenerbahçe) ? true : false)
            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(otomatikKurContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "hepsiniKur") {
            await i.deferUpdate().catch(err => { })

            // Tüm sistemleri kur
            let kurulanSistemler = []

            // Ses Rozeti
            if (!(ayarlar.statRozet && ayarlar.statRozetOne && message.guild.roles.cache.get(ayarlar.statRozetOne))) {
              let aylıkSistem = [
                { isim: "Bronz 🥉", renk: "#ca9501", sheet: "statRozetOne" },
                { isim: "Gümüş 🥈", renk: "#7c818d", sheet: "statRozetTwo" },
                { isim: "Altın 🥇", renk: "#efff5d", sheet: "statRozetThree" },
                { isim: "Elmas ✨", renk: "#30b7c5", sheet: "statRozetFour" },
                { isim: "Şampiyon 🏆", renk: "#fff02d", sheet: "statRozetFive" },
              ]
              for (const data of aylıkSistem) {
                let rol = message.guild.roles.cache.find(x => x.name == data.isim)
                if (rol) {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                } else {
                  const burçRolü = await message.guild.roles.create({
                    name: data.isim,
                    color: data.renk,
                    reason: "Otomatik Ses Rozet Sistemi!"
                  }).then(async (rol) => {
                    await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  })
                }
              }
              await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.statRozet`]: true } }, { upsert: true }).catch(e => console.log(e))
              kurulanSistemler.push("Ses Rozeti")
            }

            // Aylık Üye
            if (!(ayarlar.aylikUye && ayarlar.birAy && message.guild.roles.cache.get(ayarlar.birAy))) {
              let aylıkSistem = [
                { isim: "1 Aylık Üye", renk: "#96963d", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996913946747470004/image-removebg-preview_1.png", sheet: "birAy" },
                { isim: "3 Aylık Üye", renk: "#aaaa54", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914106298810429/image-removebg-preview_2.png", sheet: "ucAy" },
                { isim: "6 Aylık Üye", renk: "#d1d16d", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914232090169534/image-removebg-preview_3.png", sheet: "altiAy" },
                { isim: "9 Aylık Üye", renk: "#f8f825", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914374918803486/image-removebg-preview_4.png", sheet: "dokuzAy" },
                { isim: "+1 Yıllık Üye", renk: "#1ad8d3", icon: "https://cdn.discordapp.com/attachments/990322473750917120/996914881225830410/image-removebg-preview_5.png", sheet: "birYil" },
              ]
              for (const data of aylıkSistem) {
                let rol = message.guild.roles.cache.find(x => x.name == data.isim)
                if (rol) {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                } else {
                  const burçRolü = await message.guild.roles.create({
                    name: data.isim,
                    color: data.renk,
                    reason: "Otomatik Aylık Üyelik Sistemi!"
                  }).then(async (rol) => {
                    await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  })
                }
              }
              await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.aylikUye`]: true } }, { upsert: true }).catch(e => console.log(e))
              kurulanSistemler.push("Aylık Üye")
            }

            // Burç
            if (!(ayarlar.Buttons && ayarlar.Buttons.aslan && message.guild.roles.cache.get(ayarlar.Buttons.aslan))) {
              let burçSistemi = [
                { isim: "Koç", renk: "#09040d", sheet: "koç" },
                { isim: "Boğa", renk: "#09040d", sheet: "boğa" },
                { isim: "İkizler", renk: "#09040d", sheet: "ikizler" },
                { isim: "Yengeç", renk: "#09040d", sheet: "yengeç" },
                { isim: "Aslan", renk: "#09040d", sheet: "aslan" },
                { isim: "Başak", renk: "#09040d", sheet: "başak" },
                { isim: "Terazi", renk: "#09040d", sheet: "terazi" },
                { isim: "Akrep", renk: "#09040d", sheet: "akrep" },
                { isim: "Yay", renk: "#09040d", sheet: "yay" },
                { isim: "Oğlak", renk: "#09040d", sheet: "oğlak" },
                { isim: "Kova", renk: "#09040d", sheet: "kova" },
                { isim: "Balık", renk: "#09040d", sheet: "balık" },
              ]
              for (const data of burçSistemi) {
                let rol = message.guild.roles.cache.find(x => x.name == data.isim)
                if (rol) {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                } else {
                  const burçRolü = await message.guild.roles.create({
                    name: data.isim,
                    color: data.renk,
                    reason: "Otomatik Burç Kurulum Sistemi!"
                  }).then(async (rol) => {
                    await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  })
                }
              }
              kurulanSistemler.push("Burç")
            }

            // İlişki
            if (!(ayarlar.Buttons && ayarlar.Buttons.lovers && message.guild.roles.cache.get(ayarlar.Buttons.lovers))) {
              let iliskiSistemi = [
                { isim: "💕 Lovers", renk: "#f1479a", sheet: "lovers" },
                { isim: "💔 Alone", renk: "#1b0404", sheet: "alone" },
                { isim: "Etkinlik Katılımcısı", renk: "#ffffff", sheet: "etkinlik", sheetcik: "etkinlikKatılımcısı" },
                { isim: "Çekiliş Katılımcısı", renk: "#ffffff", sheet: "cekilis", sheetcik: "cekilisKatılımcısı" }
              ]
              for (const data of iliskiSistemi) {
                let rol = message.guild.roles.cache.find(x => x.name == data.isim)
                if (rol) {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  if (data.sheetcik) await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheetcik}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                } else {
                  const iliskiRolü = await message.guild.roles.create({
                    name: data.isim,
                    color: data.renk,
                    reason: "Otomatik İlişki & Etkinlik Kurulum Sistemi!"
                  }).then(async (rol) => {
                    await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                    if (data.sheetcik) await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${data.sheetcik}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  })
                }
              }
              kurulanSistemler.push("İlişki & Etkinlik")
            }

            // Oyun
            if (!(ayarlar.Buttons && ayarlar.Buttons.csgo && message.guild.roles.cache.get(ayarlar.Buttons.csgo))) {
              let oyunSistemi = [
                { isim: "League Of Legends", renk: "#ffffff", sheet: "lol" },
                { isim: "Counter-Strike: Global Offensive", renk: "#ffffff", sheet: "csgo" },
                { isim: "Minecraft", renk: "#ffffff", sheet: "minecraft" },
                { isim: "Valorant", renk: "#ffffff", sheet: "valorant" },
                { isim: "Fortnite", renk: "#ffffff", sheet: "fortnite" },
                { isim: "Grand Theft Auto V", renk: "#ffffff", sheet: "gta5" },
                { isim: "PUBG", renk: "#ffffff", sheet: "pubg" },
                { isim: "Wild Rift", renk: "#ffffff", sheet: "wildrift" },
                { isim: "Mobile Legends", renk: "#ffffff", sheet: "mobilelegends" },
                { isim: "FiveM", renk: "#ffffff", sheet: "fivem" },
                { isim: "PUBG: MOBILE", renk: "#ffffff", sheet: "pubgmobile" },
                { isim: "Rust", renk: "#ffffff", sheet: "rust" },
                { isim: "Brawlhalla", renk: "#ffffff", sheet: "brawlhalla" },
              ]
              for (const data of oyunSistemi) {
                let rol = message.guild.roles.cache.find(x => x.name == data.isim)
                if (rol) {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                } else {
                  const oyunRolü = await message.guild.roles.create({
                    name: data.isim,
                    color: data.renk,
                    reason: "Otomatik Oyun Kurulum Sistemi!"
                  }).then(async (rol) => {
                    await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  })
                }
              }
              kurulanSistemler.push("Oyun")
            }

            // Renk
            if (!(ayarlar.Buttons && ayarlar.Buttons.kırmızı && message.guild.roles.cache.get(ayarlar.Buttons.kırmızı))) {
              let renkSistemi = [
                { isim: "Kırmızı", renk: "#e43200", sheet: "kırmızı" },
                { isim: "Turuncu", renk: "#e4b400", sheet: "turuncu" },
                { isim: "Mavi", renk: "#0055e4", sheet: "mavi" },
                { isim: "Mor", renk: "#7c00f8", sheet: "mor" },
                { isim: "Pembe", renk: "#f866c1", sheet: "pembe" },
                { isim: "Beyaz", renk: "#e9e4e7", sheet: "beyaz" },
                { isim: "Yeşil", renk: "#0fc708", sheet: "yeşil" },
                { isim: "Sarı", renk: "#d8e244", sheet: "sarı" },
                { isim: "Siyah", renk: "#181817", sheet: "siyah" }
              ]
              for (const data of renkSistemi) {
                let rol = message.guild.roles.cache.find(x => x.name == data.isim)
                if (rol) {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                } else {
                  const renkRolü = await message.guild.roles.create({
                    name: data.isim,
                    color: data.renk,
                    reason: "Otomatik Renk Kurulum Sistemi!"
                  }).then(async (rol) => {
                    await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  })
                }
              }
              kurulanSistemler.push("Renk")
            }

            // Takım
            if (!(ayarlar.Buttons && ayarlar.Buttons.fenerbahçe && message.guild.roles.cache.get(ayarlar.Buttons.fenerbahçe))) {
              let takımSistemi = [
                { isim: "Fenerbahçe", renk: "#FFED00", sheet: "fenerbahçe" },
                { isim: "Beşiktaş", renk: "#000000", sheet: "beşiktaş" },
                { isim: "Galatasaray", renk: "#FF0000", sheet: "galatasaray" },
                { isim: "Trabzonspor", renk: "#861414", sheet: "trabzonspor" },
              ]
              for (const data of takımSistemi) {
                let rol = message.guild.roles.cache.find(x => x.name == data.isim)
                if (rol) {
                  await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                } else {
                  const takımRolü = await message.guild.roles.create({
                    name: data.isim,
                    color: data.renk,
                    reason: "Otomatik Takım Kurulum Sistemi!"
                  }).then(async (rol) => {
                    await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${data.sheet}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
                  })
                }
              }
              kurulanSistemler.push("Takım")
            }

            // Buton durumlarını güncelle
            let finalData = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
            let finalAyarlar = finalData ? finalData.Ayarlar : ayarlar
            sywss.components[0].setDisabled(finalAyarlar.aylikUye && finalAyarlar.birAy && message.guild.roles.cache.get(finalAyarlar.birAy) ? true : false)
            sywss.components[1].setDisabled(finalAyarlar.statRozet && finalAyarlar.statRozetOne && message.guild.roles.cache.get(finalAyarlar.statRozetOne) ? true : false)
            sywss.components[2].setDisabled(finalAyarlar.Buttons && finalAyarlar.Buttons.fenerbahçe && message.guild.roles.cache.get(finalAyarlar.Buttons.fenerbahçe) ? true : false)
            buttcuk.components[0].setDisabled(finalAyarlar.Buttons && finalAyarlar.Buttons.kırmızı && message.guild.roles.cache.get(finalAyarlar.Buttons.kırmızı) ? true : false)
            buttcuk.components[1].setDisabled(finalAyarlar.Buttons && finalAyarlar.Buttons.csgo && message.guild.roles.cache.get(finalAyarlar.Buttons.csgo) ? true : false)
            buttcuk.components[2].setDisabled(finalAyarlar.Buttons && finalAyarlar.Buttons.aslan && message.guild.roles.cache.get(finalAyarlar.Buttons.aslan) ? true : false)
            buttcuk.components[3].setDisabled(finalAyarlar.Buttons && finalAyarlar.Buttons.lovers && message.guild.roles.cache.get(finalAyarlar.Buttons.lovers) ? true : false)

            let kurulumMesaji = kurulanSistemler.length > 0
              ? `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla kurulan sistemler: ${kurulanSistemler.join(", ")}`
              : `${message.guild.emojiGöster(emojiler.Iptal)} Tüm sistemler zaten kurulu!`

            let guncellenmisContent = `${otomatikKurContent}\n\n${kurulumMesaji}`

            await x.edit({
              components: [new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(guncellenmisContent))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss)], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { })
          }
          if (i.customId == "kisayol") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let kisayolContent = `**Merhaba!** Sende **${ayarlar.serverName}** sunucusunda yakın arkadaşımız mısın? ${message.guild.emojiGöster(emojiler.rubyBit)} 
Ozaman sende "**Yakın Arkadaş Rolü Al**" düğmesine basarak sana özel bir rolü alabilirsin.
Unutma her gün sonunda o rol üzerinden sistem olarak kaldırılmaktadır. Bu kanaldan tekrardan alabilirsin. :tada: :tada: :tada:`;

            const kisayolButton = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId("bestFriend")
                  .setLabel("Yakın Arkadaş Rolü Al")
                  .setEmoji({ name: "🤝" })
                  .setStyle(ButtonStyle.Secondary)
              );

            const kisayolComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(kisayolContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(kisayolButton),
            ];

            await message.channel.send({
              components: kisayolComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { });

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }



          if (i.customId == "yöneticiPaneli") {
            let konser = client.channels.cache.find(x => x.type == ChannelType.GuildCategory && x.name.includes("Konser") || x.name.includes("KONSER"))
            let etkınlik = client.channels.cache.find(x => x.type == ChannelType.GuildCategory && x.name.includes("Etkinlik") || x.name.includes("ETKİNLİK") || x.name.includes("Etkinlık") || x.name.includes("ETKINLIK"))
            let vkKategori = etkınlik ? etkınlik.id : undefined
            let dcKategori = konser ? konser.id : undefined

            let Row = new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId("Arvenöneticipaneli")
                .setPlaceholder("Yönetici işlemleri şunlardır...")
                .setOptions(
                  { label: "Sunucu Güncelle", emoji: "aven_turuncuok", description: "Sunucu üzerinde herhangi bir değişiklik yapabilirsiniz.", value: "sunucuduzenle" },
                  { label: "Rolsüz Ver", emoji: "aven_turuncuok", description: "Sunucu üzerinde rolü bulunmayanlara kayıtsız vermeyi sağlar.", value: "rolsüzver" },
                  { label: "Özel Karakter Temizle", emoji: "aven_turuncuok", description: "Sunucu üzerinde isminde ünlem, sembol vs. bulunanları temizler.", value: "özelkarakter" },
                  { label: "Public Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncpublic" },
                  { label: "Streamer Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncstreamer" },
                  { label: "Teyit Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncregister" },
                  { label: "Sorun Çözme Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncsç" },
                  { label: "Diğer Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncother" },
                  { label: "Genel Senkronizasyon", emoji: "aven_turuncuok", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncguild" },
                )
            )
            let everyone = message.guild.roles.cache.find(a => a.name === "@everyone");
            const vkKanal = vkKategori ? i.guild.kanalBul(vkKategori) : null;
            const dcKanal = dcKategori ? i.guild.kanalBul(dcKategori) : null;
            const vkGörünür = vkKanal && everyone ? vkKanal.permissionsFor(everyone)?.has('VIEW_CHANNEL') : false;
            const dcGörünür = dcKanal && everyone ? dcKanal.permissionsFor(everyone)?.has('VIEW_CHANNEL') : false;
            let RowTwo = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setLabel(`Etkinlik Odası (${vkGörünür ? "Gösterme" : "Göster"})`)
                .setCustomId("vkgoster")
                .setStyle(vkGörünür ? ButtonStyle.Secondary : ButtonStyle.Danger)
                .setDisabled(!vkKanal),
              new ButtonBuilder()
                .setLabel(`Konser Odası (${dcGörünür ? "Gösterme" : "Göster"})`)
                .setCustomId("konsergoster")
                .setStyle(dcGörünür ? ButtonStyle.Secondary : ButtonStyle.Danger)
                .setDisabled(!dcKanal),
            )

            message.channel.send({ components: [Row, RowTwo], content: `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}\nAşağıda bulunan menü aracılığı ile "${ayarlar.serverName}" sunucusunun üzerinde değişiklilik ve kontrolleri sağlayabilirsin, bu sizin için kolaylık sağlar.` })
            x.delete().catch(err => { })
            await i.deferUpdate().catch(err => { }), await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }
          if (i.customId == "yetkiliPaneli") {
            let opt = [
              { label: "Uyar", emoji: "aven_turuncuok", description: "Belirtilen üyeyi belirtilen sebepte uyarabilirsin.", value: "uyari" },
              { label: "Sustur", emoji: "aven_turuncuok", description: "Belirtilen üyeyi seste ve metin kanallarında susturursun.", value: "gg3" },
              { label: "Reklam", emoji: "aven_turuncuok", description: "Belirtilen üyeyi reklam yapmaktan cezalandırırsın.", value: "reklam" },
              { label: "Cezalandır", emoji: "aven_turuncuok", description: "Belirtilen üyeyi karantinaya gönderirsin.", value: "gg" },
              { label: "Underworld", emoji: "aven_turuncuok", description: "Belirtilen üyeyi Underworld'e gönderirsin.", value: "underworld" },
              { label: "Ceza Bilgileri", emoji: "aven_turuncuok", description: "Belirtilen üyenin son 10 cezasını listelersiniz.", value: "cezakontrol" },
              { label: "Ceza Kontrolü", emoji: "aven_turuncuok", description: "Belirtilen ceza numarası ile ceza bilgisini görüntülersiniz.", value: "cezabilgisi" },
              { label: "Yükseltim Nedir? Nasıl Yetki Atlanır?", emoji: "aven_turuncuok", value: "yukseltim", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
              { label: "Puanlama Bilgisi Nedir?", emoji: "aven_turuncuok", value: "kaçpuan", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
              { label: "Kayıt Nasıl Yapılır?", emoji: "aven_turuncuok", value: "kayıt", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
              { label: "Davet Nasıl Yapılır?", emoji: "aven_turuncuok", value: "davet", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" },
            ]
            if (ayarlar.type) opt.push({ label: "Taglı Nasıl Kullanılır?", emoji: "aven_turuncuok", value: "taglı", description: "Bu konu hakkında bilgi almak istiyorsan tıkla!" })
            let Row = new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId("KONTROLPANEL")
                .setPlaceholder("Yetkili işlemleri şunlardır...")
                .setOptions(
                  [
                    ...opt,
                    { label: "Yetki Detayı", emoji: "aven_turuncuok", description: "Belirtilen üyenin yetkili geçmişini görüntüler.", value: "ygeçmiş" },
                    { label: "İstifa", emoji: "aven_turuncuok", description: "Basıldığı zaman üzerinizdeki tüm yetkileri bırakırsınız.", value: "istifa" }
                  ]
                )
            )

            message.channel.send({ components: [Row], embeds: [], content: `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}\nAşağı listede yetkili moderasyon işlemleri belirtilmiştir, uygulamak istediğiniz moderasyon işlemini aşağıda ki menüden seçiniz.` })
            x.delete().catch(err => { })
            await i.deferUpdate().catch(err => { }), await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }









          if (i.customId == "kpaneli") {
            let opt = []

            let Row = new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId("kpaneli")
                .setPlaceholder("Kullancı")
                .setOptions(
                  { label: "Ceza Puanı", emoji: "uye", description: "Sunucu içerisinde ki ceza puanım.", value: "V" },
                  { label: "İsim Bilgisi", emoji: "uye", description: "Sunucudaki eski isim bilgilerinizi görüntüleyin.", value: "VII" },
                  { label: "Hesap Tarihi", emoji: "uye", description: "Hesabınızın açılış tarihini öğrenin.", value: "III" },
                  { label: "Davet Bilgisi", emoji: "uye", description: "Davet bilgilerinizi öğrenin.", value: "IV" },
                  { label: "Katılım Tarihi", emoji: "uye", description: "Sunucuya giriş tarihinizi öğrenin.", value: "I" },
                  { label: "İsim Güncelleme", emoji: "uye", description: "Sunucuya takviye bastıysanız buradan isim güncellemesi gerçekleştirebilirsiniz.", value: "isimGuncelleme" },
                  { label: "Haftalık İstatistikler", emoji: "uye", description: "Sunucudaki haftalık ses ve mesaj bilgilerinizi görüntüleyin.", value: "VIII" },
                  { label: "Gereksiz Rol Temizle", emoji: "uye", description: "Üstünüzde bulunan etkinlik ve diğer rolleri üzerinizden anında temizleyebilirsiniz.", value: "XX" },
                  { label: "Sunucu Bilgisi", emoji: "uye", description: "Sunucunun anlık aktif listesini görüntüleyin.", value: "VI" },
                  { label: "Rol Bilgisi", emoji: "uye", description: "Üstünüzde bulunan rollerin listesini alın.", value: "II" },
                )
            )

            message.channel.send({
              components: [Row], embeds: [], content: `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
${message.guild.emojiGöster(emojiler.tac)} Aşağıdaki Menüden:
${message.guild.emojiGöster(emojiler.wortexx)} Sunduğumuz Bilgilerle Daha Fazla İçgörü Elde Edebilirsiniz.

${message.guild.emojiGöster(emojiler.miniicon)} Gereksiz ve Aşırı Olan Rollerden Kolayca Kurtulabilirsiniz.
${message.guild.emojiGöster(emojiler.miniicon)} Bu metin, sizi bilgilendirmek ve sürecinizi daha akıcı bir hale getirmek için hazırlandı.

${message.guild.emojiGöster(emojiler.tac)} Hedefimiz:
${message.guild.emojiGöster(emojiler.miniicon)} İş yükünüzü hafifletmek,
${message.guild.emojiGöster(emojiler.miniicon)} Karar verme süreçlerinizi kolaylaştırmaktır.  

**${message.guild.emojiGöster(emojiler.AsagiList)} 1. Ceza Puanı**
**${message.guild.emojiGöster(emojiler.AsagiList)} 2. Rol Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 3. İsim Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 4. Hesap Tarihi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 5. Davet Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 6. Katılım Tarihi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 7. Sunucu Bilgisi**
**${message.guild.emojiGöster(emojiler.AsagiList)} 8. İsim Güncelleme**
**${message.guild.emojiGöster(emojiler.AsagiList)} 9. Gereksiz Rol Temizle**
**${message.guild.emojiGöster(emojiler.AsagiList)} 10.Haftalık İstatistikler**
     `})
            x.delete().catch(err => { })
            await i.deferUpdate().catch(err => { }), await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }












          if (i.customId === "cezapanelikur") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let cezaContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
Aşağıda ki düğmelerden cezalarınız hakkında detaylı bilgi alabilirsiniz. Şüpheliyseniz "Şüpheliden Çık!" düğmesi ile çıkabilirsiniz.`;

            const cezaButtons = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId("cezaPuanim")
                  .setLabel("Ceza Puanım")
                  .setEmoji("info")
                  .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                  .setCustomId("cezaListesi")
                  .setLabel("Cezalarım")
                  .setEmoji("Manage")
                  .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                  .setCustomId("lastPunitives")
                  .setLabel("Kalan Zamanım?")
                  .setEmoji("saat")
                  .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                  .setCustomId("şüphelidenÇık")
                  .setLabel("Şüpheliden Çık!")
                  .setEmoji("clock")
                  .setStyle(ButtonStyle.Secondary)
              );

            const cezaComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(cezaContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(cezaButtons),
            ];

            await message.channel.send({
              components: cezaComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { });

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }

          if (i.customId === "soruncoz") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let sorunCozContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}

Cezanıza itiraz mı etmek istiyorsunuz?

"Sorun Çözme Bildir!" düğmesi ile durumu bize iletebilirsiniz.

Yaşadığınız durumu bizimle paylaşın; ekibimiz hızlıca yardımcı olmak için burada!

Sorununuza çözüm bulmak için hemen tıklayın!`;

            const sorunCozButton = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId("sorunÇözmeci")
                  .setLabel("Sorun Çözme Bildir!")
                  .setEmoji("support")
                  .setStyle(ButtonStyle.Primary)
              );

            const sorunCozComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(sorunCozContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(sorunCozButton),
            ];

            await message.channel.send({
              components: sorunCozComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { });

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }
          if (i.customId === "canlidestek") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let canliDestekContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
Canlı destek ekibimize itiraz etmek mi istiyorsunuz?

"Canlı Destek ile İtiraz Et!" butonuna tıklayarak, yaşadığınız durumu bizimle paylaşabilirsiniz.

Ekibimiz, sorununuzu hızlıca çözmek için burada!

Destek almak hiç bu kadar kolay olmamıştı!`;

            const canliDestekButton = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId("canlidestek")
                  .setLabel("Canlı Destek !")
                  .setEmoji("support")
                  .setStyle(ButtonStyle.Secondary)
              );

            const canliDestekComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(canliDestekContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(canliDestekButton),
            ];

            await message.channel.send({
              components: canliDestekComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { });

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }
          if (i.customId === "soruniletcik") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let sorunIletContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
      
Bir sorun mu yaşıyorsunuz?

Sorun İlet seçeneği ile bize bildirebilirsiniz.

Yaşadığınız durumu iletmek için hemen tıklayın; ekibimiz sizin için burada!

Destek almak için yapmanız gereken tek şey bu!`;

            const sorunIletButton = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId("soruniletcik")
                  .setLabel("Sorunlarımı İletmek İstiyorum")
                  .setEmoji("Shield")
                  .setStyle(ButtonStyle.Secondary)
              );

            const sorunIletComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(sorunIletContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(sorunIletButton),
            ];

            await message.channel.send({
              components: sorunIletComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { });

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }
          if (i.customId === "isteklerimiiletcemamk") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let istekContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}
            
     İsteklerinizi bizimle paylaşmak mı istiyorsunuz?

İstek İlet seçeneği ile aklınızdaki tüm düşünceleri bize ulaştırabilirsiniz.

Her türlü öneri ve görüşünüz bizim için önemli!

Ekibimiz, geri bildirimlerinizi en kısa sürede değerlendirecek.

Sizden gelecek iyileştirmelerle daha da iyi bir deneyim sunmak için buradayız!`;

            const istekButton = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId("istekoneri")
                  .setLabel("İsteklerimi İletmek İstiyorum")
                  .setEmoji("support")
                  .setStyle(ButtonStyle.Secondary)
              );

            const istekComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(istekContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(istekButton),
            ];

            await message.channel.send({
              components: istekComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { });

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }
          if (i.customId === "ytbasvur") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let ytBasvurContent = `**Merhaba!** ${ayarlar.serverName} ${message.guild.emojiGöster(emojiler.rubyBit)}

Sunucumuzda yetkili olabilmek için ilk aşama burasıdır. Aşağıda bulunan butona tıklayarak yetkili başvurusunda bulunabilirsiniz. Yetkili başvuruları yöneticilerimiz tarafından değerlendirilecek ve buna uygun olarak size dönüş yapılacaktır.
Sunucumuzda gösterdiğiniz emek, ilgi ve içtenlikten dolayı sizlere müteşekkiriz. 

Yeni başvuru oluşturmak ve aramıza katılmak için "Yetkili Olmak İstiyorum" butonuna tıklayınız! 

Yetkili başvurularınızı burada bekliyoruz! Sunucumuza katkıda bulunmak ve ekibimize katılmak için lütfen aşağıdaki butona basıp formu doldurun. İyi şanslar!`;

            const ytBasvurButton = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId("ytbasvur")
                  .setLabel("Yetkili Olmak İstiyorum")
                  .setEmoji("uye")
                  .setStyle(ButtonStyle.Secondary)
              );

            const ytBasvurComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(ytBasvurContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(ytBasvurButton),
            ];

            await message.channel.send({
              components: ytBasvurComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(err => { });

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          }

          if (i.customId == "otomatikkur") {
            let otomatikKurContent = `Aşağıda ki düğmeleri kullanarak otomatik rol ve otomatik ayar listesini oluşturabilirsiniz. Hiç bir komutla veya da hiç bir rol ile uğraşmanıza gerek kalmaz.

**Discord API** kurallarına uyduğunuza emin olunuz.
Gün içerisinde fazla denerseniz rol oluşturmanız ve silmeniz geçici olarak engellenebilir.`;

            const otomatikKurComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(otomatikKurContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(buttcuk)
                .addActionRowComponents(sywss),
            ];

            await x.edit({ content: null, components: otomatikKurComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { });
            await i.deferUpdate().catch(err => { }).catch(err => { });
          }
          if (i.customId === "geriii") {
            const geriDonComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(panelContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(islemSelectMenu)
                .addActionRowComponents(panelSelectMenu)
                .addActionRowComponents(kullaniciPanelSelectMenu),
            ];

            await x.edit({ content: null, components: geriDonComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { });
            await i.deferUpdate().catch(err => { });
          }
          if (i.customId === "etkinlikçekilişkur") {
            await x.delete().catch(err => { }), await i.deferUpdate().catch(err => { }).catch(err => { });

            let etkinlikContent = `**${ayarlar.serverName ? ayarlar.serverName : message.guild.name}** Sunucusuna ait alınabilecek roller aşağı da listelenmektedir. ${message.guild.emojiGöster(emojiler.Konfeti)}
Sunucu içerisinde **\`@everyone\`**, **\`@here\`** ve gereksiz etiketlerden sizleri rahatsız etmek istemiyoruz.
Düzenlenecek etkinlikler, konserler, turnuvalar ve daha fazlasından haberdar olmak için  ${roller ? roller.etkinlikKatılımcısı ? message.guild.roles.cache.get(roller.etkinlikKatılımcısı) ? message.guild.roles.cache.get(roller.etkinlikKatılımcısı) : `@Rol Bulunamadı!` : `@Rol Bulunamadı!` : `@Rol Bulunamadı!`} rolünü alabilirsiniz.
Çekilişlerden ve ürünlerden (${message.guild.emojiGöster(emojiler.boostluNitro)}, ${message.guild.emojiGöster(emojiler.Exxen)}, ${message.guild.emojiGöster(emojiler.Netflix)}, ${message.guild.emojiGöster(emojiler.Spotify)}, ${message.guild.emojiGöster(emojiler.Youtube)}) haberdar olmak için ${roller ? roller.cekilisKatılımcısı ? message.guild.roles.cache.get(roller.cekilisKatılımcısı) ? message.guild.roles.cache.get(roller.cekilisKatılımcısı) : `@Rol Bulunamadı!` : `@Rol Bulunamadı!` : `@Rol Bulunamadı!`} rolünü alabilirsiniz.`;

            const etkinlikSelectMenu = new ActionRowBuilder()
              .addComponents(
                new StringSelectMenuBuilder()
                  .setCustomId("etkinliks")
                  .setPlaceholder("Etkinlik Ve Çekiliş Rolleri")
                  .setMinValues(0)
                  .setMaxValues(2)
                  .setOptions(
                    {
                      label: "Etkinlik Katılımcısı",
                      description: "Etkinliklerden haberdar olmak için",
                      value: "etkinlik",
                      emoji: "bildirim"
                    },
                    {
                      label: "Çekiliş Katılımcısı",
                      description: "Çekilişlerden haberdar olmak için",
                      value: "cekilis",
                      emoji: "gift"
                    }
                  )
              );

            const etkinlikComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(etkinlikContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(etkinlikSelectMenu),
            ];

            await menuGonder(message.channel, {
              components: etkinlikComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            });

            // Oyun menüsü
            if (ayarlar.Buttons && ayarlar.Buttons.csgo && message.guild.roles.cache.get(ayarlar.Buttons.csgo)) {
              let oyunContent = `Aşağıda bulunan menüden **Oyun ve eğlence** rollerinden dilediğinizi alabilirsiniz. ${message.guild.emojiGöster(emojiler.rubyBit)}`;

              const oyunSelectMenu = new ActionRowBuilder()
                .addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("games")
                    .setPlaceholder("Oyun Ve Eğlence Rolleri")
                    .setMinValues(0)
                    .setMaxValues(13)
                    .setOptions(
                      { label: "League of Legends", value: "lol", emoji: "LeagueOfLegends" },
                      { label: "CS:GO", value: "csgo", emoji: "CSGO" },
                      { label: "Minecraft", value: "minecraft", emoji: "Minecraft" },
                      { label: "Valorant", value: "valorant", emoji: "Valorant" },
                      { label: "Fortnite", value: "fortnite", emoji: "Fortnite" },
                      { label: "Gta V", value: "gta5", emoji: "Gta" },
                      { label: "PUBG", value: "pubg", emoji: "PUBG" },
                      { label: "Wild Rift", value: "wildrift", emoji: "LeagueOfLegends" },
                      { label: "PUBG: MOBILE", value: "pubgmobile", emoji: "PUBG" },
                      { label: "Rust", value: "rust", emoji: "Rust" },
                      { label: "Brawlhalla", value: "brawlhalla", emoji: "pc" },
                      { label: "FiveM", value: "fivem", emoji: "Gta" },
                      { label: "Mobile Legends", value: "mlbb", emoji: "pc" }
                    )
                );

              const oyunComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(oyunContent),
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                  )
                  .addActionRowComponents(oyunSelectMenu),
              ];

              await menuGonder(message.channel, {
                components: oyunComponents,
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
              });
            }

            // Burç menüsü
            if (ayarlar.Buttons && ayarlar.Buttons.aslan && message.guild.roles.cache.get(ayarlar.Buttons.aslan)) {
              let burcContent = `Aşağıda bulunan menüden **Burç** rollerinden dilediğinizi alabilirsiniz. ${message.guild.emojiGöster(emojiler.rubyBit)}`;

              const burcSelectMenu = new ActionRowBuilder()
                .addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("horoscope")
                    .setPlaceholder("Burç Rolleri")
                    .setMinValues(1)
                    .setMaxValues(1)
                    .setOptions(
                      { label: "Koç", value: "koç", emoji: "Aries" },
                      { label: "Boğa", value: "boğa", emoji: "Taurus" },
                      { label: "İkizler", value: "ikizler", emoji: "Gemini" },
                      { label: "Yengeç", value: "yengeç", emoji: "Cancer" },
                      { label: "Aslan", value: "aslan", emoji: "Leo" },
                      { label: "Başak", value: "başak", emoji: "Virgo" },
                      { label: "Terazi", value: "terazi", emoji: "Libra" },
                      { label: "Akrep", value: "akrep", emoji: "Scorpio" },
                      { label: "Yay", value: "yay", emoji: "Sagittarius" },
                      { label: "Oğlak", value: "oğlak", emoji: "Capricorn" },
                      { label: "Kova", value: "kova", emoji: "Aquarius" },
                      { label: "Balık", value: "balık", emoji: "Pisces" },
                      { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                    )
                );

              const burcComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(burcContent),
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                  )
                  .addActionRowComponents(burcSelectMenu),
              ];

              await menuGonder(message.channel, {
                components: burcComponents,
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
              });
            }

            // Renk menüsü
            if (ayarlar.Buttons && ayarlar.Buttons.mavi && message.guild.roles.cache.get(ayarlar.Buttons.mavi)) {
              let renkContent = `Aşağıda bulunan menüden **Renk** rollerinden dilediğinizi alabilirsiniz. ${message.guild.emojiGöster(emojiler.rubyBit)}`;

              const renkSelectMenu = new ActionRowBuilder()
                .addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("renks")
                    .setPlaceholder("Renk Rolleri")
                    .setMinValues(1)
                    .setMaxValues(1)
                    .setOptions(
                      { label: "Kırmızı", value: "kirmizi", emoji: { name: "🍒" } },
                      { label: "Turuncu", value: "turuncu", emoji: { name: "🥕" } },
                      { label: "Mavi", value: "mavi", emoji: { name: "🌊" } },
                      { label: "Mor", value: "mor", emoji: { name: "🍇" } },
                      { label: "Pembe", value: "pembe", emoji: { name: "🌸" } },
                      { label: "Yeşil", value: "yeşil", emoji: { name: "🥝" } },
                      { label: "Sarı", value: "sarı", emoji: { name: "🍋" } },
                      { label: "Siyah", value: "siyah", emoji: { name: "🕷️" } },
                      { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                    )
                );

              const renkComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(renkContent),
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                  )
                  .addActionRowComponents(renkSelectMenu),
              ];

              await menuGonder(message.channel, {
                components: renkComponents,
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
              });
            }

            // İlişki menüsü
            if (ayarlar.Buttons && ayarlar.Buttons.alone && message.guild.roles.cache.get(ayarlar.Buttons.alone)) {
              let iliskiContent = `Aşağıda bulunan menüden **İlişki** rollerinden dilediğinizi alabilirsiniz. ${message.guild.emojiGöster(emojiler.rubyBit)}`;

              const iliskiSelectMenu = new ActionRowBuilder()
                .addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("valantines")
                    .setPlaceholder("İlişki Rolleri")
                    .setMinValues(1)
                    .setMaxValues(1)
                    .setOptions(
                      { label: "Sevgilim Var", value: "couple", emoji: "Heart" },
                      { label: "Sevgilim Yok", value: "single", emoji: "Broken" },
                      { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                    )
                );

              const iliskiComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(iliskiContent),
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                  )
                  .addActionRowComponents(iliskiSelectMenu),
              ];

              await menuGonder(message.channel, {
                components: iliskiComponents,
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
              });
            }

            // Takım menüsü
            if (ayarlar.Buttons && ayarlar.Buttons.fenerbahçe && message.guild.roles.cache.get(ayarlar.Buttons.fenerbahçe)) {
              let takimContent = `Aşağıda bulunan menüden **Takım** rollerinden dilediğinizi alabilirsiniz. ${message.guild.emojiGöster(emojiler.rubyBit)}`;

              const takimSelectMenu = new ActionRowBuilder()
                .addComponents(
                  new StringSelectMenuBuilder()
                    .setCustomId("takimlar")
                    .setPlaceholder("Takım Rolleri")
                    .setMinValues(1)
                    .setMaxValues(1)
                    .setOptions(
                      { label: "Fenerbahçe", value: "fenerbahce", emoji: "FB" },
                      { label: "Beşiktaş", value: "besiktas", emoji: "BJK" },
                      { label: "Galatasaray", value: "galatasaray", emoji: "Gs" },
                      { label: "Trabzonspor", value: "trabzonspor", emoji: "tS" },
                      { label: "Rol İstemiyorum", value: "rolsil", emoji: "Block" }
                    )
                );

              const takimComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(takimContent),
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                  )
                  .addActionRowComponents(takimSelectMenu),
              ];

              await menuGonder(message.channel, {
                components: takimComponents,
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
              });
            }

            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { }).catch(err => { })
          }

          if (i.customId === 'ayarlar') {
            let ozelliklerListe = Object.keys(data || {}).filter(a => özellikler && Array.isArray(özellikler) && özellikler.find(v => v && v.name == a)).map(o => {
              let element = data[o]
              let ozellik = özellikler && Array.isArray(özellikler) ? özellikler.find(z => z && z.name == o) : null;
              if (!ozellik || !ozellik.type) return null;
              if (ozellik.type == "diğer") return `[**Sorumluluk & Diğer**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
              if (ozellik.type == "oyun") return `[**Oyunlar**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
              if (ozellik.type == "burç") return `[**Burçlar**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
              if (ozellik.type == "ilişki") return `[**İlişkiler**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
              if (ozellik.type == "renkler") return `[**Renkler**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
              if (ozellik.type == "takım") return `[**Takımlar**] ${başHarfBüyült(o)} (${message.guild.roles.cache.get(element) || "Ayarlı Değil!"})`
              return null;
            }).filter(Boolean).join('\n');

            let ayarlarContent = `${ozelliklerListe}\n\n*Yapılan ayar listesi şöyle sıralandı.*`;

            const ayarlarComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(ayarlarContent),
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addActionRowComponents(satir3),
            ];

            await i.deferUpdate().catch(err => { });
            await x.edit({ content: null, components: ayarlarComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { });
          }

        });

        collector.on('end', collected => {
          x.delete().catch(err => { })
        });
      })
    }
    let ozellik = özellikler && Array.isArray(özellikler) ? özellikler.find(o => o && o.name && o.name.toLowerCase() === secim.toLowerCase()) : null;
    if (ozellik && ozellik.type) {
      let rol = message.mentions.roles.first() || message.guild.roles.cache.get(args.splice(1)[0]) || message.guild.roles.cache.find(r => r.name === args.splice(1).join(' '));
      if (!rol) {
        let hataContent = `${message.guild.emojiGöster(emojiler.Iptal)} **${ozellik.name ? başHarfBüyült(ozellik.name) : secim}** isimli seçenek ayarını hangi rol yapmamı istiyorsun?`;
        const hataComponents = [
          new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(hataContent),
            ),
        ];
        return message.channel.send({ components: hataComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(x => setTimeout(() => {
          x.delete().catch(err => { });
        }, 7500));
      }
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.Buttons.${ozellik.name}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))

      let basariContent = `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **${başHarfBüyült(ozellik.name)}** isimli seçenek ayar rolü ${rol} olarak tanımladı.`;
      const basariComponents = [
        new ContainerBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(basariContent),
          ),
      ];
      message.channel.send({ components: basariComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 })
      return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
    }
  }
};

function başHarfBüyült(string) {
  return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
}

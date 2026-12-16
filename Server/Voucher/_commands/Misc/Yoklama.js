const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const MEETING_INFO = require('../../../../Global/Databases/Schemas/Plugins/Client.Guilds.Meetings');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');

// ─── Yardımcı Fonksiyonlar ──────────────────────────────────────────

/**
 * Süreyi okunabilir formata çevirir
 * @param {number} duration - ms cinsinden süre
 * @returns {string}
 */
function meetingTime(duration) {
  if (!duration || duration <= 0) return "0 dakika";
  const saat = Math.floor(duration / 3600000);
  const dakika = Math.floor((duration % 3600000) / 60000);
  const saniye = Math.floor((duration % 60000) / 1000);
  const parts = [];
  if (saat > 0) parts.push(`${saat} saat`);
  if (dakika > 0) parts.push(`${dakika} dakika`);
  if (parts.length === 0) parts.push(`${saniye} saniye`);
  return parts.join(", ");
}

/**
 * Üyenin muaf olup olmadığını kontrol eder (mazeret sorumlusu veya kurucu)
 * @param {import("discord.js").GuildMember} member
 * @returns {boolean}
 */
function isMuaf(member) {
  const hasMazeretSorumlusu = roller.mazeretSorumlusu && Array.isArray(roller.mazeretSorumlusu) &&
    roller.mazeretSorumlusu.some(rol => member.roles.cache.has(rol));
  const hasKurucu = roller.kurucuRolleri && Array.isArray(roller.kurucuRolleri) &&
    roller.kurucuRolleri.some(rol => member.roles.cache.has(rol));
  return hasMazeretSorumlusu || hasKurucu;
}

/**
 * Yetkili listesini filtreler (bot olmayan, en alt yetki üstü)
 * @param {import("discord.js").Guild} guild
 * @returns {import("discord.js").GuildMember[]}
 */
function getYetkililer(guild) {
  const enAltYetkiliRolü = guild.roles.cache.get(roller.altilkyetki);
  if (!enAltYetkiliRolü) return [];
  return Array.from(guild.members.cache.values()).filter(
    uye => !uye.user.bot && uye.roles.highest.position >= enAltYetkiliRolü.position
  );
}

/**
 * Yoklama al - sesteki/olmayanları ayır, rolleri güncelle
 * @param {import("discord.js").Guild} guild
 * @param {string} toplantiKanalId
 * @returns {Promise<{joiningList: string[], leavingList: string[]}>}
 */
async function yoklamaAl(guild, toplantiKanalId) {
  const katildiRolü = guild.roles.cache.get(roller.Katıldı);
  const katilmadiRolü = guild.roles.cache.get(roller.Katılmadı);
  const yetkililer = getYetkililer(guild);

  const sestekiler = yetkililer.filter(u => u.voice.channel && u.voice.channel.id === toplantiKanalId);
  const olmayanlar = yetkililer.filter(u => !u.voice.channel || u.voice.channel.id !== toplantiKanalId);

  // Sesteki yetkililere "Katıldı" ver, "Katılmadı" kaldır
  for (const uye of sestekiler) {
    if (katildiRolü && !uye.roles.cache.has(katildiRolü.id)) {
      await uye.roles.add(katildiRolü.id).catch(() => { });
    }
    if (katilmadiRolü && uye.roles.cache.has(katilmadiRolü.id)) {
      await uye.roles.remove(katilmadiRolü.id).catch(() => { });
    }
  }

  // Seste olmayanlar: muaf değilse "Katılmadı" ver, "Katıldı" kaldır
  for (const uye of olmayanlar) {
    if (!isMuaf(uye)) {
      if (katilmadiRolü && !uye.roles.cache.has(katilmadiRolü.id)) {
        await uye.roles.add(katilmadiRolü.id).catch(() => { });
      }
    }
    if (katildiRolü && uye.roles.cache.has(katildiRolü.id)) {
      await uye.roles.remove(katildiRolü.id).catch(() => { });
    }
  }

  return {
    joiningList: sestekiler.map(u => u.id),
    leavingList: olmayanlar.filter(u => !isMuaf(u)).map(u => u.id)
  };
}

/**
 * Katıldı rolünü tüm üyelerden temizle
 * @param {import("discord.js").Guild} guild
 */
async function katildiRolüTemizle(guild) {
  const katildiRolü = guild.roles.cache.get(roller.Katıldı);
  if (!katildiRolü) return;
  const sahipOlanlar = katildiRolü.members;
  for (const [, uye] of sahipOlanlar) {
    await uye.roles.remove(katildiRolü.id).catch(() => { });
  }
}

// ─── Modül ──────────────────────────────────────────────────────────

module.exports = {
  Isim: "toplantı",
  Komut: ["toplanti", "yoklama", "bireysel"],
  Kullanim: "toplantı <[Bireysel: toplantı <@arven/ID>]>",
  Aciklama: "Toplantı başlatma/bitirme, yoklama alma ve bireysel toplantı yönetimi.",
  Kategori: "kurucu",
  Extend: true,

  /**
   * @param {Client} client
   */
  onLoad: async function (client) {
    client._cached = new Map();
  },

  /**
   * @param {Client} client
   * @param {Message} message
   * @param {Array<String>} args
   */
  onRequest: async function (client, message, args) {
    // ─── Ön Kontroller ────────────────────────────────────────────
    if (!ayarlar || !roller || !roller.kurucuRolleri || !roller.altYönetimRolleri) {
      return message.reply({ content: cevaplar.notSetup, allowedMentions: { parse: [] } });
    }

    if (!message.member.permissions.has("Administrator") && !roller.kurucuRolleri.some(r => message.member.roles.cache.has(r))) {
      return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } })
        .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    }

    const toplantiKanal = message.member.voice.channel;
    if (!toplantiKanal) {
      return message.reply({ content: `Toplantı sistemi için herhangi bir ses kanalında bulunmalısınız. ${cevaplar.prefix}`, allowedMentions: { parse: [] } })
        .then(x => setTimeout(() => x.delete().catch(() => { }), 7500));
    }

    // ─── Bireysel Toplantı ────────────────────────────────────────
    const hedefUye = message.guild.members.cache.get(args[0]) || message.mentions.members.first();
    if (hedefUye) {
      return bireyselToplantı(client, message, hedefUye, toplantiKanal);
    }

    // ─── Genel Toplantı ───────────────────────────────────────────
    if (toplantiKanal.members.size < 1) {
      return message.reply({ content: `Toplantı sistemi için ses kanalınızda en az bir kişi olmalı. ${cevaplar.prefix}`, allowedMentions: { parse: [] } })
        .then(x => setTimeout(() => x.delete().catch(() => { }), 7500));
    }

    const Data = await GUILDS_SETTINGS.findOne({ _id: 1 });
    const MeetingData = await MEETING_INFO.findOne({ guildID: message.guild.id });
    const meetingStatus = Data?.Ayarlar?.Toplantı || false;

    // Aktif toplantı başka kanalda mı?
    if (meetingStatus && MeetingData?.channelId && message.member.voice.channel.id !== MeetingData.channelId) {
      const kanal = message.guild.channels.cache.get(MeetingData.channelId);
      return message.reply({ content: `Şuan da aktif bir toplantı var. ${kanal || "#silinen-kanal"} kanalına girerek toplantıyı yönetebilirsin. ${cevaplar.prefix}`, allowedMentions: { parse: [] } })
        .then(x => setTimeout(() => x.delete().catch(() => { }), 7500));
    }

    // ─── Embed & Butonlar ─────────────────────────────────────────
    const embed = new genEmbed()
      .setDescription(`**Merhaba** ${message.member.user.tag}\n**${ayarlar.serverName}** sunucusunda şuan da toplantı durumu: **${meetingStatus ? "Aktif" : "Devre-dışı"}** ${meetingStatus ? message.guild.emojiGöster(emojiler.Onay) : message.guild.emojiGöster(emojiler.Iptal)}`);

    // Son toplantı bilgisi
    if (MeetingData?.Joining && MeetingData?.Leaving && MeetingData?.endDate) {
      const toplam = MeetingData.Joining.length + MeetingData.Leaving.length;
      const katilimOran = toplam > 0 ? ((MeetingData.Joining.length / toplam) * 100).toFixed(1) : "0.0";
      const katilmamOran = toplam > 0 ? ((MeetingData.Leaving.length / toplam) * 100).toFixed(1) : "0.0";
      const kanalAd = message.guild.channels.cache.get(MeetingData.channelId) || "#silinen-kanal";

      embed.addField(`Son Toplantı Bilgisi ${message.guild.emojiGöster("Members")}`, `
> Toplantıya **\`${MeetingData.Joining.length}\`** yetkili katılmış ${message.guild.emojiGöster(emojiler.Onay)}
> Toplantıya **\`${MeetingData.Leaving.length}\`** yetkili katılmamış ${message.guild.emojiGöster(emojiler.Iptal)}
> Toplantıya **\`${toplam}\`** yetkili katılması beklendi.
> Yetkililerin **\`%${katilimOran}\`** katılmış. **\`%${katilmamOran}\`** katılmamış. 
> Toplantı ${kanalAd} kanalında gerçekleşmiş.
> Toplantı **\`${tarihsel(MeetingData.Date)}\`** tarihinde <@${MeetingData.authorId}> tarafından başlatılmış.
> Toplantı **\`${tarihsel(MeetingData.endDate)}\`** tarihinde <@${MeetingData.endAuthorId}> tarafından bitirilmiş.
> Toplantı **\`${meetingTime(MeetingData.endDate - MeetingData.Date)}\`** sürmüş.`);
    }

    const Row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("toplantıAç")
        .setLabel(`Toplantı ${meetingStatus ? "Bitir" : "Başlat"}`)
        .setStyle(meetingStatus ? ButtonStyle.Danger : ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId("Yoklama")
        .setLabel("Yoklama")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!meetingStatus)
    );

    const msg = await message.reply({ components: [Row], embeds: [embed], allowedMentions: { parse: [] } });

    const collector = msg.createMessageComponentCollector({
      filter: (i) => i.user.id === message.member.id,
      time: 120000
    });

    collector.on("collect", async (i) => {
      // ─── Toplantı Başlat / Bitir ─────────────────────────────
      if (i.customId === "toplantıAç") {
        const freshData = await GUILDS_SETTINGS.findOne({ _id: 1 });
        const aktifMi = freshData?.Ayarlar?.Toplantı || false;

        if (aktifMi) {
          // ─── Toplantı Bitir ───────────────────────────────────
          await GUILDS_SETTINGS.updateOne({ _id: 1 }, { $set: { "Ayarlar.Toplantı": false } }, { upsert: true });
          await MEETING_INFO.updateOne({ guildID: message.guild.id }, {
            $set: { "endDate": Date.now(), "endAuthorId": i.user.id }
          }, { upsert: true });

          const KatilimData = await MEETING_INFO.findOne({ guildID: message.guild.id }) || { Joining: [], Leaving: [] };
          const katildiRolAd = message.guild.roles.cache.has(roller.Katıldı)
            ? message.guild.roles.cache.get(roller.Katıldı)
            : "@Silinen Rol";

          msg.delete().catch(() => { });

          await message.channel.send({
            embeds: [new genEmbed().setDescription(`Başarıyla ${message.member.voice.channel} kanalında bulunan toplantı bitirildi.
Son olarak katılım sağlayan tüm yetkililere ${katildiRolAd} rolü dağıtılmaya başlandı.\n
**Bitirilen Toplantı Bilgisi** ${message.guild.emojiGöster("Members")}
> Bu toplantıda katılması beklenen **(\`${KatilimData.Joining.length + KatilimData.Leaving.length} yetkili\`)**
> Bu toplantıda katılım sağlayan: **(\`${KatilimData.Joining.length} yetkili\`)** ${message.guild.emojiGöster(emojiler.Onay)}
> Bu toplantıda katılım sağlamayan: **(\`${KatilimData.Leaving.length} yetkili\`)** ${message.guild.emojiGöster(emojiler.Iptal)}
> Bu toplantı **\`${meetingTime(KatilimData.endDate - KatilimData.Date)}\`** sürmüş.`)],
            allowedMentions: { parse: [] }
          });

          // Katılan yetkililere rol + puan + altın
          for (const id of (KatilimData.Joining || [])) {
            const uye = message.guild.members.cache.get(id);
            if (!uye) continue;
            await uye.roles.add(roller.Katıldı).catch(() => { });
            await Users.updateOne({ _id: id }, {
              $inc: { "Gold": 1 },
              $push: {
                "Meetings": { Meeting: "GENEL", Channel: toplantiKanal.id, Date: Date.now(), Status: "KATILDI" },
                "Transfers": { Uye: id, Tutar: 1, Tarih: Date.now(), Islem: "Altın (Toplantı Bahşişi)" }
              }
            }, { upsert: true });
            const staffCheck = await Users.findOne({ _id: id });
            const upstaff = await Upstaffs.findOne({ _id: id });
            if (staffCheck?.Staff && upstaff) await client.Upstaffs.addPoint(id, 75, "Toplantı");
          }

          // Katılmayan yetkilileri kaydet
          for (const id of (KatilimData.Leaving || [])) {
            const uye = message.guild.members.cache.get(id);
            const durum = (uye && roller.mazeretliRolü && uye.roles.cache.has(roller.mazeretliRolü)) ? "MAZERETLİ" : "KATILMADI";
            await Users.updateOne({ _id: id }, {
              $push: { "Meetings": { Meeting: "GENEL", Channel: toplantiKanal.id, Date: Date.now(), Status: durum } }
            }, { upsert: true });
          }

          await i.deferUpdate().catch(() => { });

        } else {
          // ─── Toplantı Başlat ──────────────────────────────────
          msg.delete().catch(() => { });

          // Önceki "Katıldı" rollerini temizle
          await katildiRolüTemizle(message.guild);

          const enAltYetkiliRolü = message.guild.roles.cache.get(roller.altilkyetki);
          const katildiRolü = message.guild.roles.cache.get(roller.Katıldı);
          const toplantiKanalId = message.member.voice.channel.id;

          if (enAltYetkiliRolü && katildiRolü) {
            const { joiningList, leavingList } = await yoklamaAl(message.guild, toplantiKanalId);

            await MEETING_INFO.updateOne({ guildID: message.guild.id }, {
              $set: {
                "Date": Date.now(),
                "authorId": i.user.id,
                "channelId": toplantiKanalId,
                "Joining": joiningList,
                "Leaving": leavingList
              }
            }, { upsert: true });
          } else {
            await MEETING_INFO.updateOne({ guildID: message.guild.id }, {
              $set: { "Date": Date.now(), "authorId": i.user.id, "channelId": toplantiKanal.id }
            }, { upsert: true });
          }

          await message.channel.send({
            embeds: [new genEmbed().setDescription(`Başarıyla ${message.member.voice.channel} kanalında toplantı başladı.`)],
            allowedMentions: { parse: [] }
          });
          await GUILDS_SETTINGS.updateOne({ _id: 1 }, { $set: { "Ayarlar.Toplantı": true } }, { upsert: true });
          await i.deferUpdate().catch(() => { });
        }
      }

      // ─── Yoklama ──────────────────────────────────────────────
      if (i.customId === "Yoklama") {
        const KatilimData = await MEETING_INFO.findOne({ guildID: message.guild.id }) || {};
        const toplantiKanalId = KatilimData.channelId || message.member.voice.channel.id;

        await msg.edit({
          embeds: [new genEmbed().setDescription(`Şuan da ${message.member.voice.channel} toplantı kanalında, yoklama alınmaya başlandı.`)],
          allowedMentions: { parse: [] }
        });

        const { joiningList, leavingList } = await yoklamaAl(message.guild, toplantiKanalId);

        await MEETING_INFO.updateOne({ guildID: message.guild.id }, {
          $set: { Joining: joiningList, Leaving: leavingList }
        }, { upsert: true });

        await msg.edit({
          embeds: [new genEmbed().setDescription(`Başarıyla ${message.member.voice.channel} toplantı kanalında, yoklama alındı. ${message.guild.emojiGöster(emojiler.Onay)}`)],
          allowedMentions: { parse: [] }
        });
        await i.deferUpdate().catch(() => { });
      }
    });

    collector.on("end", () => {
      msg.delete().catch(() => { });
    });
  }
};

// ─── Bireysel Toplantı Fonksiyonu ─────────────────────────────────────

/**
 * @param {Client} client
 * @param {Message} message
 * @param {import("discord.js").GuildMember} uye
 * @param {import("discord.js").VoiceChannel} toplantiKanal
 */
async function bireyselToplantı(client, message, uye, toplantiKanal) {
  const _getBireysel = client._cached.get(uye.id);
  const aktifMi = _getBireysel?.state === "START";

  const buttons = [
    new ButtonBuilder()
      .setLabel(`Bireysel ${aktifMi ? "Katıldı Olarak Bitir!" : "Başlat!"}`)
      .setCustomId(aktifMi ? "b_end" : "b_start")
      .setEmoji(aktifMi ? "minus" : "plus")
      .setStyle(ButtonStyle.Success),
  ];

  if (aktifMi) {
    buttons.push(
      new ButtonBuilder()
        .setLabel("İzinli/Mazeretli Olarak Bitir!")
        .setCustomId("b_izinli")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setLabel("Katılmadı Olarak Bitir!")
        .setCustomId("b_katilmadi")
        .setStyle(ButtonStyle.Danger),
    );
  }

  const bmsg = await message.reply({
    embeds: [new genEmbed().setDescription(`Belirtilen ${uye} isimli üye için bireysel toplantı yönetimi aşağıda bulunan düğmeler ile yönetilebilir.`)],
    components: [new ActionRowBuilder().addComponents(buttons)],
    allowedMentions: { parse: [] }
  });

  const collector = bmsg.createMessageComponentCollector({
    filter: (i) => i.user.id === message.author.id,
    time: 300000 // 5 dakika
  });

  collector.on("collect", async (i) => {
    switch (i.customId) {

      case "b_start": {
        const mevcut = client._cached.get(uye.id);
        if (mevcut?.state === "START") {
          return i.reply({ content: `Belirtilen ${uye} isimli üyenin aktif bireysel toplantısı bulunmaktadır.`, flags: MessageFlags.Ephemeral });
        }

        client._cached.set(uye.id, {
          state: "START",
          date: Date.now(),
          channel: toplantiKanal.id,
          author: message.author.id,
        });

        bmsg.delete().catch(() => { });

        const sesteDeğil = !uye.voice?.channel;
        const dmMesaj = sesteDeğil
          ? `Merhaba! **${uye.user.tag}**\nŞuan da ${toplantiKanal} kanalında bireysel toplantınız başladı.\nLütfen sese katılın aksi taktirde yetkinize yaptırım olacaktır.`
          : `Merhaba! **${uye.user.tag}**\nŞuan da ${toplantiKanal} kanalında bireysel toplantınız başladı.`;

        const dmGonderildi = await uye.send({ content: dmMesaj }).then(() => true).catch(() => false);

        if (sesteDeğil && !dmGonderildi) {
          await i.reply({ content: `Başarıyla ${uye} isimli üyenin bireysel toplantısı başladı fakat **DM** kutusu kapalı olduğundan bildiremedim. Benim yerime sen bildirir misin?`, flags: MessageFlags.Ephemeral });
        } else if (sesteDeğil) {
          await i.reply({ content: `Başarıyla ${uye} isimli üye ile bireysel toplantıyı başlattın.`, flags: MessageFlags.Ephemeral });
        } else {
          await i.reply({ content: `Başarıyla ${uye} isimli üyenin bireysel toplantısı başlattın. Belirtilen üye ${uye.voice.channel} kanalında seste bulunuyor.`, flags: MessageFlags.Ephemeral });
        }
        break;
      }

      case "b_end": {
        const _get = client._cached.get(uye.id);
        if (!_get) {
          return i.reply({ content: `Belirtilen ${uye} isimli üyenin aktif bireysel toplantısı bulunmamaktadır.`, flags: MessageFlags.Ephemeral });
        }

        await Users.updateOne({ _id: uye.id }, {
          $inc: { "Gold": 2 },
          $push: {
            "Meetings": { Meeting: "BİREYSEL", Channel: toplantiKanal.id, Date: Date.now(), Status: "KATILDI" },
            "Transfers": { Uye: uye.id, Tutar: 2, Tarih: Date.now(), Islem: "Altın (Bireysel Toplantı Bahşişi)" }
          }
        }, { upsert: true });

        const staffCheck = await Users.findOne({ _id: uye.id });
        const upstaff = await Upstaffs.findOne({ _id: uye.id });
        if (staffCheck?.Staff && upstaff) await client.Upstaffs.addPoint(uye.id, 50, "Toplantı");

        await bmsg.edit({ content: `${uye.user.tag} kişisinin bireysel toplantısı kapatılıyor.`, embeds: [], components: [], allowedMentions: { parse: [] } });
        await i.deferUpdate().catch(() => { });

        setTimeout(() => {
          client._cached.delete(uye.id);
          bmsg.edit({
            content: null,
            embeds: [new genEmbed().setDescription(`**Bireysel Toplantı Kapatıldı!**\n\n${uye} isimli kişisinin toplantısı ${meetingTime(Date.now() - _get.date)} sürmüş.\nToplantı verileri yetkisine yansıyacak şekilde kaydedildi ve ${message.member} tarafından sonlandırıldı.`)],
            components: [],
            allowedMentions: { parse: [] }
          }).catch(() => { });
        }, 3000);
        break;
      }

      case "b_katilmadi": {
        client._cached.delete(uye.id);
        await Users.updateOne({ _id: uye.id }, {
          $push: { "Meetings": { Meeting: "BİREYSEL", Channel: toplantiKanal.id, Date: Date.now(), Status: "KATILMADI" } }
        }, { upsert: true });

        await bmsg.edit({ content: null, components: [], embeds: [new genEmbed().setDescription(`${uye} isimli üyenin bireysel toplantısı katılmadı olarak kaydedildi.`)], allowedMentions: { parse: [] } });
        await i.reply({ content: `Başarıyla ${uye} isimli üyenin toplantısı katılmadı olarak kaydedildi.`, flags: MessageFlags.Ephemeral });
        setTimeout(() => bmsg.delete().catch(() => { }), 5000);
        break;
      }

      case "b_izinli": {
        client._cached.delete(uye.id);
        await Users.updateOne({ _id: uye.id }, {
          $push: { "Meetings": { Meeting: "BİREYSEL", Channel: toplantiKanal.id, Date: Date.now(), Status: "MAZERETLİ" } }
        }, { upsert: true });

        await bmsg.edit({ content: null, components: [], embeds: [new genEmbed().setDescription(`${uye} isimli üyenin bireysel toplantısı mazeretli olarak kaydedildi.`)], allowedMentions: { parse: [] } });
        await i.reply({ content: `Başarıyla ${uye} isimli üyenin toplantısı mazeretli olarak kaydedildi.`, flags: MessageFlags.Ephemeral });
        setTimeout(() => bmsg.delete().catch(() => { }), 5000);
        break;
      }
    }
  });

  collector.on("end", () => {
    bmsg.delete().catch(() => { });
  });
}
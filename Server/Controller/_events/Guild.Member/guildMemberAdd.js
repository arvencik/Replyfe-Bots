const { Collection, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits, SectionBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, AttachmentBuilder } = require("discord.js");
const alwaysJoined = new Collection()
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Jails = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const VMutes = require('../../../../Global/Databases/Schemas/Punitives.Vmutes');
const Mutes = require('../../../../Global/Databases/Schemas/Punitives.Mutes');
const Forcebans = require('../../../../Global/Databases/Schemas/Punitives.Forcebans');
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Welcome = require('../../../../Global/Databases/Schemas/Others/Guild.Welcome.Settings');
const { VK, DC, STREAM } = require('../../../../Global/Databases/Schemas/Punitives.Activitys');
const { genEmbed } = require('../../../../Global/Init/Embed');
const { getPrimaryGuild } = require('../../../../Global/Functions/PrimaryGuild');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const { buildWelcomeButtonRow } = require('../../../../Global/Functions/WelcomeButtons');
const { renderWelcomeCard } = require('../../../../Global/Plugins/Welcome/WelcomeCard');
const getInvite = new Collection()
const aiApiState = { lastLog: 0, failCount: 0 };
const fetch = globalThis.fetch || require("undici").fetch;
const table = require('table')


/**
* @param {Client} client 
*/

client.on("clientReady", () => {
  setInterval(() => {
    console.log(`[Giriş-Çıkış Temizleme] ${alwaysJoined.size || 0} veri temizlendi.`)
    alwaysJoined.clear()
  }, 1000 * 60 * 60 * 1)

})

// Tag prefix belirleme fonksiyonu
async function getTagPrefix(member, _set) {
  let tagPrefix = "";

  // Type açıkken tag kontrolü yap
  if (_set.type) {
    // Tag ayarlı değilse direkt tagsız ekle
    if (!_set.tag) {
      if (_set.tagsiz) {
        tagPrefix = _set.tagsiz;
      }
    } else {
      // Username'de tag var mı veya tag rolü var mı kontrol et
      const hasTagInUsername = member.user.username.includes(_set.tag);
      const hasTagRole = _set.tagRolü && member.roles.cache.has(_set.tagRolü);

      // Guildtag açıksa primary guild kontrolü de yap
      let hasPrimaryGuild = false;
      if (_set.guildtag) {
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

      if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
        // Tag varsa taglı ekle
        tagPrefix = _set.tag;
      } else {
        // Tag yoksa tagsız ekle (Tagsızsistem açık olmasa bile, type açıksa tagsız olmalı)
        if (_set.tagsiz) {
          tagPrefix = _set.tagsiz;
        }
      }
    }
  } else {
    // Type kapalıysa
    // Guildtag açıksa primary guild kontrolü yap
    let hasPrimaryGuild = false;
    if (_set.guildtag) {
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

    if (hasPrimaryGuild) {
      // Primary guild varsa tag ekle
      tagPrefix = _set.tag || "";
    } else if (_set.Tagsızsistem && _set.tagsiz) {
      // Primary guild yoksa ve tagsızsistem açıksa tagsız ekle
      tagPrefix = _set.tagsiz;
    }
  }

  return tagPrefix ? tagPrefix + " " : "";
}

module.exports = async (member) => {
  if (member.guild.id != global.sistem.SERVER.ID) return;
  let User = await Users.findOne({ _id: member.id })
  let Jail = await Jails.findOne({ _id: member.id });
  let Forceban = await Forcebans.findOne({ _id: member.id });
  let Underworld = await Punitives.findOne({ Member: member.id, Type: "Underworld", Active: true })
  let KayitYasakli = await Punitives.findOne({ Member: member.id, Type: "Kayıt Yasaklı", Active: true })
  const _findServer = await Settings.findOne({ guildID: global.sistem.SERVER.ID })
  if (!_findServer || !_findServer.Ayarlar) return;
  const _set = global._set = _findServer.Ayarlar
  let OneWeak = Date.now() - member.user.createdTimestamp <= 1000 * 60 * 60 * 24 * 7;
  member = member.guild.members.cache.get(member.id) || await member.guild.members.fetch(member.id).catch(() => null);
  if (!member) return;
  let cezaPuan = await member.cezaPuan()
  // Önce sayacı artır
  let getir = alwaysJoined.get(member.id) || 0
  alwaysJoined.set(member.id, getir + 1)
  let amkSürekliÇıkıyoGiriyo = alwaysJoined.get(member.id) || 0
  // 3. çık-gir işleminde banla (sayaç 3 olduğunda)
  if (amkSürekliÇıkıyoGiriyo >= 3) {
    let hgKanalı = member.guild.channels.cache.get(_set.hoşgeldinKanalı)
    if (hgKanalı) hgKanalı.send({ content: `${member} isimli üye birden fazla **Giriş-Çıkış** işlemi yaptığından dolayı sunucudan uzaklaştırıldı. ${member.guild.emojiGöster(emojiler.Iptal)}` }).then(x => { })
    alwaysJoined.delete(member.id)
    return await member.ban({ reason: "Sürekli Çıkış/Giriş işlemi uygulamak." })
  }

  // Yasaklı tag kontrolü - kayıtsız vermeden önce kontrol et
  if (_set.yasakTaglar && _set.yasakTaglar.some(tag => member.user.username.includes(tag) || member.user.discriminator.includes(tag))) {
    const muafRoller = _set.yasaklıGuildMuafRoller || [];
    const muafKullanicilar = _set.yasaklıGuildMuafKullanicilar || [];
    if (!muafKullanicilar.includes(member.id) && !muafRoller.some(r => member.roles.cache.has(r))) {
      // Cooldown flag ayarla (raw.js'nin tekrar DM atmasını önle)
      if (!global._yasakliJoinCooldown) global._yasakliJoinCooldown = new Set();
      global._yasakliJoinCooldown.add(member.id);
      setTimeout(() => global._yasakliJoinCooldown.delete(member.id), 15000);

      await member.setRoles(_set.yasaklıTagRolü)
      if (member.manageable) await member.setNickname("Yasaklı Tag").catch(() => { });
      member.send(`**${member.guild.name}** sunucumuzda yasaklı olan bir taga sahip olduğun için cezalıya atıldın. Tagı bıraktığında cezalıdan çıkacaksın.`).catch(err => { })
      await member.guild.kanalBul("yasaklı-tag-log")?.send({ embeds: [new genEmbed().setDescription(`${member} isimli üye sunucuya katıldı fakat isminde yasaklı tag/etiket barındırdığından dolayı yasaklı olarak işaretlendi.`)] });
      // Hoşgeldin kanalına bilgi mesajı
      let hgKanalı = member.guild.channels.cache.get(_set.hoşgeldinKanalı);
      if (hgKanalı) hgKanalı.send({ content: `${member} isimli üye sunucumuza katıldı fakat isminde yasaklı tag/etiket barındırdığından dolayı yasaklı olarak işaretlendi.` }).catch(() => { });
      return;
    }
  }

  // Yasaklı guild ID kontrolü - kayıtsız vermeden önce kontrol et
  if (_set.yasaklıguildid && Array.isArray(_set.yasaklıguildid) && _set.yasaklıguildid.length > 0 && _set.yasaklıTagRolü) {
    try {
      const muafRoller = _set.yasaklıGuildMuafRoller || [];
      const muafKullanicilar = _set.yasaklıGuildMuafKullanicilar || [];
      if (!muafKullanicilar.includes(member.id) && !muafRoller.some(r => member.roles.cache.has(r))) {
        const memberData = await client.rest.get(`/guilds/${member.guild.id}/members/${member.id}`);
        const primaryGuildData = memberData?.user?.primary_guild || {};
        const primaryGuildId = primaryGuildData.identity_guild_id || null;
        const identityEnabled = primaryGuildData.identity_enabled ?? null;
        const isIdentityActive = identityEnabled === true;

        if (isIdentityActive && primaryGuildId && _set.yasaklıguildid.includes(primaryGuildId) && !member.roles.cache.has(_set.yasaklıTagRolü)) {
          // Cooldown flag ayarla (raw.js'nin tekrar DM atmasını önle)
          if (!global._yasakliJoinCooldown) global._yasakliJoinCooldown = new Set();
          global._yasakliJoinCooldown.add(member.id);
          setTimeout(() => global._yasakliJoinCooldown.delete(member.id), 15000);

          const mevcutRoller = member.roles.cache
            .filter(role => !role.managed && role.id !== _set.yasaklıTagRolü)
            .map(role => role.id);

          await Users.updateOne(
            { _id: member.id },
            { $set: { "YasakliTagOncekiRolleri": mevcutRoller } },
            { upsert: true }
          ).catch(() => { });

          await member.setRoles([_set.yasaklıTagRolü]).catch(() => { });
          if (member.manageable) await member.setNickname("Yasaklı Tag").catch(() => { });

          await member.send(`**${member.guild.name}** sunucumuzda yasaklı olan bir guild tagını aldığın için cezalıya atıldın. Tagı bıraktığında cezalıdan çıkacaksın.`).catch(() => { });

          let kanalYasak = member.guild.kanalBul("yasaklı-tag-log");
          if (kanalYasak) {
            await kanalYasak.send({
              embeds: [
                new genEmbed()
                  .setDescription(`${member} adlı üye <t:${String(Date.now()).slice(0, 10)}:R> yasaklı guild ID'si (${primaryGuildId}) primary guild olarak ayarladığı için yasaklı tag rolü verildi.`)
                  .setColor("Red")
              ]
            }).catch(() => { });
          }
          // Hoşgeldin kanalına bilgi mesajı
          let hgKanalı = member.guild.channels.cache.get(_set.hoşgeldinKanalı);
          if (hgKanalı) hgKanalı.send({ content: `${member} isimli üye sunucumuza katıldı fakat yasaklı guild barındırdığından dolayı yasaklı olarak işaretlendi.` }).catch(() => { });
          return;
        }
      }
    } catch (err) {
      console.error(`[YASAKLI_GUILD_ADD] REST API hatası: ${member.id}`, err.message);
    }
  }

  // Yasaklı değilse isim ayarla
  if (member && member.manageable) {
    if (_set.isimyas) {
      let tagPrefix = await getTagPrefix(member, _set);
      await member.setNickname(`${tagPrefix}İsim | Yaş`).catch(() => { });
    } else {
      let tagPrefix = await getTagPrefix(member, _set);
      await member.setNickname(`${tagPrefix}Kayıtsız`).catch(() => { });
    }
  }

  if (Jail) {
    await member.setRoles(_set.jailRolü)
    return member.guild.channels.cache.get(_set.hoşgeldinKanalı)?.send(`${member} isimli üye sunucumuza katıldı fakat aktif bir cezalandırılması bulunduğu için tekrardan cezalandırıldı.`);
  };
  if (Underworld) {
    await member.setRoles(_set.underworldRolü)
    return member.guild.channels.cache.get(_set.hoşgeldinKanalı)?.send(`${member} isimli üye sunucumuza katıldı fakat aktif bir Underworld cezası bulunduğu için tekrardan Underworld'e gönderildi.`);
  };
  if (KayitYasakli) {
    await rolTanımlama(member, _set.kayıtsızRolleri);
    if (member.manageable) await member.setNickname("Kayıt Yasaklı").catch(() => { });
    let hgKanalı = member.guild.channels.cache.get(_set.hoşgeldinKanalı);
    if (hgKanalı) hgKanalı.send({ content: `${member} isimli üye sunucumuza katıldı fakat aktif bir **Kayıt Yasaklı** cezası bulunduğu için kayıt edilemez.` });
    let logKanal = member.guild.kanalBul("teyit-yasaklı-log");
    if (logKanal) logKanal.send({ embeds: [new genEmbed().setDescription(`${member} isimli üye sunucuya katıldı fakat aktif bir **Kayıt Yasaklı** cezası bulunmaktadır.`)] });
    return;
  };
  if (Forceban) {
    await member.ban({ reason: 'Forceban tarafından yasaklandı.' })
    return member.guild.channels.cache.get(_set.hoşgeldinKanalı)?.send(`${member} isimli üye sunucumuza katıldı. fakat Kalkmazban sistemi ile yasaklandığından dolayı sunucumuzda tekrar yasaklandı.`);
  };
  // NOT: Ceza puanına göre girişte otomatik "şüpheli hesap" işaretleme sistemi kaldırıldı.
  // `eUyeCeza` aşağıda yapay zeka kayıt sistemi eşiği olarak hâlâ kullanıldığı için tutuluyor.
  const eUyeCeza = Number(_set.cezaEsigiUye) || 50;
  // 7 günden önce açılan hesaplar şüpheli hesap olarak işaretlenir
  if (OneWeak) {
    await member.setRoles(_set.şüpheliRolü)
    await member.send({ embeds: [new genEmbed().setDescription(`${member.guild.emojiGöster(emojiler.Cezalandırıldı)} ${member} Hesabın 7 günden daha yeni olduğu için otomatik olarak şüpheli hesap olarak belirlendin.`)] }).catch(x => { });
    return member.guild.channels.cache.get(_set.hoşgeldinKanalı)?.send(`${member} isimli üye sunucumuza katıldı, hesabı 7 günden daha yeni olduğu için şüpheli olarak belirlendi.`);
  }
  if (_set.otoKayıt && User && User.Name && User.Names && User.Gender && !KayitYasakli) {
    if (_set.taglıalım) {
      await rolTanımlama(member, _set.kayıtsızRolleri);
      return hoşgeldinMesajı(member);
    }
    let hosgeldinKanal = member.guild.channels.cache.get(_set.hoşgeldinKanalı)
    let chatKanal = member.guild.channels.cache.get(_set.chatKanalı)
    if (User.Gender == "Erkek") {
      if (hosgeldinKanal) hosgeldinKanal.send({ content: `${member.guild.emojiGöster("uyeEkle")} ${member} İsimli Üye Daha Önce **Erkek** Olarak Kayıt Olduğu İçin Otomatik Olarak Kayıt Edildi.` })
      if (chatKanal) chatKanal.send(`:tada: Hoş Geldin ${member} Aramıza Tekrardan Katıldığınız İçin Teşekkür Ederiz.`).then(x => {
        setTimeout(() => {
          x.delete().catch(err => { })
        }, 12500)
      })
      const rolesToGive = _set.erkekRolleri.filter(x => member.guild.roles.cache.has(x));
      const roleNames = rolesToGive.map(x => member.guild.roles.cache.get(x).name).join(", ");
      await Users.updateOne({ _id: member.id }, { $push: { "Names": { Name: User.Name, State: `Otokayıt (Erkek) (${roleNames})`, Date: Date.now() } } }, { upsert: true })

      // İsmi güncelle
      if (member && member.manageable) {
        let tagPrefix = await getTagPrefix(member, _set);
        await member.setNickname(`${tagPrefix}${User.Name}`).catch(() => { });
      }

      return await rolTanımlama(member, _set.erkekRolleri)
    }
    if (User.Gender == "Kadın") {
      if (hosgeldinKanal) hosgeldinKanal.send({ content: `${member.guild.emojiGöster("uyeEkle")} ${member} İsimli Üye Daha Önce **Kadın** Olarak Kayıt Olduğu İçin Otomatik Olarak Kayıt Edildi.` })
      if (chatKanal) chatKanal.send(`:tada: Hoş Geldin ${member} Aramıza Tekrardan Katıldığınız İçin Teşekkür Ederiz.`).then(x => {
        setTimeout(() => {
          x.delete().catch(err => { })
        }, 12500)
      })
      const rolesToGive = _set.kadınRolleri.filter(x => member.guild.roles.cache.has(x));
      const roleNames = rolesToGive.map(x => member.guild.roles.cache.get(x).name).join(", ");
      await Users.updateOne({ _id: member.id }, { $push: { "Names": { Name: User.Name, State: `Otokayıt (Kadın) (${roleNames})`, Date: Date.now() } } }, { upsert: true })

      // İsmi güncelle
      if (member && member.manageable) {
        let tagPrefix = await getTagPrefix(member, _set);
        await member.setNickname(`${tagPrefix}${User.Name}`).catch(() => { });
      }

      return await rolTanımlama(member, _set.kadınRolleri)
    }
  }
  await rolTanımlama(member, _set.kayıtsızRolleri);
  if (!member.roles.cache.has(_set.erkekRolleri[0]) && !member.roles.cache.has(_set.kadınRolleri[0])) {
    hoşgeldinMesajı(member).catch(err => {
      console.error('[Welcome] hoşgeldinMesajı çağrısı hatası:', err);
    });
  }

  // Yapay Zeka Kayıt Sistemi
  try {
    if (!OneWeak && !Jail && !Forceban && !Underworld && !KayitYasakli && cezaPuan < eUyeCeza && !member.roles.cache.has(_set.jailRolü) && !member.roles.cache.has(_set.yasaklıTagRolü) && !member.roles.cache.has(_set.underworldRolü) && !member.roles.cache.has(_set.şüpheliRolü)) {

      // Yapay zeka kayıt sistemi kapalıysa hiçbir işlem yapma
      if (!_set.yapayzekakayit) {
        return;
      }

      // Yasaklı tag kontrolü
      if (_set.yetkiliYasaklıTag && _set.yetkiliYasaklıTag.some(tag => member.user.username.includes(tag) || member.user.discriminator.includes(tag))) {
        await member.setRoles(_set.yasaklıTagRolü);
        return;
      }

      // Yönetici yetkisi kontrolü
      if (member.permissions.has(PermissionFlagsBits.Administrator)) {
        await rolTanımlama(member, _set.kayıtsızRolleri);
        return;
      }

      // Taglı alım kontrolü
      if (_set.type && _set.taglıalım && _set.taglıalım != false) {
        if (!member.user.username.includes(_set.tag) && !member.roles.cache.has(_set.boosterRolü) && !member.roles.cache.has(_set.vipRolü)) {
          await rolTanımlama(member, _set.kayıtsızRolleri);
          return;
        }
      }

      const API_ENDPOINT = `https://api2.wortex.xyz/api/user?id=${member.id}`;
      // API'ye ulaşılamazsa (DNS/SSL/zaman aşımı) üye kayıtsız kalır, süreç hata basmaz
      const response = await fetch(API_ENDPOINT, { signal: AbortSignal.timeout(8000) }).catch(err => {
        // API kapalıyken her girişte log doldurmamak için ilk hatada ve saatte bir özet yazılır
        aiApiState.failCount++;
        if (Date.now() - aiApiState.lastLog >= 60 * 60 * 1000) {
          console.warn(`[YapayZeka] Kayıt API'sine ulaşılamıyor (${err?.cause?.code || err?.name || err?.message}); yeni üyeler kayıtsız bırakılıyor.${aiApiState.failCount > 1 ? ` (son uyarıdan beri ${aiApiState.failCount} üye)` : ''}`);
          aiApiState.lastLog = Date.now();
          aiApiState.failCount = 0;
        }
        return null;
      });

      if (response && response.ok) {
        const data = await response.json();

        if (!data || !data.TopName || !data.TopAge || !data.TopSex) {
          throw new Error('API yanıtı beklenen verileri içermiyor.');
        }

        // Minimum yaş kontrolü
        const minYas = _set.minYaş || 15; // Varsayılan minimum yaş 15
        if (parseInt(data.TopAge) < minYas) {
          throw new Error(`Yaş sınırının (${minYas}) altında`);
        }

        let setName = _set.isimyas ? `${data.TopName} | ${data.TopAge}` : `${data.TopName}`;
        let displayName = `${setName}`;

        let gender = data.TopSex.toLowerCase() === 'erkek' ? "Erkek" : data.TopSex.toLowerCase() === 'kadın' ? "Kadın" : null;
        if (!gender) throw new Error('Cinsiyet belirlenemedi');

        // Rolleri ver
        let rolver = gender == "Erkek" ? _set.erkekRolleri : _set.kadınRolleri;
        if (!rolver || rolver.length === 0) throw new Error('Rol bulunamadı');

        let rol = rolver.map(x => member.guild.roles.cache.get(x)).join(",");
        await member.recordSetRoles(rolver);

        // Tag rolü kontrolü
        if (_set.type && member.user.username.includes(_set.tag) && _set.tagRolü) {
          await member.roles.add(_set.tagRolü);
        }

        // İsim formatı kontrolü - getTagPrefix fonksiyonunu kullan
        let namePrefix = await getTagPrefix(member, _set);

        // İsmi güncelle - direkt tagsız simgesiyle birlikte
        await member.setNickname(`${namePrefix}${displayName}`);

        // Database'e kaydet
        await Users.updateOne({ _id: member.id },
          { $set: { "Name": setName, "Gender": gender, "Registrant": "yapayzeka" }, $push: { "Names": { Staff: "", Name: setName, State: `Otomatik Kayıt (${rol})`, Date: Date.now() } } },
          { upsert: true });

        // Yapayzeka istatistikleri
        await Users.updateOne(
          { _id: "yapayzeka" },
          { $push: { "Records": { User: member.id, Name: setName, Gender: gender, Age: data.TopAge, Date: Date.now() } } },
          { upsert: true }
        );

        // Kayıt log
        let kayıtLogEmbed = new genEmbed().setDescription(`${member} isimli üye Yapay Zeka tarafından <t:${String(Date.now()).slice(0, 10)}:R> **${gender}** olarak \`${member.guild.name}\` sunucusuna kayıt edildi.`);
        sendLog({ guildID: member.guild.id, channelName: "kayıt-log", content: { embeds: [kayıtLogEmbed] }, type: "embed" }).catch(() => { });

        // Yapayzeka log
        let updatedData = await Users.findOne({ _id: "yapayzeka" });
        let newTotal = updatedData?.Records?.length || 0;
        let newErkek = updatedData?.Records?.filter(x => x.Gender === "Erkek").length || 0;
        let newKadin = updatedData?.Records?.filter(x => x.Gender === "Kadın").length || 0;

        let regEmbed = new genEmbed()
          .setColor(gender === "Erkek" ? "BLUE" : "#FF69B4")
          .setImage("https://cdn.discordapp.com/attachments/996903857084960778/1220468372697907370/x.gif")
          .setDescription(`
${member.guild.emojiGöster(emojiler.uye)} **Yapayzeka İstatistikleri**  ${member.guild.emojiGöster(emojiler.unlem)} **Yapayzeka'nın Kayıt Bilgileri**
${member.guild.emojiGöster(emojiler.Stat)} **Toplam Kayıt:** ${newTotal}  ${member.guild.emojiGöster(emojiler.miniicon)} **Kayıt Edilen Kullanıcı:** ${member}
${member.guild.emojiGöster(emojiler.Stat)} **Erkek Kayıt:** ${newErkek}  ${member.guild.emojiGöster(emojiler.miniicon)} **Kullanıcı'nın İsmi:** ${data.TopName}
${member.guild.emojiGöster(emojiler.Stat)} **Kadın Kayıt:** ${newKadin}  ${_set.isimyas ? `${member.guild.emojiGöster(emojiler.miniicon)} **Kullanıcı'nın Yaşı:** ${data.TopAge}` : ""}
${gender === "Erkek" ? `${appEmoji("erkek")}` : `${appEmoji("kadin")}`} **Cinsiyet:** ${gender}  ${member.guild.emojiGöster(emojiler.miniicon)} **Tarih:** ${global.tarihsel(Date.now())}
                  `);
        let logChannel = member.guild.kanalBul("yapayzeka-log");
        if (logChannel) logChannel.send({ embeds: [regEmbed] });

        // DM Bildirimi
        let dmEmbed = new genEmbed()
          .setTitle(`${member.guild.name} Sunucusu - Yapayzeka Kayıt`)
          .setDescription(`Merhaba ${data.TopName}! ${member.guild.emojiGöster(emojiler.Ayi)}\nSunucumuzda yapay zeka sistemimiz tarafından otomatik olarak kayıt edildiniz.\n\n${member.guild.emojiGöster(emojiler.Dans)} **Kayıt Bilgileriniz**\n${member.guild.emojiGöster(emojiler.miniicon)} İsim: \`${data.TopName}\`\n${_set.isimyas ? `${member.guild.emojiGöster(emojiler.miniicon)} Yaş: \`${data.TopAge}\`\n` : ""}${member.guild.emojiGöster(emojiler.miniicon)} Cinsiyet: \`${gender}\`\n\nEğer bilgilerinizde bir yanlışlık varsa lütfen yetkililere bildirin.`)
          .setColor(gender === "Erkek" ? "BLUE" : "PURPLE")
          .setTimestamp();
        member.send({ embeds: [dmEmbed] }).catch(() => { });

        // Chat mesajı
        if (_set.chatKanalı) {
          let kanal = member.guild.channels.cache.get(_set.chatKanalı);
          if (_set.type) {
            if (kanal) {
              if (member.user.username.includes(_set.tag)) kanal.send(`${member.guild.emojiGöster(emojiler.Konfeti)} ${member} ailemize katıldı! ailemize hoş geldin, İyi Eğlenceler.`).then(x => { setTimeout(() => { x.delete() }, 15250) })
              if (!member.user.username.includes(_set.tag)) kanal.send(`${member.guild.emojiGöster(emojiler.Konfeti)} ${member} aramıza katıldı! Sen de bizden biri olmak ister misin? O zaman ${_set.serverName} tagı (\` ${_set.tag} \`) almalısın, şimdiden iyi eğlenceler.`).then(x => { setTimeout(() => { x.delete() }, 20000) })
            }
          } else {
            if (kanal) kanal.send(`:tada: ${member} ailemize katıldı! ailemize hoş geldin, İyi Eğlenceler.`).then(x => { setTimeout(() => { x.delete() }, 15250) })
          }
        }

        // Otomatik taşıma kontrolü
        if (_set.otomatikTaşıma && _set.publicKategorisi) {
          setTimeout(() => {
            let publicOdalar = member.guild.channels.cache.filter(x => x.parentId === _set.publicKategorisi && x.type === ChannelType.GuildVoice);
            if (publicOdalar.size > 0) {
              let randomRoom = Array.from(publicOdalar.values())[Math.floor(Math.random() * publicOdalar.size)];
              if (member.voice.channel) member.voice.setChannel(randomRoom.id);
            }
          }, 5000);
        }

        // Hoşgeldin kanalı
        let hosgeldinKanal = member.guild.channels.cache.get(_set.hoşgeldinKanalı)
        if (hosgeldinKanal) hosgeldinKanal.send({ content: `${member.guild.emojiGöster("uyeEkle")} ${member} isimli üye yapay zeka tarafından **${gender}** olarak kayıt edildi! Aramıza hoş geldin! ${appEmoji("KonfetiGif") || "🎉"}` })
        return;
      }
    }
  } catch (error) {
    console.error('Yapay zeka kayıt işlemi sırasında bir hata oluştu:', error);
  }

  // Normal kayıt işlemleri devam etsin
  // Sayaç zaten yukarıda artırıldı, tekrar artırmaya gerek yok
}

client.on('inviteCreate', async invite => {
  invite.guild.invites.fetch().then((guildInvites) => {
    const cacheInvites = new Collection();
    guildInvites.map((inv) => {
      cacheInvites.set(inv.code, { code: inv.code, uses: inv.uses, inviter: inv.inviter });
    });
    getInvite.set(invite.guild.id, cacheInvites);
  });
})

client.on('inviteDelete', async invite => {
  setTimeout(async () => {
    invite.guild.invites.fetch().then((guildInvites) => {
      const cacheInvites = new Collection();
      guildInvites.map((inv) => {
        cacheInvites.set(inv.code, { code: inv.code, uses: inv.uses, inviter: inv.inviter });
      });
      getInvite.set(invite.guild.id, cacheInvites);
    });
  }, 5000)
})

client.on('clientReady', async () => {
  const guild = client.guilds.cache.get(global.sistem.SERVER.ID)
  guild.invites.fetch().then((guildInvites) => {
    const cacheInvites = new Collection();
    guildInvites.map((inv) => {
      cacheInvites.set(inv.code, { code: inv.code, uses: inv.uses, inviter: inv.inviter });
    });
    getInvite.set(guild.id, cacheInvites);
  });
})

// Welcome butonları için interaction handler
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  // Welcome butonları kontrolü
  if (!interaction.customId.startsWith('welcome_')) return;

  const customIdParts = interaction.customId.split('_');
  if (customIdParts.length !== 3) return;

  const buttonType = customIdParts[1]; // isimler, sicil veya yetkili
  const targetUserId = customIdParts[2]; // member.id

  const guild = interaction.guild;
  const member = await guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) return;

  // Ayarları çek
  const _findServer = await Settings.findOne({ guildID: global.sistem.SERVER.ID });
  if (!_findServer) return;
  const _set = _findServer.Ayarlar;

  // Emojileri yükle (global emojiler varsa onu kullan)
  let emojiler = global.emojiler;
  if (!emojiler) {
    try {
      const low = require('lowdb');
      const FileSync = require('lowdb/adapters/FileSync');
      const path = require('path');
      const adapter = new FileSync(path.join(__dirname, '../../../../Global/Settings/_emojis.json'));
      const db = low(adapter);
      emojiler = db.value();
    } catch (err) {
      emojiler = {};
    }
  }

  // Response helper function with retry/check logic
  const sendSafeResponse = async (options) => {
    try {
      if (interaction.replied || interaction.deferred) {
        return await interaction.followUp(options);
      } else {
        return await interaction.reply(options);
      }
    } catch (err) {
      if (err.code !== 10062) console.error(`[Interaction Error]`, err.message);
    }
  };

  // "Yetkili Çağır" butonu için özel kontrol
  if (buttonType === 'yetkili') {
    // Sadece kayıtsız (yeni giren kişi) tıklayabilir
    if (interaction.user.id !== targetUserId) {
      return interaction.reply({
        content: `${guild.emojiGöster(emojiler.Iptal)} Bu butonu sadece <@${targetUserId}> kullanabilir!`,
        flags: MessageFlags.Ephemeral
      });
    }

    const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
    if (!targetMember) {
      return interaction.reply({
        content: `${guild.emojiGöster(emojiler.Iptal)} Üye bulunamadı!`,
        flags: MessageFlags.Ephemeral
      });
    }

    // Önce seste olup olmadığını kontrol et
    const isInVoice = targetMember.voice && targetMember.voice.channel;

    // Kayıt kanallarını bir kere al
    const registerKanalları = guild.channels.cache.filter(x => x.parentId === _set.registerKategorisi && x.type === ChannelType.GuildVoice);

    if (!isInVoice) {
      // Kayıt kanallarından random birini örnek olarak göster
      const randomRegisterKanalı = registerKanalları.size > 0 ? Array.from(registerKanalları.values())[Math.floor(Math.random() * registerKanalları.size)] : null;
      const kanalOrnegi = randomRegisterKanalı;

      return interaction.reply({
        content: `${guild.emojiGöster(emojiler.Iptal)} Yetkili çağırmak için önce bir ses kanalına girmeniz gerekmektedir! ${kanalOrnegi}`,
        flags: MessageFlags.Ephemeral
      });
    }

    // Kayıt kanallarını kontrol et
    const isInRegisterChannel = registerKanalları.some(ch => ch.id === targetMember.voice.channel.id);

    if (!isInRegisterChannel) {
      return interaction.reply({
        content: `${guild.emojiGöster(emojiler.Iptal)} Yetkili çağırmak için kayıt kanallarından birinde olmanız gerekmektedir!`,
        flags: MessageFlags.Ephemeral
      });
    }

    // Seste zaten bir yetkili var mı kontrol et
    const voiceChannel = targetMember.voice.channel;
    if (voiceChannel) {
      const channelMembers = voiceChannel.members.filter(m => !m.user.bot && m.id !== targetMember.id);
      const hasStaffInChannel = channelMembers.some(member => {
        // Yetkili rolleri kontrol et
        const hasYetkiliRole = roller.Yetkiler && roller.Yetkiler.some(roleId => member.roles.cache.has(roleId));
        const hasKurucuRole = roller.kurucuRolleri && roller.kurucuRolleri.some(roleId => member.roles.cache.has(roleId));
        const hasUstYonetimRole = roller.üstYönetimRolleri && roller.üstYönetimRolleri.some(roleId => member.roles.cache.has(roleId));
        const hasTeyitciRole = roller.teyitciRolleri && roller.teyitciRolleri.some(roleId => member.roles.cache.has(roleId));
        const hasBaslangicYetki = roller.başlangıçYetki && member.roles.cache.has(roller.başlangıçYetki);
        const hasAltYonetimRole = roller.altYönetimRolleri && roller.altYönetimRolleri.some(roleId => member.roles.cache.has(roleId));
        const hasOrtaYonetimRole = roller.yönetimRolleri && roller.yönetimRolleri.some(roleId => member.roles.cache.has(roleId));
        const hasAdminPermission = member.permissions.has(PermissionFlagsBits.Administrator);

        return hasYetkiliRole || hasKurucuRole || hasUstYonetimRole || hasTeyitciRole || hasBaslangicYetki || hasAltYonetimRole || hasOrtaYonetimRole || hasAdminPermission;
      });

      if (hasStaffInChannel) {
        return sendSafeResponse({
          content: `${guild.emojiGöster(emojiler.Iptal)} Bu ses kanalında zaten bir yetkili bulunmaktadır! Yetkili çağırmaya gerek yok.`,
          flags: MessageFlags.Ephemeral
        });
      }
    }

    // 1 saatlik sınır kontrolü (seste olduktan sonra)
    const userData = await Users.findOne({ _id: targetUserId });
    const lastStaffCall = userData?.Uses?.lastStaffCall || 0;
    const oneHour = 1000 * 60 * 60; // 1 saat = 3600000 ms
    const timeSinceLastCall = Date.now() - lastStaffCall;
    const remainingTime = oneHour - timeSinceLastCall;

    if (remainingTime > 0) {
      // Kalan süreyi hesapla
      const remainingMinutes = Math.floor(remainingTime / (1000 * 60));
      const remainingSeconds = Math.floor((remainingTime % (1000 * 60)) / 1000);
      const remainingText = remainingMinutes > 0
        ? remainingSeconds > 0
          ? `${remainingMinutes} dakika ${remainingSeconds} saniye kaldı`
          : `${remainingMinutes} dakika kaldı`
        : `${remainingSeconds} saniye kaldı`;

      // Butonu devre dışı bırak ve güncelle
      const originalMessage = interaction.message;
      const originalComponents = originalMessage.components;

      const disabledButton = new ButtonBuilder()
        .setCustomId(`welcome_yetkili_${targetUserId}`)
        .setLabel(remainingText)
        .setEmoji("support")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true);

      const updatedComponents = originalComponents.map(comp => {
        const json = comp.toJSON();
        if (json.components) {
          json.components = json.components.map(child => {
            if (child.components) {
              child.components = child.components.map(btn => {
                if (btn.custom_id === `welcome_yetkili_${targetUserId}`) {
                  return { ...btn, label: remainingText, disabled: true };
                }
                return btn;
              });
            } else if (child.custom_id === `welcome_yetkili_${targetUserId}`) {
              return { ...child, label: remainingText, disabled: true };
            }
            return child;
          });
        }
        return json;
      });

      // Önce ephemeral mesajı göster
      await interaction.reply({
        content: `${guild.emojiGöster(emojiler.Iptal)} Yetkili çağırmak için **${remainingText}** beklemeniz gerekmektedir!`,
        flags: MessageFlags.Ephemeral
      });

      // Sonra mesajı güncelle
      await originalMessage.edit({
        components: updatedComponents
      }).catch(() => { });

      return;
    }

    // Yetkili çağır
    const teyitciRolleri = _set && _set.teyitciRolleri ? _set.teyitciRolleri.filter(x => guild.roles.cache.has(x)).map(x => `<@&${x}>`).join(", ") : "@Rol Bulunamadı!";

    // Butonun zaten devre dışı olup olmadığını kontrol et
    const originalMessage = interaction.message;
    const originalComponents = originalMessage.components;
    const isAlreadyDisabled = originalComponents.some(comp => {
      const json = comp.toJSON();
      if (json.components) {
        return json.components.some(child => {
          if (child.components) {
            return child.components.some(btn => btn.custom_id === `welcome_yetkili_${targetUserId}` && btn.disabled);
          }
          return child.custom_id === `welcome_yetkili_${targetUserId}` && child.disabled;
        });
      }
      return false;
    });

    if (isAlreadyDisabled) {
      return interaction.reply({
        content: `${guild.emojiGöster(emojiler.Iptal)} Yetkili zaten çağrılmış!`,
        flags: MessageFlags.Ephemeral
      });
    }

    // Mesajı düzenle ve butonu devre dışı bırak
    const disabledButton = new ButtonBuilder()
      .setCustomId(`welcome_yetkili_${targetUserId}`)
      .setLabel('Yetkili Çağırıldı')
      .setEmoji("support")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true);

    // Mesajı güncellemek için bileşenleri map yap ve butonu bulup deaktif et
    const updatedComponents = originalComponents.map(comp => {
      const json = comp.toJSON();
      if (json.components) {
        json.components = json.components.map(child => {
          if (child.components) {
            child.components = child.components.map(btn => {
              if (btn.custom_id === `welcome_yetkili_${targetUserId}`) {
                return { ...btn, label: 'Yetkili Çağırıldı', disabled: true };
              }
              return btn;
            });
          } else if (child.custom_id === `welcome_yetkili_${targetUserId}`) {
            return { ...child, label: 'Yetkili Çağırıldı', disabled: true };
          }
          return child;
        });
      }
      return json;
    });

    // Son yetkili çağırma zamanını kaydet
    await Users.updateOne(
      { _id: targetUserId },
      { $set: { "Uses.lastStaffCall": Date.now() } },
      { upsert: true }
    );

    // Yetkili çağır mesajı gönder
    const yetkiliCagirMesaj = `${guild.emojiGöster(emojiler.Onay) || "✅"} ${targetMember} isimli üye ${targetMember.voice.channel} kanalında yetkili çağırdı! ${teyitciRolleri}`;

    // Hoşgeldin kanalına mesaj gönder ve 15 saniye sonra sil
    const hosgeldinKanal = guild.channels.cache.get(_set.hoşgeldinKanalı);
    if (hosgeldinKanal) {
      hosgeldinKanal.send(yetkiliCagirMesaj).then(msg => {
        setTimeout(() => {
          msg.delete().catch(() => { });
        }, 15000); // 15 saniye
      }).catch(() => { });
    }

    // Mesajı güncelle
    try {
      await interaction.update({
        components: updatedComponents
      });

      // Kullanıcıya ephemeral onay mesajı gönder
      await interaction.followUp({
        content: `${guild.emojiGöster(emojiler.Onay) || "✅"} Yetkili çağırma isteğiniz başarıyla gönderildi!`,
        flags: MessageFlags.Ephemeral
      }).catch(() => { });
    } catch (err) {
      // Update başarısız olursa reply ile ephemeral mesaj gönder
      console.error('[Welcome] Yetkili çağır butonu güncellenemedi:', err?.message || err);
      await interaction.reply({
        content: `${guild.emojiGöster(emojiler.Onay) || "✅"} Yetkili çağırma isteğiniz başarıyla gönderildi!`,
        flags: MessageFlags.Ephemeral
      }).catch(() => { });
    }

    return;
  }

  // Diğer butonlar için yetki kontrolü (isimler ve sicil)
  const hasTeyitciRole = _set.teyitciRolleri && _set.teyitciRolleri.some(roleId => member.roles.cache.has(roleId));
  const hasKurucuRole = _set.kurucuRolleri && _set.kurucuRolleri.some(roleId => member.roles.cache.has(roleId));
  const hasUstYonetimRole = _set.üstYönetimRolleri && _set.üstYönetimRolleri.some(roleId => member.roles.cache.has(roleId));
  const hasAdmin = member.permissions.has(PermissionFlagsBits.Administrator);

  const hasPermission = hasTeyitciRole || hasKurucuRole || hasUstYonetimRole || hasAdmin;

  if (!hasPermission) {
    return interaction.reply({
      content: `${guild.emojiGöster(emojiler.Iptal)} Bu butonu kullanmak için yetkiniz bulunmamaktadır!`,
      flags: MessageFlags.Ephemeral
    });
  }

  const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
  if (!targetMember) {
    return interaction.reply({
      content: `${guild.emojiGöster(emojiler.Iptal)} Üye bulunamadı!`,
      flags: MessageFlags.Ephemeral
    });
  }

  if (buttonType === 'isimler') {
    // İsimler butonu - Isimler.js ile aynı tasarım (components)
    const isimveri = await Users.findOne({ _id: targetUserId });
    const filteredNames = (isimveri?.Names?.filter(x => x.State && x.State !== "Kayıtsıza Atıldı") || []).sort((a, b) => (b.Date || 0) - (a.Date || 0));
    const totalNames = filteredNames.length;
    const hasLocalData = totalNames > 0;

    const uye = targetMember;
    let page = 0;
    const perPage = 5;
    const API_ENDPOINT = "https://api2.wortex.xyz/api/user";

    // Eğer sunucuda veri yoksa direkt global bilgileri göster
    if (!hasLocalData) {
      try {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });

        const response = await fetch(`${API_ENDPOINT}?id=${encodeURIComponent(targetUserId)}`);
        if (!response.ok) throw new Error(`HTTP hata kodu: ${response.status}`);

        const data = await response.json();
        const userInfo = data.UserInfo || {};
        const guilds = (Array.isArray(data.Guilds) ? data.Guilds : []).filter(g => {
          const gid = g.guildId || g.GuildId;
          return gid && gid !== guild.id;
        });
        const guildStaff = Array.isArray(data.GuildStaff) ? data.GuildStaff : [];

        let globalPage = 0;
        const globalPerPage = 5;

        const createGlobalPage = () => {
          const container = new ContainerBuilder();
          const avatarUrl = userInfo.UserAvatar || (uye?.user?.displayAvatarURL?.({ size: 512 })) || "https://cdn.discordapp.com/embed/avatars/0.png";

          const headerContent =
            `${guild.emojiGöster(emojiler.Arrow)} ${uye} (\`${uye.id}\`) kullanıcısının diğer sunucu bilgileri\n\n` +
            `${guild.emojiGöster(emojiler.Iptal)} Bu sunucuda kayıt geçmişi olmadığı için diğer sunuculardaki bilgisi gösteriliyor.\n\n` +
            `**${guild.emojiGöster(emojiler.Stat)} Toplam Sunucu:** ${guilds.length} adet` +
            (data.TopAge || data.TopSex || data.TopName
              ? `\n**${guild.emojiGöster(emojiler.Stat)} Profil:** ${data.TopName || "Belirtilmemiş"} • ${data.TopAge ?? "Yok"} • ${data.TopSex || "Belirsiz"}`
              : "");

          container.addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerContent))
              .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarUrl } }))
          );

          container.addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
          );

          if (guilds.length > 0) {
            const totalPages = Math.ceil(guilds.length / globalPerPage);
            const start = globalPage * globalPerPage;
            const currentGuilds = guilds.slice(start, start + globalPerPage);

            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`## Bulunduğu Sunucular (${guilds.length})`)
            );

            currentGuilds.forEach((g, index) => {
              const globalIndex = start + index + 1;
              const line =
                `**${globalIndex}.** \`${g.displayName || g.DisplayName || "Görünüm Yok"}\` • ` +
                `**${g.guildName || g.GuildName || "Bilinmeyen Sunucu"}** • \`${g.guildId || g.GuildId || "ID Yok"}\``;
              container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(line)
              );
              if (index < currentGuilds.length - 1) {
                container.addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
              }
            });

            if (totalPages > 1) {
              const sayfaEmoji = {
                ilk: "geri",
                geri: "geri",
                ileri: "ileri",
                son: "ileri"
              };
              const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("g_first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(globalPage === 0),
                new ButtonBuilder().setCustomId("g_prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(globalPage === 0),
                new ButtonBuilder().setCustomId("g_pageinfo").setLabel(`${globalPage + 1}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                new ButtonBuilder().setCustomId("g_next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(globalPage >= totalPages - 1),
                new ButtonBuilder().setCustomId("g_last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(globalPage >= totalPages - 1)
              );
              container.addActionRowComponents(row);
            }
          }

          if (guildStaff.length > 0) {
            container.addSeparatorComponents(
              new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            );
            const staffLines = guildStaff.map((s, idx) =>
              `**${idx + 1}.** **${s.guildName || s.GuildName || "Bilinmeyen Sunucu"}** • Statü: \`${s.StaffStatus || "Belirtilmemiş"}\``
            );
            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`## Yetkili Olduğu Sunucular (${guildStaff.length})\n${staffLines.join("\n")}`)
            );
          }

          return { content: "", components: [container], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
        };

        const replyMsg = await interaction.editReply(createGlobalPage()).catch(() => null);
        if (!replyMsg) return;

        if (guilds.length > globalPerPage) {
          const filter = i => i.user.id === interaction.user.id && ["g_first", "g_prev", "g_next", "g_last"].includes(i.customId);
          const collector = replyMsg.createMessageComponentCollector({ filter, time: 30000 });
          collector.on("collect", async i => {
            try {
              const totalPages = Math.ceil(guilds.length / globalPerPage);
              if (i.customId === "g_first") globalPage = 0;
              else if (i.customId === "g_prev") globalPage = Math.max(0, globalPage - 1);
              else if (i.customId === "g_next") globalPage = Math.min(totalPages - 1, globalPage + 1);
              else if (i.customId === "g_last") globalPage = totalPages - 1;
              await i.update(createGlobalPage());
            } catch (e) { }
          });
        }
        return;
      } catch (err) {
        // API hatası olursa hata mesajı göster
        const container = new ContainerBuilder();
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üyenin bu sunucuda kayıt geçmişi bulunamadı ve global bilgiler de alınamadı.`
          )
        );
        return sendSafeResponse({
          content: "",
          components: [container],
          flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
        });
      }
    }

    const createPage = () => {
      const container = new ContainerBuilder();
      const totalPages = Math.ceil(totalNames / perPage);
      const start = page * perPage;
      const currentNames = filteredNames.slice(start, start + perPage);

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${guild.emojiGöster(emojiler.Arrow)} ${uye} (\`${uye.id}\`) isimli üyenin kayıt geçmişi\n\n` +
          `**${guild.emojiGöster(emojiler.Stat)} Toplam Kayıt:** ${totalNames} adet`
        )
      );
      container.addSeparatorComponents(
        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
      );
      currentNames.forEach((name, index) => {
        let kayitEden = name.Staff ? `<@${name.Staff}>` : "Yapay Zeka";
        let tarih = name.Date ? `<t:${String(name.Date).slice(0, 10)}:R>` : "Tarih yok";
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `**${start + index + 1}.** \`${name.Name}\` • ${kayitEden} • **${name.State}** • ${tarih}`
          )
        );
        if (index < currentNames.length - 1) {
          container.addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
          );
        }
      });
      if (totalPages > 1) {
        const sayfaEmoji = { ilk: "geri", geri: "geri", ileri: "ileri", son: "ileri" };
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
          new ButtonBuilder().setCustomId("prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
          new ButtonBuilder().setCustomId("pageinfo").setLabel(`${page + 1}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
          new ButtonBuilder().setCustomId("next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
          new ButtonBuilder().setCustomId("last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1)
        );
        container.addActionRowComponents(row);
      }
      const viewRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("view_names").setLabel("İsim Geçmişi").setStyle(ButtonStyle.Primary).setDisabled(true),
        new ButtonBuilder().setCustomId("view_global").setLabel("Diğer Sunucular").setStyle(ButtonStyle.Secondary)
      );
      container.addActionRowComponents(viewRow);

      return { content: "", components: [container], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
    };

    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
    const initialData = createPage();
    const replyMsg = await interaction.editReply({
      content: initialData.content,
      components: initialData.components,
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      allowedMentions: initialData.allowedMentions
    }).catch(() => null);
    if (!replyMsg) return;

    const filter = i => i.user.id === interaction.user.id;
    const collector = replyMsg.createMessageComponentCollector({ filter, time: 30000 });

    collector.on('collect', async i => {
      try {
        if (i.customId === "first") {
          page = 0;
          await i.update(createPage());
        } else if (i.customId === "prev") {
          page = Math.max(0, page - 1);
          await i.update(createPage());
        } else if (i.customId === "next") {
          page = Math.min(Math.ceil(totalNames / perPage) - 1, page + 1);
          await i.update(createPage());
        } else if (i.customId === "last") {
          page = Math.ceil(totalNames / perPage) - 1;
          await i.update(createPage());
        } else if (i.customId === "view_global") {
          try {
            if (!i.deferred && !i.replied) await i.deferReply({ flags: 64 }).catch(() => { });
            const response = await fetch(`${API_ENDPOINT}?id=${encodeURIComponent(uye.id)}`);
            if (!response.ok) throw new Error(`HTTP hata kodu: ${response.status}`);
            const data = await response.json();
            const userInfo = data.UserInfo || {};
            const guilds = (Array.isArray(data.Guilds) ? data.Guilds : []).filter(g => {
              const gid = g.guildId || g.GuildId;
              return gid && gid !== guild.id;
            });
            const guildStaff = Array.isArray(data.GuildStaff) ? data.GuildStaff : [];
            let globalPage = 0;
            const globalPerPage = 5;

            const createGlobalPage = () => {
              const container = new ContainerBuilder();
              const avatarUrl = userInfo.UserAvatar || (uye?.user?.displayAvatarURL?.({ size: 512 })) || "https://cdn.discordapp.com/embed/avatars/0.png";
              const headerContent =
                `${guild.emojiGöster(emojiler.Arrow)} ${uye} (\`${uye.id}\`) kullanıcısının global bilgileri\n\n` +
                `**${guild.emojiGöster(emojiler.Stat)} Toplam Sunucu:** ${guilds.length} adet` +
                (data.TopAge || data.TopSex || data.TopName
                  ? `\n**${guild.emojiGöster(emojiler.Stat)} Profil:** ${data.TopName || "Belirtilmemiş"} • ${data.TopAge ?? "Yok"} • ${data.TopSex || "Belirsiz"}`
                  : "");

              container.addSectionComponents(
                new SectionBuilder()
                  .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerContent))
                  .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarUrl } }))
              );
              container.addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
              );

              if (guilds.length > 0) {
                const totalPages = Math.ceil(guilds.length / globalPerPage);
                const start = globalPage * globalPerPage;
                const currentGuilds = guilds.slice(start, start + globalPerPage);
                container.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(`## Bulunduğu Sunucular (${guilds.length})`)
                );
                currentGuilds.forEach((g, index) => {
                  const globalIndex = start + index + 1;
                  const line =
                    `**${globalIndex}.** \`${g.displayName || g.DisplayName || "Görünüm Yok"}\` • ` +
                    `**${g.guildName || g.GuildName || "Bilinmeyen Sunucu"}** • \`${g.guildId || g.GuildId || "ID Yok"}\``;
                  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(line));
                  if (index < currentGuilds.length - 1) {
                    container.addSeparatorComponents(
                      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                    );
                  }
                });
                if (totalPages > 1) {
                  const sayfaEmoji = { ilk: "geri", geri: "geri", ileri: "ileri", son: "ileri" };
                  const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId("g_first").setEmoji(sayfaEmoji.ilk).setStyle(ButtonStyle.Secondary).setDisabled(globalPage === 0),
                    new ButtonBuilder().setCustomId("g_prev").setEmoji(sayfaEmoji.geri).setStyle(ButtonStyle.Secondary).setDisabled(globalPage === 0),
                    new ButtonBuilder().setCustomId("g_pageinfo").setLabel(`${globalPage + 1}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                    new ButtonBuilder().setCustomId("g_next").setEmoji(sayfaEmoji.ileri).setStyle(ButtonStyle.Secondary).setDisabled(globalPage >= totalPages - 1),
                    new ButtonBuilder().setCustomId("g_last").setEmoji(sayfaEmoji.son).setStyle(ButtonStyle.Secondary).setDisabled(globalPage >= totalPages - 1)
                  );
                  container.addActionRowComponents(row);
                }
              }
              if (guildStaff.length > 0) {
                container.addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
                const staffLines = guildStaff.map((s, idx) =>
                  `**${idx + 1}.** **${s.guildName || s.GuildName || "Bilinmeyen Sunucu"}** • Statü: \`${s.StaffStatus || "Belirtilmemiş"}\``
                );
                container.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(`## Yetkili Olduğu Sunucular (${guildStaff.length})\n${staffLines.join("\n")}`)
                );
              }
              return { content: "", components: [container], allowedMentions: { parse: [] } };
            };

            const replyData = createGlobalPage();
            const globalReplyMsg = await i.editReply({
              content: replyData.content,
              components: replyData.components,
              embeds: [],
              flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
              allowedMentions: replyData.allowedMentions
            }).catch(() => null);

            if (globalReplyMsg && guilds.length > globalPerPage) {
              const globalFilter = gi => gi.user.id === interaction.user.id && ["g_first", "g_prev", "g_next", "g_last"].includes(gi.customId);
              const globalCollector = globalReplyMsg.createMessageComponentCollector({ filter: globalFilter, time: 30000 });
              globalCollector.on("collect", async gi => {
                try {
                  const totalPages = Math.ceil(guilds.length / globalPerPage);
                  if (gi.customId === "g_first") globalPage = 0;
                  else if (gi.customId === "g_prev") globalPage = Math.max(0, globalPage - 1);
                  else if (gi.customId === "g_next") globalPage = Math.min(totalPages - 1, globalPage + 1);
                  else if (gi.customId === "g_last") globalPage = totalPages - 1;
                  const next = createGlobalPage();
                  await gi.update({ content: next.content, components: next.components, flags: MessageFlags.IsComponentsV2 });
                } catch (e) { }
              });
            }
          } catch (apiErr) {
            try {
              if (!i.deferred && !i.replied) {
                await i.reply({ content: "Global bilgiler alınırken bir hata oluştu.", flags: 64 }).catch(() => { });
              } else {
                await i.editReply({ content: "Global bilgiler alınırken bir hata oluştu.", embeds: [] }).catch(() => { });
              }
            } catch (fallbackErr) { }
          }
        }
      } catch (err) { }
    });

    collector.on('end', () => {
      replyMsg.delete().catch(() => { });
    });
    return;
  } else if (buttonType === 'sicil') {
    // Sicil butonu
    const cezalar = await Punitives.find({ Member: targetUserId });
    if (!cezalar || cezalar.length === 0) {
      return interaction.reply({
        embeds: [new genEmbed()
          .setAuthor({ name: targetMember.user.username, iconURL: targetMember.user.avatarURL({}) })
          .setDescription(`${targetMember} adlı üyenin sicil geçmişi bulunmamaktadır.`)],
        flags: MessageFlags.Ephemeral
      });
    }

    // Botun emojilerini kullan (Onay ve Iptal)
    let aktifEmoji = guild.emojiGöster(emojiler.Onay) || "";
    let pasifEmoji = guild.emojiGöster(emojiler.Iptal) || "";

    // Tablo başlığı
    let durumHeader = "Durum";

    let data = [["ID", durumHeader, "Ceza Tarihi", "Ceza Türü", "Ceza Sebebi"]];
    data = data.concat(cezalar.slice(0, 20).map(value => {
      // Botun emojisi varsa emoji kullan, yoksa "Aktif"/"Pasif" yaz
      let durum = value.Active == true ? (aktifEmoji || "Aktif") : (pasifEmoji || "Pasif");
      return [
        `#${value.No}`,
        durum,
        `${global.tarihsel(value.Date)}`,
        `${value.Type}`,
        `${value.Reason}`
      ];
    }));

    let veriler = table.table(data, {
      columns: { 0: { paddingLeft: 1 }, 1: { paddingLeft: 1 }, 2: { paddingLeft: 1 }, 3: { paddingLeft: 1, paddingRight: 1 } },
      border: table.getBorderCharacters(`void`),
      drawHorizontalLine: function (index, size) {
        return index === 0 || index === 1 || index === size;
      }
    });

    // Mesaj içeriği
    let noEntryEmoji = guild.emojiGöster(emojiler.Yasaklandı) || "";

    if (veriler.length > 2000) {
      // Mesaj çok uzunsa dosya olarak gönder
      return interaction.reply({
        content: `${noEntryEmoji} <@${targetUserId}> üyesinin cezaları **Discord API** sınırını geçtiği için metin belgesi hazırlayıp gönderdim.`,
        files: [{
          attachment: Buffer.from(veriler),
          name: `${targetUserId}-cezalar.txt`
        }],
        flags: MessageFlags.Ephemeral
      });
    }

    return interaction.reply({
      content: `${noEntryEmoji} <@${targetUserId}> üyesinin ceza bilgileri aşağıda belirtilmiştir. Tekli bir cezaya bakmak için \`.ceza ID\` komutunu uygulayınız.\n\`\`\`${veriler}\`\`\``,
      flags: MessageFlags.Ephemeral
    });
  }
});

async function hoşgeldinMesajı(member) {
  try {
    const _set = global._set;
    if (!_set) {
      client.logger.log(`[Welcome] ${member.user.username} için _set bulunamadı!`, "error");
      return;
    }
    ayarlar = _set
    const guildInvites = getInvite.get(member.guild.id) || new Collection()
    const invites = await member.guild.invites.fetch().catch(err => {
      console.error('[Welcome] Invite fetch hatası:', err);
      return new Collection();
    });
    const invite = invites.find((inv) => guildInvites.has(inv.code) && inv.uses > guildInvites.get(inv.code).uses) || guildInvites.find((x) => !invites.has(x.code)) || member.guild.vanityURLCode;
    const cacheInvites = new Collection();
    invites.map((inv) => { cacheInvites.set(inv.code, { code: inv.code, uses: inv.uses, inviter: inv.inviter }); });
    getInvite.set(member.guild.id, cacheInvites);
    // Davet eden üye (silinmiş davetlerde inviter boş olabilir)
    const inviterMember = invite && typeof invite === "object" && invite.inviter?.id ? member.guild.members.cache.get(invite.inviter.id) : null;
    const inviteUses = inviterMember && Number.isFinite(invite.uses) ? invite.uses : null;
    const davettaslak = inviterMember ? `${inviterMember}` : `Özel URL`;
    let hoşgeldinKanal = member.guild.channels.cache.get(_set.hoşgeldinKanalı) || member.guild.kanalBul(_set.hoşgeldinKanalı)

    if (!hoşgeldinKanal) {
      client.logger.log(`[Welcome] Hoşgeldin kanalı bulunamadı! Kanal ID: ${_set.hoşgeldinKanalı}`, "error");
      return;
    }

    let Data = await Welcome.findOne({ guildId: member.guild.id }).catch(err => {
      console.error('[Welcome] Database hatası:', err);
      return null;
    });
    if (hoşgeldinKanal) {
      if (Data) {
        let hoşgeldinTextiAmınakodum = Data.Text
          .replace("-tag-", `${ayarlar.tag ? ayarlar.tag : "Tag Bulunamadı!"}`)
          .replace("-sunucu-", `${ayarlar.serverName ? ayarlar.serverName : member.guild.name}`)
          .replace("-üye-", `${member}`)
          .replace("-üyeid-", `${member.id}`)
          .replace("-kişi-", `${global.sayılıEmoji(member.guild.memberCount)}`)
          .replace("-davet-", `${davettaslak}`)
          .replace("-teyitci-", `${_set ? _set.teyitciRolleri ? `${_set.teyitciRolleri.filter(x => member.guild.roles.cache.has(x)).map(x => `<@&${x}>`).join(", ")}` : `@Rol Bulunamadı!` : `@Rol Bulunamadı!`}`)
          .replace("-oluşturma-", `${global.tarihsel(member.user.createdAt)}`)
          .replace("-kaçyıl-", `${global.timeTag(Date.parse(member.user.createdAt))}`)
          .replace("-kurallar-", `${_set.kurallarKanalı ? `<#${_set.kurallarKanalı}>` : member.guild.kanalBul("kurallar")}`)
          .replace("-teyit-", `${(() => { const channels = member.guild.channels.cache.filter(x => x.parentId === _set.registerKategorisi && x.type === ChannelType.GuildVoice); return channels.size > 0 ? Array.from(channels.values())[Math.floor(Math.random() * channels.size)] : null; })()}`)

        if (Data.Webhook) {
          hoşgeldinKanal.wsend({ content: `${hoşgeldinTextiAmınakodum}` }).catch(err => {
            console.error('[Welcome] Webhook mesaj gönderme hatası:', err);
          });
        } else {
          hoşgeldinKanal.send({ content: `${hoşgeldinTextiAmınakodum}` }).catch(err => {
            console.error('[Welcome] Mesaj gönderme hatası:', err);
          });
        }
      } else {
        const guild = member.guild;
        const serverName = _set.serverName || guild.name;
        const memberCount = guild.memberCount;
        const createdUnix = Math.floor(member.user.createdTimestamp / 1000);
        const accountDays = Math.floor((Date.now() - member.user.createdTimestamp) / 86400000);

        // Kayıt odaları ve odalarda bekleyen kayıt yetkilileri
        const teyitciIds = Array.isArray(_set.teyitciRolleri) ? _set.teyitciRolleri.filter(x => guild.roles.cache.has(x)) : [];
        const registerKanalları = guild.channels.cache.filter(x => x.parentId === _set.registerKategorisi && x.type === ChannelType.GuildVoice);
        const staffInRooms = new Set();
        for (const ch of registerKanalları.values()) {
          for (const m of ch.members.values()) if (!m.user.bot && teyitciIds.some(r => m.roles.cache.has(r))) staffInRooms.add(m.id);
        }
        // Yetkili bulunan bir oda varsa oraya, yoksa boş bir odaya yönlendir
        const staffedRoom = registerKanalları.find(ch => ch.members.some(m => staffInRooms.has(m.id)));
        const targetRoom = staffedRoom || registerKanalları.random() || null;
        const teyitciText = teyitciIds.map(x => `<@&${x}>`).join(", ");

        const kurallarKanalı = _set.kurallarKanalı ? guild.channels.cache.get(_set.kurallarKanalı) : guild.kanalBul("kurallar");

        // Sunucunun anlık durumu
        let online = 0, inVoice = 0;
        for (const m of guild.members.cache.values()) {
          if (m.user.bot) continue;
          if (m.presence && m.presence.status !== "offline") online++;
          if (m.voice?.channelId) inVoice++;
        }

        // Hesap güvenliği
        const security = accountDays < 7 ? "Yeni hesap, dikkatle incelenecek"
          : accountDays < 30 ? "Yakın zamanda açılmış"
            : "Güvenilir";

        // Görsel kart: hata olursa mesaj kartsız gönderilir
        let card = null;
        try {
          card = await renderWelcomeCard({
            displayName: member.displayName || member.user.username,
            username: member.user.username,
            avatarURL: member.user.displayAvatarURL({ extension: "png", size: 512, forceStatic: true }),
            memberCount,
            createdTimestamp: member.user.createdTimestamp,
            joinedTimestamp: member.joinedTimestamp,
            inviterName: inviterMember ? (inviterMember.displayName || inviterMember.user.username) : "Özel URL",
            guildName: serverName,
            guildIconURL: guild.iconURL({ extension: "png", size: 128, forceStatic: true }),
            bannerURL: guild.bannerURL({ extension: "png", size: 1024, forceStatic: true }),
          });
        } catch (err) {
          console.error('[Welcome] Kart oluşturulamadı:', err?.message || err);
        }

        // Sade ve sıkı düzen: iki metin bloğu, tek ayraç, kart ve butonlar
        const fmt = (n) => Number(n || 0).toLocaleString("tr-TR");
        // _emojis.json'daki emoji; bulunamazsa satır emojisiz yazılır
        const e = (key) => { const x = key ? guild.emojiGöster(key) : ""; return x ? `${x} ` : ""; };
        const infoText = [
          `### ${e(emojiler.Konfeti)}Aramıza hoş geldin, ${member}!`,
          `**${serverName}** ailesinin **${fmt(memberCount)}.** üyesi oldun.`,
          `${e(emojiler.saat)}**Hesap** · <t:${createdUnix}:D> (<t:${createdUnix}:R>) · ${security}`,
          `${e(emojiler.plus)}**Davet** · ${davettaslak}${inviteUses ? ` (${inviteUses} kişi)` : ""}`,
          `${e(emojiler.home)}**Sunucu** · ${fmt(memberCount)} üye · ${fmt(online)} çevrimiçi · ${fmt(inVoice)} seste`,
        ].join("\n");

        const roomPart = targetRoom ? `${targetRoom} odasına geçip` : "Kayıt odalarından birine geçip";
        const rulesPart = kurallarKanalı ? `${kurallarKanalı} kanalındaki kuralları` : "sunucu kurallarını";
        const staffLine = staffInRooms.size > 0
          ? `Kayıt odalarında şu an **${staffInRooms.size}** yetkili seni bekliyor.`
          : teyitciText
            ? `${teyitciText} yetkilileri seninle kısa sürede ilgilenecek.`
            : `Kayıt yetkilileri seninle kısa sürede ilgilenecek.`;
        const registerText = [
          `${e(emojiler.ses)}${roomPart} ismini ve yaşını söylemen yeterli.`,
          `${e(emojiler.staff)}${staffLine}`,
          (_set.type && _set.tag) ? `${e(emojiler.Tag)}Tagımızı (\`${_set.tag}\`) alarak ailemize katılabilirsin.` : null,
          `-# ${e(emojiler.wortexx)}Kayıt olarak ${rulesPart} kabul etmiş sayılırsın.`,
        ].filter(Boolean).join("\n");

        const welcomeContainer = new ContainerBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(infoText))
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(registerText));
        // Kart butonların hemen üstünde yer alır
        if (card) {
          welcomeContainer.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(
              new MediaGalleryItemBuilder().setURL("attachment://hosgeldin.png").setDescription(`${member.user.username} sunucuya katıldı`),
            ),
          );
        }
        welcomeContainer.addActionRowComponents(buildWelcomeButtonRow({
          guild,
          memberId: member.id,
          includeStaffCall: _set.yetkiliCagirSistemi === true,
        }));

        await hoşgeldinKanal.send({
          components: [welcomeContainer],
          files: card ? [new AttachmentBuilder(card.image, { name: "hosgeldin.png" })] : [],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { users: [member.id], roles: [] }
        }).catch(err => {
          console.error('[Welcome] Mesaj gönderme hatası:', err);
          client.logger.log(`[Welcome] ${member.user.tag} için welcome mesajı gönderilemedi: ${err.message}`, "error");
        });
      }
    } else {
      client.logger.log("Lütfen sunucu üzerinden hoşgeldin kanalını belirtin. Bir üye girdi fakat hoşgeldin mesajı atamadım.", "error")
    }
  } catch (error) {
    console.error('[Welcome] hoşgeldinMesajı fonksiyonu hatası:', error);
    client.logger.log(`[Welcome] ${member.user.username} için welcome mesajı oluşturulurken hata oluştu: ${error.message}`, "error");
  }
}


async function rolTanımlama(üye, rol) {
  const _set = global._set;
  if (!üye || !rol) return;

  let Mute = await Mutes.findOne({ _id: üye.id });
  let Vk = await VK.findOne({ _id: üye.id });
  let Dc = await DC.findOne({ _id: üye.id });
  let Stream = await STREAM.findOne({ _id: üye.id });
  let startRoles = [...rol];

  if (Mute && _set.muteRolü) startRoles.push(_set.muteRolü);
  if (Vk && _set.vkCezalıRolü) startRoles.push(_set.vkCezalıRolü);
  if (Dc && _set.dcCezalıRolü) startRoles.push(_set.dcCezalıRolü);
  if (Stream && _set.streamerCezalıRolü) startRoles.push(_set.streamerCezalıRolü);

  if (_set.type && _set.tag && üye.user.username.includes(_set.tag) && _set.tagRolü) {
    if (!startRoles.includes(_set.tagRolü)) startRoles.push(_set.tagRolü);
  }

  // Geçersiz rolleri temizle
  const validRoles = startRoles.filter(r => r && üye.guild.roles.cache.has(r));

  await üye.setRoles(validRoles).catch(err => {
    console.error(`[rolTanımlama] Hata (${üye.id}):`, err);
  });
}

module.exports.config = {
  Event: "guildMemberAdd"
};

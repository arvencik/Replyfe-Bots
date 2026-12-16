const { EmbedBuilder, MessageFlags, TextDisplayBuilder, ContainerBuilder, SectionBuilder, ThumbnailBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const Invites = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const ComponentUser = require('../../../../Global/Databases/Schemas/Users.Components');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const Unleash = require('../../../../Global/Databases/Schemas/Plugins/Guıild.Remove.Staffs');
const YetkiLog = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.YetkiLogs');
const moment = require('moment');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const { oryTicketOlustur } = require('./Oryantasyon.Ticket');
const { rozetTrack, sifirlaRozetIlerleme } = require('./Rozet');
module.exports = {
  Isim: "yetki",
  Komut: ["yetkilianaliz", "upstaff", "staff", "yetkikontrol", "yetkiver", "yetki-ver"],
  Kullanim: "yetki <@berq/ID>",
  Aciklama: "Belirlenen yetkilinin sunucu içerisinde ki bilgileri gösterir ve yükseltir düşürür.",
  Kategori: "stat",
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
    if (!message.member) return;
    const hasKurucuRol = roller.kurucuRolleri && Array.isArray(roller.kurucuRolleri) && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku));
    const hasAdmin = message.member.permissions && message.member.permissions.has && message.member.permissions.has(PermissionFlagsBits.Administrator);
    const hasYukselticiRol = roller.yükselticiRoller && Array.isArray(roller.yükselticiRoller) && roller.yükselticiRoller.some(x => message.member.roles.cache.has(x));
    const hasLimitliYukselticiRol = roller.limitliYükselticiRolleri && Array.isArray(roller.limitliYükselticiRolleri) && roller.limitliYükselticiRolleri.some(x => message.member.roles.cache.has(x));
    const isPrivilegedExecutor = hasKurucuRol || hasAdmin;
    if (!hasKurucuRol && !hasAdmin && !hasYukselticiRol && !hasLimitliYukselticiRol) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (ayarlar.oryantasyonZorunluluğu && !hasKurucuRol && !hasAdmin && (hasYukselticiRol || hasLimitliYukselticiRol)) {
      const executorUpstaff = await Upstaff.findOne({ _id: message.member.id }).lean().catch(() => null);
      const orientationStartTimestamp = Number(ayarlar.oryantasyonZorunluBaslamaTarihi || 0);
      const memberStaffStart = executorUpstaff ? Number(executorUpstaff.Rolde || executorUpstaff.Baslama || 0) : 0;
      const isOldStaff = orientationStartTimestamp && memberStaffStart > 0 && memberStaffStart < orientationStartTimestamp;
      if (!isOldStaff && (!executorUpstaff || !executorUpstaff.Orientation || executorUpstaff.Orientation.status !== 'completed')) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oryantasyon tamamlanmadan yetkili komutlarını kullanamazsın.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      }
    }
    let kullanıcı = message.mentions.users.first();
    if (!kullanıcı && args[0]) {
      try {
        const fetchedMember = await message.guild.members.fetch(args[0]).catch(() => null);
        if (fetchedMember) kullanıcı = fetchedMember.user;
      } catch (err) { }
    }
    if (!kullanıcı) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let uye = message.guild.members.cache.get(kullanıcı.id);
    if (!uye) {
      try {
        uye = await message.guild.members.fetch(kullanıcı.id).catch(() => null);
      } catch (err) { }
    }
    if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (uye.id === message.member.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (!isPrivilegedExecutor && Array.isArray(roller.kayıtsızRolleri) && roller.kayıtsızRolleri.some(x => uye.roles.cache.has(x))) return message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
    if (!isPrivilegedExecutor && Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7 && (!Array.isArray(ayarlar.staff) || !ayarlar.staff.includes(message.member.id))) return message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);

    // Tag/Badge kontrolü - 3 farklı senaryo
    const hasNameTag = ayarlar.tag && uye.user.username.includes(ayarlar.tag);
    let hasPrimaryGuild = false;
    try {
      const memberData = await client.rest.get(`/guilds/${message.guild.id}/members/${uye.id}`);
      const primaryGuildData = memberData?.user?.primary_guild || {};
      const primaryGuildId = primaryGuildData.identity_guild_id || null;
      const identityEnabled = primaryGuildData.identity_enabled ?? null;
      const isIdentityActive = identityEnabled === true;
      const matchesGuild = global.isGuildTagPrimaryGuildId(primaryGuildId);
      hasPrimaryGuild = isIdentityActive && matchesGuild;
    } catch (err) {
      // Hata durumunda sessizce devam et
    }

    if (ayarlar.yetkiliTaglıAlım !== false) {
      if (ayarlar.type && ayarlar.guildtag) {
        const canStaff = hasNameTag || hasPrimaryGuild;
        if (!canStaff) {
          return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirtilen kullanıcının isminde **${ayarlar.tag}** bulunmamakta veya guild badge Bulunamadı! ${cevaplar.prefix}` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }
      }
      else if (ayarlar.type && !ayarlar.guildtag) {
        if (!hasNameTag) {
          return message.reply(cevaplar.taglıalım).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }
      }
      else if (!ayarlar.type && ayarlar.guildtag) {
        if (!hasPrimaryGuild) {
          return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirlenen üyenin guild badge (primary guild) bulunmamakta veya bu sunucuya ayarlanmamış! ${cevaplar.prefix}` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        }
      }
    }
    if ((ayarlar && ayarlar.yetkiliYasaklıTag) && ayarlar.yetkiliYasaklıTag.filter(x => x != ayarlar.tag).some(x => uye.user.username.includes(x))) return message.reply({
      content: `Belirtilen üyenin üzerinde bir tag bulunmakta! Bu nedenden dolayı yetki işlemine devam edilemiyor. ${cevaplar.prefix}`
    }).then(x => {
      setTimeout(() => {
        x.delete().catch(err => { })
      }, 7500);
    })
    if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply(cevaplar.yetkiust).then(x => {
      setTimeout(() => {
        x.delete().catch(err => { })
      }, 7500);
    })
    // DB sorgularını paralel yap
    const [userData, compUser, davetUser, Upstaffs, data] = await Promise.all([
      Users.findOne({ _id: uye.id }).lean().catch(() => null),
      ComponentUser.findOne({ _id: uye.id }).lean().catch(() => null),
      Invites.findOne({ userID: uye.id }).lean().catch(() => null),
      Upstaff.findOne({ _id: uye.id }).lean().catch(() => null),
      Stats.findOne({ userID: uye.id }).catch(() => null)
    ]);

    const davetUserSafe = davetUser || { regular: 0, bonus: 0, fake: 0, total: 0 };
    let taglıUser = userData?.Taggeds?.length || 0;
    let taglıGetirme = compUser?.Checks?.filter(x => {
      let uye2 = message.guild.members.cache.get(x.target);
      return uye2 && uye2.user.username.includes(ayarlar.tag) && x.type === "TAG";
    }).length || 0;
    let taglıGetirmeToplam = compUser?.Checks?.filter(x => x.type === "TAG").length || 0;
    let yetkiliGetirme = compUser?.Checks?.filter(x => {
      let uye2 = message.guild.members.cache.get(x.target);
      return uye2 && Array.isArray(roller.Yetkiler) && roller.Yetkiler.some(b => uye2.roles.cache.has(b)) && x.type === "STAFF";
    }).length || 0;
    let yetkiliGetirmeToplam = compUser?.Checks?.filter(x => x.type === "STAFF").length || 0;
    let teyitUser = userData?.Records?.length || 0;
    let yetkiliUser = userData?.Staffs?.length || 0;

    let haftalikSesToplam = 0;
    let haftalikSesListe = '';
    let haftalikChatToplam = 0;
    let haftalikChatListe = '';
    let müzikToplam = 0;
    if (data) {
      if (data.lifeVoiceStats) {
        data.lifeVoiceStats.forEach((value, key) => {
          if (Array.isArray(_statSystem.musicRooms) && _statSystem.musicRooms.some(x => x === key)) müzikToplam += value
        });
        data.lifeVoiceStats.forEach((value, key) => {
          haftalikSesToplam += value;
        });
        data.lifeVoiceStats.forEach((value, key) => {
          if (_statSystem.voiceCategorys.find(x => x.id == key)) {
            const kanalEtiket = message.guild.channels.cache.has(key) ? `<#${key}>` : '`#Silinmiş`';
            haftalikSesListe += `${message.guild.emojiGöster(emojiler.AsagiList)}  **${kanalEtiket}:** \`${client.sureCevir(value)}\`\n`
          }
        });
        if (müzikToplam && müzikToplam > 0) {
          haftalikSesListe += `${message.guild.emojiGöster(emojiler.AsagiList)}  **Müzik Odalar:** \`${client.sureCevir(müzikToplam)}\``
        } else {
          haftalikSesListe += `${message.guild.emojiGöster(emojiler.AsagiList)}  **Müzik Odalar:** \`0 dk.\``
        }
      }
      if (data.chatStats) {
        data.chatStats.forEach(c => haftalikChatToplam += c);
      }
      if (data.lifeChatStats) {
        data.lifeChatStats.forEach((value, key) => {
          if (key == _statSystem.generalChatCategory) {
            const chatKanalEtiket = message.guild.channels.cache.has(key) ? `<#${key}>` : '`#Silinmiş`';
            haftalikChatListe = `${message.guild.emojiGöster(emojiler.AsagiList)}  **${chatKanalEtiket}:** \`${value} mesaj\``
          }
        });
      }

    }
    let rolLer = []
    const staffsHavuz = (ayarlar._staffs && ayarlar._staffs.length > 0) ? ayarlar._staffs : (_statSystem.staffs || []);
    let rolkitle = staffsHavuz;
    if (!(Array.isArray(roller.kurucuRolleri) && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !(Array.isArray(roller.yükselticiRoller) && roller.yükselticiRoller.some(x => message.member.roles.cache.has(x))) && (Array.isArray(roller.limitliYükselticiRolleri) && roller.limitliYükselticiRolleri.some(x => message.member.roles.cache.has(x))))
      rolkitle = staffsHavuz.filter(x => x.No <= Number(ayarlar.yükseltimSınırı))

    // Rolleri kategorilere göre böl
    const kategoriTanimlari = [
      { key: 'kurucuRolleri', customId: 'seç_kurucu', placeholder: 'Kurucu Rolleri' },
      { key: 'üstYönetimRolleri', customId: 'seç_üstyonetim', placeholder: 'Üst Yönetim Rolleri' },
      { key: 'yönetimRolleri', customId: 'seç_yonetim', placeholder: 'Orta Yönetim Rolleri' },
      { key: 'altYönetimRolleri', customId: 'seç_altyonetim', placeholder: 'Alt Yönetim Rolleri' },
    ];

    // Kategori rol ID setleri (ayarlar'dan)
    const kategoriRolSeti = {};
    for (const kat of kategoriTanimlari) {
      kategoriRolSeti[kat.key] = new Set(
        Array.isArray(ayarlar[kat.key]) ? ayarlar[kat.key] : []
      );
    }

    // Her kategori için opsiyon listesi oluştur
    const kategoriOpsiyonlari = {};
    for (const kat of kategoriTanimlari) {
      kategoriOpsiyonlari[kat.key] = [];
    }

    // Rolleri Discord sunucu pozisyonuna göre büyükten küçüğe sırala (üstteki rol = menüde ilk)
    const siraliRolkitle = [...rolkitle].sort((a, b) => {
      const posA = message.guild.roles.cache.get(a.rol)?.position ?? -1;
      const posB = message.guild.roles.cache.get(b.rol)?.position ?? -1;
      return posB - posA;
    });

    siraliRolkitle.forEach((rol) => {
      let rolBilgi = message.guild.roles.cache.get(rol.rol);
      if (!rolBilgi) return;
      rolLer.push(rol.rol);
      const opsiyon = {
        label: rolBilgi.name,
        value: rol.rol,
        emoji: "wortexileri"
      };
      // Bu rol hangi kategoride?
      // Kontrol: hem rol.rol hem de rol.exrol dizisi içindeki ID'ler kategoriler ile eşleşiyor mu?
      let yerlestirildi = false;
      for (const kat of kategoriTanimlari) {
        const set = kategoriRolSeti[kat.key];
        // Ana rol ID veya exrol ID'lerinden herhangi biri kategorideyse eşleşmiş say
        const exrolMatchYapti = Array.isArray(rol.exrol) && rol.exrol.some(exId => set.has(exId));
        if (set.has(rol.rol) || exrolMatchYapti) {
          kategoriOpsiyonlari[kat.key].push(opsiyon);
          yerlestirildi = true;
          break;
        }
      }
      // Hiçbir kategoriye uymayan roller "Diğer" listesine düşer
      if (!yerlestirildi) {
        kategoriOpsiyonlari['diger'] = kategoriOpsiyonlari['diger'] || [];
        kategoriOpsiyonlari['diger'].push(opsiyon);
      }
    });

    // Select menüleri oluştur (sadece dolu kategoriler)
    const kategoriMenuleri = []; // { customId, row }
    for (const kat of kategoriTanimlari) {
      const opsiyonlar = kategoriOpsiyonlari[kat.key];
      if (opsiyonlar.length === 0) continue;
      try {
        const menu = new StringSelectMenuBuilder()
          .setCustomId(kat.customId)
          .setPlaceholder(kat.placeholder)
          .addOptions(opsiyonlar.slice(0, 25));
        kategoriMenuleri.push({ customId: kat.customId, row: new ActionRowBuilder().addComponents(menu) });
      } catch (err) {
        console.error(`${kat.placeholder} menü hatası:`, err);
      }
    }
    // Hiçbir kategoriye giremeyen roller "Diğer Yetki Rolleri" altında gösterilir
    if (kategoriOpsiyonlari['diger']?.length > 0) {
      try {
        const digerMenu = new StringSelectMenuBuilder()
          .setCustomId('seç_diger')
          .setPlaceholder('Yetki Rolleri')
          .addOptions(kategoriOpsiyonlari['diger'].slice(0, 25));
        kategoriMenuleri.push({ customId: 'seç_diger', row: new ActionRowBuilder().addComponents(digerMenu) });
      } catch (err) {
        console.error('Diğer menü hatası:', err);
      }
    }

    let button1 = new ButtonBuilder()
      .setCustomId('ykslt')
      .setLabel(' Yükseltme' + ` ${Upstaffs ? '' : '(Yetki Seçilmeli)'}`)
      .setEmoji("Up")
      .setDisabled(Upstaffs ? false : true)
      .setStyle(ButtonStyle.Success)
    let button2 = new ButtonBuilder()
      .setCustomId('dsr')
      .setLabel(' Düşürme' + ` ${Upstaffs ? '' : '(Yetki Seçilmeli)'}`)
      .setEmoji("wortexasaa")
      .setDisabled(Upstaffs ? false : true)
      .setStyle(ButtonStyle.Danger)
    let button5 = new ButtonBuilder()
      .setCustomId('puanver')
      .setLabel(`Puan Ver/Al`)
      .setEmoji("SafeMember")
      .setDisabled(Upstaffs ? Upstaffs.Yönetim ? true : false : true)
      .setStyle(ButtonStyle.Secondary)
    let button4 = new ButtonBuilder()
      .setCustomId('bilgilendirme')
      .setEmoji("restore")
      .setLabel('Yetkilendirme Geçmişi')
      .setStyle(ButtonStyle.Secondary)
    let button3 = new ButtonBuilder()
      .setCustomId('buttoniptal')
      .setEmoji("wortex_Iptal")
      .setLabel('Kapat')
      .setStyle(ButtonStyle.Secondary);

    const satir1Components = [button1, button2, button5, button3].filter(comp => {
      if (!comp || comp === undefined || comp === null) return false;
      try {
        return comp instanceof ButtonBuilder || (comp.constructor && comp.constructor.name === 'ButtonBuilder');
      } catch (e) {
        return false;
      }
    });
    let satir1 = null;
    if (satir1Components.length > 0) {
      try {
        satir1 = new ActionRowBuilder().addComponents(...satir1Components);
      } catch (err) {
        console.error("ActionRowBuilder satir1 hatası:", err);
        satir1 = null;
      }
    }

    // Kategori menü satırları (eski satir2 yerine dizi)
    // Discord container max 5 ActionRow: 1 button + max 4 select menü
    const kategoriSatirlari = kategoriMenuleri.slice(0, 4).map(km => km.row);

    let msg;
    if (!Upstaffs) {
      let yetkiSalma = await Unleash.findOne({ _id: uye.id })
      if (yetkiSalma) {
        if (yetkiSalma.unleashPoint >= 2 && !ayarlar.staff.includes(message.member.id)) {
          const yetkiSalmaContent = `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üye daha önce **${yetkiSalma.unleashPoint}** kez yetki saldığı için tekrar yetkilendirilemez.\n\n*Yetki salma limiti (2/2) dolmuştur.*`;

          const yetkiSalmaContainer = new ContainerBuilder()
            .addSectionComponents(
              new SectionBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(yetkiSalmaContent)
                )
                .setThumbnailAccessory(
                  new ThumbnailBuilder({
                    media: {
                      url: uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                    }
                  })
                )
            )
          return message.reply({
            components: [yetkiSalmaContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          }).then(x => {
            setTimeout(() => {
              x.delete()
            }, 12500);
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
          })
        }
      }
      msg = await message.reply({ content: `⁠` })
      const avatarURL0 = uye.user.avatarURL({ size: 256 }) || uye.user.displayAvatarURL({ size: 256 }) || "https://cdn.discordapp.com/embed/avatars/0.png";
      const container1 = new ContainerBuilder()
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `### ${message.guild.emojiGöster("wortex_resp")} Yetki Paneli\n> ${uye} — (${uye.user.username})\n> Bu üye henüz **yetkili değil**.\n> Aşağıdaki menüden bir rol seçerek yetki verebilirsiniz.`
              )
            )
            .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarURL0 } }))
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
      for (const katSatir of kategoriSatirlari) {
        if (katSatir) container1.addActionRowComponents(katSatir);
      }
      await msg.edit({ content: null, components: [container1], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
    } else {
      let yetkibul = staffsHavuz[staffsHavuz.indexOf(staffsHavuz.find(x => uye.roles.cache.has(x.rol)))]
      let altyetkisi = staffsHavuz[staffsHavuz.indexOf(yetkibul) - 1];
      let üstyetkisi = staffsHavuz[staffsHavuz.indexOf(yetkibul) + 1];
      let yetkiSalma = await Unleash.findOne({ _id: uye.id })
      if (yetkiSalma) {
        if (yetkiSalma.unleashPoint >= 2 && !ayarlar.staff.includes(message.member.id)) {
          const yetkiSalmaContent = `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üye daha önce **${yetkiSalma.unleashPoint}** kez yetki saldığı için işlem yapılamıyor.\n\n*Yetki salma limiti (2/2) dolmuştur.*`;

          const yetkiSalmaContainer = new ContainerBuilder()
            .addSectionComponents(
              new SectionBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(yetkiSalmaContent)
                )
                .setThumbnailAccessory(
                  new ThumbnailBuilder({
                    media: {
                      url: uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                    }
                  })
                )
            )
          return message.reply({
            components: [yetkiSalmaContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          }).then(x => {
            setTimeout(() => {
              x.delete()
            }, 12500);
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
          })
        }
      }
      msg = await message.reply({ content: `⁠` })

      const avatarURL = uye.user.avatarURL({ size: 256 }) || uye.user.displayAvatarURL({ size: 256 }) || "https://cdn.discordapp.com/embed/avatars/0.png";

      // — Rolün hangi kategoride olduğunu tespit et
      const rolKategoriMap = [
        { key: 'kurucuRolleri', label: 'Kurucu' },
        { key: 'üstYönetimRolleri', label: 'Üst Yönetim' },
        { key: 'yönetimRolleri', label: 'Yönetim' },
        { key: 'altYönetimRolleri', label: 'Alt Yönetim' },
      ];
      let rolKategoriLabel = 'Yetkili';
      if (yetkibul) {
        const ilgiliRolId = yetkibul.rol;
        const exroller = Array.isArray(yetkibul.exrol) ? yetkibul.exrol : [];
        for (const kat of rolKategoriMap) {
          const katSet = Array.isArray(ayarlar[kat.key]) ? ayarlar[kat.key] : [];
          if (katSet.includes(ilgiliRolId) || exroller.some(ex => katSet.includes(ex))) {
            rolKategoriLabel = kat.label;
            break;
          }
        }
      }

      // — Başlık bölümü (sol: kısa bilgi, sağ: avatar)
      const baslikSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `### ${message.guild.emojiGöster("wortex_resp")} Yetki Paneli\n> ${uye} — (${uye.user.username})\n> ${yetkibul ? `${message.guild.roles.cache.get(yetkibul.rol) || uye.roles.hoist} **(${rolKategoriLabel})**` : "Rol bulunamadı"}`
          )
        )
        .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarURL } }));

      // — Yetkili bilgi satırları (kompakt `>` formatı)
      const sorumluluk = userData && userData.StaffGiveAdmin
        ? (message.guild.members.cache.get(userData.StaffGiveAdmin) || `<@${userData.StaffGiveAdmin}>`)
        : "Belirlenmedi";
      const baslamaTarihi = Upstaffs && Upstaffs.Baslama
        ? `<t:${String(Date.parse(Upstaffs.Baslama)).slice(0, 10)}:R>`
        : "Belirlenemedi";
      const yetkideSure = Upstaffs && Upstaffs.Baslama
        ? `\`${client.sureCevir(Date.now() - Date.parse(Upstaffs.Baslama))}\``
        : "Belirlenemedi";
      const rolSure = Upstaffs && Upstaffs.Rolde
        ? `\`${client.sureCevir(Date.now() - Upstaffs.Rolde)}\``
        : "Belirlenemedi";

      let bilgiLines = [
        `${message.guild.emojiGöster(emojiler.AsagiList)}  **Sorumlu:** ${sorumluluk}`,
        `${message.guild.emojiGöster(emojiler.AsagiList)}  **Başlangıç:** ${baslamaTarihi} — Süre: ${yetkideSure}`,
        `${message.guild.emojiGöster(emojiler.AsagiList)}  **Roldeki Süre:** ${rolSure}`,
      ];
      if (Upstaffs && Upstaffs.Orientation && Upstaffs.Orientation.status) {
        const oryStatus = Upstaffs.Orientation.status === 'started'
          ? `Başladı <t:${Math.floor(Upstaffs.Orientation.startedAt / 1000)}:R>`
          : `Tamamlandı <t:${Math.floor(Upstaffs.Orientation.finishedAt / 1000)}:R> • ${Upstaffs.Orientation.score || 0}/5`;
        bilgiLines.push(`${message.guild.emojiGöster(emojiler.AsagiList)}  **Oryantasyon:** ${oryStatus}`);
      }
      if (Upstaffs && Upstaffs.Görev >= 1)
        bilgiLines.push(`${message.guild.emojiGöster(emojiler.AsagiList)}  **Görev Puanı:** \`${Upstaffs.Görev}\``);
      if (altyetkisi)
        bilgiLines.push(`${appEmoji("Down") || "⏬"} **Düşürme** → ${message.guild.roles.cache.get(altyetkisi.rol) || "@rol bulunamadı"}`);
      if (üstyetkisi)
        bilgiLines.push(`${message.guild.emojiGöster(emojiler.staff)} **Yükseltme** → ${message.guild.roles.cache.get(üstyetkisi.rol) || "@rol bulunamadı"}`);

      if (yetkiSalma && yetkiSalma.unleashPoint >= 1) {
        bilgiLines.push(`${appEmoji("unlam") || "⚠️"} **Yetki Salma:** \`${yetkiSalma.unleashPoint}/2\` ${yetkiSalma.unleashPoint >= 2 ? "(**Limit Doldu!**)" : ""}`);
        if (Array.isArray(yetkiSalma.unleashRoles) && yetkiSalma.unleashRoles.length > 0) {
          bilgiLines.push(`**Eski Rolleri:** ${yetkiSalma.unleashRoles.map(x => message.guild.roles.cache.get(x) || `@deleted-role`).join(", ")}`);
        }
      }

      // — İstatistik satırları (kompakt)
      let statLines = [
        `${message.guild.emojiGöster(emojiler.AsagiList)}  **Davet:** \`${davetUser?.regular <= 0 ? davetUser?.regular : 0}\` — **Kayıt:** \`${teyitUser}\``,
        `${message.guild.emojiGöster(emojiler.AsagiList)}  **Yetkili:** \`${yetkiliUser}\` — **İlgilenme:** \`${yetkiliGetirme}\` / \`${yetkiliGetirmeToplam}\``,
        `${message.guild.emojiGöster(emojiler.AsagiList)}  **Ses:** \`${client.sureCevir(haftalikSesToplam)}\``,
      ];
      if (ayarlar.type)
        statLines.splice(2, 0, `${message.guild.emojiGöster(emojiler.AsagiList)}  **Taglı:** \`${taglıUser}\` — **İlgilenme:** \`${taglıGetirme}\` / \`${taglıGetirmeToplam}\``);

      // — Toplantı bilgisi (varsa)
      let toplantiBilgisi = "";
      if (userData && userData.Meetings && Upstaffs && Upstaffs.Baslama) {
        const filtre = userData.Meetings.filter(x => Number(Date.parse(Upstaffs.Baslama)) < Number(x.Date));
        if (filtre.length > 0) {
          toplantiBilgisi = `\n### ${message.guild.emojiGöster(emojiler.unlem)} Son Toplantılar\n` +
            filtre.sort((a, b) => b.Date - a.Date).slice(0, 3).map(x =>
              `**${x.Meeting}** ${message.guild.channels.cache.get(x.Channel) || "#deleted"} <t:${String(x.Date).slice(0, 10)}:R> [**${x.Status}**]`
            ).join("\n");
        }
      }

      const yetkiContainer = new ContainerBuilder()
        .addSectionComponents(baslikSection)
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
              `### ${message.guild.emojiGöster(emojiler.AsagiList)} Yetkili Bilgileri\n${bilgiLines.join("\n")}`
            ))
            .setButtonAccessory(button4)
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `### ${message.guild.emojiGöster(emojiler.Stat)} İstatistikler\n${statLines.join("\n")}\n${haftalikSesListe}${haftalikChatListe}${toplantiBilgisi}\n\n-# Yetki seçimi, yükseltme/düşürme işlemlerinde görev puanları sıfırlanır.`
        ))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

      // Kategori select menüleri ve buton satırını ekle
      [...kategoriSatirlari, satir1].forEach(row => {
        if (row && (row instanceof ActionRowBuilder || (row.constructor && row.constructor.name === 'ActionRowBuilder'))) {
          // Row içindeki select menüsü ve butonları kontrol et
          if (row.components && row.components.length > 0) {
            yetkiContainer.addActionRowComponents(row);
          }
        }
      });

      await msg.edit({
        content: null,
        components: [yetkiContainer],
        flags: 36864, // IS_COMPONENTS_V2 (32768) | IS_PERSISTENT (4096)
        allowedMentions: { parse: [] }
      })
    }

    var filter = (button) => button.user.id === message.member.id;
    let collector = await msg.createMessageComponentCollector({ filter, errors: ["time"], time: 600000 })

    collector.on("collect", async (button) => {
      // Her etkileşimde executor yetkisini canlı cache'den kontrol et
      const freshExecutor = message.guild.members.cache.get(message.member.id);
      const sensitiveActions = ['ykslt', 'dsr', 'seç', 'seç_kurucu', 'seç_üstyonetim', 'seç_yonetim', 'seç_altyonetim', 'seç_diger'];
      if (freshExecutor && sensitiveActions.includes(button.customId)) {
        const stillHasPermission =
          (roller.kurucuRolleri && roller.kurucuRolleri.some(r => freshExecutor.roles.cache.has(r))) ||
          freshExecutor.permissions.has(PermissionFlagsBits.Administrator) ||
          (roller.yükselticiRoller && roller.yükselticiRoller.some(r => freshExecutor.roles.cache.has(r))) ||
          (roller.limitliYükselticiRolleri && roller.limitliYükselticiRolleri.some(r => freshExecutor.roles.cache.has(r)));
        if (!stillHasPermission) {
          collector.stop();
          return button.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yetkileriniz kaldırıldığı için panel kapatıldı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
      }
      if (button.customId === "bilgilendirme") {
        try {
          await button.deferUpdate().catch(err => { });
        } catch (err) { }
        const button1 = new ButtonBuilder()
          .setCustomId('geri')
          .setLabel('◀ Geri')
          .setStyle(ButtonStyle.Primary);
        const buttonkapat = new ButtonBuilder()
          .setCustomId('kapat')
          .setLabel('Kapat')
          .setEmoji("wortex_Iptal")
          .setStyle(ButtonStyle.Secondary);
        const button2 = new ButtonBuilder()
          .setCustomId('ileri')
          .setLabel('İleri ▶')
          .setStyle(ButtonStyle.Primary);
        Users.findOne({ _id: uye.id }, async (err, res) => {
          if (!res) {
            const hataContent = `${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`;
            const hataAvatarURL1 = uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png";

            const hataContainer = new ContainerBuilder()
              .addSectionComponents(
                new SectionBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(hataContent)
                  )
                  .setThumbnailAccessory(
                    new ThumbnailBuilder({
                      media: {
                        url: hataAvatarURL1
                      }
                    })
                  )
              )
            return msg.edit({
              components: [hataContainer],
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)), button.deferUpdate().catch(err => { })
          }
          if (!res.StaffLogs) {
            const hataContent = `${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`;
            const hataAvatarURL2 = uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png";

            const hataContainer = new ContainerBuilder()
              .addSectionComponents(
                new SectionBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(hataContent)
                  )
                  .setThumbnailAccessory(
                    new ThumbnailBuilder({
                      media: {
                        url: hataAvatarURL2
                      }
                    })
                  )
              )
            return msg.edit({
              components: [hataContainer],
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)), button.deferUpdate().catch(err => { })
          }
          let pages = res.StaffLogs.sort((a, b) => b.Date - a.Date).chunk(10);
          var currentPage = 1
          if (!pages && !pages.length || !pages[currentPage - 1]) {
            const hataContent = `${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`;
            const hataAvatarURL3 = uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png";

            const hataContainer = new ContainerBuilder()
              .addSectionComponents(
                new SectionBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(hataContent)
                  )
                  .setThumbnailAccessory(
                    new ThumbnailBuilder({
                      media: {
                        url: hataAvatarURL3
                      }
                    })
                  )
              )
            return msg.edit({
              components: [hataContainer],
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            }).then(x => setTimeout(() => { x.delete().catch(err => { }) }, 7500)), button.deferUpdate().catch(err => { })
          }
          const rowComponents = [button1, buttonkapat, button2].filter(comp => comp !== undefined && comp !== null);
          const row = rowComponents.length > 0 ? new ActionRowBuilder().addComponents(...rowComponents) : null;

          let yukleniyorContent = `${uye} yetkilinin yükseltim geçmiş bilgisi yükleniyor.Lütfen bekleyin...`;
          const yukleniyorAvatarURL = uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png";

          const yukleniyorContainer = new ContainerBuilder()
            .addSectionComponents(
              new SectionBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(yukleniyorContent)
                )
                .setThumbnailAccessory(
                  new ThumbnailBuilder({
                    media: {
                      url: yukleniyorAvatarURL
                    }
                  })
                )
            )
          if (row && row !== null && row !== undefined) {
            yukleniyorContainer.addActionRowComponents(row);
          }

          const curPage = await msg.edit({
            components: [yukleniyorContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            fetchReply: true,
            allowedMentions: { parse: [] }
          }).catch(err => { });

          let logContent = `### ${message.guild.emojiGöster(emojiler.Stat)} Yetki Geçmişi — ${uye.user.username}\n${pages[currentPage - 1].map((x, index) => `${message.guild.emojiGöster(emojiler.AsagiList)} **${index + 1}.** ${message.guild.roles.cache.get(x.Role) ? message.guild.roles.cache.get(x.Role) : "@Rol Bulunamadı"} <t:${Number(String(x.Date).substring(0, 10))}:R> [**${x.Process}**] (<@${x.Author}>)`).join("\n")}\n\n-# ${ayarlar.serverName ? ayarlar.serverName : message.guild.name} — ${currentPage} / ${pages.length}`;
          const logAvatarURL = uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png";

          const logContainer = new ContainerBuilder()
            .addSectionComponents(
              new SectionBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(logContent)
                )
                .setThumbnailAccessory(
                  new ThumbnailBuilder({
                    media: {
                      url: logAvatarURL
                    }
                  })
                )
            )
          if (row && row !== null && row !== undefined) {
            logContainer.addActionRowComponents(row);
          }

          await curPage.edit({
            components: [logContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          }).catch(err => { })

          const collector = await curPage.createMessageComponentCollector({
            filter: (i) => i.user.id === message.member.id,
            time: 30000,
          });

          collector.on("collect", async (i) => {
            switch (i.customId) {
              case "ileri":
                if (currentPage === pages.length) break;
                currentPage++;
                break;
              case "geri":
                if (currentPage === 1) break;
                currentPage--;
                break;
              default:
                break;
              case "kapat":
                i.deferUpdate().catch(err => { });
                curPage.delete().catch(err => { })
                return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);
            }
            await i.deferUpdate();
            let logContentUpdate = `### ${message.guild.emojiGöster(emojiler.Stat)} Yetki Geçmişi — ${uye.user.username}\n${pages[currentPage - 1].map((x, index) => `${message.guild.emojiGöster(emojiler.AsagiList)} **${index + 1}.** ${message.guild.roles.cache.get(x.Role) ? message.guild.roles.cache.get(x.Role) : "@Rol Bulunamadı"} <t:${Number(String(x.Date).substring(0, 10))}:R> [**${x.Process}**] (<@${x.Author}>)`).join("\n")}\n\n-# ${ayarlar.serverName ? ayarlar.serverName : message.guild.name} — ${currentPage} / ${pages.length}`;
            const logUpdateAvatarURL = uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png";

            const logContainerUpdate = new ContainerBuilder()
              .addSectionComponents(
                new SectionBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(logContentUpdate)
                  )
                  .setThumbnailAccessory(
                    new ThumbnailBuilder({
                      media: {
                        url: logUpdateAvatarURL
                      }
                    })
                  )
              )
            if (row && row !== null && row !== undefined) {
              logContainerUpdate.addActionRowComponents(row);
            }
            await curPage.edit({
              components: [logContainerUpdate],
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            }).catch(err => { });
            collector.resetTimer();
          });
          collector.on("end", () => {
            if (curPage) {
              let endContent = `### ${message.guild.emojiGöster(emojiler.Stat)} Yetki Geçmişi — ${uye.user.username}\n${message.guild.emojiGöster(emojiler.AsagiList)} Toplamda **${res.StaffLogs.length || 0}** adet yükseltim geçmiş bilgisi mevcut.\n\n-# ${ayarlar.serverName ? ayarlar.serverName : message.guild.name}`;
              const endAvatarURL = uye.user.avatarURL({ size: 512 }) || uye.user.displayAvatarURL({ size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png";

              const endContainer = new ContainerBuilder()
                .addSectionComponents(
                  new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(endContent)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: endAvatarURL
                        }
                      })
                    )
                )
              curPage.edit({
                components: [endContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
              }).catch(err => { });
            }
          })
        })


      }
      if (button.customId == "puanver") {
        try {
          await button.deferUpdate();
        } catch (err) {
          console.error("Puan butonu deferUpdate hatası:", err);
        }
        msg.delete().catch(err => { })
        const puanContent = `${uye} isimli yetkiliye vermek veya almak istediğiniz yetki puanını belirtiniz.`;

        const puanEmbed = new genEmbed()
          .setDescription(puanContent);

        try {
          const mesaj = await message.channel.send({
            embeds: [puanEmbed]
          });
          let collector = mesaj.channel.createMessageCollector({ filter: (i) => i.author.id === message.member.id, time: 60000, max: 1 })
          collector.on('end', async (collected) => {
            mesaj.delete().catch(err => { })
          })
          collector.on('collect', async (m) => {
            let puan = parseInt(m.content)
            if (isNaN(puan)) {
              mesaj.delete().catch(err => { });
              m.channel.send({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Puanı rakam veya da puan şeklinde belirtmediğinizden veya da puan girmediğinizden dolayı işleminiz iptal edildi.` }).then(msg => setTimeout(() => msg.delete().catch(err => { }), 5000)).catch(() => { });
              return;
            }
            try {
              await mesaj.delete();
            } catch (err) { }
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            const iptalEmojiId = iptalEmoji ? (iptalEmoji.id || iptalEmoji) : null;

            let buttonVer = null;
            let buttonAl = null;
            let buttonIptal = null;

            try {
              buttonVer = new ButtonBuilder()
                .setLabel("Ver")
                .setEmoji(message.guild.emojiGöster(emojiler.Onay)?.id || "✅")
                .setCustomId("verabimeyarrak")
                .setStyle(ButtonStyle.Success);
            } catch (err) {
              buttonVer = null;
            }

            try {
              const buttonAlDisabled = Upstaffs && Upstaffs.Point !== undefined ? (Number(Upstaffs.Point) < Number(puan) ? true : false) : true;
              buttonAl = new ButtonBuilder()
                .setLabel("Al")
                .setCustomId("alabimdenyarrağı")
                .setEmoji(message.guild.emojiGöster(emojiler.Iptal)?.id || "❌")
                .setDisabled(buttonAlDisabled)
                .setStyle(ButtonStyle.Danger);
            } catch (err) {
              buttonAl = null;
            }

            try {
              buttonIptal = new ButtonBuilder()
                .setLabel("İptal")
                .setCustomId("iptaletaq")
                .setEmoji(message.guild.emojiGöster(emojiler.Iptal)?.id || "❌")
                .setStyle(ButtonStyle.Secondary);
            } catch (err) {
              buttonIptal = null;
            }

            const puanSecimContent = `${uye} isimli yetkiliye ** ${puan} Yetki Puanı ** verilecek veya alınacak. Lütfen aşağıda ki düğmelerden seçiniz!`;

            const puanSecimEmbed = new genEmbed()
              .setDescription(puanSecimContent);

            const validButtons = [buttonVer, buttonAl, buttonIptal].filter(btn => {
              if (!btn || btn === null || btn === undefined) return false;
              if (typeof btn !== 'object') return false;
              try {
                return btn instanceof ButtonBuilder || (btn.constructor && btn.constructor.name === 'ButtonBuilder');
              } catch (e) {
                return false;
              }
            });

            if (validButtons.length > 0) {
              try {
                const Rowcuk = new ActionRowBuilder().addComponents(...validButtons.filter(btn => btn !== null && btn !== undefined));
                const yeniMesaj = await message.channel.send({
                  embeds: [puanSecimEmbed],
                  components: [Rowcuk]
                });

                const componentCollector = yeniMesaj.createMessageComponentCollector({ filter: (i) => i.user.id === message.member.id, max: 1, time: 60000 });
                componentCollector.on('collect', async (i) => {
                  if (i.customId == "verabimeyarrak") {
                    try {
                      await i.deferUpdate();
                    } catch (err) { }
                    try {
                      if (yeniMesaj && !yeniMesaj.deleted) {
                        await yeniMesaj.delete().catch(() => { });
                      }
                    } catch (err) {
                      // Mesaj zaten silinmiş olabilir, bu normal
                    }
                    try {
                      await client.Upstaffs.addPoint(uye.id, Number(puan), "Bonus");
                    } catch (err) { }
                    try {
                      const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
                      await message.react(onayEmoji ? onayEmoji.id : undefined);
                    } catch (err) { }
                    try {
                      await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üyesine ** +${puan} Puan Etkisi ** işlemi uygulandı.`, flags: MessageFlags.Ephemeral });
                    } catch (err) { }
                    const logPuanContent = `${message.member} (**${message.member.id}**) isimli yönetici ${uye} (**${uye.id}**) isimli üyeye ** +${puan} Puan Etkisi ** yetki bonusu eklendi.`;
                    const logPuanEmbed = new genEmbed()
                      .setDescription(logPuanContent);

                    sendLog({ guildID: message.guild.id, channelName: "terfi-log", content: { embeds: [logPuanEmbed] }, type: "embed" }).catch(() => { });
                  } else if (i.customId == "alabimdenyarrağı") {
                    try {
                      await i.deferUpdate();
                    } catch (err) { }
                    try {
                      if (yeniMesaj && !yeniMesaj.deleted) {
                        await yeniMesaj.delete().catch(() => { });
                      }
                    } catch (err) {
                      // Mesaj zaten silinmiş olabilir, bu normal
                    }
                    try {
                      await client.Upstaffs.addPoint(uye.id, Number(-puan), "Bonus");
                    } catch (err) { }
                    try {
                      const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
                      await message.react(onayEmoji ? onayEmoji.id : undefined);
                    } catch (err) { }
                    try {
                      await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli üyesine ** -${puan} Puan Etkisi ** işlemi uygulandı.`, flags: MessageFlags.Ephemeral });
                    } catch (err) { }
                    const logPuanAlContent = `${message.member} (**${message.member.id}**) isimli yönetici ${uye} (**${uye.id}**) isimli üyeye ** -${puan} Puan Etkisi ** yetki bonusu kaldırıldı.`;
                    const logPuanAlEmbed = new genEmbed()
                      .setDescription(logPuanAlContent);

                    sendLog({ guildID: message.guild.id, channelName: "terfi-log", content: { embeds: [logPuanAlEmbed] }, type: "embed" }).catch(() => { });
                  } else if (i.customId == "iptaletaq") {
                    try {
                      await i.deferUpdate();
                    } catch (err) { }
                    try {
                      if (yeniMesaj && !yeniMesaj.deleted) {
                        await yeniMesaj.delete().catch(() => { });
                      }
                    } catch (err) { }
                    try {
                      await i.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla puan verme/alma işlemini iptal ettiniz.`, flags: MessageFlags.Ephemeral });
                    } catch (err) { }
                    try {
                      const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
                      await message.react(iptalEmoji ? iptalEmoji.id : undefined);
                    } catch (err) { }
                  }
                });
                componentCollector.on('end', async () => {
                  try {
                    if (yeniMesaj && !yeniMesaj.deleted) {
                      await yeniMesaj.delete().catch(() => { });
                    }
                  } catch (err) { }
                });
              } catch (err) {
                m.channel.send({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu. Lütfen tekrar deneyin.` }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000)).catch(() => { });
              }
            } else {
              return m.channel.send({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Butonlar oluşturulamadı.` }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000)).catch(() => { });
            }
          })
        } catch (err) {
          button.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Mesaj gönderilirken bir hata oluştu. Lütfen tekrar deneyin.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
      }
      if (button.customId === "dsr") {
        let yetkiBilgisi = staffsHavuz[staffsHavuz.indexOf(staffsHavuz.find(x => uye.roles.cache.has(x.rol)))]
        let rolBul = staffsHavuz[staffsHavuz.indexOf(yetkiBilgisi) - 1];
        if (!rolBul) {
          return button.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üye en alt yetkide daha fazla düşüremezsin.`, flags: MessageFlags.Ephemeral })
        }
        try {
          await button.deferUpdate().catch(err => { });
        } catch (err) { }
        if (Upstaffs && !Upstaffs.StaffGiveAdmin) await Users.updateOne({ _id: uye.id }, { $set: { "StaffGiveAdmin": message.member.id } }, { upsert: true })
        // Herkes normal yetkili olarak işaretlenir (puanla yükselme için)
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Yönetim": false } }, { upsert: true })
        await Users.updateOne({ _id: uye.id }, {
          $push: {
            "StaffLogs": {
              Date: Date.now(),
              Process: "DÜŞÜRÜLME",
              Role: rolBul.rol,
              Author: message.member.id
            }
          }
        }, { upsert: true })
        YetkiLog.create({ guildID: message.guild.id, target: uye.id, role: rolBul.rol, process: "DÜŞÜRÜLME", author: message.member.id, date: Date.now() }).catch(() => { })
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Rolde": Date.now() } }, { upsert: true })
        const staffRolePool = new Set();
        staffsHavuz.forEach((s) => {
          if (s?.rol) staffRolePool.add(s.rol);
          if (Array.isArray(s?.exrol)) s.exrol.forEach((rid) => rid && staffRolePool.add(rid));
        });

        const newRoles = [];
        uye.roles.cache.forEach((role) => {
          if (!staffRolePool.has(role.id)) newRoles.push(role.id);
        });

        if (rolBul && rolBul.rol) {
          newRoles.push(rolBul.rol);
          if (Array.isArray(rolBul.exrol) && rolBul.exrol.length >= 1) newRoles.push(...rolBul.exrol);
        }

        await uye.roles.set([...new Set(newRoles)]).catch(() => { })
        await Upstaff.updateOne({ _id: uye.id }, {
          $set: {
            "Mission": {
              Tagged: 0,
              Register: 0,
              Invite: 0,
              Staff: 0,
              Sorumluluk: 0,
              CompletedSorumluluk: false,
              completedMission: 0,
              CompletedStaff: false,
              CompletedInvite: false,
              CompletedAllVoice: false,
              CompletedPublicVoice: false,
              CompletedTagged: false,
              CompletedRegister: false,
            }
          }
        }, { upsert: true });
        let logKanalı = message.guild.kanalBul("terfi-log")
        if (logKanalı) {
          try {
            const logDusurContent = `${message.member} yöneticisi, ${uye} isimli üyeyi ${message.guild.roles.cache.get(rolBul.rol)} isimli rolüne düşürdü.\n\n*bu işlem veritabanında kayıtlı kalır.*`;

            const logDusurEmbed = new genEmbed()
              .setDescription(logDusurContent);

            sendLog({ guildID: message.guild.id, channelName: "terfi-log", content: { embeds: [logDusurEmbed] }, type: "embed" }).catch(() => { });
          } catch (err) {
            console.error("Düşürme logu oluşturma hatası:", err);
          }
        }
        await Stats.updateOne({ guildID: message.guild.id, userID: uye.id }, { $set: { "taskVoiceStats": new Map(), "upstaffVoiceStats": new Map(), "upstaffChatStats": new Map(), "upstaffStreamingStats": 0 } }, { upsert: true })
        const dusurDavetBilgisi = await Invites.findOne({ userID: uye.id });
        const dusurInviteBase = dusurDavetBilgisi ? (dusurDavetBilgisi.total || 0) : 0;
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Point": 0, "staffNo": Number(rolBul.No) + Number(1), "staffExNo": rolBul.No, "Yetkili": 0, "Görev": 0, "Invite": 0, "Tag": 0, "Register": 0, "Ses": new Map(), "Mesaj": 0, "Bonus": 0, "Toplantı": 0, "Etkinlik": 0, "InviteBase": dusurInviteBase } }, { upsert: true });
        button.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli yetkili, **${message.guild.roles.cache.get(rolBul.rol).name}** rolüne düşürüldü.`, flags: MessageFlags.Ephemeral }).catch(err => { });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { });
        msg.delete().catch(err => { })
      }

      if (button.customId === "ykslt") {
        let yetkiBilgisi = staffsHavuz[staffsHavuz.indexOf(staffsHavuz.find(x => uye.roles.cache.has(x.rol)))]
        if (!yetkiBilgisi) {
          return button.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} için mevcut yetki seviyesi bulunamadı.`, flags: MessageFlags.Ephemeral })
        }
        let rolBul = staffsHavuz[staffsHavuz.indexOf(yetkiBilgisi) + 1];
        if (!rolBul) {
          return button.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üye son yetkiye ulaştığı için yükseltme işlemi yapılamaz.`, flags: MessageFlags.Ephemeral })
        }
        const _freshExec = message.guild.members.cache.get(message.member.id) || message.member;
        if (rolBul.No > ayarlar.yükseltimSınırı && !(Array.isArray(roller.kurucuRolleri) && roller.kurucuRolleri.some(oku => _freshExec.roles.cache.has(oku))) && !_freshExec.permissions.has(PermissionFlagsBits.Administrator) && !(Array.isArray(roller.yükselticiRoller) && roller.yükselticiRoller.some(x => _freshExec.roles.cache.has(x))) && (Array.isArray(roller.limitliYükselticiRolleri) && roller.limitliYükselticiRolleri.some(x => _freshExec.roles.cache.has(x)))) {
          return button.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye}, isimli üyeyi en fazla şuan ki yetkiye kadar yükseltebilirsin.`, flags: MessageFlags.Ephemeral })
        }
        try {
          await button.deferUpdate().catch(err => { });
        } catch (err) { }
        if (Upstaffs && !Upstaffs.StaffGiveAdmin) await Users.updateOne({ _id: uye.id }, { $set: { "StaffGiveAdmin": message.member.id } }, { upsert: true })
        // Herkes normal yetkili olarak işaretlenir (puanla yükselme için)
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Yönetim": false } }, { upsert: true })
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Rolde": Date.now() } }, { upsert: true })
        await Users.updateOne({ _id: uye.id }, {
          $push: {
            "StaffLogs": {
              Date: Date.now(),
              Process: "YÜKSELTİLME",
              Role: rolBul.rol,
              Author: message.member.id
            }
          }
        }, { upsert: true })
        YetkiLog.create({ guildID: message.guild.id, target: uye.id, role: rolBul.rol, process: "YÜKSELTİLME", author: message.member.id, date: Date.now() }).catch(() => { })
        const staffRolePool = new Set();
        staffsHavuz.forEach((s) => {
          if (s?.rol) staffRolePool.add(s.rol);
          if (Array.isArray(s?.exrol)) s.exrol.forEach((rid) => rid && staffRolePool.add(rid));
        });

        const newRoles = [];
        uye.roles.cache.forEach((role) => {
          if (!staffRolePool.has(role.id)) newRoles.push(role.id);
        });

        if (rolBul && rolBul.rol) {
          newRoles.push(rolBul.rol);
          if (Array.isArray(rolBul.exrol) && rolBul.exrol.length >= 1) newRoles.push(...rolBul.exrol);
        }

        await uye.roles.set([...new Set(newRoles)]).catch(() => { })
        await Upstaff.updateOne({ _id: uye.id }, {
          $set: {
            "Mission": {
              Tagged: 0,
              Register: 0,
              Invite: 0,
              Staff: 0,
              completedMission: 0,
              CompletedStaff: false,
              CompletedInvite: false,
              Sorumluluk: 0,
              CompletedSorumluluk: false,
              CompletedAllVoice: false,
              CompletedPublicVoice: false,
              CompletedTagged: false,
              CompletedRegister: false,
            }
          }
        }, { upsert: true });
        const logYukseltContent = `${message.member} yöneticisi, ${uye} isimli üyeyi ${message.guild.roles.cache.get(rolBul.rol)} isimli rolüne yükseltti.\n\n*bu işlem veritabanında kayıtlı kalır.*`;

        const logYukseltEmbed = new genEmbed()
          .setDescription(logYukseltContent);

        sendLog({ guildID: message.guild.id, channelName: "terfi-log", content: { embeds: [logYukseltEmbed] }, type: "embed" }).catch(() => { });
        await Stats.updateOne({ guildID: message.guild.id, userID: uye.id }, { $set: { "taskVoiceStats": new Map(), "upstaffVoiceStats": new Map(), "upstaffChatStats": new Map(), "upstaffStreamingStats": 0 } }, { upsert: true })
        const yukseltDavetBilgisi = await Invites.findOne({ userID: uye.id });
        const yukseltInviteBase = yukseltDavetBilgisi ? (yukseltDavetBilgisi.total || 0) : 0;
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Point": 0, "staffNo": Number(rolBul.No) + Number(1), "staffExNo": rolBul.No, "Yetkili": 0, "Görev": 0, "Invite": 0, "Tag": 0, "Register": 0, "Ses": new Map(), "Mesaj": 0, "Bonus": 0, "Toplantı": 0, "Etkinlik": 0, "Responsibilitys": {}, "InviteBase": yukseltInviteBase } }, { upsert: true });
        await sifirlaRozetIlerleme(uye.id).catch(() => { });
        button.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli yetkili, **${message.guild.roles.cache.get(rolBul.rol).name}** rolüne yükseltildi.`, flags: MessageFlags.Ephemeral }).catch(err => { });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { });
        msg.delete().catch(err => { })
      }


      const tumSecMenuIdleri = ['seç', 'seç_kurucu', 'seç_üstyonetim', 'seç_yonetim', 'seç_altyonetim', 'seç_diger'];
      if (tumSecMenuIdleri.includes(button.customId)) {
        try {
          await button.deferUpdate().catch(err => { });
        } catch (err) { }
        let rolId = button.values[0] || roller.başlangıçYetki
        let rolBul = staffsHavuz.find(x => x.rol === rolId)

        if (Upstaffs && rolBul) {
          await Users.updateOne({ _id: uye.id }, {
            $push: {
              "StaffLogs": {
                Date: Date.now(),
                Process: "GÜNCELLEME",
                Role: rolBul.rol,
                Author: message.member.id
              }
            }
          }, { upsert: true })
          YetkiLog.create({ guildID: message.guild.id, target: uye.id, role: rolBul.rol, process: "GÜNCELLEME", author: message.member.id, date: Date.now() }).catch(() => { })
          message.member.Leaders("yetki", _statSystem.points.staff, { type: "STAFF", user: uye.id })
        } else if (!Upstaffs && rolBul) {
          // İsim güncelleme - guildtag açıksa primary guild kontrolü yap
          if (ayarlar.guildtag && ayarlar.Tagsızsistem) {
            try {
              const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
              const primaryGuildData = memberData?.user?.primary_guild || {};
              const primaryGuildId = primaryGuildData.identity_guild_id || null;
              const identityEnabled = primaryGuildData.identity_enabled ?? null;
              const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);

              if (hasPrimaryGuild) {
                // Primary guild varsa tag simgesi koy (tag simgesi ayarlanmışsa)
                if (ayarlar.tag) {
                  let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                  uye.setNickname(`${ayarlar.tag} ${currentName}`.trim()).catch(err => { });
                }
              } else {
                // Primary guild yoksa
                if (ayarlar.tag) {
                  // Tag simgesi varsa temizle
                  let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                  uye.setNickname(currentName.trim()).catch(err => { });
                } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                  // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
                  let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
                  uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
                }
              }
            } catch (err) {
              // Hata durumunda mevcut mantık
              if (ayarlar.tag && ayarlar.type) {
                let currentName = uye.displayName;
                if (!currentName.startsWith(ayarlar.tag)) {
                  uye.setNickname(ayarlar.tag + currentName.replace(ayarlar.tagsiz, '')).catch(err => { })
                }
              } else if (ayarlar.tag && ayarlar.Tagsızsistem) {
                let currentName = uye.displayName;
                if (!currentName.startsWith(ayarlar.tagsiz)) {
                  uye.setNickname(ayarlar.tagsiz + currentName.replace(ayarlar.tag, '')).catch(err => { })
                }
              } else if (!ayarlar.tag && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
                let currentName = uye.displayName;
                if (!currentName.startsWith(ayarlar.tagsiz)) {
                  uye.setNickname(ayarlar.tagsiz + currentName).catch(err => { })
                }
              }
            }
          } else {
            // Guildtag kapalıysa mevcut mantık
            if (ayarlar.tag && ayarlar.type) {
              // Type açık: Tag koy
              let currentName = uye.displayName;
              if (!currentName.startsWith(ayarlar.tag)) {
                uye.setNickname(ayarlar.tag + currentName.replace(ayarlar.tagsiz, '')).catch(err => { })
              }
            } else if (ayarlar.tag && ayarlar.Tagsızsistem) {
              // Type kapalı + Tagsizsistem açık: Tagsiz koy
              let currentName = uye.displayName;
              if (!currentName.startsWith(ayarlar.tagsiz)) {
                uye.setNickname(ayarlar.tagsiz + currentName.replace(ayarlar.tag, '')).catch(err => { })
              }
            } else if (!ayarlar.tag && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
              // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
              let currentName = uye.displayName;
              if (!currentName.startsWith(ayarlar.tagsiz)) {
                uye.setNickname(ayarlar.tagsiz + currentName).catch(err => { })
              }
            }
          }
          await Users.updateOne({ _id: uye.id }, {
            $push: {
              "StaffLogs": {
                Date: Date.now(),
                Process: "BAŞLATILMA",
                Role: rolBul ? rolBul.rol : roller.başlangıçYetki,
                Author: message.member.id
              }
            }
          }, { upsert: true })
          YetkiLog.create({ guildID: message.guild.id, target: uye.id, role: rolBul ? rolBul.rol : roller.başlangıçYetki, process: "BAŞLATILMA", author: message.member.id, date: Date.now() }).catch(() => { })
          message.member.Leaders("yetki", _statSystem.points.staff, { type: "STAFF", user: uye.id })
        }
        if (!Upstaffs) {
          client.Upstaffs.addPoint(message.member.id, _statSystem.points.staff, "Yetkili")
          rozetTrack(message.member.id, message.guild, 'yetkili', 1).catch(() => { });
          await Upstaff.updateOne({ _id: uye.id }, { $set: { "Baslama": Date.now() } }, { upsert: true })
          await Users.updateOne({ _id: uye.id }, { $set: { "Staff": true, "StaffGiveAdmin": message.member.id } }, { upsert: true });
          await Users.updateOne({ _id: message.member.id }, { $push: { "Staffs": { id: uye.id, Date: Date.now() } } }, { upsert: true });
        }
        if (Upstaffs && !Upstaffs.StaffGiveAdmin) await Users.updateOne({ _id: uye.id }, { $set: { "StaffGiveAdmin": message.member.id } }, { upsert: true })
        await Users.updateOne({ _id: uye.id }, { $set: { "Staff": true } }, { upsert: true })
        // Herkes normal yetkili olarak işaretlenir (puanla yükselme için)
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Yönetim": false } }, { upsert: true })
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Rolde": Date.now() } }, { upsert: true })
        let newRoles = []
        let checkRoles = []
        staffsHavuz.map(x => {
          if (x.rol) checkRoles.push(x.rol)
          if (x.exrol) x.exrol.map(ex => checkRoles.push(ex))
        })
        uye.roles.cache.filter(x => !checkRoles.includes(x.id)).map(x => newRoles.push(x.id))
        if (rolBul && rolBul.rol) {
          newRoles.push(rolBul.rol)
          if (rolBul.exrol && rolBul.exrol.length >= 1) newRoles.push(...rolBul.exrol)
        }

        if (rolBul && !uye.roles.cache.has(rolBul.rol)) {
          await uye.roles.add(rolBul.rol)
          if (rolBul.exrol) setTimeout(async () => {
            await uye.roles.add(rolBul.exrol)
          }, 3000);
        }

        uye.roles.set(newRoles)
        await Upstaff.updateOne({ _id: uye.id }, {
          $set: {
            "Mission": {
              Tagged: 0,
              Register: 0,
              Invite: 0,
              Staff: 0,
              Sorumluluk: 0,
              CompletedSorumluluk: false,
              completedMission: 0,
              CompletedStaff: false,
              CompletedInvite: false,
              CompletedAllVoice: false,
              CompletedPublicVoice: false,
              CompletedTagged: false,
              CompletedRegister: false,
            }
          }
        }, { upsert: true });
        const logEkleContent = `${message.member} yöneticisi, ${uye} isimli üyeyi ${message.guild.roles.cache.get(rolBul.rol)} isimli rolüne ekledi.\n\n*bu işlem veritabanında kayıtlı kalır.*`;

        const logEkleEmbed = new genEmbed()
          .setDescription(logEkleContent);

        sendLog({ guildID: message.guild.id, channelName: "terfi-log", content: { embeds: [logEkleEmbed] }, type: "embed" }).catch(() => { });
        await Stats.updateOne({ guildID: message.guild.id, userID: uye.id }, { $set: { "taskVoiceStats": new Map(), "upstaffVoiceStats": new Map(), "upstaffChatStats": new Map(), "upstaffStreamingStats": 0 } }, { upsert: true })
        const ekleDavetBilgisi = await Invites.findOne({ userID: uye.id });
        const ekleInviteBase = ekleDavetBilgisi ? (ekleDavetBilgisi.total || 0) : 0;
        await Upstaff.updateOne({ _id: uye.id }, { $set: { "Point": 0, "staffNo": Number(rolBul.No) + Number(1), "staffExNo": rolBul.No, "Yetkili": 0, "Görev": 0, "Invite": 0, "Tag": 0, "Register": 0, "Ses": new Map(), "Mesaj": 0, "Bonus": 0, "Toplantı": 0, "Etkinlik": 0, "Responsibilitys": {}, "InviteBase": ekleInviteBase } }, { upsert: true });

        // yetki-ver-log gönderimi
        const processType = !Upstaffs ? "başlatıldı" : "güncellendi";
        const yetkiBaslatContent = `${uye} isimli üye **${moment(Date.now()).format("DD.MM.YYYY HH:mm:ss")}** tarihinde ${message.author} tarafından ${message.guild.roles.cache.get(rolBul.rol)} rolüne yetkili olarak ${processType}.`;

        const yetkiBaslatEmbed = new genEmbed()
          .setDescription(yetkiBaslatContent);

        sendLog({ guildID: message.guild.id, channelName: "yetki-ver-log", content: { embeds: [yetkiBaslatEmbed] }, type: "embed" }).catch(() => { });

        button.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} isimli yetkili, **${message.guild.roles.cache.get(rolBul.rol).name}** rolüne eklendi.`, flags: MessageFlags.Ephemeral }).catch(err => { });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { });
        msg.delete().catch(err => { })

        // ----- EK: ORYANTASYON LOG & BUTON İŞLEVİ EKLEMESİ -----
        let oryLog = message.guild.kanalBul("oryantasyon-log");
        if (oryLog) {
          const oryantasyonRoleIds = Array.isArray(ayarlar.oryantasyonSorumlusu)
            ? ayarlar.oryantasyonSorumlusu
            : ayarlar.oryantasyonSorumlusu ? [ayarlar.oryantasyonSorumlusu] : [];
          const orySorumlusuRoles = oryantasyonRoleIds.map(id => message.guild.roles.cache.get(id)).filter(Boolean);
          let roleMention = orySorumlusuRoles.length ? orySorumlusuRoles.map(r => `${r}`).join(" ") : '**Oryantasyon Sorumlusu rolü bulunamadı**';
          const oryContent = `## Oryantasyon Bekliyor\n\n${uye} isimli üyeye ${message.guild.roles.cache.get(rolBul.rol)} rolü atandı. Oryantasyon bekliyor.\n\n**Oryantasyon Sorumlusu:** ${roleMention}`;

          const oryStartButton = new ButtonBuilder()
            .setCustomId('oryantasyon_baslat')
            .setLabel('Oryantasyon Başlat')
            .setEmoji("uye")
            .setStyle(ButtonStyle.Success);

          const oryCompleteButton = new ButtonBuilder()
            .setCustomId('oryantasyon_tamamla')
            .setLabel('Oryantasyonu Bitir')
            .setEmoji("wortexonay")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true);

          const oryRow = new ActionRowBuilder().addComponents([oryStartButton, oryCompleteButton]);

          const oryEmbed = new genEmbed()
            .setDescription(oryContent);

          let oryMsg = await oryLog.send({
            content: roleMention,
            embeds: [oryEmbed],
            components: [oryRow]
          });

          const oryFilter = i => [
            'oryantasyon_baslat',
            'oryantasyon_tamamla',
            'oryantasyon_puan_1',
            'oryantasyon_puan_2',
            'oryantasyon_puan_3',
            'oryantasyon_puan_4',
            'oryantasyon_puan_5'
          ].includes(i.customId);

          let currentOrientation = Upstaffs && Upstaffs.Orientation ? Upstaffs.Orientation : null;
          let oryCollector = oryMsg.createMessageComponentCollector({ filter: oryFilter, time: 86400000 });
          oryCollector.on('collect', async i => {
            const targetMember = uye;
            const oryantasyonRoleIds = Array.isArray(ayarlar.oryantasyonSorumlusu)
              ? ayarlar.oryantasyonSorumlusu
              : ayarlar.oryantasyonSorumlusu ? [ayarlar.oryantasyonSorumlusu] : [];
            const isAuthorized = oryantasyonRoleIds.some(id => i.member.roles.cache.has(id)) || i.member.permissions.has(PermissionFlagsBits.Administrator);
            if (!isAuthorized) {
              return i.reply({ content: 'Bu işlemi sadece Oryantasyon Sorumlusu veya yönetici gerçekleştirebilir.', flags: MessageFlags.Ephemeral });
            }

            if (i.customId === 'oryantasyon_baslat') {
              if (!targetMember.voice || !targetMember.voice.channelId) {
                return i.reply({ content: 'Lütfen önce hedef üyenin ses kanalına girdiğinden emin olun.', flags: MessageFlags.Ephemeral });
              }
              const existingResponsibleOrientation = await Upstaff.findOne({
                'Orientation.status': 'started',
                $or: [
                  { 'Orientation.startedBy': i.user.id },
                  { 'Orientation.responsible': i.user.id }
                ]
              }).lean().catch(() => null);
              if (existingResponsibleOrientation && existingResponsibleOrientation._id !== uye.id) {
                return i.reply({ content: 'Zaten başka bir devam eden oryantasyon göreviniz var.', flags: MessageFlags.Ephemeral });
              }
              if (currentOrientation && currentOrientation.status === 'completed') {
                return i.reply({ content: 'Bu üyenin oryantasyonu zaten tamamlandı ve tekrar başlatılamaz.', flags: MessageFlags.Ephemeral });
              }
              const existingOrientation = currentOrientation && currentOrientation.status === 'started';
              if (existingOrientation) {
                return i.reply({ content: 'Bu üyeye ait bir oryantasyon zaten başlatılmış durumda.', flags: MessageFlags.Ephemeral });
              }

              const startedAt = Date.now();
              await Upstaff.updateOne({ _id: uye.id }, {
                $set: {
                  Orientation: {
                    status: 'started',
                    startedAt,
                    startedBy: i.user.id,
                    completedBy: null,
                    responsible: i.user.id,
                    voiceChannelId: targetMember.voice.channelId,
                    voiceChannelName: targetMember.voice.channel ? targetMember.voice.channel.name : null,
                    role: rolBul.rol
                  }
                }
              }, { upsert: true });
              await Users.updateOne({ _id: uye.id }, {
                $push: {
                  StaffLogs: {
                    Date: startedAt,
                    Process: 'ORYANTASYON BAŞLATILDI',
                    Role: rolBul.rol,
                    Author: i.user.id,
                    VoiceChannel: targetMember.voice.channelId
                  }
                }
              }, { upsert: true });

              currentOrientation = {
                status: 'started',
                startedAt,
                startedBy: i.user.id,
                completedBy: null,
                responsible: i.user.id,
                voiceChannelId: targetMember.voice.channelId,
                voiceChannelName: targetMember.voice.channel ? targetMember.voice.channel.name : null,
                role: rolBul.rol
              };

              const startedEmbed = new genEmbed()
                .setDescription(`## Oryantasyon Başlatıldı\n\n${uye} için oryantasyon ${i.user} tarafından **${targetMember.voice.channel ? targetMember.voice.channel.name : 'ses kanalı'}** kanalında başlatıldı.`);

              const updatedStartButton = new ButtonBuilder()
                .setCustomId('oryantasyon_baslat')
                .setLabel('Oryantasyon Başlat')
                .setStyle(ButtonStyle.Success)
                .setDisabled(true);

              const updatedCompleteButton = new ButtonBuilder()
                .setCustomId('oryantasyon_tamamla')
                .setLabel('Oryantasyonu Bitir')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(false);

              const updatedRow = new ActionRowBuilder().addComponents([updatedStartButton, updatedCompleteButton]);

              await i.update({ embeds: [startedEmbed], components: [updatedRow] });

              const oryKanal = await oryTicketOlustur(i.guild, targetMember, null, client).catch(() => null);
              if (oryKanal) {
                await oryKanal.send({ content: `${i.user} oryantasyon başlattı. ${targetMember}` }).catch(() => { });
              }
              return;
            }

            if (i.customId === 'oryantasyon_tamamla') {
              const latestUpstaff = await Upstaff.findOne({ _id: uye.id }).lean().catch(() => null);
              const orientation = currentOrientation || (latestUpstaff && latestUpstaff.Orientation ? latestUpstaff.Orientation : null);
              if (!orientation || orientation.status !== 'started') {
                return i.reply({ content: 'Oryantasyon başlatılmadan bu işlemi tamamlayamazsınız.', flags: MessageFlags.Ephemeral });
              }

              const scoreButtons = [1, 2, 3, 4, 5].map(score => new ButtonBuilder()
                .setCustomId(`oryantasyon_puan_${score}`)
                .setLabel(String(score))
                .setStyle(ButtonStyle.Primary));

              const scoreRow = new ActionRowBuilder().addComponents(scoreButtons);
              const scoreEmbed = new genEmbed()
                .setDescription(`## Oryantasyon Tamamlama\n\n${uye} için oryantasyon tamamlanıyor. Lütfen bilgi seviyesini 1-5 arasında seçin.\n1: Zayıf — 5: Çok iyi`);

              await i.update({ embeds: [scoreEmbed], components: [scoreRow] });
              return;
            }

            if (i.customId.startsWith('oryantasyon_puan_')) {
              const score = Number(i.customId.split('_').pop());
              if (!score || score < 1 || score > 5) {
                return i.reply({ content: 'Geçerli bir puan seçmelisiniz (1-5).', flags: MessageFlags.Ephemeral });
              }

              const latestUpstaff = await Upstaff.findOne({ _id: uye.id }).lean().catch(() => null);
              const orientation = currentOrientation || (latestUpstaff && latestUpstaff.Orientation ? latestUpstaff.Orientation : null);
              if (!orientation || orientation.status !== 'started') {
                return i.reply({ content: 'Önce oryantasyonu başlatmalısınız.', flags: MessageFlags.Ephemeral });
              }

              const finishedAt = Date.now();
              const duration = orientation.startedAt ? finishedAt - orientation.startedAt : 0;
              await Upstaff.updateOne({ _id: uye.id }, {
                $set: {
                  'Orientation.status': 'completed',
                  'Orientation.finishedAt': finishedAt,
                  'Orientation.duration': duration,
                  'Orientation.score': score,
                  'Orientation.completedBy': i.user.id
                }
              }, { upsert: true });

              await Users.updateOne({ _id: uye.id }, {
                $push: {
                  StaffLogs: {
                    Date: finishedAt,
                    Process: 'ORYANTASYON TAMAMLANDI',
                    Role: rolBul.rol,
                    Author: i.user.id,
                    Score: score,
                    Duration: client.sureCevir(duration),
                    VoiceChannel: orientation.voiceChannelId
                  }
                }
              }, { upsert: true });

              const finalEmbed = new genEmbed()
                .setDescription(`## Oryantasyon Tamamlandı\n\n**Yetkili:** ${uye}\n**Sorumlu:** ${i.user}\n**Rol:** ${message.guild.roles.cache.get(rolBul.rol)}\n**Başlangıç:** <t:${Math.floor(orientation.startedAt / 1000)}:F>\n**Bitiş:** <t:${Math.floor(finishedAt / 1000)}:F>\n**Süre:** ${client.sureCevir(duration)}\n**Puan:** ${score} / 5\n**Ses Kanalı:** ${message.guild.channels.cache.has(orientation.voiceChannelId) ? `<#${orientation.voiceChannelId}>` : orientation.voiceChannelName || 'bilinmiyor'}`);

              const completedStartButton = new ButtonBuilder()
                .setCustomId('oryantasyon_baslat')
                .setLabel('Oryantasyon Başlat')
                .setStyle(ButtonStyle.Success)
                .setDisabled(true);

              const completedFinishButton = new ButtonBuilder()
                .setCustomId('oryantasyon_tamamla')
                .setLabel('Oryantasyonu Bitir')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true);

              const completedRow = new ActionRowBuilder().addComponents([completedStartButton, completedFinishButton]);

              await i.update({ embeds: [finalEmbed], components: [completedRow] });

              try {
                await oryLog.send({ embeds: [finalEmbed] });
              } catch (err) {
                console.error('Oryantasyon loguna yazılırken hata:', err);
              }
            }
          });
        }
        // ----- EK BİTİŞ -----

      }

      if (button.customId === "buttoniptal") {
        try {
          await button.deferUpdate().catch(err => { });
        } catch (err) { }
        msg.delete().catch(err => { })
      }
    });

    collector.on("end", async () => {
      msg.delete().catch(x => { })
    });
  }
};

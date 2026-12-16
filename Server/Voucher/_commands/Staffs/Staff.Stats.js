const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, ChannelType, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const InviteData = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const Tasks = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Tasks');
const Seens = require('../../../../Global/Databases/Schemas/Guild.Users.Seens');
const moment = require('moment');
const Sorumluluk = require('../../../../Global/Databases/Schemas/Plugins/Guild.Responsibility');
const { genEmbed } = require("../../../../Global/Init/Embed");
require('moment-duration-format');
require('moment-timezone');
module.exports = {
  Isim: "terfi",
  Komut: ["yetkim", "ystat", "yetkilistat", "görev", "görevim", "tasks", "task", "rozetim", "rozetlerim", "puanım", "puanlarım", "puanım", "puanlarım"],
  Kullanim: "yetkim <@berq/ID>",
  Aciklama: "Belirlenen üye veya kullanan üye eğer ki yetkiliyse onun yetki atlama bilgilerini gösterir.",
  Kategori: "stat",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    client.saatDakikaCevir = (date) => { return moment.duration(date).format('H [saat,] m [dakika]'); };
    client.berqSaatYap = (date) => { return moment.duration(date).format('H'); };
  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    if (!_statSystem.system) return;
    let kullArray = message.content.split(" ");
    let kullaniciId = kullArray.slice(1);
    let uye = message.mentions.members.first() || message.guild.members.cache.get(kullaniciId[0]) || message.guild.members.cache.find(x => x.user.username.toLowerCase() === kullaniciId.slice(0).join(" ") || x.user.username === kullaniciId[0]) || message.member;

    if (uye && (ayarlar && ayarlar.yetkiliYasaklıTag) && ayarlar.yetkiliYasaklıTag.filter(x => x != ayarlar.tag).some(x => uye.user.username.includes(x))) return message.reply({
      content: `Belirtilen üyenin üzerinde bir tag bulunmakta! ${cevaplar.prefix}`
    }).then(x => {
      setTimeout(() => {
        x.delete().catch(err => { })
      }, 7500);
    })
    if (!_statSystem.staffs.some(x => message.member.roles.cache.has(x.rol)) && !roller.üstYönetimRolleri.some(x => message.member.roles.cache.has(x)) && !roller.kurucuRolleri.some(x => message.member.roles.cache.has(x)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (ayarlar.oryantasyonZorunluluğu && !_statSystem.staffs.some(x => message.member.roles.cache.has(x.rol)) && !roller.kurucuRolleri.some(x => message.member.roles.cache.has(x)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      const executorUpstaff = await Upstaffs.findOne({ _id: message.member.id }).lean().catch(() => null);
      const orientationStartTimestamp = Number(ayarlar.oryantasyonZorunluBaslamaTarihi || 0);
      const memberStaffStart = executorUpstaff ? Number(executorUpstaff.Rolde || executorUpstaff.Baslama || 0) : 0;
      const isOldStaff = orientationStartTimestamp && memberStaffStart > 0 && memberStaffStart < orientationStartTimestamp;
      if (!isOldStaff && (!executorUpstaff || !executorUpstaff.Orientation || executorUpstaff.Orientation.status !== 'completed')) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oryantasyon tamamlanmadan yetkili komutlarını kullanamazsın.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      }
    }
    if (message.member.roles.cache.has(_statSystem.endstaff) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.channel.send(`${cevaplar.prefix} **Zaten son alt yetkidesin, bütün emeklerin için teşşekür ederiz.**`);
    const puanBilgisi = await Upstaffs.findOne({ _id: uye.id })
    const davetbilgisi = await InviteData.findOne({ userID: uye.id }) || { regular: 0, bonus: 0, fake: 0, total: 0 };
    const eskiRolcük = _statSystem.staffs[_statSystem.staffs.indexOf(_statSystem.staffs.find(x => uye.roles.cache.has(x.rol)))] || _statSystem.staffs[_statSystem.staffs.length - 1];
    const görevBilgisi = await Tasks.findOne({ Users: uye.id }) || await Tasks.findOne({ roleID: eskiRolcük ? eskiRolcük.rol : uye.roles.hoist.id })
    const getEmoji = (emojiName) => {
      const emoji = message.guild.emojiGöster(emojiName);
      return emoji ? emoji.id : null;
    };
    // Helper fonksiyonları tanımla
    function simpleTextBar(value, maxValue, size = 8) {
      const ratio = Math.max(0, Math.min(1, value / maxValue));
      const filled = Math.round(size * ratio);
      const empty = size - filled;
      return '▰'.repeat(filled) + '▱'.repeat(empty);
    }
    function progressBar(value, maxValue, size, veri) {
      const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
      const emptyProgress = size - progress > 0 ? size - progress : 0;
      let progressStart;
      if (value <= 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlangıçBar)}`
      if (value > 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlamaBar)}`
      const progressText = `${message.guild.emojiGöster(emojiler.Terfi.doluBar)}`.repeat(progress);
      const emptyProgressText = `${message.guild.emojiGöster(emojiler.Terfi.boşBar)}`.repeat(emptyProgress)
      const bar = progressStart + progressText + emptyProgressText + `${emptyProgress == 0 ? `${message.guild.emojiGöster(emojiler.Terfi.doluBitişBar)}` : `${message.guild.emojiGöster(emojiler.Terfi.boşBitişBar)}`}`;
      return bar;
    }

    function yönetimBar(value, maxValue, size, veri) {
      if (veri < 0) value = 0
      const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
      const emptyProgress = size - progress > 0 ? size - progress : 0;
      let progressStart;
      if (value <= 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlangıçBar)}`
      if (value > 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlamaBar)}`
      const progressText = `${message.guild.emojiGöster(emojiler.Terfi.doluBar)}`.repeat(progress);
      const emptyProgressText = `${message.guild.emojiGöster(emojiler.Terfi.boşBar)}`.repeat(emptyProgress)
      const bar = progressStart + progressText + emptyProgressText + `${emptyProgress == 0 ? `${message.guild.emojiGöster(emojiler.Terfi.doluBitişBar)}` : `${message.guild.emojiGöster(emojiler.Terfi.boşBitişBar)}`}`;
      return bar;
    }

    Stats.findOne({ guildID: message.guild.id, userID: uye.id }, async (err, data) => {
      if (!puanBilgisi) return message.reply(cevaplar.data).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      const yeniRol = _statSystem.staffs[_statSystem.staffs.indexOf(_statSystem.staffs.find(x => x.No == (puanBilgisi ? puanBilgisi.staffNo : 0)))] || _statSystem.staffs[_statSystem.staffs.length - 1];
      const eskiRol = _statSystem.staffs[_statSystem.staffs.indexOf(_statSystem.staffs.find(x => x.No == (puanBilgisi ? puanBilgisi.staffExNo : 0)))] || _statSystem.staffs[_statSystem.staffs.length - 1];
      let görevBul = await Tasks.findOne({ roleID: eskiRol ? eskiRol.rol : "1231131" }) || await Tasks.findOne({ roleID: uye.roles.hoist ? uye.roles.hoist.id : "1231131" }) || await Tasks.findOne({ roleID: uye.roles.highest ? uye.roles.highest.id : "1231131" })
      const puanBelirt = _statSystem.staffs.find(x => x.No == puanBilgisi.staffNo) ? _statSystem.staffs.find(x => x.No == puanBilgisi.staffNo).Puan : eskiRol.Puan
      let cezapuanoku = await uye.cezaPuan()
      let yetkilicezanotu = await uye.yetkiliCezaPuan()
      const cezaEtkisi = cezapuanoku > 5 ? cezapuanoku / 2 : cezapuanoku;
      const yetkiliCezaEtkisi = cezapuanoku > 50 ? yetkilicezanotu / 10 / 0.5 : 0;
      const toplamCezaEtkisi = cezaEtkisi + yetkiliCezaEtkisi;
      const gercekPuan = puanBilgisi ? Math.max(0, Number(puanBilgisi.Point) - toplamCezaEtkisi) : 0;
      const progressPercentage = (gercekPuan / puanBelirt * 100).toFixed(1);
      const cappedPercentage = Number(progressPercentage) > 100 ? "100" : progressPercentage;
      const puanBari = _statSystem.staffs.some(x => uye.roles.cache.has(x.rol)) && _statSystem.staffs.length > 0 ? `${progressBar(gercekPuan, puanBelirt, 8, gercekPuan)} **%${cappedPercentage}**` : "";
      let siralamabul = await Upstaffs.find({})
      let belirt = ayarlar._staffs.sort((a, b) => {
        let a_rol = message.guild.roles.cache.get(a.rol)
        let b_rol = message.guild.roles.cache.get(b.rol)
        if (a_rol && b_rol) return b_rol.rawPosition - a_rol.rawPosition
      })

      const gercekMevcutRol = belirt.find(x => uye.roles.cache.has(x.rol)) || eskiRol;
      let bulundugurol = belirt.indexOf(belirt.find(x => x.rol === gercekMevcutRol.rol))
      // Bir sonraki rolü belirt array'inden bul (belirt yüksekten düşüğe sıralı, bir üst rol = index - 1)
      const birSonrakiRol = bulundugurol > 0 ? belirt[bulundugurol - 1] : null;
      let ToplamPuan = Number(0)
      _statSystem.staffs.filter(x => x.Puan).forEach(x => {
        ToplamPuan += Number(x.Puan)
      })
      const genelpuanBari = _statSystem.staffs.some(x => uye.roles.cache.has(x.rol)) && _statSystem.staffs.length > 0 ? `**%${Math.floor((puanBilgisi.ToplamPuan) / ToplamPuan * 100)}** ${progressBar(puanBilgisi ? puanBilgisi.ToplamPuan.toFixed(1) : 0, ToplamPuan, 6, puanBilgisi.ToplamPuan.toFixed(1))} **${puanBilgisi ? puanBilgisi.ToplamPuan.toFixed(1) : 0} / ${ToplamPuan}**` : "";
      let teyitoku = await Users.findOne({ _id: uye.id })
      let teyitbilgi;
      if (teyitoku) {
        if (teyitoku.Records) {
          let erkekteyit = teyitoku.Records.filter(v => v.Gender === "Erkek").length
          let kadınteyit = teyitoku.Records.filter(v => v.Gender === "Kadın").length
          let toplamteyit = teyitoku.Records.length
          teyitbilgi = `+${toplamteyit * _statSystem.points.record} Puan`
        } else { teyitbilgi = `0 Puan` }
      } else {
        teyitbilgi = `0 Puan`
      }
      let taglıÇek = await teyitoku ? teyitoku.Taggeds ? teyitoku.Taggeds.length || 0 : 0 : 0

      // Stat değerlerini HER ZAMAN hesapla (puanlı sistemde de gösterilsin)
      const statTabanli = ayarlar.puanliYetkiSistemi === false;
      const mevcutGereksinimler = statTabanli ? (gercekMevcutRol.Gereksinimler || null) : null;
      let statSesSaat = 0, statYayınSaat = 0, statDavet = 0, statMesaj = 0, statGün = 0;
      if (data) {
        if (data.upstaffVoiceStats) data.upstaffVoiceStats.forEach(v => statSesSaat += Number(v));
        statSesSaat = statSesSaat / 1000 / 60 / 60;
        statYayınSaat = (data.upstaffStreamingStats || 0) / 1000 / 60 / 60;
        statDavet = (davetbilgisi ? (davetbilgisi.total || 0) : 0) - (puanBilgisi.InviteBase || 0);
        if (statDavet < 0) statDavet = 0;
        if (data.upstaffChatStats) data.upstaffChatStats.forEach(v => statMesaj += Number(v));
        if (puanBilgisi && puanBilgisi.Rolde) {
          const _baslangic = new Date(puanBilgisi.Rolde); _baslangic.setHours(0, 0, 0, 0);
          const _simdi = new Date(); _simdi.setHours(0, 0, 0, 0);
          statGün = Math.floor((_simdi - _baslangic) / (1000 * 60 * 60 * 24));
        }
      }

      // İstatistik özetini oluştur (puanlı sistemde de göster)
      let istatistikOzeti = '';
      let statsArr = [];
      if (statSesSaat > 0) statsArr.push(`Ses: ${statSesSaat.toFixed(1)} saat`);
      if (statYayınSaat > 0) statsArr.push(`Yayın: ${statYayınSaat.toFixed(1)} saat`);
      if (statMesaj > 0) statsArr.push(`Mesaj: ${Math.floor(statMesaj)}`);
      if (statDavet > 0) statsArr.push(`Davet: ${statDavet}`);
      if (statsArr.length > 0) istatistikOzeti = '\n📊 ' + statsArr.join(' | ');

      let yetkidurumu;
      const _sonYetki = (belirt.length > 0 && gercekMevcutRol.rol === belirt[0].rol) || uye.roles.cache.has(_statSystem.endstaff) || roller.kurucuRolleri.some(x => uye.roles.cache.has(x)) || !birSonrakiRol;
      if (_sonYetki) {
        yetkidurumu = `Şu an son yetkidesiniz! Emekleriniz için teşekkür ederiz.`;
      } else if (statTabanli && mevcutGereksinimler && birSonrakiRol) {
        let kalanTexts = [];
        if (Number(mevcutGereksinimler.Ses) > 0 && statSesSaat < Number(mevcutGereksinimler.Ses)) kalanTexts.push(`**${(Number(mevcutGereksinimler.Ses) - statSesSaat).toFixed(1)}** saat ses`);
        if (Number(mevcutGereksinimler.Yayın) > 0 && statYayınSaat < Number(mevcutGereksinimler.Yayın)) kalanTexts.push(`**${(Number(mevcutGereksinimler.Yayın) - statYayınSaat).toFixed(1)}** saat yayın`);
        if (Number(mevcutGereksinimler.Davet) > 0 && statDavet < Number(mevcutGereksinimler.Davet)) kalanTexts.push(`**${Number(mevcutGereksinimler.Davet) - statDavet}** davet`);
        if (Number(mevcutGereksinimler.Mesaj) > 0 && statMesaj < Number(mevcutGereksinimler.Mesaj)) kalanTexts.push(`**${Number(mevcutGereksinimler.Mesaj) - statMesaj}** mesaj`);
        if (Number(mevcutGereksinimler.Gün) > 0 && statGün < Number(mevcutGereksinimler.Gün)) kalanTexts.push(`**${Number(mevcutGereksinimler.Gün) - statGün}** gün`);
        if (kalanTexts.length === 0) {
          yetkidurumu = `Şu an <@&${gercekMevcutRol.rol}> rolündesiniz. Bir sonraki <@&${birSonrakiRol.rol}> rolüne yükselmek için gereken tüm gereksinimleri karşıladınız! En kısa sürede terfi alacaksınız.`;
        } else {
          yetkidurumu = `Şu an <@&${gercekMevcutRol.rol}> rolündesiniz. <@&${birSonrakiRol.rol}> rolüne yükselmek için: ${kalanTexts.join(', ')} gerekiyor.`;
        }
      } else if (birSonrakiRol) {
        const kalanPuan = Number(puanBelirt - gercekPuan).toFixed(1);
        if (Number(kalanPuan) <= 0) {
          yetkidurumu = `Şu an <@&${gercekMevcutRol.rol}> rolündesiniz. Bir sonraki <@&${birSonrakiRol.rol}> rolüne yükselmek için gereken tüm puanları topladınız! En kısa sürede terfi alacaksınız.`;
        } else {
          yetkidurumu = `Şu an <@&${gercekMevcutRol.rol}> rolündesiniz. bir sonraki <@&${birSonrakiRol.rol}> ${birSonrakiRol.exrol ? birSonrakiRol.exrol.filter(x => !uye.roles.cache.has(x)).length >= 1 ? `(${birSonrakiRol.exrol.filter(x => !uye.roles.cache.has(x)).map(x => message.guild.roles.cache.get(x)).join(",")}) rolerine` : "rolüne" : " rolüne"} ulaşmak için **${kalanPuan}** puan kazanmanız gerekiyor.`
        }
      }
      let siralases = '';
      let siralamesaj = `${message.guild.emojiGöster(emojiler.Görev.Mesaj)} ${ayarlar.serverName} Chat Puan: **0 mesaj**`
      let siralaMusicPuan = 0
      let simdises = '';
      let simdimesaj = `${message.guild.emojiGöster(emojiler.Görev.Mesaj)} ${ayarlar.serverName} Chat Puan: **0 mesaj**`
      let simdiMusicPuan = 0
      let simdiMusicDurma = 0
      if (data) {
        if (puanBilgisi.ToplamSesListe && puanBilgisi.ToplamSesListe.size > 0) {
          puanBilgisi.ToplamSesListe.forEach((value, key) => {
            if (_statSystem.musicRooms.some(x => x === key)) siralaMusicPuan += value
            let kategori = _statSystem.voiceCategorys.find(x => x.id === key)
            if (kategori) {
              let kategoriismi = kategori.isim
              let puan = 0;
              if (puanBilgisi.ToplamSesListe) puanBilgisi.ToplamSesListe.forEach((v, k) => { if (k == key) puan = v })
              siralases += `${message.guild.emojiGöster(emojiler.voiceDeaf)} ${message.guild.channels.cache.has(key) ? kategoriismi ? kategoriismi : kategoriismi : '#Silinmiş'}: **+\`${Number(puan).toFixed(1)} Puan\`**\n`
            }
          })
          if (siralaMusicPuan && siralaMusicPuan > 0) siralases += `${message.guild.emojiGöster(emojiler.voiceDeaf)} Müzik Odalar: **+\`${Number(siralaMusicPuan).toFixed(1)} Puan\`**\n`
        }
        // ToplamSesListe yoksa veya boşsa, upstaffVoiceStats'tan genel ses sıralamasını oluştur
        if ((!siralases || siralases.trim() === '') && data.upstaffVoiceStats && data.upstaffVoiceStats.size > 0) {
          data.upstaffVoiceStats.forEach((value, key) => {
            if (_statSystem.accessPointChannels.some(x => x == key)) {
              let kategori = _statSystem.voiceCategorys.find(x => x.id === key)
              if (kategori) {
                let kategoriismi = kategori.isim
                let puan = 0;
                // ToplamSesListe'den puan bul
                if (puanBilgisi.ToplamSesListe) {
                  puanBilgisi.ToplamSesListe.forEach((v, k) => {
                    if (k == key) puan = v
                  })
                }
                // Eğer ToplamSesListe'de yoksa, Ses'ten bul
                if (puan === 0 && puanBilgisi.Ses) {
                  puanBilgisi.Ses.forEach((v, k) => {
                    if (k == key) puan = v
                  })
                }
                siralases += `${message.guild.emojiGöster(emojiler.voiceDeaf)} ${message.guild.channels.cache.has(key) ? kategoriismi ? kategoriismi : kategoriismi : '#Silinmiş'}: **+\`${Number(puan).toFixed(1)} Puan\`**\n`
              }
            }
          })
        }
        data.chatStats.forEach((value, key) => {
          if (key === _statSystem.generalChatCategory) siralamesaj = `${message.guild.emojiGöster(emojiler.Görev.Mesaj)} ${message.guild.channels.cache.has(key) ? `${ayarlar.serverName} Chat Puan` ? `${ayarlar.serverName} Chat Puan` : message.guild.channels.cache.get(key).name : '#Silinmiş'}: **+${puanBilgisi ? puanBilgisi.ToplamMesaj.toFixed(1) : 0} Puan**`
        });
        data.upstaffVoiceStats.forEach((value, key) => {
          if (_statSystem.accessPointChannels.some(x => x == key)) {
            if (_statSystem.musicRooms.some(x => x === key)) simdiMusicDurma += value


            let kategori = _statSystem.voiceCategorys.find(x => x.id === key)
            if (kategori) {
              let kategoriismi = kategori.isim
              let puan = 0;
              if (puanBilgisi.Ses) puanBilgisi.Ses.forEach((v, k) => {
                if (_statSystem.musicRooms.some(x => x === k)) simdiMusicPuan += v
                if (k == key) puan = v
              })
              if (Number(puan) > 0 || statTabanli) {
                simdises += `${message.guild.emojiGöster(emojiler.voiceDeaf)} ${message.guild.channels.cache.has(key) ? kategoriismi ? kategoriismi : kategoriismi : '#Silinmiş'}: **\`${client.saatDakikaCevir(value)}\`${!statTabanli ? ` (Puan Etkisi: +\`${Number(puan).toFixed(1)} Puan\`)` : ''}**\n`
              }
            }
          }
        })
        if (simdiMusicDurma && simdiMusicDurma > 0 && (Number(simdiMusicPuan) > 0 || statTabanli)) simdises += `${message.guild.emojiGöster(emojiler.voiceDeaf)} Müzik Odalar: **${client.saatDakikaCevir(simdiMusicDurma)}${!statTabanli ? ` (Puan Etkisi: +${Number(simdiMusicPuan).toFixed(1)})` : ''}**\n`
        data.upstaffChatStats.forEach((value, key) => {
          if (key === _statSystem.generalChatCategory) {
            const mesajPuan = puanBilgisi ? puanBilgisi.Mesaj : 0;
            if (Number(mesajPuan) > 0 || statTabanli) {
              simdimesaj = `${message.guild.emojiGöster(emojiler.Görev.Mesaj)} ${message.guild.channels.cache.has(key) ? `${ayarlar.serverName} Chat Puan` ? `${ayarlar.serverName} Chat Puan` : message.guild.channels.cache.get(key).name : '#Silinmiş'}: **\`${value} mesaj\`${!statTabanli ? ` (Puan Etkisi: +\`${mesajPuan.toFixed(1)} Puan\`)` : ''}**`
            }
          }
        });
      }

      let sorumlu = await Sorumluluk.find({})
      let Datacik = await Users.findOne({ _id: uye.id })
      sorumlu = sorumlu.filter(x => uye.roles.cache.has(x.role))

      let liderlikler = sorumlu.filter(x => x.name.includes("Lider") || x.name.includes("lider"))
      let sorumluluklar = sorumlu.filter(x => x.name.includes("Sorumlu") || x.name.includes("sorumlu") || x.name.includes("Sorumlusu") || x.name.includes("sorumlusu"))
      let diğerler = sorumlu.filter(x => !x.name.includes("Sorumlu") && !x.name.includes("sorumlu") && !x.name.includes("Sorumlusu") && !x.name.includes("sorumlusu") && !x.name.includes("Lider") && !x.name.includes("lider"))
      let genelsorumluluklar = []
      liderlikler.map(x => genelsorumluluklar.push(x.name))
      sorumluluklar.map(x => genelsorumluluklar.push(x.name))
      diğerler.map(x => genelsorumluluklar.push(x.name))
      let sonYetkiKontrol = uye.roles.cache.has(_statSystem.endstaff) || roller.kurucuRolleri.some(x => uye.roles.cache.has(x)) || (belirt.length > 0 && gercekMevcutRol.rol === belirt[0].rol);
      let durumbelirt = '';
      if (!sonYetkiKontrol) {
        if (statTabanli && mevcutGereksinimler) {
          let karsilanan = 0, toplam = 0;
          if (Number(mevcutGereksinimler.Ses) > 0) { toplam++; if (statSesSaat >= Number(mevcutGereksinimler.Ses)) karsilanan++; }
          if (Number(mevcutGereksinimler.Yayın) > 0) { toplam++; if (statYayınSaat >= Number(mevcutGereksinimler.Yayın)) karsilanan++; }
          if (Number(mevcutGereksinimler.Davet) > 0) { toplam++; if (statDavet >= Number(mevcutGereksinimler.Davet)) karsilanan++; }
          if (Number(mevcutGereksinimler.Mesaj) > 0) { toplam++; if (statMesaj >= Number(mevcutGereksinimler.Mesaj)) karsilanan++; }
          if (Number(mevcutGereksinimler.Gün) > 0) { toplam++; if (statGün >= Number(mevcutGereksinimler.Gün)) karsilanan++; }
          if (toplam === 0) durumbelirt = `Gereksinim belirlenmemiş.`;
          else if (karsilanan >= toplam) durumbelirt = `Tüm gereksinimler karşılandı!`;
          else durumbelirt = `Gereksinimler: ${karsilanan}/${toplam} tamamlandı`;
        } else {
          let durumcuk = Math.floor((puanBilgisi ? puanBilgisi.Point.toFixed(1) : 0) / puanBelirt * 100)
          if (durumcuk < 60) durumbelirt = `Devam etmelisin (Kalan: %${Number(100) - Number(durumcuk).toFixed(1)})`
          if (durumcuk >= 60) durumbelirt = `Biraz daha çabala (Kalan: %${Number(100) - Number(durumcuk).toFixed(1)})`
          if (durumcuk >= 80) durumbelirt = `Tamamlamalamak üzeresiniz (Kalan: %${Number(100) - Number(durumcuk).toFixed(1)})`
        }
      } else {
        durumbelirt = `Son yetkidesiniz! Emekleriniz için teşekkür ederiz.`
      }
      let genelKatilim = Datacik.Meetings ? Datacik.Meetings.sort((a, b) => b.Date - a.Date).filter(x => x.Status && x.Meeting != "BİREYSEL" && x.Status == "KATILDI") : []
      let bireyselKatilim = Datacik.Meetings ? Datacik.Meetings.sort((a, b) => b.Date - a.Date).filter(x => x.Status && x.Meeting == "BİREYSEL" && x.Status == "KATILDI") : []
      let SonGörülme = await Seens.findOne({ userID: uye.id })
      let sonMesaj = SonGörülme ? SonGörülme.lastMessage ? `<t:${String(SonGörülme.lastMessage).slice(0, 10)}:R>` : `Hiç yok` : `Hiç yok`
      let sonSes = SonGörülme ? SonGörülme.lastVoice ? uye.voice && uye.voice.channel ? `${uye.voice.channel}` : `<t:${String(SonGörülme.lastVoice).slice(0, 10)}:R>` : `Hiç yok` : `Hiç yok`
      let siralamacik = 0
      let geçildic = 1
      siralamabul.filter(x => message.guild.members.cache.has(x._id)).sort((a, b) => b.ToplamPuan - a.ToplamPuan).forEach((veri, index) => {
        if (veri._id == uye.id) siralamacik = index + 1
        if (veri._id != uye.id) geçildic += 1
      })

      const padLabel = (label, size = 16) => `\` ${label.padEnd(size, " ")} : \` `;
      const toNumber = (value, fallback = 0) => {
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string') {
          const normalized = value.replace(',', '.').trim();
          const parsed = Number(normalized);
          return Number.isFinite(parsed) ? parsed : fallback;
        }
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : fallback;
      };

      const getSesPuanToplami = () => {
        if (!puanBilgisi) return 0;
        if (typeof puanBilgisi.Ses === 'number') return puanBilgisi.Ses;
        if (puanBilgisi.Ses instanceof Map) return Array.from(puanBilgisi.Ses.values()).reduce((a, b) => a + toNumber(b), 0);
        if (puanBilgisi.Ses && typeof puanBilgisi.Ses === 'object') return Object.values(puanBilgisi.Ses).reduce((a, b) => a + toNumber(b), 0);
        if (puanBilgisi.ToplamSesListe instanceof Map) return Array.from(puanBilgisi.ToplamSesListe.values()).reduce((a, b) => a + toNumber(b), 0);
        return 0;
      };

      const sesPuanToplami = getSesPuanToplami();
      const mesajPoint = toNumber(
        _statSystem && _statSystem.points ? _statSystem.points.message : (ayarlar ? ayarlar.mesajPuan : 0),
        0.1
      );
      const gosterimMesaj = Math.floor(statMesaj);
      const hesaplananMesajPuan = gosterimMesaj * mesajPoint;
      const streamingPoint = toNumber(
        ayarlar
          ? (ayarlar.yayinPuan ?? ayarlar.yayınPuan ?? ayarlar.yaynPuan)
          : 0,
        10
      );
      const gosterimYayinSaat = Number(statYayınSaat.toFixed(1));
      const yayinPeriyotAdedi = gosterimYayinSaat * 6;
      const yayınPuanToplami = yayinPeriyotAdedi * streamingPoint;
      const veritabaniMesajPuan = toNumber(puanBilgisi ? puanBilgisi.Mesaj : 0, 0);
      const veritabaniYayinPuan = toNumber(puanBilgisi ? puanBilgisi.Yayın : 0, 0);
      const mesajEkPuan = hesaplananMesajPuan - veritabaniMesajPuan;
      const yayinEkPuan = Math.max(0, yayınPuanToplami - veritabaniYayinPuan);
      const guncelBrutPuan = toNumber(puanBilgisi ? puanBilgisi.Point : 0, 0) + yayinEkPuan + mesajEkPuan;
      const guncelGercekPuan = Math.max(0, guncelBrutPuan - toplamCezaEtkisi);
      const guncelProgressPercentage = (guncelGercekPuan / puanBelirt * 100).toFixed(1);
      const guncelCappedPercentage = Number(guncelProgressPercentage) > 100 ? "100" : guncelProgressPercentage;
      const guncelPuanBari = _statSystem.staffs.some(x => uye.roles.cache.has(x.rol)) && _statSystem.staffs.length > 0
        ? `${progressBar(guncelGercekPuan, puanBelirt, 8, guncelGercekPuan)} **%${guncelCappedPercentage}**`
        : "";

      const registerPuan = (teyitoku && teyitoku.Records ? teyitoku.Records.length : 0) * _statSystem.points.record;
      const tagPuan = taglıÇek * _statSystem.points.tagged;
      const invitePuan = (davetbilgisi ? davetbilgisi.total || 0 : 0) * _statSystem.points.invite;
      const etkinlikPuan = puanBilgisi.Etkinlik || 0;
      const toplantıPuan = puanBilgisi.Toplantı || 0;
      const bonusPuan = puanBilgisi.Bonus || 0;

      const currentKayıt = puanBilgisi.Register || 0;
      const targetKayıt = görevBul ? (görevBul.Register || 1) : 100;
      const currentMesaj = puanBilgisi.Mesaj || 0;
      const targetMesaj = 1000;
      const targetSes = 50; // 50 saat hedef (puanlı sistemde mantıklı bir maksimum)
      const targetYayın = 20; // 20 saat hedef
      const targetDavet = görevBul ? (görevBul.Invite || 1) : 10; // Görev varsa görev hedefi, yoksa 10
      const resps = puanBilgisi.Responsibilitys || {};
      const currentSorumluluk = Object.entries(resps)
        .filter(([roleId]) => uye.roles.cache.has(roleId))
        .reduce((a, [_, b]) => (typeof b === 'number' ? a + b : a), 0);
      const targetSorumluluk = görevBul ? (görevBul.Sorumluluk || 1) : 500;

      const genelGercekPuan = Math.max(0, Number(puanBilgisi.ToplamPuan) - toplamCezaEtkisi);
      const genelCezaEtkisi = toplamCezaEtkisi;
      const genelGerekenPuan = Math.max(0, ToplamPuan - genelGercekPuan);
      const rawGenelPercentage = (genelGercekPuan / ToplamPuan * 100).toFixed(1);
      const cappedGenelPercentage = Number(rawGenelPercentage) > 100 ? "100" : rawGenelPercentage;
      const genelGercekPuanBari = _statSystem.staffs.some(x => uye.roles.cache.has(x.rol)) && _statSystem.staffs.length > 0 ? `${progressBar(genelGercekPuan, ToplamPuan, 10, genelGercekPuan)} **%${cappedGenelPercentage}**` : "";
      const durumcuuukk = görevBilgisi ? (puanBilgisi.Mission.completedMission >= görevBilgisi.countTasks ? "Tamamlandı" : "Devam Ediyor") : (statTabanli && mevcutGereksinimler ? (() => { let k = 0, t = 0; if (Number(mevcutGereksinimler.Ses) > 0) { t++; if (statSesSaat >= Number(mevcutGereksinimler.Ses)) k++; } if (Number(mevcutGereksinimler.Yayın) > 0) { t++; if (statYayınSaat >= Number(mevcutGereksinimler.Yayın)) k++; } if (Number(mevcutGereksinimler.Davet) > 0) { t++; if (statDavet >= Number(mevcutGereksinimler.Davet)) k++; } if (Number(mevcutGereksinimler.Mesaj) > 0) { t++; if (statMesaj >= Number(mevcutGereksinimler.Mesaj)) k++; } if (Number(mevcutGereksinimler.Gün) > 0) { t++; if (statGün >= Number(mevcutGereksinimler.Gün)) k++; } return t > 0 ? (k >= t ? "Tamamlandı" : `Gereksinimler: ${k}/${t}`) : "Aktif Görev Yok"; })() : "Aktif Görev Yok");


      // Yetki Makamı Belirleme
      const rolKategoriMap = [
        { key: 'kurucuRolleri', label: 'Kurucu' },
        { key: 'üstYönetimRolleri', label: 'Üst Yönetim' },
        { key: 'yönetimRolleri', label: 'Yönetim' },
        { key: 'altYönetimRolleri', label: 'Alt Yönetim' },
      ];
      let rolKategoriLabel = 'Yetkili';
      const yetkibul = _statSystem.staffs.find(x => uye.roles.cache.has(x.rol));
      if (yetkibul) {
        const ilgiliId = yetkibul.rol;
        const exroller = Array.isArray(yetkibul.exrol) ? yetkibul.exrol : [];
        for (const kat of rolKategoriMap) {
          const katSet = Array.isArray(ayarlar[kat.key]) ? ayarlar[kat.key] : [];
          if (katSet.includes(ilgiliId) || exroller.some(ex => katSet.includes(ex))) {
            rolKategoriLabel = kat.label;
            break;
          }
        }
      }


      // — Eski embed declarations kaldırıldı, yerine yukarıdaki text arrayleri geldi.

      // — Eski embed declarations kaldırıldı, yerine yukarıdaki text arrayleri geldi.
      // — Sayfa Fonksiyonları
      const getAnaBilgi = () => {
        return {
          content: null,
          components: [anaContainer()],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        }
      };

      const getPuanDetay = () => {
        return {
          content: null,
          components: [detayContainer()],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        }
      };


      // — Ana bilgi satırları (Component V2 style)
      const avatarURL = uye.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 });

      // — Container Builder Helper (Premium Boxed Style)
      const buildStaffContainer = (sections, row) => {
        const container = new ContainerBuilder();
        const activeSections = sections.filter(x => x);
        activeSections.forEach((content, index) => {
          if (index === 0) {
            // İlk section avatar ve log butonuyla birlikte gelir
            container.addSectionComponents(new SectionBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
              .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarURL } }))
              .setButtonAccessory(new ButtonBuilder().setCustomId("staffLogs").setEmoji("restore").setLabel("Yetki Geçmişi").setStyle(ButtonStyle.Secondary))
            );
          } else {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
          }
          if (index < activeSections.length - 1) {
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
          }
        });
        if (row) container.addActionRowComponents(row);
        return container;
      };

      const getAnaBilgiBlocks = () => [
        `### ${message.guild.emojiGöster(emojiler.kupaAltin)} ${uye.user.username} — Görev Durumu`,
        `**${message.guild.emojiGöster(emojiler.Arrow)} Genel Bilgiler;**\n${[
          `${padLabel("Seçim Tarihi")} <t:${String(Date.parse(puanBilgisi.Baslama)).slice(0, 10)}:R>`,
          `${padLabel("Son Görülme")} ${message.guild.emojiGöster(emojiler.voiceDeaf)} ${sonSes} / ${message.guild.emojiGöster(emojiler.Görev.Mesaj)} ${sonMesaj}`,
          `${padLabel("Görev")} \`${durumcuuukk}\``,
          `${padLabel("Yetki Makamı")} **${rolKategoriLabel}**`,
        ].join('\n')}`,
        `**${message.guild.emojiGöster(emojiler.Arrow)} Yetkili Bilgisi;**\n${[
          `${padLabel("Mevcut Rol")} ${Number(bulundugurol) + 1}. ROL (${uye.roles.highest})`,
          `${padLabel("Sıralama")} **#${siralamacik}**`,
          `${padLabel("Rol Süresi")} \`${client.sureCevir(Date.now() - puanBilgisi.Rolde)}\``,
          `${padLabel("Yetki Süresi")} \`${client.sureCevir(Date.now() - puanBilgisi.Baslama)}\``,
          `${padLabel("Toplantılar")} \`${genelKatilim ? genelKatilim.length : 0}\` (Genel) / \`${bireyselKatilim ? bireyselKatilim.length : 0}\` (Bireysel)`,
          genelsorumluluklar.length > 0 ? `${padLabel("Sorumluluk")} \`${genelsorumluluklar.length} adet\` — ${genelsorumluluklar.join(", ")}` : null,
          `${padLabel("Durum")} ${durumbelirt}`,
          ...(statTabanli && mevcutGereksinimler ? [
            Number(mevcutGereksinimler.Ses) > 0 ? `${padLabel("Ses")} ${progressBar(statSesSaat, Number(mevcutGereksinimler.Ses), 4, statSesSaat)} \`${Math.min(statSesSaat, Number(mevcutGereksinimler.Ses)).toFixed(1)} / ${mevcutGereksinimler.Ses} saat\`` : null,
            Number(mevcutGereksinimler.Yayın) > 0 ? `${padLabel("Yayın")} ${progressBar(statYayınSaat, Number(mevcutGereksinimler.Yayın), 4, statYayınSaat)} \`${Math.min(statYayınSaat, Number(mevcutGereksinimler.Yayın)).toFixed(1)} / ${mevcutGereksinimler.Yayın} saat\`` : null,
            Number(mevcutGereksinimler.Davet) > 0 ? `${padLabel("Davet")} ${progressBar(statDavet, Number(mevcutGereksinimler.Davet), 4, statDavet)} \`${Math.min(statDavet, Number(mevcutGereksinimler.Davet))} / ${mevcutGereksinimler.Davet}\`` : null,
            Number(mevcutGereksinimler.Mesaj) > 0 ? `${padLabel("Mesaj")} ${progressBar(statMesaj, Number(mevcutGereksinimler.Mesaj), 4, statMesaj)} \`${Math.min(statMesaj, Number(mevcutGereksinimler.Mesaj))} / ${mevcutGereksinimler.Mesaj}\`` : null,
            Number(mevcutGereksinimler.Gün) > 0 ? `${padLabel("Gün")} ${progressBar(statGün, Number(mevcutGereksinimler.Gün), 4, statGün)} \`${Math.min(statGün, Number(mevcutGereksinimler.Gün))} / ${mevcutGereksinimler.Gün} gün\`` : null,
          ] : [
            (() => {
              return `${padLabel("Ses")} \`${statSesSaat.toFixed(1)} saat\` (+${sesPuanToplami.toFixed(1)} puan)`;
            })(),
            (() => {
              return `${padLabel("Yayın")} \`${statYayınSaat.toFixed(1)} saat\` (+${yayınPuanToplami.toFixed(1)} puan)`;
            })(),
            (() => {
              return `${padLabel("Mesaj")} \`${gosterimMesaj} mesaj\` (+${hesaplananMesajPuan.toFixed(1)} puan)`;
            })(),
            (() => {
              const teyitSayisi = teyitoku && teyitoku.Records ? teyitoku.Records.length : 0;
              const recordPoint = _statSystem && _statSystem.points && _statSystem.points.record ? _statSystem.points.record : 0;
              const regPuan = Number(teyitSayisi * recordPoint);
              return `${padLabel("Kayıt")} \`${teyitSayisi} kayıt\` (+${regPuan.toFixed(1)} puan)`;
            })(),
            (() => {
              const davetSayisi = davetbilgisi ? (davetbilgisi.total || 0) : 0;
              const invitePoint = _statSystem && _statSystem.points && _statSystem.points.invite ? _statSystem.points.invite : 0;
              const invPuan = Number(davetSayisi * invitePoint);
              return `${padLabel("Davet")} \`${davetSayisi} davet\` (+${invPuan.toFixed(1)} puan)`;
            })(),
            (() => {
              const respPuan = Number(puanBilgisi && puanBilgisi.Sorumluluk ? puanBilgisi.Sorumluluk : 0);
              return `${padLabel("Sorumluluk")} \`${currentSorumluluk.toFixed(1)} puan\` (+${respPuan.toFixed(1)} puan)`;
            })(),
          ]),
        ].filter(x => x !== null).join('\n')}`,
        !sonYetkiKontrol ? (!statTabanli ? `**${message.guild.emojiGöster(emojiler.Arrow)} Puan Durumu;**\n${[
          `${padLabel("Puan")} \`${guncelGercekPuan.toFixed(1)}\` (Brüt: \`${guncelBrutPuan.toFixed(1)}\`, Ceza: \`-${toplamCezaEtkisi.toFixed(1)}\`)`,
          `${padLabel("Gereken")} \`${Math.max(0, puanBelirt - guncelGercekPuan).toFixed(1)}\` — **%${guncelCappedPercentage}**`,
          `${padLabel("İlerleme")} ${guncelPuanBari}`,
        ].join('\n')}` : null) : null,
        `### ${message.guild.emojiGöster(emojiler.Icon)} Yetki Durumu\n${yetkidurumu}`
      ];

      const getPuanDetayBlocks = () => {
        if (statTabanli && mevcutGereksinimler) {
          return [
            `### ${message.guild.emojiGöster(emojiler.Stat)} İstatistik Detayları;`,
            `**${message.guild.emojiGöster(emojiler.Arrow)} Gereksinim Durumu;**\n${[
              Number(mevcutGereksinimler.Ses) > 0 ? `${padLabel("Ses Süresi")} \`${Math.min(statSesSaat, Number(mevcutGereksinimler.Ses)).toFixed(1)} / ${mevcutGereksinimler.Ses} saat\` ${statSesSaat >= Number(mevcutGereksinimler.Ses) ? message.guild.emojiGöster(emojiler.Onay) : message.guild.emojiGöster(emojiler.Iptal)}` : null,
              Number(mevcutGereksinimler.Yayın) > 0 ? `${padLabel("Yayın Süresi")} \`${Math.min(statYayınSaat, Number(mevcutGereksinimler.Yayın)).toFixed(1)} / ${mevcutGereksinimler.Yayın} saat\` ${statYayınSaat >= Number(mevcutGereksinimler.Yayın) ? message.guild.emojiGöster(emojiler.Onay) : message.guild.emojiGöster(emojiler.Iptal)}` : null,
              Number(mevcutGereksinimler.Davet) > 0 ? `${padLabel("Davet")} \`${Math.min(statDavet, Number(mevcutGereksinimler.Davet))} / ${mevcutGereksinimler.Davet}\` ${statDavet >= Number(mevcutGereksinimler.Davet) ? message.guild.emojiGöster(emojiler.Onay) : message.guild.emojiGöster(emojiler.Iptal)}` : null,
              Number(mevcutGereksinimler.Mesaj) > 0 ? `${padLabel("Mesaj")} \`${Math.min(statMesaj, Number(mevcutGereksinimler.Mesaj))} / ${mevcutGereksinimler.Mesaj}\` ${statMesaj >= Number(mevcutGereksinimler.Mesaj) ? message.guild.emojiGöster(emojiler.Onay) : message.guild.emojiGöster(emojiler.Iptal)}` : null,
              Number(mevcutGereksinimler.Gün) > 0 ? `${padLabel("Gün")} \`${Math.min(statGün, Number(mevcutGereksinimler.Gün))} / ${mevcutGereksinimler.Gün} gün\` ${statGün >= Number(mevcutGereksinimler.Gün) ? message.guild.emojiGöster(emojiler.Onay) : message.guild.emojiGöster(emojiler.Iptal)}` : null,
              `${padLabel("Ceza")} \`${cezapuanoku}\` (Puan Etkisi: \`-${toplamCezaEtkisi.toFixed(1)}\`)`,
            ].filter(x => x !== null).join('\n')}`,
            `**${message.guild.emojiGöster(emojiler.Arrow)} Haftalık İstatistik;**\n${[
              simdimesaj,
              simdises || null
            ].filter(x => x !== null).join('\n')}`
          ];
        }
        return [
          `### ${message.guild.emojiGöster(emojiler.Stat)} Puan Detayları;`,
          `**${message.guild.emojiGöster(emojiler.Arrow)} Branş Puanları;**\n${[
            registerPuan > 0 ? `${padLabel("Kayıtlar")} \`${teyitoku ? (teyitoku.Records ? teyitoku.Records.length : 0) : 0}\` (Puan: \`+${registerPuan}\`)` : null,
            (ayarlar.type && tagPuan > 0) ? `${padLabel("Taglılar")} \`${taglıÇek}\` (Puan: \`+${tagPuan}\`)` : null,
            Number(invitePuan) > 0 ? `${padLabel("Davetler")} \`${davetbilgisi ? davetbilgisi.total || 0 : 0}\` (Puan: \`+${invitePuan}\`)` : null,
            Number(etkinlikPuan) > 0 ? `${padLabel("Etkinlik")} \`+${etkinlikPuan.toFixed(2)}\`` : null,
            Number(toplantıPuan) > 0 ? `${padLabel("Toplantı")} \`+${toplantıPuan.toFixed(2)}\`` : null,
            `${padLabel("Ceza")} \`${cezapuanoku}\` (Etki: \`-${toplamCezaEtkisi.toFixed(1)}\`)`,
            Number(bonusPuan) > 0 ? `${padLabel("Bonus")} \`+${bonusPuan}\`` : null,
          ].filter(x => x !== null).join('\n')}`,
          `**${message.guild.emojiGöster(emojiler.Arrow)} Haftalık İstatistik;**\n${[
            simdimesaj,
            simdises || null
          ].filter(x => x !== null).join('\n')}`
        ];
      };

      const getSorumlulukBlocks = async () => {
        const allResps = await Sorumluluk.find({});
        const kayitResp = allResps.find(x => x.name.toLowerCase().includes("kayıt") || x.name.toLowerCase().includes("register"));
        const chatResp = allResps.find(x => x.name.toLowerCase().includes("chat") || x.name.toLowerCase().includes("mesaj"));
        const publicResp = allResps.find(x => x.name.toLowerCase().includes("public"));

        const resps = puanBilgisi.Responsibilitys || {};
        const kayitPoint = kayitResp ? resps[kayitResp.role] || 0 : 0;
        const chatPoint = chatResp ? resps[chatResp.role] || 0 : 0;
        const publicPoint = publicResp ? resps[publicResp.role] || 0 : 0;
        const totalRespPoint = Object.values(resps).reduce((a, b) => (typeof b === 'number' ? a + b : a), 0);

        const target = 1000;
        const totalTarget = 3000;

        return [
          `### ${message.guild.emojiGöster(emojiler.Onay)} Sorumluluk Bilgisi`,
          `**Kayıt Sorumlusu**\n${progressBar(kayitPoint, target, 12, kayitPoint)} **%${(kayitPoint / target * 100).toFixed(1)}**`,
          `**Chat Sorumlusu**\n${progressBar(chatPoint, target, 12, chatPoint)} **%${(chatPoint / target * 100).toFixed(1)}**`,
          `**Public Sorumlusu**\n${progressBar(publicPoint, target, 12, publicPoint)} **%${(publicPoint / target * 100).toFixed(1)}**`,
          `**Toplam Sorumluluk** (Genel İlerleme)\n${progressBar(totalRespPoint, totalTarget, 22, totalRespPoint)} **%${(totalRespPoint / totalTarget * 100).toFixed(1)}**`,
        ];
      };

      // Sayfalar
      const anaContainer = () => buildStaffContainer(getAnaBilgiBlocks(), Rowcuk);
      const detayContainer = () => buildStaffContainer(getPuanDetayBlocks(), Rowcuk);
      const sorumlulukContainer = async () => buildStaffContainer(await getSorumlulukBlocks(), Rowcuk);

      let buttonGroup = [
        { label: "Ana Bilgi", description: statTabanli ? "Yetki ve istatistik bilgilerini gösterir." : "Yetki ve puan bilgilerini gösterir.", emoji: getEmoji(emojiler.kupaAltin) ? { id: getEmoji(emojiler.kupaAltin) } : "wortex_stat", value: "buttonana" },
        { label: statTabanli ? "İstatistik Detayları" : "Puan Detayları", description: statTabanli ? "Detaylı gereksinim durumunu gösterir." : "Detaylı puan dağılımını gösterir.", emoji: getEmoji(emojiler.Stat) ? { id: getEmoji(emojiler.Stat) } : "SafeMember", value: "buttondetay" },
        ...(!statTabanli ? [{ label: "Sorumluluk Bilgisi", description: "Sorumluluk puanlarını ve ilerlemesini gösterir.", emoji: getEmoji("wortex_resp") ? { id: getEmoji("wortex_resp") } : "wortex_resp", value: "buttonsorumluluk" }] : []),
      ];

      if (roller.kurucuRolleri.some(x => message.member.roles.cache.has(x)) || message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        buttonGroup.push(
          { label: "Yükseltim Paneli", description: `${uye.user.username} üyesinin yetki(yükselt/düşür) kontrolünü sağlar.`, emoji: getEmoji(emojiler.Görev.Yetkili) ? { id: getEmoji(emojiler.Görev.Yetkili) } : "Up", value: "buttonpanel" },
          { label: "Paneli Kapat", description: "Yükseltim panelini kapatır.", emoji: getEmoji(emojiler.Iptal) ? { id: getEmoji(emojiler.Iptal) } : "wortex_Iptal", value: "buttoniptal" }
        )
      } else {
        buttonGroup.push(
          { label: "Paneli Kapat", description: "Yükseltim panelini kapatır.", emoji: getEmoji(emojiler.Iptal) ? { id: getEmoji(emojiler.Iptal) } : "wortex_Iptal", value: "buttoniptal" }
        )
      }

      let Rowcuk = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId("rowcukYetkili")
          .setPlaceholder(`${uye.user.username}'n detaylarını görüntüle`)
          .setOptions(buttonGroup)
      )
      let yönetimPaneli;
      let siralaman = 0
      let geçildi = 1
      siralamabul.filter(x => message.guild.members.cache.has(x._id)).sort((a, b) => b.Görev - a.Görev).forEach((veri, index) => {
        if (veri._id == uye.id) siralaman = index + 1
        if (veri._id != uye.id) geçildi += 1
      })
      let public = 0;
      let register = 0;
      let genelses = 0;

      // — Görev Bilgisi Metinleri
      const getGorevBlocks = () => {
        if (!görevBul) {
          return [
            `### ${message.guild.emojiGöster(emojiler.kupaAltin)} ${uye.user.username} — Görev Durumu`,
            `**${message.guild.emojiGöster(emojiler.Arrow)} Genel Bilgiler;**\n${[
              `${padLabel("Rol")} ${eskiRol ? `<@&${eskiRol.rol}>` : uye.roles.highest}`,
              `${padLabel("Durum")} \`Aktif görev bulunamadı.\``,
            ].join('\n')}`,
            `**${message.guild.emojiGöster(emojiler.Arrow)} Yetkili Bilgisi;**\n${[
              `${padLabel("Rol Sırası")} ${Number(bulundugurol) + 1}. ROL — **Sıralama:** #${siralaman}`,
              `${padLabel("Rolde Geçen")} \`${client.sureCevir(Date.now() - puanBilgisi.Rolde)}\``,
              `${padLabel("Yetkide Geçen")} \`${client.sureCevir(Date.now() - puanBilgisi.Baslama)}\``,
              `${padLabel("Başlama")} <t:${String(Date.parse(puanBilgisi.Baslama)).slice(0, 10)}:F>`,
              `${padLabel("Son Görülme")} ${message.guild.emojiGöster(emojiler.voiceDeaf)} ${sonSes} / ${message.guild.emojiGöster(emojiler.Görev.Mesaj)} ${sonMesaj}`,
              `${padLabel("Cezalar")} \`${yetkilicezanotu}\` (Not) / \`${cezapuanoku}\` (Puan)`,
              `${padLabel("Toplantılar")} \`${genelKatilim ? genelKatilim.length : 0}\` (Genel) / \`${bireyselKatilim ? bireyselKatilim.length : 0}\` (Bireysel)`,
              `${padLabel("Görev Puanı")} \`${puanBilgisi.Görev || 0}\``,
              `${padLabel("Durum")} **${sonYetkiKontrol ? `Son yetkidesiniz!` : (puanBilgisi.Yönetim ? `Otomatik Yükseltim` : (statTabanli && mevcutGereksinimler ? durumbelirt : `Aktif görev yok.`))}**`,
              ...(statTabanli && mevcutGereksinimler ? [
                Number(mevcutGereksinimler.Ses) > 0 ? `${padLabel("Ses")} ${progressBar(statSesSaat, Number(mevcutGereksinimler.Ses), 4, statSesSaat)} \`${Math.min(statSesSaat, Number(mevcutGereksinimler.Ses)).toFixed(1)} / ${mevcutGereksinimler.Ses} saat\`` : null,
                Number(mevcutGereksinimler.Yayın) > 0 ? `${padLabel("Yayın")} ${progressBar(statYayınSaat, Number(mevcutGereksinimler.Yayın), 4, statYayınSaat)} \`${Math.min(statYayınSaat, Number(mevcutGereksinimler.Yayın)).toFixed(1)} / ${mevcutGereksinimler.Yayın} saat\`` : null,
                Number(mevcutGereksinimler.Davet) > 0 ? `${padLabel("Davet")} ${progressBar(statDavet, Number(mevcutGereksinimler.Davet), 4, statDavet)} \`${Math.min(statDavet, Number(mevcutGereksinimler.Davet))} / ${mevcutGereksinimler.Davet}\`` : null,
                Number(mevcutGereksinimler.Mesaj) > 0 ? `${padLabel("Mesaj")} ${progressBar(statMesaj, Number(mevcutGereksinimler.Mesaj), 4, statMesaj)} \`${Math.min(statMesaj, Number(mevcutGereksinimler.Mesaj))} / ${mevcutGereksinimler.Mesaj}\`` : null,
              ] : []),
            ].filter(x => x !== null).join('\n')}`
          ];
        }

        const gorevBitis = görevBul.Time && görevBul.Time > 0 ? (Date.now() >= görevBul.Time ? "Bitti!" : `<t:${String(görevBul.Time).slice(0, 10)}:R>`) : "Belirlenmedi";
        let tasksBreakdown = [
          görevBul.Tagged > 0 ? `${padLabel("Taglı")} **${puanBilgisi.Mission.Tagged || 0} / ${görevBul.Tagged}** adet` : null,
          görevBul.Register > 0 ? `${padLabel("Kayıt")} **${puanBilgisi.Mission.Register || 0} / ${görevBul.Register}** adet` : null,
          görevBul.Invite > 0 ? `${padLabel("Davet")} **${puanBilgisi.Mission.Invite || 0} / ${görevBul.Invite}** adet` : null,
          görevBul.Staff > 0 ? `${padLabel("Yetkili")} **${puanBilgisi.Mission.Staff || 0} / ${görevBul.Staff}** adet` : null,
          görevBul.Sorumluluk > 0 ? `${padLabel("Sorumluluk")} **${puanBilgisi.Mission.Sorumluluk || 0} / ${görevBul.Sorumluluk}** adet` : null,
        ].filter(x => x !== null);

        return [
          `### ${message.guild.emojiGöster(emojiler.kupaAltin)} ${uye.user.username} — Görev Durumu`,
          `**${message.guild.emojiGöster(emojiler.Arrow)} Genel Bilgiler;**\n${[
            `${padLabel("Rol")} ${görevBul.roleID ? `<@&${görevBul.roleID}>` : "@Rol Bulunamadı."}`,
            `${padLabel("Durum")} ${görevBul.Completed.includes(uye.id) ? "Tamamlandı" : "Devam Ediyor"}`,
            statTabanli && mevcutGereksinimler ? `${padLabel("İlerleme")} ${(() => { let k = 0, t = 0; if (Number(mevcutGereksinimler.Ses) > 0) { t++; if (statSesSaat >= Number(mevcutGereksinimler.Ses)) k++; } if (Number(mevcutGereksinimler.Yayın) > 0) { t++; if (statYayınSaat >= Number(mevcutGereksinimler.Yayın)) k++; } if (Number(mevcutGereksinimler.Davet) > 0) { t++; if (statDavet >= Number(mevcutGereksinimler.Davet)) k++; } if (Number(mevcutGereksinimler.Mesaj) > 0) { t++; if (statMesaj >= Number(mevcutGereksinimler.Mesaj)) k++; } return t > 0 ? `${progressBar(k, t, 8, k)} **${k}/${t} gereksinim**` : 'Gereksinim yok'; })()} ` : `${padLabel("İlerleme")} ${progressBar(gercekPuan, puanBelirt, 8, gercekPuan)} **%${cappedPercentage}**`,
          ].join('\n')}`,
          `**${message.guild.emojiGöster(emojiler.Arrow)} Görevlerin;**\n${tasksBreakdown.length > 0 ? tasksBreakdown.join("\n") : `\` Aktif hedef görev bulunamadı. \``}`,
          `### ${message.guild.emojiGöster(emojiler.Icon)} Görev Detayları\n${[
            `${padLabel("Mevcut Puan")} \`${puanBilgisi.Görev || 0}\``,
            `${padLabel("Veriliş")} <t:${String(görevBul.Date).slice(0, 10)}:F>`,
            `${padLabel("Bitiş")} ${gorevBitis}`,
            `${padLabel("Ödül")} \`${görevBul.Reward}\` Görev Puanı & Parası`,
            `${padLabel("Tamamlanan")} \`${puanBilgisi.Mission.completedMission}\` / \`${görevBul.countTasks}\``,
            `${padLabel("Durum")} **${durumcuuukk}**`,
          ].join('\n')}`
        ];
      };


      let yukseltimDurumuText = "";
      if (yeniRol && yeniRol.rol && !roller.kurucuRolleri.some(x => uye.roles.cache.has(x)) && !uye.roles.cache.has(_statSystem.endstaff) && eskiRol.rol !== roller.başlangıçYetki) {
        yukseltimDurumuText = `\n\n### ${message.guild.emojiGöster(emojiler.Stat)} Yükseltim Durumu\n${görevBul && görevBul.Completed.includes(uye.id) ? `Bir sonraki <@&${yeniRol.rol}> rolüne yükselmek için gereken tüm görevleri tamamladı.` : `Bir sonraki <@&${yeniRol.rol}> rolüne yükselmek için görevleri tamamlamalısınız.`}`;
      }


      let compo = []

      if (görevBul && görevBul.Time && görevBul.Time > 0 && Date.now() >= görevBul.Time) {
        if (görevBul.Completed.includes(uye.id)) {
          compo = [
            new ButtonBuilder().setCustomId("yükselt").setLabel("Yükselt").setEmoji(getEmoji(emojiler.Onay) || "wortex_Onay").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId("yetki_bilgisi").setDisabled(true).setLabel("Yetki Bilgisi").setEmoji(getEmoji(emojiler.Stat) || "wortex_stat").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("gorev_bilgisi").setLabel("Görev Bilgisi").setEmoji(getEmoji(emojiler.Arrow) || "wortex_resp").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("yukseltimPaneli").setLabel("Yükseltim Paneli").setEmoji(getEmoji(emojiler.Görev.Yetkili) || "SafeMember").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("kapatcik").setLabel("Paneli Kapat").setEmoji("wortex_Iptal").setStyle(ButtonStyle.Secondary)
          ]
        } else {
          compo = [
            new ButtonBuilder().setCustomId("düşür").setLabel("Düşür").setEmoji(getEmoji(emojiler.Iptal) || "wortex_Iptal").setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId("yetki_bilgisi").setLabel("Yetki Bilgisi").setDisabled(true).setEmoji(getEmoji(emojiler.Stat) || "wortex_stat").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("gorev_bilgisi").setLabel("Görev Bilgisi").setEmoji(getEmoji(emojiler.Arrow) || "wortex_resp").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("yukseltimPaneli").setLabel("Yükseltim Paneli").setEmoji(getEmoji(emojiler.Görev.Yetkili) || "SafeMember").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("kapatcik").setLabel("Paneli Kapat").setEmoji("wortex_Iptal").setStyle(ButtonStyle.Secondary)
          ]
        }
      } else if (görevBul) {
        compo = [
          new ButtonBuilder().setCustomId("yetki_bilgisi").setLabel("Yetki Bilgisi").setEmoji(getEmoji(emojiler.Stat) || "wortex_stat").setDisabled(true).setStyle(ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId("gorev_bilgisi").setLabel("Görev Bilgisi").setEmoji(getEmoji(emojiler.Arrow) || "Details").setStyle(ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId("yukseltimPaneli").setLabel("Yükseltim Paneli").setEmoji(getEmoji(emojiler.Görev.Yetkili) || "⚙️").setStyle(ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId("kapatcik").setLabel("Paneli Kapat").setEmoji("wortex_Iptal").setStyle(ButtonStyle.Secondary)
        ]
      } else {
        compo = [
          new ButtonBuilder().setCustomId("yukseltimPaneli").setLabel("Yükseltim Paneli").setEmoji(getEmoji(emojiler.Görev.Yetkili) || "⚙️").setStyle(ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId("kapatcik").setLabel("Paneli Kapat").setEmoji("wortex_Iptal").setStyle(ButtonStyle.Secondary)
        ]
      }


      // — RowGorev ve RowCukiki tanımlamaları
      let RowGorev = new ActionRowBuilder().addComponents(...compo);
      let RowCukiki = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("yetki_bilgisi").setDisabled(true).setLabel("Yetki Bilgisi").setEmoji(getEmoji(emojiler.Stat) || "wortex_stat").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId("gorev_bilgisi").setLabel("Görev Bilgisi").setEmoji(getEmoji(emojiler.Arrow) || "Details").setStyle(ButtonStyle.Secondary).setDisabled(!görevBul),
      )

      const makeGorevContainer = (blocks) => buildStaffContainer(blocks, roller.kurucuRolleri.some(x => message.member.roles.cache.has(x)) || message.member.permissions.has(PermissionFlagsBits.Administrator) ? RowGorev : RowCukiki);

      if (puanBilgisi && (görevBul || puanBilgisi.Yönetim)) {
        let manmsg = await message.reply({
          components: [makeGorevContainer(getGorevBlocks().concat(yukseltimDurumuText ? [yukseltimDurumuText] : []))],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        });

        var filter = (button) => button.user.id === message.member.id

        let collector = await manmsg.createMessageComponentCollector({ filter, time: 60000 })
        collector.on("collect", async (button) => {
          const allResps = await Sorumluluk.find({});
          const kayitResp = allResps.find(x => x.name.toLowerCase().includes("kayıt"));
          const chatResp = allResps.find(x => x.name.toLowerCase().includes("chat"));
          const publicResp = allResps.find(x => x.name.toLowerCase().includes("public"));

          const resps = puanBilgisi.Responsibilitys || {};
          const kayitPoint = kayitResp ? resps[kayitResp.role] || 0 : 0;
          const chatPoint = chatResp ? resps[chatResp.role] || 0 : 0;
          const publicPoint = publicResp ? resps[publicResp.role] || 0 : 0;

          if (button.customId === "gorev_bilgisi") {
            const gorevDetayBlocks = [
              `### ${message.guild.emojiGöster(emojiler.Stat)} ${uye.user.username} — Görev Detayları\n> ${görevBul.roleID ? `<@&${görevBul.roleID}>` : "@Rol Bulunamadı."} rolüne ait aktif görevler.`,
              görevBul.publicVoice >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} ${görevBul.publicVoice} Saat ${roller.teyitciRolleri.some(x => uye.roles.cache.has(x)) ? "Register" : "Public/Stream"} Kanalı\n${public >= görevBul.publicVoice ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster(emojiler.Görev.Ses)} ${yönetimBar(public || 0, görevBul.publicVoice, 5, public)} **${public >= görevBul.publicVoice ? `Tamamlandı!` : `${public} / ${görevBul.publicVoice} saat`}**` : null,
              görevBul.AllVoice >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} ${görevBul.AllVoice} Saat Tüm Ses Kanalları\n${Number(client.berqSaatYap(genelses)) >= görevBul.AllVoice ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster(emojiler.Görev.Ses)} ${yönetimBar(Number(client.berqSaatYap(genelses)) || 0, görevBul.AllVoice, 5, Number(client.berqSaatYap(genelses)))} **${Number(client.berqSaatYap(genelses)) >= görevBul.AllVoice ? `Tamamlandı!` : `${Number(client.berqSaatYap(genelses))} / ${görevBul.AllVoice} saat`}**` : null,
              görevBul.Register >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} ${görevBul.Register} Kişiyi Kayıt Et\n${puanBilgisi.Mission.Register >= görevBul.Register ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster(emojiler.Görev.Kek)} ${yönetimBar(puanBilgisi.Mission.Register || 0, görevBul.Register, 5, puanBilgisi.Mission.Register)} **${puanBilgisi.Mission.Register >= görevBul.Register ? `Tamamlandı!` : `${puanBilgisi.Mission.Register} / ${görevBul.Register}`}**` : null,
              görevBul.Invite >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} ${görevBul.Invite} Kişiyi Davet Et\n${puanBilgisi.Mission.Invite >= görevBul.Invite ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster(emojiler.Görev.Kek)} ${yönetimBar(puanBilgisi.Mission.Invite || 0, görevBul.Invite, 5, puanBilgisi.Mission.Invite)} **${puanBilgisi.Mission.Invite >= görevBul.Invite ? `Tamamlandı!` : `${puanBilgisi.Mission.Invite} / ${görevBul.Invite}`}**` : null,
              görevBul.Tagged >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} ${görevBul.Tagged} Kişiyi Taga Davet Et\n${puanBilgisi.Mission.Tagged >= görevBul.Tagged ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster(emojiler.Görev.Taglı)} ${yönetimBar(puanBilgisi.Mission.Tagged || 0, görevBul.Tagged, 5, puanBilgisi.Mission.Tagged)} **${puanBilgisi.Mission.Tagged >= görevBul.Tagged ? `Tamamlandı!` : `${puanBilgisi.Mission.Tagged} / ${görevBul.Tagged}`}**` : null,
              görevBul.Staff >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} ${görevBul.Staff} Kişiyi Yetkiye Davet Et\n${puanBilgisi.Mission.Staff >= görevBul.Staff ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster(emojiler.Görev.Yetkili)} ${yönetimBar(puanBilgisi.Mission.Staff || 0, görevBul.Staff, 5, puanBilgisi.Mission.Staff)} **${puanBilgisi.Mission.Staff >= görevBul.Staff ? `Tamamlandı!` : `${puanBilgisi.Mission.Staff} / ${görevBul.Staff}`}**` : null,
              görevBul.Sorumluluk >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} Kayıt Sorumlusu Puanı\n${kayitPoint >= (görevBul.Sorumluluk / 3) ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster("wortex_resp")} ${yönetimBar(kayitPoint, görevBul.Sorumluluk / 3, 12, kayitPoint)} **${kayitPoint.toFixed(1)} / ${(görevBul.Sorumluluk / 3).toFixed(1)}**` : null,
              görevBul.Sorumluluk >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} Chat Sorumlusu Puanı\n${chatPoint >= (görevBul.Sorumluluk / 3) ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster("wortex_resp")} ${yönetimBar(chatPoint, görevBul.Sorumluluk / 3, 12, chatPoint)} **${chatPoint.toFixed(1)} / ${(görevBul.Sorumluluk / 3).toFixed(1)}**` : null,
              görevBul.Sorumluluk >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} Public Sorumlusu Puanı\n${publicPoint >= (görevBul.Sorumluluk / 3) ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster("wortex_resp")} ${yönetimBar(publicPoint, görevBul.Sorumluluk / 3, 12, publicPoint)} **${publicPoint.toFixed(1)} / ${(görevBul.Sorumluluk / 3).toFixed(1)}**` : null,
              görevBul.Sorumluluk >= 1 ? `### ${message.guild.emojiGöster(emojiler.AsagiList)} Toplam Sorumluluk Puanı\n${puanBilgisi.Mission.Sorumluluk >= görevBul.Sorumluluk ? message.guild.emojiGöster(emojiler.Görev.OK) : message.guild.emojiGöster("wortex_resp")} ${yönetimBar(puanBilgisi.Mission.Sorumluluk || 0, görevBul.Sorumluluk, 18, puanBilgisi.Mission.Sorumluluk)} **${puanBilgisi.Mission.Sorumluluk >= görevBul.Sorumluluk ? `Tamamlandı!` : `${Number(puanBilgisi.Mission.Sorumluluk).toFixed(1)} / ${görevBul.Sorumluluk}`}**` : null,
              yukseltimDurumuText,
            ].filter(x => x !== null);

            RowCukiki.components[0].setDisabled(false);
            RowCukiki.components[1].setDisabled(true);
            if (RowGorev.components[2]) {
              RowGorev.components[1].setDisabled(false);
              RowGorev.components[2].setDisabled(true);
            } else {
              RowGorev.components[0].setDisabled(false);
              RowGorev.components[1].setDisabled(true);
            }

            await manmsg.edit({
              components: [makeGorevContainer(gorevDetayBlocks)],
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            });
            await button.deferUpdate().catch(() => { });
          }
          if (button.customId === "yetki_bilgisi") {
            RowCukiki.components[0].setDisabled(true);
            RowCukiki.components[1].setDisabled(false);
            if (RowGorev.components[2]) {
              RowGorev.components[1].setDisabled(true);
              RowGorev.components[2].setDisabled(false);
            } else {
              RowGorev.components[0].setDisabled(true);
              RowGorev.components[1].setDisabled(false);
            }

            await manmsg.edit({
              components: [makeGorevContainer(getGorevBlocks().concat(yukseltimDurumuText ? [yukseltimDurumuText] : []))],
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            });
            await button.deferUpdate().catch(() => { });
          }
          if (button.customId === "yukseltimPaneli") {
            manmsg.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "yetki")
            kom.onRequest(client, message, args)
            await button.deferUpdate().catch(() => { });
          }
          if (button.customId === "staffLogs") {
            await button.deferUpdate().catch(() => { });
            const res = await Users.findOne({ _id: uye.id });
            if (!res || !res.StaffLogs || res.StaffLogs.length === 0) {
              return button.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üyenin yetki geçmişi bulunamadı.`, flags: MessageFlags.Ephemeral });
            }

            let pagesLogs = res.StaffLogs.sort((a, b) => b.Date - a.Date).chunk(10);
            let currentPageLogs = 1;

            const generateLogContainer = () => {
              let logContent = pagesLogs[currentPageLogs - 1].map((x, index) => `** ${index + 1} ** ${message.guild.roles.cache.get(x.Role) ? message.guild.roles.cache.get(x.Role) : "@Rol Bulunamadı"} <t:${Number(String(x.Date).substring(0, 10))}:R> [**${x.Process}**] (<@${x.Author}>)`).join("\n");
              logContent += `\n\n*${ayarlar.serverName} — ${currentPageLogs} / ${pagesLogs.length}*`;

              const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("logGeri").setEmoji(appEmoji("geri") || "⬅️").setStyle(ButtonStyle.Primary).setDisabled(currentPageLogs === 1),
                new ButtonBuilder().setCustomId("logKapat").setLabel("Kapat").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId("logIleri").setEmoji(appEmoji("ileri") || "➡️").setStyle(ButtonStyle.Primary).setDisabled(currentPageLogs === pagesLogs.length)
              );

              return new ContainerBuilder()
                .addSectionComponents(new SectionBuilder()
                  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${message.guild.emojiGöster("wortex_resp")} Yetki Geçmişi — ${uye.user.username}\n${logContent}`))
                  .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarURL } }))
                )
                .addActionRowComponents(row);
            };

            const logMsg = await button.followUp({
              components: [generateLogContainer()],
              flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
            });

            const logCollector = logMsg.createMessageComponentCollector({ filter: i => i.user.id === message.member.id, time: 60000 });
            logCollector.on("collect", async i => {
              if (i.customId === "logIleri") {
                currentPageLogs++;
                await i.update({ components: [generateLogContainer()] });
              } else if (i.customId === "logGeri") {
                currentPageLogs--;
                await i.update({ components: [generateLogContainer()] });
              } else if (i.customId === "logKapat") {
                await i.update({ components: [], content: "Yetki geçmişi kapatıldı." });
                logCollector.stop();
              }
            });
          }

          if (button.customId === "kapatcik") {
            manmsg.delete().catch(err => { })
          }
        });

        collector.on("end", async () => {
          manmsg.delete().catch(x => { })
        });
        return;
      }

      let msg = await message.reply(getAnaBilgi());
      var filter = (button) => button.user.id === message.member.id && (button.customId == "rowcukYetkili" || button.customId == "staffLogs");

      let collector = await msg.createMessageComponentCollector({ filter, time: 60000 })

      collector.on("collect", async (button) => {
        if (button.values && button.values[0] === "buttonana") {
          await button.deferUpdate().catch(() => { });
          await msg.edit(getAnaBilgi());
        }
        if (button.values && button.values[0] === "buttondetay") {
          await button.deferUpdate().catch(() => { });
          await msg.edit(getPuanDetay());
        }
        if (button.values && button.values[0] === "buttonsorumluluk") {
          await button.deferUpdate().catch(() => { });
          await msg.edit(await sorumlulukContainer());
        }
        if (button.values && button.values[0] === "buttonpanel") {
          await button.deferUpdate().catch(() => { });
          msg.delete().catch(err => { })
          let kom = client.commands.find(x => x.Isim == "yetki")
          kom.onRequest(client, message, args)
        }
        if (button.values && button.values[0] === "buttoniptal") {
          await button.deferUpdate().catch(() => { });
          msg.delete().catch(err => { })
        }
        if (button.customId === "staffLogs") {
          await button.deferUpdate().catch(() => { });
          const res = await Users.findOne({ _id: uye.id });
          if (!res || !res.StaffLogs || res.StaffLogs.length === 0) {
            return button.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üyenin yetki geçmişi bulunamadı.`, flags: MessageFlags.Ephemeral });
          }

          let pagesLogsMain = res.StaffLogs.sort((a, b) => b.Date - a.Date).chunk(10);
          let currentPageLogsMain = 1;

          const generateLogContainer = () => {
            let logContent = pagesLogsMain[currentPageLogsMain - 1].map((x, index) => `** ${index + 1} ** ${message.guild.roles.cache.get(x.Role) ? message.guild.roles.cache.get(x.Role) : "@Rol Bulunamadı"} <t:${Number(String(x.Date).substring(0, 10))}:R> [**${x.Process}**] (<@${x.Author}>)`).join("\n");
            logContent += `\n\n*${ayarlar.serverName} — ${currentPageLogsMain} / ${pagesLogsMain.length}*`;

            const row = new ActionRowBuilder().addComponents(
              new ButtonBuilder().setCustomId("logGeri").setEmoji(appEmoji("geri") || "⬅️").setStyle(ButtonStyle.Primary).setDisabled(currentPageLogsMain === 1),
              new ButtonBuilder().setCustomId("logKapat").setLabel("Kapat").setStyle(ButtonStyle.Secondary),
              new ButtonBuilder().setCustomId("logIleri").setEmoji(appEmoji("ileri") || "➡️").setStyle(ButtonStyle.Primary).setDisabled(currentPageLogsMain === pagesLogsMain.length)
            );

            return new ContainerBuilder()
              .addSectionComponents(new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${message.guild.emojiGöster("wortex_resp")} Yetki Geçmişi — ${uye.user.username}\n${logContent}`))
                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatarURL } }))
              )
              .addActionRowComponents(row);
          };

          const logMsg = await button.followUp({
            components: [generateLogContainer()],
            flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
          });

          const logCollector = logMsg.createMessageComponentCollector({ filter: i => i.user.id === message.member.id, time: 60000 });
          logCollector.on("collect", async i => {
            if (i.customId === "logIleri") {
              currentPageLogsMain++;
              await i.update({ components: [generateLogContainer()] });
            } else if (i.customId === "logGeri") {
              currentPageLogsMain--;
              await i.update({ components: [generateLogContainer()] });
            } else if (i.customId === "logKapat") {
              const kapatContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent("Yetki geçmişi kapatıldı."));
              await i.update({ components: [kapatContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
              logCollector.stop();
            }
          });
        }

      });

      collector.on("end", async () => {
        msg.delete().catch(x => { })
      });
    });
  }
};

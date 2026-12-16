const { Client, Message, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
  Isim: "tagsız-düzenle",
  Komut: ["tagsizduzenle", "tagsızdüzenle", "tagsiz-duzenle"],
  Kullanim: "tagsız-düzenle",
  Aciklama: "Tüm sunucudaki kullanıcıların isminden kelime olmayan tüm sembolleri kaldırır ve başına tagsız simgesi (•) ekler.",
  Kategori: "-",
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

    // Bot owner ve staff kontrolü
    const botOwners = [
      message.guild?.ownerId,
      ...(global.sistem?.OWNERS || [])
    ].filter(Boolean);

    const isBotOwner = botOwners.includes(message.author.id);
    const isStaff = global.ayarlar?.staff && Array.isArray(global.ayarlar.staff) && global.ayarlar.staff.includes(message.member.id);

    if (!isBotOwner && !isStaff) {
      return message.reply({
        embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(global.emojiler.Iptal)} Bu komutu sadece bot sahibi ve staff kullanabilir.`)]
      }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    }

    let tagsizSimgesi = global.ayarlar?.tagsiz || "•";

    // Yönetici ve botları hariç tutma fonksiyonu
    const kontrolEt = (uye) => {
      return !uye.user.bot && // Bot değilse
        !uye.permissions.has(PermissionFlagsBits.Administrator) && // Yönetici yetkisi yoksa
        !global.roller.kurucuRolleri.some(rol => uye.roles.cache.has(rol)) && // Kurucu rolü yoksa
        uye.manageable; // İsim değiştirilebilir
    };

    // İşlenecek üyeleri önce topla
    let islenecekUyeler = [];
    for (const [memberId, member] of message.guild.members.cache) {
      if (kontrolEt(member)) {
        islenecekUyeler.push(member);
      }
    }

    const toplamUye = islenecekUyeler.length;
    let isimDuzeltilenler = 0;
    let hataSayisi = 0;
    let islenenUye = 0;

    // Progress bar fonksiyonu (_emojis.json'dan emojiler kullanılıyor)
    function progressBar(value, maxValue, size, veri) {
      const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
      const emptyProgress = size - progress > 0 ? size - progress : 0;
      let progressStart;
      if (veri == 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlangıçBar)}`
      if (veri > 0) progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlamaBar)}`
      const progressText = `${message.guild.emojiGöster(emojiler.Terfi.doluBar)}`.repeat(progress);
      const emptyProgressText = `${message.guild.emojiGöster(emojiler.Terfi.boşBar)}`.repeat(emptyProgress)
      const bar = progressStart + progressText + emptyProgressText + `${emptyProgress == 0 ? `${message.guild.emojiGöster(emojiler.Terfi.doluBitişBar)}` : `${message.guild.emojiGöster(emojiler.Terfi.boşBitişBar)}`}`;
      return bar;
    }

    // Progress bar wrapper fonksiyonu
    const getProgressBar = (current, total) => {
      const percentage = Math.round((current / total) * 100);
      const bar = progressBar(current, total, 10, current);
      return `${bar} **${percentage}%**`;
    };

    // İşlem başladı mesajı
    let islemMesaji = await message.reply({
      embeds: [new genEmbed()
        .setDescription(`İşlem başladı, tüm üyeler kontrol ediliyor...\nKelime olmayan tüm semboller kaldırılacak ve başına tagsız simgesi (•) eklenecek.\n\n${getProgressBar(0, toplamUye)}\n\`•\` İşlenen: \`0/${toplamUye}\`\n\`•\` Düzeltilen: \`0\`\n\`•\` Hata: \`0\``)
        .setColor("Blue")
      ]
    });

    // Tüm üyeleri kontrol et
    for (let i = 0; i < islenecekUyeler.length; i++) {
      const member = islenecekUyeler[i];
      islenenUye++;

      try {
        let currentName = member.displayName || member.user.username;

        // Kelime olmayan tüm sembolleri kaldır (harfler, sayılar ve boşluklar kalacak)
        // Türkçe karakterler dahil tüm harfler, sayılar ve boşluklar korunur
        // Emojiler, özel karakterler (✧, |, •, vb.) kaldırılır
        let temizIsim = currentName
          .replace(/[^a-zA-Z0-9\sçğıöşüÇĞIİÖŞÜ]/g, '') // Sadece harfler, sayılar ve boşluklar kalacak
          .replace(/\s{2,}/g, ' ') // Fazla boşlukları temizle
          .trim();

        // Eğer temizlenmiş isim boşsa, kullanıcı adını kullan
        if (!temizIsim || temizIsim.length === 0) {
          temizIsim = member.user.username;
        }

        // Başına tagsız simgesi ekle
        let yeniIsim = `${tagsizSimgesi} ${temizIsim}`.replace(/\s{2,}/g, ' ').trim();

        // Discord isim limiti kontrolü
        if (yeniIsim.length > 32) {
          yeniIsim = yeniIsim.substring(0, 32).trim();
        }

        // İsim değiştiyse güncelle
        if (member.displayName !== yeniIsim && yeniIsim.length > 0) {
          await member.setNickname(yeniIsim).catch(() => { });
          isimDuzeltilenler++;
        }
      } catch (err) {
        hataSayisi++;
        console.error(`[TAGSIZ DUZENLE] Hata (${member.user.username}):`, err.message);
      }

      // Her 10 üyede bir veya son üyede progress bar'ı güncelle
      if (islenenUye % 10 === 0 || islenenUye === toplamUye) {
        try {
          await islemMesaji.edit({
            embeds: [new genEmbed()
              .setDescription(`İşlem devam ediyor...\nKelime olmayan tüm semboller kaldırılıyor ve başına tagsız simgesi (•) ekleniyor.\n\n${getProgressBar(islenenUye, toplamUye)}\n\`•\` İşlenen: \`${islenenUye}/${toplamUye}\`\n\`•\` Düzeltilen: \`${isimDuzeltilenler}\`\n\`•\` Hata: \`${hataSayisi}\``)
              .setColor("Blue")
            ]
          }).catch(() => { });
        } catch (err) {
          // Mesaj düzenleme hatası sessizce geç
        }
      }
    }

    // İşlem bitti mesajı
    let bitisEmbed = new genEmbed()
      .setDescription(`İşlem tamamlandı!

\`•\` İsimleri düzeltilen üye sayısı: \`${isimDuzeltilenler}\`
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


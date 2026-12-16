const { Client, EmbedBuilder, ChannelType, PermissionFlagsBits } = require("discord.js");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

async function getChannels(guildId) {
  try {
    const settings = await GUILD_SETTINGS.findOne({ guildID: guildId });
    if (!settings || !settings.Ayarlar || !settings.Ayarlar.etiketKanalı) return [];
    
    const etiketKanallari = Array.isArray(settings.Ayarlar.etiketKanalı) 
      ? settings.Ayarlar.etiketKanalı 
      : [settings.Ayarlar.etiketKanalı].filter(Boolean);
    
    // Mention formatındaki ID'leri temizle (sadece sayısal ID'yi al)
    const cleanedIDs = etiketKanallari.map(id => {
      const mentionMatch = String(id).match(/<#(\d+)>/);
      if (mentionMatch) {
        return mentionMatch[1];
      }
      return String(id);
    });
    
    // Eğer temizlenmiş ID'ler varsa, veritabanını güncelle
    if (cleanedIDs.some((id, index) => String(etiketKanallari[index]) !== id)) {
      await GUILD_SETTINGS.updateOne(
        { guildID: guildId },
        { $set: { "Ayarlar.etiketKanalı": cleanedIDs } }
      );
    }
    
    return cleanedIDs;
  } catch (err) {
    console.error('Kanal verileri yüklenirken bir hata oluştu:', err);
    return [];
  }
}

async function saveChannels(guildId, channelIDs) {
  try {
    // Mention formatındaki ID'leri temizle
    const cleanedIDs = channelIDs.map(id => {
      const mentionMatch = String(id).match(/<#(\d+)>/);
      if (mentionMatch) {
        return mentionMatch[1];
      }
      return String(id);
    });
    
    await GUILD_SETTINGS.updateOne(
      { guildID: guildId },
      { $set: { "Ayarlar.etiketKanalı": cleanedIDs } },
      { upsert: true }
    );
  } catch (err) {
    console.error('Kanal verileri kaydedilirken bir hata oluştu:', err);
  }
}

module.exports = {
  Isim: "reklamkanal",
  Komut: ["etiket", "etiketliste", "etiketkaldir"],
  Kullanim: "",
  Aciklama: "",
  Kategori: "-",
  Extend: true,

  onLoad: function(client) {
    // Event listener'ı sadece bir kez eklemek için kontrol
    if (client._etiketListenerAdded) return;
    client._etiketListenerAdded = true;

    client.on('guildMemberAdd', async (member) => {
      try {
        // Bot kontrolü
        if (member.user.bot) return;
        
        const guild = member.guild;
        const kanalIDs = await getChannels(guild.id);

        if (kanalIDs && kanalIDs.length > 0) {
          for (let kanalID of kanalIDs) {
            try {
              // Kanal ID'sini temizle (mention formatından ID çıkar)
              const mentionMatch = String(kanalID).match(/<#(\d+)>/);
              if (mentionMatch) {
                kanalID = mentionMatch[1];
              }
              
              let kanal = guild.channels.cache.get(kanalID);
              if (!kanal) {
                try {
                  const fetchedChannel = await guild.channels.fetch(kanalID);
                  if (fetchedChannel) {
                    kanal = fetchedChannel;
                  } else {
                    continue;
                  }
                } catch (fetchError) {
                  continue;
                }
              }
              
              if (!kanal) continue;
              
              if (kanal.type === ChannelType.GuildText) {
                // Kanal izinlerini kontrol et
                const permissions = kanal.permissionsFor(client.user);
                if (!permissions?.has(['SendMessages', 'ViewChannel'])) {
                  continue;
                }
                
                setTimeout(async () => {
                  try {
                    const message = await kanal.send(`${member} `);
                    setTimeout(() => {
                      message.delete().catch(() => {
                        // Mesaj zaten silinmiş veya bulunamıyor, sessizce görmezden gel
                      });
                    }, 1000); // 1 saniye sonra mesajı sil
                  } catch (error) {
                    // Mesaj gönderilemedi, sessizce görmezden gel
                  }
                }, 1000); // 1 saniye sonra mesajı gönder
              }
            } catch (error) {
              // Kanal işlenirken hata oluştu, devam et
              continue;
            }
          }
        }
      } catch (error) {
        console.error('[ETIKET] guildMemberAdd event hatası:', error);
      }
    });
  },

  onRequest: async function(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      const embedPermissionError = new EmbedBuilder()
        .setColor(getRandomColor())
        .setTitle('İzin Hatası')
        .setDescription('Bu komutu kullanma izniniz yok.')
        .setTimestamp();

      return message.channel.send({ embeds: [embedPermissionError] });
    }

    const guild = message.guild;

    if (!args[0] || args[0] === "liste") {
      const kanalIDs = await getChannels(guild.id);

      if (!kanalIDs || kanalIDs.length === 0) {
        const embedNoChannels = new EmbedBuilder()
          .setColor(getRandomColor())
          .setTitle('Kanal Listesi')
          .setDescription('Hiçbir kanal etiketlenmemiş.')
          .setTimestamp();

        return message.channel.send({ embeds: [embedNoChannels] });
      }

      const embedChannels = new EmbedBuilder()
        .setColor(getRandomColor())
        .setTitle('Etiketlenen Kanallar Listesi')
        .setDescription(kanalIDs.map(id => `<#${id}>`).join('\n'))
        .setTimestamp();

      const embedMessage = await message.channel.send({ embeds: [embedChannels] });

      setTimeout(() => {
        embedMessage.delete().catch(() => {
          // Mesaj zaten silinmiş, sessizce görmezden gel
        });
      }, 20000); // 20 saniye sonra embed mesajını sil

      return; // Uyarı mesajı gönderilmiyor
    } else if (args[0] === "kaldir") {
      if (args.length !== 2) {
        const embedUsageError = new EmbedBuilder()
          .setColor(getRandomColor())
          .setTitle('Kullanım Hatası')
          .setDescription('Kullanım: `.etiketkaldir kanalID`')
          .setTimestamp();

        return message.channel.send({ embeds: [embedUsageError] });
      }

      // Kanal ID'sini temizle (mention formatından ID çıkar)
      let kanalID = args[1];
      const mentionMatch = kanalID.match(/<#(\d+)>/);
      if (mentionMatch) {
        kanalID = mentionMatch[1];
      }

      if (!guild.channels.cache.has(kanalID)) {
        const embedInvalidChannel = new EmbedBuilder()
          .setColor(getRandomColor())
          .setTitle('Geçersiz Kanal ID')
          .setDescription('Geçerli bir kanal ID\'si belirtmelisiniz.')
          .setTimestamp();

        return message.channel.send({ embeds: [embedInvalidChannel] });
      }

      const kanalIDs = await getChannels(guild.id);
      if (!kanalIDs || !kanalIDs.includes(kanalID)) {
        const embedNotTagged = new EmbedBuilder()
          .setColor(getRandomColor())
          .setTitle('Kanal Etiketlenmemiş')
          .setDescription('Bu kanal etiketlenmemiş.')
          .setTimestamp();

        return message.channel.send({ embeds: [embedNotTagged] });
      }

      const filteredKanalIDs = kanalIDs.filter(id => id !== kanalID);
      await saveChannels(guild.id, filteredKanalIDs);

      const embedSuccess = new EmbedBuilder()
        .setColor(getRandomColor())
        .setDescription(`<#${kanalID}> adlı kanal başarıyla Etiketlenen kanallar listesinden kaldırıldı.`)
        .setTimestamp();

      return message.channel.send({ embeds: [embedSuccess] });
    } else if (args[0] === "ekle") {
      if (args.length < 2) {
        const embedUsageError = new EmbedBuilder()
          .setColor(getRandomColor())
          .setTitle('Kullanım Hatası')
          .setDescription('Kullanım: `.etiket ekle kanalID1 kanalID2 ...`')
          .setTimestamp();

        return message.channel.send({ embeds: [embedUsageError] });
      }

      // Kanal ID'lerini temizle (mention formatından veya mention'dan ID çıkar)
      const kanalIDs = args.slice(1).map(id => {
        // Eğer mention formatındaysa (<#ID>) ID'yi çıkar
        const mentionMatch = id.match(/<#(\d+)>/);
        if (mentionMatch) return mentionMatch[1];
        // Eğer sadece sayısal ID ise direkt kullan
        if (/^\d+$/.test(id)) return id;
        // Geçersiz format
        return null;
      }).filter(id => id !== null);

      if (kanalIDs.length === 0) {
        const embedInvalidFormat = new EmbedBuilder()
          .setColor(getRandomColor())
          .setTitle('Geçersiz Format')
          .setDescription('Geçerli kanal ID\'leri veya mention\'lar belirtmelisiniz.')
          .setTimestamp();

        return message.channel.send({ embeds: [embedInvalidFormat] });
      }

      const existingKanalIDs = await getChannels(guild.id);
      // Mevcut ID'leri de temizle (eğer mention formatındaysa)
      const cleanedExisting = existingKanalIDs.map(id => {
        const mentionMatch = String(id).match(/<#(\d+)>/);
        if (mentionMatch) return mentionMatch[1];
        return String(id);
      });
      
      const newKanalIDs = kanalIDs.filter(id => !cleanedExisting.includes(id));

      if (newKanalIDs.length === 0) {
        const embedAlreadyTagged = new EmbedBuilder()
          .setColor(getRandomColor())
          .setTitle('Kanal Zaten Eklenmiş')
          .setDescription('Bu kanallar zaten Etiketlenen kanallar listesinde yer alıyor.')
          .setTimestamp();

        return message.channel.send({ embeds: [embedAlreadyTagged] });
      }

      const updatedKanalIDs = [...cleanedExisting, ...newKanalIDs];
      await saveChannels(guild.id, updatedKanalIDs);

      const embedSuccess = new EmbedBuilder()
        .setColor(getRandomColor())
        .setDescription(`${newKanalIDs.map(id => `<#${id}>`).join(', ')} adlı kanallar başarıyla Etiketlenen kanallar listesine eklendi.`)
        .setTimestamp();

      return message.channel.send({ embeds: [embedSuccess] });
    } else {
      const embedUsageError = new EmbedBuilder()
        .setColor(getRandomColor())
        .setTitle('Kullanım Hatası')
        .setDescription('Kullanım: `.etiket kanal1ID kanal2ID ...`, `.etiketliste`, `.etiketkaldir kanalID` veya `.etiket ekle kanalID1 kanalID2 ...`')
        .setTimestamp();

      return message.channel.send({ embeds: [embedUsageError] });
    }
  }
};

function getRandomColor() {
  // Rastgele renk üretmek için
  const letters = '0123456789ABCDEF';
  let color = '#';
  for (let i = 0; i < 6; i++) {
    color += letters[Math.floor(Math.random() * 16)];
  }
  return color;
}

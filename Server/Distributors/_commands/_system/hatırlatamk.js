const { Client, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ChannelType, MessageFlags } = require("discord.js");
const REMINDERS = require("../../../../Global/Databases/Schemas/Plugins/Guild.Reminders");
// Hatırlatıcı ekleme sürecinde pending işlemler
const pendingReminders = new Map();
// Hatırlatıcı kaldırma süreci için pendingRemoval nesnesi
const pendingRemoval = new Map();

// Zaman modunda kullanılacak zaman dilimleri (milisaniye cinsinden)
const zamanMap = {
  '10sn': 10 * 1000,
  '10dk': 10 * 60 * 1000,
  '20dk': 20 * 60 * 1000,
  '30dk': 30 * 60 * 1000,
  '40dk': 40 * 60 * 1000,
  '60dk': 60 * 60 * 1000
};

// Mesaj silme süreleri (milisaniye cinsinden)
const deleteTimeMap = {
  'silinmesin': null,
  '30sn': 30 * 1000,
  '1dk': 60 * 1000,
  '2dk': 2 * 60 * 1000,
  '5dk': 5 * 60 * 1000,
  '10dk': 10 * 60 * 1000,
  '30dk': 30 * 60 * 1000
};

module.exports = {
  Isim: "hatırlatıcı",
  Komut: ["hatırlatıcı", "hatırlatıcı ekle", "hatırlatıcı kaldır"],
  Kullanim: ".hatırlatıcı ekle <kanalID> <mesaj>  |  .hatırlatıcı kaldır",
  Aciklama: "Hatırlatıcı ekleme ve kaldırma. İnteraktif buton ve menü sistemi ile mod (zaman veya aktiflik) ayarlanır.",
  Kategori: "-",
  Extend: true,

  onLoad: function(client) {
    client.on('clientReady', async () => {
      console.log("Hatırlatıcı sistemi çalışıyor... (Sistem yeniden aktif)");
      
      // Bot başladığında silinmiş kanallar için temizlik yap
      const allReminders = await REMINDERS.find({});
      for (const reminder of allReminders) {
        const guild = client.guilds.cache.get(reminder.guildID);
        if (!guild) {
          await REMINDERS.findByIdAndDelete(reminder._id);
          continue;
        }
        const channel = guild.channels.cache.get(reminder.channelID);
        if (!channel) {
          await REMINDERS.findByIdAndDelete(reminder._id);
        }
      }
      
      // Zaman tabanlı hatırlatıcı kontrolü: her 10 saniyede bir çalışır.
      setInterval(async () => {
        const now = Date.now();
        const timeReminders = await REMINDERS.find({ type: "time", nextTimestamp: { $lte: now } });
        
        for (const reminder of timeReminders) {
          const guild = client.guilds.cache.get(reminder.guildID);
          if (!guild) {
            await REMINDERS.findByIdAndDelete(reminder._id);
            continue;
          }
          
          const channel = guild.channels.cache.get(reminder.channelID);
          if (channel && (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement || channel.type === ChannelType.PublicThread || channel.type === ChannelType.PrivateThread || channel.type === ChannelType.AnnouncementThread)) {
            const sentMessage = await channel.send(reminder.message).catch(console.error);
            // Mesajı belirlenen süre sonra sil (eğer deleteAfter null değilse)
            if (sentMessage && sentMessage.deletable && reminder.deleteAfter !== null && reminder.deleteAfter !== undefined) {
              setTimeout(() => {
                sentMessage.delete().catch(() => {});
              }, reminder.deleteAfter);
            }
            await REMINDERS.updateOne(
              { _id: reminder._id },
              { $set: { nextTimestamp: now + reminder.interval } }
            );
          } else {
            // Kanal bulunamadıysa hatırlatıcıyı sil
            await REMINDERS.findByIdAndDelete(reminder._id);
          }
        }
      }, 10000);
    });
    
    // Kanal silindiğinde hatırlatıcıyı temizle
    client.on('channelDelete', async (channel) => {
      if (channel.guild) {
        const reminderId = `${channel.guild.id}_${channel.id}`;
        await REMINDERS.findByIdAndDelete(reminderId).catch(() => {});
      }
    });
    
    // Aktiflik modunda: Kanalda gelen her mesajı sayarız.
    client.on('messageCreate', async (message) => {
      if (message.author.bot || !message.guild || !message.channel) return;
      
      const reminderId = `${message.guild.id}_${message.channel.id}`;
      const reminder = await REMINDERS.findOne({ _id: reminderId, type: "active" });
      
      if (reminder) {
        const newCount = (reminder.count || 0) + 1;
        // Belirlenen eşik aşıldığında mesaj gönder ve sayaç sıfırlansın.
        if (newCount >= reminder.threshold) {
          const sentMessage = await message.channel.send(reminder.message).catch(console.error);
          // Mesajı belirlenen süre sonra sil (eğer deleteAfter null değilse)
          if (sentMessage && sentMessage.deletable && reminder.deleteAfter !== null && reminder.deleteAfter !== undefined) {
            setTimeout(() => {
              sentMessage.delete().catch(() => {});
            }, reminder.deleteAfter);
          }
          await REMINDERS.updateOne(
            { _id: reminderId },
            { $set: { count: 0 } }
          );
        } else {
          // Sadece sayacı artır
          await REMINDERS.updateOne(
            { _id: reminderId },
            { $set: { count: newCount } }
          );
        }
      }
    });
    
    // İnteraktif menü ve buton işlemleri
    client.on('interactionCreate', async (interaction) => {
      if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
      
      const emojiler = global.emojiler || global._emojis || {};
      const prefix = interaction.guild?.emojiGöster(emojiler.Iptal) || "";
      
      const userId = interaction.user.id;
      
      // Hatırlatıcı ekleme sürecindeki pending işlemler
      if (pendingReminders.has(userId)) {
        const pending = pendingReminders.get(userId);
        
        // Butonla mod seçimi: 'modeSelect_time' veya 'modeSelect_active'
        if (interaction.isButton() && (interaction.customId === 'modeSelect_time' || interaction.customId === 'modeSelect_active')) {
          const selected = interaction.customId.split('_')[1]; // "time" veya "active"
          pending.mode = selected;
          let replyText = "";
          let components = [];
          if (selected === 'time') {
            replyText = "Zaman modunu seçtiniz.";
            components.push(new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId('timeSelect')
                .setPlaceholder('Zaman aralığını seçin')
                .addOptions([
                  { label: '10sn', value: '10sn' , emoji: "SafeMember" },
                  { label: '10dk', value: '10dk' , emoji: "SafeMember" },
                  { label: '20dk', value: '20dk' , emoji: "SafeMember" },
                  { label: '30dk', value: '30dk' , emoji: "SafeMember" },
                  { label: '40dk', value: '40dk' , emoji: "SafeMember" },
                  { label: '60dk', value: '60dk' , emoji: "SafeMember" },
                ])
            ));
          } else if (selected === 'active') {
            replyText = "Aktiflik modunu seçtiniz.";
            components.push(new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId('activeSelect')
                .setPlaceholder('Mesaj eşiğini seçin')
                .addOptions([
                  { label: '25', value: '25', emoji: "wortex_stat" },
                  { label: '50', value: '50' , emoji: "wortex_stat" },
                  { label: '75', value: '75', emoji: "wortex_stat" },
                  { label: '100', value: '100' , emoji: "wortex_stat" },
                  { label: '125', value: '125' , emoji: "wortex_stat" },
                  { label: '150', value: '150' , emoji: "wortex_stat" },
                  { label: '175', value: '175' , emoji: "wortex_stat" },
                  { label: '200', value: '200', emoji: "wortex_stat" },
                  { label: '225', value: '225' , emoji: "wortex_stat" },
                  { label: '250', value: '250' , emoji: "wortex_stat" },
                ])
            ));
          }
          // Mesaj silme süresi seçimi ekle
          components.push(new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId('deleteSelect')
              .setPlaceholder('Mesaj silme süresini seçin (opsiyonel)')
              .addOptions([
                { label: 'Silinmesin', value: 'silinmesin', emoji: "Details" },
                { label: '30 Saniye', value: '30sn', emoji: "SafeMember" },
                { label: '1 Dakika', value: '1dk', emoji: "SafeMember" },
                { label: '2 Dakika', value: '2dk', emoji: "SafeMember" },
                { label: '5 Dakika', value: '5dk', emoji: "SafeMember" },
                { label: '10 Dakika', value: '10dk', emoji: "SafeMember" },
                { label: '30 Dakika', value: '30dk', emoji: "SafeMember" },
              ])
          ));
          // Emoji helper fonksiyonu
          const getEmojiId = (emojiKey) => {
            const emoji = interaction.guild.emojiGöster(emojiler[emojiKey]);
            if (!emoji) return null;
            if (typeof emoji === 'object' && emoji.id) return emoji.id;
            if (typeof emoji === 'string') {
              const match = emoji.match(/:(\d+)>/);
              if (match) return match[1];
              if (/^\d+$/.test(emoji)) return emoji;
            }
            return null;
          };
          
          const saveEmoji = getEmojiId("Onay") || getEmojiId("miniicon") || "Details";
          
          // Her durumda kaydet butonunu ekleyelim.
          components.push(new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId('saveReminder')
              .setLabel('Kaydet Ve Başla')
              .setEmoji(saveEmoji)
              .setStyle(ButtonStyle.Success)
          ));
          await interaction.update({ content: replyText, components: components });
          interaction.followUp({ content: `${selected === 'time' ? "Zaman" : "Aktiflik"} modu seçildi.`, flags: MessageFlags.Ephemeral });
        }
        else if (interaction.isStringSelectMenu() && interaction.customId === 'timeSelect') {
          const selected = interaction.values[0];
          pending.interval = zamanMap[selected];
          await interaction.update({ content: `Hatırlatıcı ${selected} aralığı ile ayarlandı.`, components: interaction.message.components });
          interaction.followUp({ content: `${selected} zamanlı olarak ayarlandı.`, flags: MessageFlags.Ephemeral });
        }
        else if (interaction.isStringSelectMenu() && interaction.customId === 'activeSelect') {
          const selected = interaction.values[0];
          pending.threshold = parseInt(selected);
          await interaction.update({ content: `Hatırlatıcı ${selected} mesaj eşiği ile ayarlandı.`, components: interaction.message.components });
          interaction.followUp({ content: `${selected} mesaj eşiği olarak ayarlandı.`, flags: MessageFlags.Ephemeral });
        }
        else if (interaction.isStringSelectMenu() && interaction.customId === 'deleteSelect') {
          const selected = interaction.values[0];
          pending.deleteAfter = deleteTimeMap[selected];
          const deleteText = selected === 'silinmesin' ? 'Silinmeyecek' : `${selected} sonra silinecek`;
          await interaction.update({ content: `Mesaj silme süresi: ${deleteText}`, components: interaction.message.components });
          interaction.followUp({ content: `Mesaj ${deleteText.toLowerCase()}.`, flags: MessageFlags.Ephemeral });
        }
        else if (interaction.isButton() && interaction.customId === 'saveReminder') {
          if (!pending.mode) {
            return interaction.reply({ content: `Lütfen önce modunuzu seçin. ${prefix}`, flags: MessageFlags.Ephemeral });
          }
          if (pending.mode === 'time' && !pending.interval) {
            return interaction.reply({ content: `Lütfen zaman aralığınızı seçin. ${prefix}`, flags: MessageFlags.Ephemeral });
          }
          if (pending.mode === 'active' && !pending.threshold) {
            return interaction.reply({ content: `Lütfen mesaj eşiğinizi seçin. ${prefix}`, flags: MessageFlags.Ephemeral });
          }
          const guildID = interaction.guild.id;
          const channelID = pending.channelID;
          
          // Kanal kontrolü
          const channel = interaction.guild.channels.cache.get(channelID);
          if (!channel || (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement)) {
            pendingReminders.delete(userId);
            return interaction.reply({ content: `Belirtilen kanal bulunamadı veya geçersiz. ${prefix}`, flags: MessageFlags.Ephemeral });
          }
          
          const reminderId = `${guildID}_${channelID}`;
          
          // Eğer bu kanalda zaten hatırlatıcı varsa güncelle, yoksa oluştur
          let reminderData = {
            _id: reminderId,
            guildID: guildID,
            channelID: channelID,
            message: pending.message,
            deleteAfter: pending.deleteAfter !== undefined ? pending.deleteAfter : null
          };
          
          if (pending.mode === 'time') {
            reminderData.type = "time";
            reminderData.interval = pending.interval;
            reminderData.nextTimestamp = Date.now() + pending.interval;
          } else if (pending.mode === 'active') {
            reminderData.type = "active";
            reminderData.threshold = pending.threshold;
            reminderData.count = 0;
          }
          
          const existingReminder = await REMINDERS.findById(reminderId);
          await REMINDERS.findOneAndUpdate(
            { _id: reminderId },
            reminderData,
            { upsert: true, new: true }
          );
          
          pendingReminders.delete(userId);
          const actionText = existingReminder ? "güncellendi" : "ayarlandı";
          const onayEmoji = interaction.guild.emojiGöster(emojiler.Onay) || "✅";
          const miniiconEmoji = interaction.guild.emojiGöster(emojiler.miniicon) || "📌";
          await interaction.update({
            content: `${onayEmoji} **Hatırlatıcı ${actionText}!**\n\n**Mod:** ${pending.mode === 'time' ? "Zaman Tabanlı" : "Aktiflik Tabanlı"}\n**Kanal:** ${miniiconEmoji} <#${channelID}>\n${miniiconEmoji} **Mesaj:** ${pending.message}`,
            components: []
          });
          
        }
      }
      
      // Hatırlatıcı kaldırma işlemleri
      if (pendingRemoval.has(userId)) {
        const removalData = pendingRemoval.get(userId);
        // Seçilen hatırlatıcıyı kaldırmak için select menü işlemi
        if (interaction.isStringSelectMenu() && interaction.customId === 'removeSelect') {
          const selectedChannel = interaction.values[0];
          const guildID = interaction.guild.id;
          const reminderId = `${guildID}_${selectedChannel}`;
          
          const reminder = await REMINDERS.findByIdAndDelete(reminderId);
          if (reminder) {
            pendingRemoval.delete(userId);
            const onayEmoji = interaction.guild.emojiGöster(emojiler.Onay) || "✅";
            return interaction.update({ content: `${onayEmoji} Hatırlatıcı başarıyla kaldırıldı. ${prefix}`, components: [] });
          } else {
            pendingRemoval.delete(userId);
            return interaction.reply({ content: `Belirtilen kanalda hatırlatıcı bulunamadı. ${prefix}`, flags: MessageFlags.Ephemeral });
          }
        }
      }
      
 
      if (interaction.isButton() && (interaction.customId === 'removeType_time' || interaction.customId === 'removeType_active')) {
        const selectedType = interaction.customId.split('_')[1]; 
        const guildID = interaction.guild.id;
        
        const guildReminders = await REMINDERS.find({ guildID: guildID, type: selectedType });
        if (!guildReminders || guildReminders.length === 0) {
          pendingRemoval.delete(userId);
          return interaction.reply({ content: `Bu sunucuda kaldırılacak hatırlatıcı bulunamadı. ${prefix}`, flags: MessageFlags.Ephemeral });
        }
  
        const filteredOptions = [];
        for (const reminder of guildReminders) {
          const channel = interaction.guild.channels.cache.get(reminder.channelID);
          // Kanal silinmişse hatırlatıcıyı temizle
          if (!channel) {
            await REMINDERS.findByIdAndDelete(reminder._id);
            continue;
          }
          filteredOptions.push({
            label: channel.name,
            value: reminder.channelID,
            description: reminder.message.length > 100 ? reminder.message.substring(0, 97) + '...' : reminder.message
          });
        }
        
        if (filteredOptions.length === 0) {
          pendingRemoval.delete(userId);
          return interaction.update({ content: `Seçtiğiniz (${selectedType === 'time' ? "Zaman" : "Aktiflik"}) tipte hatırlatıcı bulunamadı.`, components: [] });
        }
      
        const removeSelectRow = new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId('removeSelect')
            .setPlaceholder(`Kaldırmak istediğiniz ${selectedType === 'time' ? "zaman" : "aktiflik"} hatırlatıcıyı seçin`)
            .addOptions(filteredOptions)
        );
        await interaction.update({ content: `Lütfen kaldırmak istediğiniz ${selectedType === 'time' ? "zaman" : "aktiflik"} hatırlatıcıyı seçin:`, components: [removeSelectRow] });
      }
    });
  },

  onRequest: async function(client, message, args) {
    const emojiler = global.emojiler || global._emojis || {};
    const prefix = message.guild.emojiGöster(emojiler.Iptal) || "";
    
    // Komutları sadece sunucu yöneticileri kullanabilsin.
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply(`Bu komutu kullanabilmek için yönetici yetkisine sahip olmanız gerekiyor. ${prefix}`);
    }
    

    if (args[0] === "ekle") {
      if (args.length < 3) {
        return message.reply(`Kullanım: \`${global.sistem.botSettings.Prefixs[0]}hatırlatıcı ekle <kanalID> <mesaj>\` veya \`${global.sistem.botSettings.Prefixs[0]}hatırlatıcı kaldır\` ${prefix}`);
      }
      const channelID = args[1];
      const channel = message.guild.channels.cache.get(channelID);
      if (!channel || (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement)) {
        return message.reply(`Belirtilen kanal bulunamadı veya geçersiz. ${prefix}`);
      }
      const reminderMessage = args.slice(2).join(' ');
      if (!reminderMessage || reminderMessage.length === 0) {
        return message.reply(`Hatırlatıcı mesajı boş olamaz. ${prefix}`);
      }
      pendingReminders.set(message.author.id, {
        channelID: channelID,
        message: reminderMessage,
        mode: null,
        interval: null,
        threshold: null
      });

      // Emoji helper fonksiyonu
      const getEmojiId = (emojiKey) => {
        const emoji = message.guild.emojiGöster(emojiler[emojiKey]);
        if (!emoji) return null;
        if (typeof emoji === 'object' && emoji.id) return emoji.id;
        if (typeof emoji === 'string') {
          const match = emoji.match(/:(\d+)>/);
          if (match) return match[1];
          if (/^\d+$/.test(emoji)) return emoji;
        }
        return null;
      };
      
      const timeEmoji = getEmojiId("sarıYıldız") || getEmojiId("miniicon") || "ayarlar";
      const activeEmoji = getEmojiId("Görev.Mesaj") || getEmojiId("miniicon") || "ayarlar";
      const miniiconEmoji = message.guild.emojiGöster(emojiler.miniicon) || "📌";
      
      const modeSelectRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('modeSelect_time')
          .setLabel('Zaman Tabanlı')
          .setEmoji(timeEmoji)
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId('modeSelect_active')
          .setLabel('Aktiflik Tabanlı')
          .setEmoji(activeEmoji)
          .setStyle(ButtonStyle.Danger)
      );
      return message.channel.send({
        content: `**Kanal:** ${miniiconEmoji} <#${channelID}>\n**Mesaj:** ${reminderMessage}\n\nLütfen modunuzu seçin.`,
        components: [modeSelectRow]
      });
    }
   
    else if (args[0] === "kaldır") {
      const guildReminders = await REMINDERS.find({ guildID: message.guild.id });
      if (!guildReminders || guildReminders.length === 0) {
        return message.reply(`Bu sunucuda kaldırılacak hatırlatıcı bulunamadı. ${prefix}`);
      }
   
      // Emoji helper fonksiyonu
      const getEmojiId = (emojiKey) => {
        const emoji = message.guild.emojiGöster(emojiler[emojiKey]);
        if (!emoji) return null;
        if (typeof emoji === 'object' && emoji.id) return emoji.id;
        if (typeof emoji === 'string') {
          const match = emoji.match(/:(\d+)>/);
          if (match) return match[1];
          if (/^\d+$/.test(emoji)) return emoji;
        }
        return null;
      };
      
      const removeEmoji = getEmojiId("Iptal") || getEmojiId("miniicon") || "Block";
      
      pendingRemoval.set(message.author.id, {});
      const removeTypeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('removeType_time')
          .setLabel('Zaman Tabanlı')
          .setEmoji(removeEmoji)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('removeType_active')
          .setLabel('Aktiflik Tabanlı')
          .setEmoji(removeEmoji)
          .setStyle(ButtonStyle.Secondary)
      );
      return message.channel.send({
        content: "Kaldırmak istediğiniz hatırlatıcı tipini seçin:",
        components: [removeTypeRow]
      });
    }
    else {
      return message.reply(`Geçerli bir alt komut belirtin: \`ekle\` veya \`kaldır\` ${prefix}`);
    }
  }
};

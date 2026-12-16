const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits, ChannelType, Colors, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const sistem = require('../../../../Global/Settings/_system.json');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

function isExemptMember(member) {
    const owners = sistem.OWNERS || [];
    if (owners.includes(member.id)) return true;
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    const staff = (global.ayarlar && global.ayarlar.staff) ? global.ayarlar.staff : [];
    if (staff.includes(member.id)) return true;
    const r = global.roller || {};
    if (r.kurucuRolleri && r.kurucuRolleri.some(x => member.roles.cache.has(x))) return true;
    return false;
}

const serverId = sistem.SERVER.ID        

// MongoDB'den sistem durumunu alan fonksiyon
async function getSystemEnabled() {
  try {
    const guildData = await GUILD_SETTINGS.findOne({ guildID: serverId });
    if (guildData && guildData.Ayarlar && typeof guildData.Ayarlar.streamGuardEnabled === 'boolean') {
      return guildData.Ayarlar.streamGuardEnabled;
    }
    return false; // Varsayılan değer
  } catch (err) {
    console.error("StreamGuard ayarı okunurken hata:", err);
    return false;
  }
}

// MongoDB'den kaynak kategori ID'sini alan fonksiyon
async function getSourceCategoryId() {
  try {
    const guildData = await GUILD_SETTINGS.findOne({ guildID: serverId });
    if (guildData && guildData.Ayarlar && guildData.Ayarlar.publicKategorisi) {
      return guildData.Ayarlar.publicKategorisi;
    }
    return null;
  } catch (err) {
    console.error("Public kategori ID okunurken hata:", err);
    return null;
  }
}

// MongoDB'den hedef kategori ID'sini alan fonksiyon
async function getTargetCategoryId() {
  try {
    const guildData = await GUILD_SETTINGS.findOne({ guildID: serverId });
    if (guildData && guildData.Ayarlar && guildData.Ayarlar.streamerKategorisi) {
      return guildData.Ayarlar.streamerKategorisi;
    }
    return null;
  } catch (err) {
    console.error("Streamer kategori ID okunurken hata:", err);
    return null;
  }
}

// Kanal izinlerini geçici olarak saklamak için Map
const originalStreamPermissions = new Map();

module.exports = {
  Isim: "sgc",
  Komut: ["sg_random", "streamguard_random", "sgc"],
  Kullanim: "sgc",
  Aciklama: "Kaynak kategori içerisindeki herhangi bir ses kanalında yayın açan kullanıcıyı 30 saniye sonra hedef kategorideki rastgele ses kanalına taşır. Hedef kategoride aynı kanalda iki kişi yayın açılırsa, ikinci kullanıcının bağlantısı kesilir ve uyarı mesajı ilgili sohbet kanalına gönderilir.",
  Kategori: "kurucu",
  Extend: true,

  /**
   * @param {Client} client 
   */
  onLoad: function (client) {
    client.on("voiceStateUpdate", async (oldState, newState) => {
      if (newState.guild.id !== serverId) return;
      
      // MongoDB'den güncel durumu kontrol et
      const systemEnabled = await getSystemEnabled();
      if (!systemEnabled) return;

      // MongoDB'den kategori ID'lerini al
      const sourceCategoryId = await getSourceCategoryId();
      const targetCategoryId = await getTargetCategoryId();
      
      if (!sourceCategoryId || !targetCategoryId) return;

      if (
        newState.channel &&
        newState.channel.parentId === targetCategoryId &&
        newState.streaming &&
        newState.member
      ) {
  
        const channelId = newState.channel.id;
        if (!originalStreamPermissions.has(channelId)) {
 
          const perms = {};
          perms[ newState.guild.roles.everyone.id ] = newState.channel.permissionOverwrites.cache.get(newState.guild.roles.everyone.id)?.allow.has(PermissionFlagsBits.Stream) ?? null;
          const streamerRoles = newState.guild.roles.cache.filter(role =>
            role.name.toLowerCase().includes("streamer")
          );
          for (const [roleId, role] of streamerRoles) {
            perms[roleId] = newState.channel.permissionOverwrites.cache.get(roleId)?.allow.has(PermissionFlagsBits.Stream) ?? null;
          }
          originalStreamPermissions.set(channelId, perms);
        }

        try {
          await newState.channel.permissionOverwrites.edit(
            newState.guild.roles.everyone,
            { Stream: false }
          );
          const streamerRoles = newState.guild.roles.cache.filter(role =>
            role.name.toLowerCase().includes("streamer")
          );
          for (const [roleId, role] of streamerRoles) {
            await newState.channel.permissionOverwrites.edit(
              role,
              { Stream: false }
            );
          }
        } catch (err) {
          console.error("Yayın açma izni kapatılamadı:", err);
        }
   

        const streamingMembers = newState.channel.members.filter(member => member.voice.streaming);
        if (streamingMembers.size > 1 && !isExemptMember(newState.member)) {
          const warningMessage = `${newState.guild.emojiGöster(emojiler.unlem)} Aynı kanalda birden fazla yayın açılmasına izin verilmiyor! Bağlantın kesildi.`;
          try {
            await newState.member.voice.setChannel(null, "Hedef kanalda ikinci yayın açıldığı için bağlantın kesildi.");
          } catch (error) {
            console.error("Bağlantı kesme hatası:", error);
          }

          const associatedTextChannel = newState.guild.channels.cache.find(ch => 
            ch.type === ChannelType.GuildText &&
            ch.parentId === targetCategoryId &&
            ch.name === newState.channel.name
          );
          if (associatedTextChannel) {
            associatedTextChannel.send(`<@${newState.member.id}> ${warningMessage}`);
          } else {
            console.warn("İlgili metin kanalı bulunamadı!");
          }
          return; 
        }
      }
      
 
      if (!oldState.streaming && newState.streaming) {
        const voiceChannel = newState.channel;
        if (!voiceChannel) return;
      
        if (voiceChannel.parentId !== sourceCategoryId) return;

        if (isExemptMember(newState.member)) return;

        const otherStreaming = voiceChannel.members.filter(member => member.id !== newState.member.id && member.voice.streaming);
        if(otherStreaming.size > 0) {
          const warningMessage = `${newState.guild.emojiGöster(emojiler.unlem)} Sadece bir üye yayında olabilir! Yayın bağlantın kesildi.`;
          try {
            await newState.member.send(warningMessage);
          } catch (err) {
            console.error("DM gönderilemedi:", err);
          }
          if(newState.guild.systemChannel) {
            newState.guild.systemChannel.send(`<@${newState.member.id}> ${warningMessage}`);
          }
          try {
            await newState.member.voice.setChannel(null, "Aynı kanalda zaten yayında başka bir üye var, bağlantın kesildi.");
          } catch (error) {
            console.error("Bağlantı kesme hatası:", error);
          }
          return;
        }
        
   
        const dmContent = `${newState.guild.emojiGöster(emojiler.unlem)} Bu Public yayın açmak yasak!\nLütfen 30 saniye içinde yayını kapat.\nZaman: <t:${Number(String(Date.now()).substring(0, 10))}:R>`;
        const dmSection = new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Uyarı!\n\n${dmContent}`)
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder({
              media: {
                url: newState.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
              }
            })
          );
        const dmComponents = [
          new ContainerBuilder()
            .addSectionComponents(dmSection)
        ];
        try {
          await newState.member.send({ components: dmComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        } catch (err) {
          console.error("DM gönderilemedi:", err);
        }

     
        setTimeout(async () => {
          const member = newState.member;
          if (
            member.voice.channel &&
            member.voice.channel.parentId === sourceCategoryId &&
            member.voice.streaming
          ) {
           
            const targetVoiceChannels = member.guild.channels.cache.filter(
              (ch) => ch.type === ChannelType.GuildVoice && ch.parentId === targetCategoryId
            );
            
            if (targetVoiceChannels.size === 0) {
              console.error("Hedef kategoride ses kanalı bulunamadı!");
              return;
            }
            
         
            const randomChannel = targetVoiceChannels.size > 0 ? Array.from(targetVoiceChannels.values())[Math.floor(Math.random() * targetVoiceChannels.size)] : null;
            try {
              await member.voice.setChannel(randomChannel, "Yayın kapatılmadığı için taşındın.");
            } catch (error) {
              console.error("Taşıma hatası:", error);
            }
          }
        }, 30000); 
      }


      if (
        oldState.channel &&
        oldState.channel.parentId === targetCategoryId &&
        oldState.streaming && !newState.streaming
      ) {

        const stillStreaming = oldState.channel.members.some(member => member.voice.streaming);
        if (!stillStreaming) {
          try {
            const channelId = oldState.channel.id;
            const perms = originalStreamPermissions.get(channelId);
            if (perms) {
      
              await oldState.channel.permissionOverwrites.edit(
                oldState.guild.roles.everyone,
                { Stream: perms[oldState.guild.roles.everyone.id] }
              );
        
              for (const roleId in perms) {
                if (roleId !== oldState.guild.roles.everyone.id) {
                  await oldState.channel.permissionOverwrites.edit(
                    roleId,
                    { Stream: perms[roleId] }
                  );
                }
              }
              originalStreamPermissions.delete(channelId);
            } else {
       
              await oldState.channel.permissionOverwrites.edit(
                oldState.guild.roles.everyone,
                { Stream: null }
              );
              const streamerRoles = oldState.guild.roles.cache.filter(role =>
                role.name.toLowerCase().includes("streamer")
              );
              for (const [roleId, role] of streamerRoles) {
                await oldState.channel.permissionOverwrites.edit(
                  role,
                  { Stream: null }
                );
              }
            }
          } catch (err) {
            console.error("Yayın izni eski haline getirilemedi:", err);
          }
        }
      }
    });
  },

  /**
   * @param {Client} client 
   * @param {Message} message 
   * @param {Array<String>} args 
   */
  onRequest: async function (client, message, args) {

    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply("Bu komutu kullanmaya yetkin yok!");
    }
    
    // MongoDB'den güncel durumu oku
    const systemEnabled = await getSystemEnabled();
  
    const controlContent = `Bu sistem, belirlenen **kaynak kategori** içerisindeki ses kanallarında yayın açan kullanıcıları tespit eder. Eğer 30 saniye içinde yayını kapatmazlarsa, onları **hedef kategori** içerisindeki rastgele bir ses kanalına taşır.

Ayrıca, **hedef kategori** içerisindeki ses kanallarında aynı anda iki kişinin yayında olması durumunda, ikinci kullanıcının bağlantısı anında kesilir ve ilgili sohbet kanalına uyarı mesajı gönderilir.

Aşağıdaki butona tıklayarak sistemi açıp/kapatabilirsiniz.

*Sistem şu anda ${systemEnabled ? "AÇIK" : "KAPALI"}*`;

    const controlSection = new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## StreamGuard Kontrol Paneli\n\n${controlContent}`)
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder({
          media: {
            url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
          }
        })
      );

    const button = new ButtonBuilder()
      .setCustomId("toggle_system")
      .setLabel(systemEnabled ? "Sistem Açık (Tıklayarak Kapat)" : "Sistem Kapalı (Tıklayarak Aç)")
      .setStyle(systemEnabled ? ButtonStyle.Success : ButtonStyle.Danger);
    const row = new ActionRowBuilder().addComponents(button);
    
    const controlComponents = [
      new ContainerBuilder()
        .addSectionComponents(controlSection)
        .addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        )
        .addActionRowComponents(row)
    ];
    
    const msg = await message.channel.send({ components: controlComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    const collector = msg.createMessageComponentCollector({
      filter: (interaction) =>
        interaction.customId === "toggle_system" &&
        interaction.member.permissions.has(PermissionFlagsBits.Administrator),
      time: 60000 
    });
    collector.on("collect", async (interaction) => {
      // MongoDB'den mevcut durumu al
      const currentStatus = await getSystemEnabled();
      const newStatus = !currentStatus;
      
      // MongoDB'ye kaydet
      try {
        await GUILD_SETTINGS.findOneAndUpdate(
          { guildID: serverId },
          { $set: { "Ayarlar.streamGuardEnabled": newStatus } },
          { upsert: true }
        );
      } catch (err) {
        console.error("StreamGuard ayarı kaydedilirken hata:", err);
        return interaction.reply({ content: "Ayar kaydedilirken bir hata oluştu!", flags: MessageFlags.Ephemeral });
      }
      
      const updatedContent = `Bu sistem, belirlenen **kaynak kategori** içerisindeki ses kanallarında yayın açan kullanıcıları tespit eder. Eğer 30 saniye içinde yayını kapatmazlarsa, onları **hedef kategori** içerisindeki rastgele bir ses kanalına taşır.

Ayrıca, **hedef kategori** içerisindeki ses kanallarında aynı anda iki kişinin yayında olması durumunda, ikinci kullanıcının bağlantısı anında kesilir ve ilgili sohbet kanalına uyarı mesajı gönderilir.

Aşağıdaki butona tıklayarak sistemi açıp/kapatabilirsiniz.

*Sistem şu anda ${newStatus ? "AÇIK" : "KAPALI"}*`;

      const updatedSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## StreamGuard Kontrol Paneli\n\n${updatedContent}`)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: interaction.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
            }
          })
        );

      button.setLabel(newStatus ? "Sistem Açık (Tıklayarak Kapat)" : "Sistem Kapalı (Tıklayarak Aç)")
            .setStyle(newStatus ? ButtonStyle.Success : ButtonStyle.Danger);
      
      const updatedComponents = [
        new ContainerBuilder()
          .addSectionComponents(updatedSection)
          .addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
          )
          .addActionRowComponents(new ActionRowBuilder().addComponents(button))
      ];
      
      await interaction.update({ components: updatedComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    });
    collector.on("end", async () => {
      button.setDisabled(true);
      const endSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## StreamGuard Kontrol Paneli\n\n${controlContent}\n\n*Süre doldu, buton devre dışı bırakıldı.*`)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
            }
          })
        );
      const endComponents = [
        new ContainerBuilder()
          .addSectionComponents(endSection)
          .addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
          )
          .addActionRowComponents(new ActionRowBuilder().addComponents(button))
      ];
      await msg.edit({ components: endComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    });
  }
};

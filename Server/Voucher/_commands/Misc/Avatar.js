const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "avatar",
  Komut: ["av", "pp"],
  Kullanim: "avatar <@arven/ID>",
  Aciklama: "Belirtilen üyenin profil resmini büyültür.",
  Kategori: "diğer",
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

    // Kullanıcı seçimi: önce mention, sonra ID, sonra username arama, son olarak mesaj yazarı
    let victim = message.mentions.users.first();
    if (!victim && args.length > 0 && args[0]) {
      victim = client.users.cache.get(args[0]) || client.users.cache.filter(e => e.username.toLowerCase().includes(args.join(" ").toLowerCase())).first();
    }
    if (!victim) {
      victim = message.author;
    }

    let avatar = victim.avatarURL({ size: 2048 });
    let uye = message.guild.members.cache.get(victim.id);
    let guildAvatar = uye?.displayAvatarURL({ size: 2048, forceStatic: false });

    // Avatar'ların aynı olup olmadığını kontrol et
    const avatarsAreSame = guildAvatar && avatar && guildAvatar === avatar;

    // Sunucu avatar'ı varsa onu göster, yoksa genel avatar'ı göster
    let displayAvatar = (guildAvatar && !avatarsAreSame) ? guildAvatar : avatar;

    let buttons = [];

    // Genel avatar butonu (eğer sunucu avatar'ı gösteriliyorsa ve farklıysa)
    if (avatar && displayAvatar === guildAvatar && !avatarsAreSame) {
      let generalButton = new ButtonBuilder()
        .setCustomId(`avatar_general_${victim.id}`)
        .setLabel(`Genel Avatar`)
        .setStyle(ButtonStyle.Primary);
      buttons.push(generalButton);
    }

    // Sunucu avatar butonu (eğer genel avatar gösteriliyorsa ve sunucu avatar'ı varsa ve farklıysa)
    if (guildAvatar && !avatarsAreSame && displayAvatar === avatar) {
      let guildButton = new ButtonBuilder()
        .setCustomId(`avatar_guild_${victim.id}`)
        .setLabel(`Sunucu Avatarı`)
        .setStyle(ButtonStyle.Primary);
      buttons.push(guildButton);
    }

    // Link butonları - eğer avatar'lar aynıysa sadece bir link butonu göster
    if (avatar) {
      if (avatarsAreSame) {
        // Avatar'lar aynıysa sadece bir link butonu
        let urlButton = new ButtonBuilder()
          .setURL(avatar)
          .setLabel(`Avatar Link`)
          .setStyle(ButtonStyle.Link);
        buttons.push(urlButton);
      } else {
        // Avatar'lar farklıysa her ikisi için de link butonu
        let urlButton = new ButtonBuilder()
          .setURL(avatar)
          .setLabel(`Genel Avatar Link`)
          .setStyle(ButtonStyle.Link);
        buttons.push(urlButton);

        if (guildAvatar && guildAvatar !== avatar) {
          let guildUrlButton = new ButtonBuilder()
            .setURL(guildAvatar)
            .setLabel(`Sunucu Avatar Link`)
            .setStyle(ButtonStyle.Link);
          buttons.push(guildUrlButton);
        }
      }
    }

    let urlOptions = null;
    if (buttons.length > 0) {
      urlOptions = new ActionRowBuilder().addComponents(buttons);
    }

    embed
      .setAuthor({ name: victim.tag, iconURL: displayAvatar })
      .setImage(displayAvatar)

    if (uye) uye._views()

    const replyOptions = { embeds: [embed], allowedMentions: { parse: [] } };
    if (urlOptions) {
      replyOptions.components = [urlOptions];
    }

    const sentMessage = await message.reply(replyOptions);

    // Buton interaksiyonları için collector
    if (buttons.some(btn => btn.data.custom_id)) {
      const collector = sentMessage.createMessageComponentCollector({
        filter: (i) => i.user.id === message.author.id && (i.customId.startsWith('avatar_general_') || i.customId.startsWith('avatar_guild_')),
        time: 60000
      });

      collector.on('collect', async (interaction) => {
        let newDisplayAvatar = displayAvatar;

        if (interaction.customId.startsWith('avatar_general_')) {
          newDisplayAvatar = avatar;
        } else if (interaction.customId.startsWith('avatar_guild_')) {
          newDisplayAvatar = guildAvatar;
        }

        let newEmbed = new genEmbed()
          .setAuthor({ name: victim.tag, iconURL: newDisplayAvatar })
          .setImage(newDisplayAvatar);

        // Avatar'ların aynı olup olmadığını kontrol et
        const avatarsAreSame = guildAvatar && avatar && guildAvatar === avatar;

        // Butonları güncelle
        let newButtons = [];
        if (avatar && newDisplayAvatar === guildAvatar && !avatarsAreSame) {
          let generalButton = new ButtonBuilder()
            .setCustomId(`avatar_general_${victim.id}`)
            .setLabel(`Genel Avatar`)
            .setStyle(ButtonStyle.Primary);
          newButtons.push(generalButton);
        }

        if (guildAvatar && !avatarsAreSame && newDisplayAvatar === avatar) {
          let guildButton = new ButtonBuilder()
            .setCustomId(`avatar_guild_${victim.id}`)
            .setLabel(`Sunucu Avatarı`)
            .setStyle(ButtonStyle.Primary);
          newButtons.push(guildButton);
        }

        // Link butonları - eğer avatar'lar aynıysa sadece bir link butonu göster
        if (avatar) {
          if (avatarsAreSame) {
            // Avatar'lar aynıysa sadece bir link butonu
            let urlButton = new ButtonBuilder()
              .setURL(avatar)
              .setLabel(`Avatar Link`)
              .setStyle(ButtonStyle.Link);
            newButtons.push(urlButton);
          } else {
            // Avatar'lar farklıysa her ikisi için de link butonu
            let urlButton = new ButtonBuilder()
              .setURL(avatar)
              .setLabel(`Genel Avatar Link`)
              .setStyle(ButtonStyle.Link);
            newButtons.push(urlButton);

            if (guildAvatar && guildAvatar !== avatar) {
              let guildUrlButton = new ButtonBuilder()
                .setURL(guildAvatar)
                .setLabel(`Sunucu Avatar Link`)
                .setStyle(ButtonStyle.Link);
              newButtons.push(guildUrlButton);
            }
          }
        }

        let newUrlOptions = null;
        if (newButtons.length > 0) {
          newUrlOptions = new ActionRowBuilder().addComponents(newButtons);
        }

        const newReplyOptions = { embeds: [newEmbed], allowedMentions: { parse: [] } };
        if (newUrlOptions) {
          newReplyOptions.components = [newUrlOptions];
        }

        await interaction.update(newReplyOptions);
      });

      collector.on('end', () => {
        // Collector bittiğinde mesajı sil
        sentMessage.delete().catch(() => { });
      });
    }
  }
};
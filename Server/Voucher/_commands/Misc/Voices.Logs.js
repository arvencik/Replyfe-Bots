const { Client, Message, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, MessageFlags, TextDisplayBuilder, ContainerBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require("discord.js"); const { ChannelType } = require("discord.js");

const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "seslog",
  Komut: ["voicelog", "seslogu", "voicelogs"],
  Kullanim: "seslog Arven ",
  Aciklama: "Bir üyenin rol geçmişini görüntüler.",
  Kategori: "yönetim",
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

  onRequest: async function (client, message, args, editMessage) {
    if (!roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let uye = message.mentions.users.first() || message.guild.members.cache.get(args[0]) || (args.length > 0 ? client.users.cache.filter(e => e.username.toLowerCase().includes(args.join(" ").toLowerCase())).first() : message.author) || message.author;
    if (!uye) return message.reply({ content: cevaplar.üyeyok, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    uye = message.guild.members.cache.get(uye.id)
    Users.findOne({ _id: uye.id }, async (err, res) => {
      if (!res) {
        const avatarURL = uye.user.avatarURL({});
        return message.channel.send({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli üyenin geçmiş ses bilgileri bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500));
      }
      if (!res.Voices) {
        const avatarURL = uye.user.avatarURL({});
        return message.channel.send({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli üyenin geçmiş ses bilgileri bulunamadı.`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500));
      }
      let pages = res.Voices.sort((a, b) => b.date - a.date).chunk(10);
      var currentPage = 1
      if (!pages && !pages.length || !pages[currentPage - 1]) {
        const avatarURL = uye.user.avatarURL({});
        return message.reply({ embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setDescription(`${uye} isimli üyenin geçmiş ses bilgileri bulunamadı..`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => { x.delete() }, 7500));
      }

      // Butonlar ve menü oluştur
      const button1 = new ButtonBuilder()
        .setCustomId('geri')
        .setLabel('◀ Önceki')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(true);
      const buttonkapat = new ButtonBuilder()
        .setCustomId('kapat')
        .setEmoji("Wortexred")
        .setStyle(ButtonStyle.Danger);

      const button2 = new ButtonBuilder()
        .setCustomId('ileri')
        .setLabel('Sonraki ▶')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(pages.length <= 1);

      // Sayfa seçim menüsü
      const pageSelectOptions = [];
      for (let i = 1; i <= Math.min(pages.length, 25); i++) {
        pageSelectOptions.push(
          new StringSelectMenuOptionBuilder()
            .setLabel(`Sayfa ${i}`)
            .setValue(`page_${i}`)
            .setDescription(`${i === 1 ? 'İlk' : i === pages.length ? 'Son' : ''} sayfa`)
            .setDefault(i === 1)
        );
      }

      const pageSelectMenu = new StringSelectMenuBuilder()
        .setCustomId('page_select')
        .setPlaceholder(`Sayfa seçin (1/${pages.length})`)
        .setOptions(pageSelectOptions);

      const avatarURL = uye.user.avatarURL({});
      const iconURL = message.guild.iconURL({});
      let embed = new genEmbed().setColor("White").setAuthor({ name: uye.user.tag, iconURL: avatarURL }).setFooter(`${ayarlar.serverName ? ayarlar.serverName : message.guild.name} • ${currentPage} / ${pages.length}`, iconURL)
      const row1 = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);
      const row2 = new ActionRowBuilder().addComponents([pageSelectMenu]);

      // Eğer editMessage varsa onu kullan, yoksa yeni mesaj gönder
      // Eğer editMessage varsa onu kullan, yoksa yeni mesaj gönder
      let curPage;
      const isComponentsV2 = editMessage && editMessage.flags && (editMessage.flags & MessageFlags.IsComponentsV2);

      // İlk sayfa içeriğini yükle
      const pageContent = `${pages[currentPage - 1].map((x, index) => `\` ${index + 1} \` ${message.guild.channels.cache.get(x.channel) ? message.guild.channels.cache.get(x.channel) : "#silinmiş-kanal"} <t:${String(x.date).slice(0, 10)}:R> [**${x.state}**] ${x.entry ? "(<@" + x.entry + ">)" : ""}`).join("\n")}`;

      if (editMessage) {
        if (isComponentsV2) {
          // Components V2 formatı - embeds kullanılamaz
          curPage = await editMessage.edit({
            components: [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(`**${uye.user.tag} - Ses Geçmişi**\n\n${pageContent}\n\n**Sayfa:** ${currentPage} / ${pages.length}`)
                )
                .addActionRowComponents(row1, row2)
            ],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          }).catch(err => {
            console.error('[VOICES LOGS] Mesaj edit edilemedi:', err);
            return null;
          });
        } else {
          // Normal format
          curPage = await editMessage.edit({
            embeds: [embed.setDescription(pageContent)],
            components: [row1, row2],
            allowedMentions: { parse: [] }
          }).catch(err => {
            console.error('[VOICES LOGS] Mesaj edit edilemedi:', err);
            return null;
          });
        }
      } else {
        curPage = await message.reply({
          embeds: [embed.setDescription(pageContent)],
          components: [row1, row2],
          fetchReply: true,
          allowedMentions: { parse: [] }
        }).catch(err => {
          console.error('[VOICES LOGS] Mesaj gönderilemedi:', err);
          return null;
        });
      }

      if (!curPage) return;

      const filter = (i) => i.user.id == message.member.id

      const collector = await curPage.createMessageComponentCollector({
        filter,
        time: 30000,
      });

      collector.on("collect", async (i) => {
        // Kapat butonu için özel işlem
        if (i.customId === "kapat") {
          await i.deferUpdate().catch(err => { });
          curPage.delete().catch(err => { });
          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => { });
          return;
        }

        await i.deferUpdate().catch(err => { });

        // Sayfa seçim menüsü
        if (i.isStringSelectMenu() && i.customId === "page_select") {
          const selectedPage = parseInt(i.values[0].replace('page_', ''));
          if (selectedPage >= 1 && selectedPage <= pages.length) {
            currentPage = selectedPage;
          } else {
            return;
          }
        } else {
          switch (i.customId) {
            case "ileri":
              if (currentPage == pages.length) return;
              currentPage++;
              break;
            case "geri":
              if (currentPage == 1) return;
              currentPage--;
              break;
            default:
              return;
          }
        }

        // Buton durumlarını güncelle
        const updatedButton1 = new ButtonBuilder()
          .setCustomId('geri')
          .setLabel('◀ Önceki')
          .setStyle(ButtonStyle.Primary)
          .setDisabled(currentPage === 1);

        const updatedButton2 = new ButtonBuilder()
          .setCustomId('ileri')
          .setLabel('Sonraki ▶')
          .setStyle(ButtonStyle.Primary)
          .setDisabled(currentPage === pages.length);

        // Sayfa menüsünü güncelle
        const updatedPageOptions = [];
        for (let i = 1; i <= Math.min(pages.length, 25); i++) {
          updatedPageOptions.push(
            new StringSelectMenuOptionBuilder()
              .setLabel(`Sayfa ${i}`)
              .setValue(`page_${i}`)
              .setDescription(`${i === 1 ? 'İlk' : i === pages.length ? 'Son' : ''} sayfa`)
              .setDefault(i === currentPage)
          );
        }

        const updatedPageSelectMenu = new StringSelectMenuBuilder()
          .setCustomId('page_select')
          .setPlaceholder(`Sayfa seçin (${currentPage}/${pages.length})`)
          .setOptions(updatedPageOptions);

        const updatedRow1 = new ActionRowBuilder().addComponents([updatedButton1, buttonkapat, updatedButton2]);
        const updatedRow2 = new ActionRowBuilder().addComponents([updatedPageSelectMenu]);
        const footerIconURL = message.guild.iconURL({});
        const pageContent = `${pages[currentPage - 1].map((x, index) => `\` ${index + 1} \` ${message.guild.channels.cache.get(x.channel) ? message.guild.channels.cache.get(x.channel) : "#silinmiş-kanal"} <t:${String(x.date).slice(0, 10)}:R> [**${x.state}**] ${x.entry ? "(<@" + x.entry + ">)" : ""}`).join("\n")}`;

        if (isComponentsV2) {
          await curPage.edit({
            components: [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(`**${uye.user.tag} - Ses Geçmişi**\n\n${pageContent}\n\n**Sayfa:** ${currentPage} / ${pages.length}`)
                )
                .addActionRowComponents(updatedRow1, updatedRow2)
            ],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          }).catch(err => { });
        } else {
          await curPage.edit({
            embeds: [embed.setFooter(`${ayarlar.serverName ? ayarlar.serverName : message.guild.name} • ${currentPage} / ${pages.length} `, footerIconURL).setDescription(pageContent)],
            components: [updatedRow1, updatedRow2],
            allowedMentions: { parse: [] }
          }).catch(err => { });
        }
        collector.resetTimer();
      });
      collector.on("end", () => {
        if (curPage) {
          const endIconURL = message.guild.iconURL({});
          if (isComponentsV2) {
            curPage.edit({
              components: [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${uye} isimli üyesinin toplamda **${res.Voices.length || 0}** adet ses bilgisi mevcut.`)
                  )
              ],
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            }).catch(err => { });
          } else {
            curPage.edit({
              embeds: [embed.setFooter(`${ayarlar.serverName ? ayarlar.serverName : message.guild.name}`, endIconURL).setDescription(`${uye} isimli üyesinin toplamda \`${res.Voices.length || 0}\` adet ses bilgisi mevcut.`)],
              components: [],
              allowedMentions: { parse: [] }
            }).catch(err => { });
          }
        }
      });
    });
  }
};
const {
  Client,
  Message,
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')

function forEachStatMap(mapValue, fn) {
  if (!mapValue) return;
  if (typeof mapValue.forEach === 'function') {
    mapValue.forEach((value, key) => fn(value, key));
    return;
  }
  if (Array.isArray(mapValue)) {
    mapValue.forEach((entry) => {
      if (Array.isArray(entry) && entry.length >= 2) {
        fn(entry[1], entry[0]);
      }
    });
    return;
  }
  if (typeof mapValue === 'object') {
    Object.entries(mapValue).forEach(([key, value]) => fn(value, key));
  }
}

function truncateContent(text, maxLen = 3900) {
  const raw = String(text || '');
  if (raw.length <= maxLen) return raw;
  return raw.slice(0, maxLen - 20) + '\n> *...liste kesildi*';
}

module.exports = {
  Isim: "detaydenetim",
  Komut: ["textdenetim", "yazıdenetim"],
  Kullanim: "detaydenetim <@rol/ID>",
  Aciklama: "Belirlenen role sahip üyelerin tüm ses ve mesaj detaylarını gösterir.",
  Kategori: "stat",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    client.sureCevir = (duration) => {
      let arr = []
      if (duration / 3600000 > 1) {
        let val = parseInt(duration / 3600000)
        let durationn = parseInt((duration - (val * 3600000)) / 60000)
        arr.push(`${val} saat`)
        arr.push(`${durationn} dk.`)
      } else {
        let durationn = parseInt(duration / 60000)
        arr.push(`${durationn} dk.`)
      }
      return arr.join(", ")
    };
  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    if (!roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    const rol = message.mentions.roles.first() || message.guild.roles.cache.get(args[0]);
    if (!rol) return message.reply({ content: `${cevaplar.prefix} Denetleyebilmem için lütfen bir rol belirtiniz.` }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (rol.members.size <= 0) return message.reply({ content: `Belirtilen ${rol.name} isimli rolde üye bulunamadığından işlem iptal edildi. ${cevaplar.prefix}` })
    let Data = await Stats.find({ guildID: message.guild.id })
    if (!Array.isArray(Data) || Data.length === 0) return message.reply({ content: `Bu sunucuya ait herhangi bir istatistik verisine ulaşılamadı.` });
    let genelChatKanalı = message.guild.channels.cache.get(ayarlar.chatKanalı)
    Data = Data.filter(data => {
      let uye = message.guild.members.cache.get(data.userID)
      return uye && uye.roles.cache.has(rol.id)
    });


    let veriler = []
    let vericikler = []

    Data.sort((a, b) => {
      let kul1 = Number(a.totalVoiceStats);
      let kul2 = Number(b.totalVoiceStats);

      return kul2 - kul1
    }).map((data, index) => {
      let uye = message.guild.members.cache.get(data.userID);

      let _stat = {
        kullanıcı: uye,
        genelToplam: data.lifeTotalVoiceStats || 0,
        haftalıktoplam: data.totalVoiceStats || 0,
        toplamchat: 0,
        genelchat: 0,
        haftalikListe: []
      }

      forEachStatMap(data.voiceStats, (value, key) => {
        if (_statSystem.voiceCategorys.find(x => x.id == key)) {
          let kategori = _statSystem.voiceCategorys.find(x => x.id == key);
          let kategoriismi = kategori.isim
          if (_statSystem.fullPointChannels.some(x => x == key)) {
            _stat.haftalikListe.push(`\` • \` **${message.guild.channels.cache.has(key) ? kategoriismi ? kategoriismi : `Diğer Odalar` : '#Silinmiş'}** : \`${client.sureCevir(value)}\``)
          } else {
            _stat.haftalikListe.push(`\` • \` ${message.guild.channels.cache.has(key) ? kategoriismi ? kategoriismi : `Diğer Odalar` : '#Silinmiş'}: \`${client.sureCevir(value)}\``)
          }
        }
      })
      if (data.chatStats) {
        forEachStatMap(data.chatStats, (c) => { _stat.toplamchat += Number(c) || 0; });
        forEachStatMap(data.chatStats, (value, key) => { if (key == _statSystem.generalChatCategory) _stat.genelchat = Number(value) || 0 });
      }

      if (Number(data.totalVoiceStats) > 0 || _stat.genelchat > 10) {
        veriler.push(data.userID)
        vericikler.push(_stat)
      }

    })

    vericikler = vericikler.sort((a, b) => b.haftalıktoplam - a.haftalıktoplam)
    let verisizler = rol.members.filter(x => !veriler.includes(x.id))

    const pageSize = 4;
    const totalPages = Math.max(1, Math.ceil(vericikler.length / pageSize));
    let currentPage = 0;
    const baseId = `detaydenetim_${message.id || Date.now()}_${message.author.id}`;

    const buildPageOptions = () => {
      const options = [];
      const maxOptions = Math.min(totalPages, 25);
      const start = totalPages <= 25 ? 0 : Math.max(0, Math.min(currentPage - 12, totalPages - 25));
      for (let i = 0; i < maxOptions; i++) {
        const pageIndex = start + i;
        const from = pageIndex * pageSize + 1;
        const to = Math.min((pageIndex + 1) * pageSize, vericikler.length);
        options.push({
          label: `Sayfa ${pageIndex + 1}`,
          description: vericikler.length > 0 ? `${from}-${to} arası üyeler` : 'Veri yok',
          value: String(pageIndex),
          default: pageIndex === currentPage,
        });
      }
      return options;
    };

    const buildContainer = (disable = false) => {
      const start = currentPage * pageSize;
      const list = vericikler.slice(start, start + pageSize);
      const panelContent = `${message.guild.emojiGöster(emojiler.Arrow)} ${rol} rolündeki üyelerin haftalık ses ve mesaj denetim paneli;`;
      const headerText = `${panelContent}\nToplam veri: **${vericikler.length}** • Veri yetersiz/olmayan: **${verisizler.size}**`;
      const sayfaEmoji = {
        ilk: "geri",
        geri: "geri",
        ileri: "ileri",
        son: "ileri"
      };

      const eksikler = verisizler.size > 0
        ? `\n\n**Verisi olmayan/yetersiz üyeler (${verisizler.size})**\n${verisizler.map(x => `${x}`).slice(0, 20).join(', ')}`
        : '';

      const navRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${baseId}:first`)
          .setEmoji(sayfaEmoji.ilk)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(disable || currentPage <= 0),
        new ButtonBuilder()
          .setCustomId(`${baseId}:prev`)
          .setEmoji(sayfaEmoji.geri)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(disable || currentPage <= 0),
        new ButtonBuilder()
          .setCustomId(`${baseId}:pageinfo`)
          .setLabel(`${currentPage + 1}/${totalPages}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId(`${baseId}:next`)
          .setEmoji(sayfaEmoji.ileri)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(disable || currentPage >= totalPages - 1),
        new ButtonBuilder()
          .setCustomId(`${baseId}:last`)
          .setEmoji(sayfaEmoji.son)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(disable || currentPage >= totalPages - 1)
      );

      const pageMenuRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${baseId}:page`)
          .setPlaceholder(`Sayfa seç (${currentPage + 1}/${totalPages})`)
          .setDisabled(disable || totalPages <= 1)
          .setOptions(buildPageOptions())
      );

      const container = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerText))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

      if (list.length > 0) {
        list.forEach((x, i) => {
          const rank = start + i + 1;
          const kanalListesi = x.haftalikListe.length > 0
            ? x.haftalikListe.slice(0, 4).join('\n')
            : 'Bu hafta kategorilendirilmiş ses kanallarında bulunamamış.';

          const sectionText =
            `**${x.kullanıcı}**\n` +
            `Tüm zaman ses: \`${client.sureCevir(x.genelToplam)}\`\n` +
            `Haftalık ses: \`${client.sureCevir(x.haftalıktoplam)}\`\n` +
            `Toplam mesaj: \`${x.toplamchat}\`\n` +
            `${genelChatKanalı ? genelChatKanalı : '#deleted-channel'} haftalık mesaj: \`${x.genelchat}\`\n` +
            `Kanal özeti:\n${kanalListesi}`;

          container.addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateContent(sectionText, 900)))
              .setButtonAccessory(
                new ButtonBuilder()
                  .setCustomId(`${baseId}:rank:${rank}`)
                  .setLabel(rank === 1 ? '👑 #1' : `#${rank}`)
                  .setStyle(rank === 1 ? ButtonStyle.Success : ButtonStyle.Secondary)
                  .setDisabled(true)
              )
          );

          if (i < list.length - 1) {
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
          }
        });
      } else {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent('*Bu rol için gösterilebilir haftalık veri bulunamadı.*'));
      }

      if (eksikler) {
        container
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateContent(eksikler, 900)));
      }

      container
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(navRow)
        .addActionRowComponents(pageMenuRow);

      return container;
    };

    const panelMessage = await message.reply({
      components: [buildContainer(false)],
      flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });

    const collector = panelMessage.createMessageComponentCollector({
      filter: (i) => i.user.id === message.author.id,
      time: 180000,
    });

    collector.on('collect', async (interaction) => {
      try {
        if (interaction.customId === `${baseId}:first`) {
          currentPage = 0;
        } else if (interaction.customId === `${baseId}:prev`) {
          currentPage = Math.max(0, currentPage - 1);
        } else if (interaction.customId === `${baseId}:next`) {
          currentPage = Math.min(totalPages - 1, currentPage + 1);
        } else if (interaction.customId === `${baseId}:last`) {
          currentPage = Math.max(0, totalPages - 1);
        } else if (interaction.customId === `${baseId}:page`) {
          const selected = Number(interaction.values?.[0]);
          if (!Number.isNaN(selected)) {
            currentPage = Math.max(0, Math.min(totalPages - 1, selected));
          }
        }

        await interaction.update({
          components: [buildContainer(false)],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        });
      } catch {
        return;
      }
    });

    collector.on('end', async () => {
      try {
        await panelMessage.edit({
          components: [buildContainer(true)],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        });
      } catch {
        return;
      }
    });


  }
};
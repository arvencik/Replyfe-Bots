const { PermissionFlagsBits, ButtonBuilder, ButtonStyle, ActionRowBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, ChannelType } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
  Isim: "oryantasyon",
  Komut: ["oryantasyon", "oryantasyonbaslat", "oryantasyon-baslat", "oryantasyonbitir", "oryantasyon-bitir"],
  Kullanim: "oryantasyon",
  Aciklama: "Oryantasyon panelini açar ve kullanıcı seçerek oryantasyonu başlatıp bitirmenizi sağlar.",
  Kategori: "yönetim",
  Extend: true,

  onLoad: function (client) {

  },

  onRequest: async function (client, message, args) {
    if (!message.member) return;

    const oryantasyonSorumlusuRoles = Array.isArray(ayarlar.oryantasyonSorumlusu)
      ? ayarlar.oryantasyonSorumlusu
      : ayarlar.oryantasyonSorumlusu ? [ayarlar.oryantasyonSorumlusu] : [];
    const isOryantasyonSorumlusu = oryantasyonSorumlusuRoles.some(id => message.member.roles.cache.has(id));
    const hasPermission = message.member.permissions.has(PermissionFlagsBits.Administrator) || isOryantasyonSorumlusu || roller.kurucuRolleri.some(id => message.member.roles.cache.has(id));
    if (!hasPermission) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } });

    const oryLog = message.guild.kanalBul("oryantasyon-log");
    const logChannel = oryLog && oryLog.id !== message.channel.id ? oryLog : null;
    const authorVoiceChannelId = message.member.voice?.channelId || null;
    const authorVoiceChannel = authorVoiceChannelId ? message.guild.channels.cache.get(authorVoiceChannelId) : null;
    const orientationCategoryId = (typeof ayarlar !== 'undefined' && ayarlar)
      ? ayarlar.oryantasyonKategorisi || ayarlar.oryantasyonKategori || ayarlar.oryantasyonKategoriID || ayarlar.oryantasyonKategorisiID || null
      : null;
    const isOryantasyonVoiceCategory = Boolean(
      authorVoiceChannel && orientationCategoryId && authorVoiceChannel.parentId === orientationCategoryId
    );

    const activeOrientation = await Upstaff.findOne({
      'Orientation.status': 'started',
      $or: [
        { 'Orientation.startedBy': message.author.id },
        { 'Orientation.responsible': message.author.id }
      ]
    }).lean().catch(() => null);

    let panel;
    let makeVoiceSelect;
    let autoRemoveTimer = null;
    let orientationStarted = false;

    const getRoleDisplay = (roleId) => {
      if (!roleId) return "Bilinmiyor";
      const role = message.guild.roles.cache.get(roleId);
      return role ? `${role} (${role.name})` : "Bilinmiyor";
    };

    const getVoiceChannelDisplay = (channelId, channelName) => {
      if (channelId) {
        const channel = message.guild.channels.cache.get(channelId);
        if (channel) return `<#${channel.id}> (${channel.name})`;
      }
      return channelName ? `${channelName}` : "Bilinmiyor";
    };

    const getMemberDisplay = (member) => member ? `${member} (${member.id})` : "Bilinmiyor";
    const formatTimestamp = (time) => time ? `<t:${Math.floor(time / 1000)}:F>` : "Bilinmiyor";
    const padLabel = (label, size = 14) => `**${label.padEnd(size, " ")}**`;
    const buildLogContainer = (title, lines = []) => {
      const content = [title, ...lines.filter(Boolean)].join("\n");
      return new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(content)
      );
    };

    const buildContainer = (content, rows = []) => {
      const container = new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(content)
      );

      rows.forEach(row => {
        if (row instanceof ActionRowBuilder) {
          container.addActionRowComponents(row);
        } else {
          container.addActionRowComponents(new ActionRowBuilder().addComponents(row));
        }
      });

      return container;
    };

    if (activeOrientation) {
      const targetId = activeOrientation._id;
      const target = await message.guild.members.fetch(targetId).catch(() => null);
      const targetDisplay = target ? `${target}` : `<@${targetId}>`;
      const voiceChannel = activeOrientation.Orientation.voiceChannelId ? message.guild.channels.cache.get(activeOrientation.Orientation.voiceChannelId) : null;
      const activeContainer = new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## Oryantasyon Devam Ediyor\n${targetDisplay} için oryantasyon ${message.author} tarafından başlatıldı.\n\n**Ses Kanalı:** ${voiceChannel ? `<#${voiceChannel.id}>` : activeOrientation.Orientation.voiceChannelName || 'Bilinmiyor'}\n**Başlangıç:** <t:${Math.floor(activeOrientation.Orientation.startedAt / 1000)}:F>\n\nBitir butonuna basarak oryantasyonu tamamlayabilirsiniz.`)
      ).addActionRowComponents(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`oryantasyon_finish_${targetId}`).setLabel("Bitir").setStyle(ButtonStyle.Primary)
      ));

      panel = await message.reply({ content: '', components: [activeContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
    } else {
      if (!authorVoiceChannelId) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Ses kanalında olmadığınız için oryantasyon panelini açamıyorum.`, allowedMentions: { parse: [] } });
      }

      if (!orientationCategoryId) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oryantasyon kategorisi setup'ta ayarlı değil. Lütfen yöneticinizden ayar yapmasını isteyin.`, allowedMentions: { parse: [] } });
      }

      if (!isOryantasyonVoiceCategory) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oryantasyon komutu yalnızca setup'ta belirtilen oryantasyon kategorisindeki ses kanallarında kullanılabilir.`, allowedMentions: { parse: [] } });
      }

      const voiceMembers = message.guild.members.cache.filter(member => member.voice && member.voice.channelId && !member.user.bot && member.voice.channelId === authorVoiceChannelId && member.id !== message.author.id);

      if (voiceMembers.size === 0) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Aynı ses kanalında başka bir yetkili bulunamadı.`, allowedMentions: { parse: [] } });
      }

      const selectOptions = voiceMembers.map(member => {
        const option = new StringSelectMenuOptionBuilder()
          .setLabel(member.displayName.slice(0, 100))
          .setValue(member.id);
        if (member.voice.channel && member.voice.channel.name) {
          option.setDescription(`Ses: ${member.voice.channel.name.slice(0, 100)}`);
        }
        return option;
      }).slice(0, 25);

      makeVoiceSelect = () => new StringSelectMenuBuilder()
        .setCustomId("oryantasyon_target_select")
        .setPlaceholder("Aynı ses kanalındaki yetkiliyi seçin")
        .setMinValues(1)
        .setMaxValues(1)
        .addOptions(selectOptions);

      const userSelect = makeVoiceSelect();
      const startButton = new ButtonBuilder()
        .setCustomId("oryantasyon_start_disabled")
        .setLabel("Başlat")
        .setStyle(ButtonStyle.Success)
        .setDisabled(true);

      const panelContainer = buildContainer(
        `## Oryantasyon Paneli
Lütfen oryantasyon yapılacak yetkiliyi seçin ve Başlat butonuna basın. Bu panel 3 dakika sonra otomatik olarak silinecektir.

Oryantasyon başlatıldıktan sonra aynı panelden Bitir butonunu kullanabilirsiniz.`,
        [new ActionRowBuilder().addComponents(userSelect), new ActionRowBuilder().addComponents(startButton)]
      );

      panel = await message.reply({ content: '', components: [panelContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
      autoRemoveTimer = setTimeout(async () => {
        if (!orientationStarted && panel && panel.deletable) {
          await panel.delete().catch(() => {});
        }
      }, 180000);
    }

    const collector = panel.createMessageComponentCollector({ filter: (i) => i.user.id === message.author.id, time: 180000 });

    collector.on("collect", async (interaction) => {
      if (interaction.customId === "oryantasyon_target_select") {
        const targetId = interaction.values && interaction.values[0];
        const target = targetId ? await message.guild.members.fetch(targetId).catch(() => null) : null;
        if (!target || target.user.bot) {
          return interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Geçerli bir kullanıcı seçin.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        const upstaff = await Upstaff.findOne({ _id: target.id }).lean().catch(() => null);
        if (!upstaff) {
          return interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} yetkili veritabanında bulunamadı.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        if (upstaff.Orientation && upstaff.Orientation.status === "completed") {
          return interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} için oryantasyon zaten tamamlanmış. Tekrar başlatılamaz.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        if (upstaff.Orientation && upstaff.Orientation.status === "started") {
          return interaction.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} için zaten devam eden bir oryantasyon var.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        const selectedContainer = buildContainer(
          `### Seçilen Yetkili\n${target} (${target.id})\n\nBaşlat butonuna basarak oryantasyon sürecini başlatabilirsiniz.`,
          [new ActionRowBuilder().addComponents(makeVoiceSelect()), new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`oryantasyon_start_${target.id}`).setLabel("Başlat").setStyle(ButtonStyle.Success).setDisabled(false))]
        );

        return interaction.update({ content: '', components: [selectedContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
      }

      if (interaction.customId.startsWith("oryantasyon_start_")) {
        await interaction.deferUpdate();
        const targetId = interaction.customId.replace("oryantasyon_start_", "");
        const target = targetId ? await message.guild.members.fetch(targetId).catch(() => null) : null;
        if (!target || target.user.bot) {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Geçerli bir kullanıcı bulamadım.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        const targetRole = target.roles.highest;
        orientationStarted = true;
        if (autoRemoveTimer) clearTimeout(autoRemoveTimer);
        const upstaff = await Upstaff.findOne({ _id: target.id }).lean().catch(() => null);
        if (!upstaff) {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} yetkili veritabanında bulunamadı.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        if (upstaff.Orientation && upstaff.Orientation.status === "completed") {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} için oryantasyon zaten tamamlanmış. Tekrar başlatılamaz.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        if (!target.voice || !target.voice.channelId) {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} şu anda ses kanalında değil. Oryantasyon başlatmak için ses kanalına geçmesi gerekiyor.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        if (upstaff.Orientation && upstaff.Orientation.status === "started") {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} için zaten devam eden bir oryantasyon var.`, flags: MessageFlags.Ephemeral });
        }

        const startedAt = Date.now();
        await Upstaff.updateOne({ _id: target.id }, { $set: {
          Orientation: {
            status: "started",
            startedAt,
            finishedAt: null,
            duration: 0,
            score: null,
            startedBy: message.author.id,
            completedBy: null,
            responsible: message.author.id,
            voiceChannelId: target.voice.channelId,
            voiceChannelName: target.voice.channel ? target.voice.channel.name : null,
            role: targetRole ? targetRole.id : null
          }
        } }, { upsert: true });

        await Users.updateOne({ _id: target.id }, {
          $push: {
            StaffLogs: {
              Date: startedAt,
              Process: "ORYANTASYON BAŞLATILDI",
              Role: targetRole ? targetRole.id : null,
              Author: message.author.id,
              VoiceChannel: target.voice.channelId
            }
          }
        }, { upsert: true });

        const targetRoleDisplay = targetRole ? `${targetRole}` : "Bilinmiyor";
        const voiceChannelDisplay = getVoiceChannelDisplay(target.voice.channelId, target.voice.channel?.name);
        const startedContainer = buildContainer(
          `### Oryantasyon Başlatıldı
${target} için oryantasyon ${message.author} tarafından başlatıldı.

**Rol:** ${targetRoleDisplay}
**Ses Kanalı:** ${voiceChannelDisplay}`,
          [new ButtonBuilder().setCustomId(`oryantasyon_finish_${target.id}`).setLabel("Bitir").setStyle(ButtonStyle.Primary)]
        );

        if (logChannel) {
          const startLogContainer = buildLogContainer(
            `${message.guild.emojiGöster(emojiler.Onay) || '📌'} Oryantasyon Başlatıldı`,
            [
              `${message.guild.emojiGöster(emojiler.uye) || '👤'} ${padLabel('Yetkili')} ${getMemberDisplay(target)}`,
              `${message.guild.emojiGöster(emojiler.sarıYıldız) || '✨'} ${padLabel('Sorumlu')} ${getMemberDisplay(message.author)}`,
              `${message.guild.emojiGöster(emojiler.staff) || '🎯'} ${padLabel('Rol')} ${targetRoleDisplay}`,
              `${message.guild.emojiGöster(emojiler.ses) || '🎧'} ${padLabel('Ses Kanalı')} ${voiceChannelDisplay}`,
              `${message.guild.emojiGöster(emojiler.saat) || '⏱'} ${padLabel('Başlangıç')} ${formatTimestamp(startedAt)}`
            ]
          );
          logChannel.send({ content: '', components: [startLogContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
        }

        await panel.edit({ content: '', components: [startedContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
        return;
      }

      if (interaction.customId.startsWith("oryantasyon_finish_")) {
        const targetId = interaction.customId.replace("oryantasyon_finish_", "");
        const target = targetId ? await message.guild.members.fetch(targetId).catch(() => null) : null;
        if (!target || target.user.bot) {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Geçerli bir kullanıcı bulamadım.`, flags: MessageFlags.Ephemeral });
        }

        const upstaff = await Upstaff.findOne({ _id: target.id }).lean().catch(() => null);
        const orientation = upstaff && upstaff.Orientation;
        if (!orientation || orientation.status !== "started") {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target} için başlatılmış bir oryantasyon bulunamadı.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        const modal = new ModalBuilder()
          .setCustomId('oryantasyon_bitir_modal')
          .setTitle('Oryantasyon Bitir')
          .addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('oryantasyon_commands')
                .setLabel('Hangi komutlar / konular ele alındı?')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Örn: kayıt, davet, yetki komutları...')
                .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('oryantasyon_note')
                .setLabel('Yetkilinin genel durumu / bilgi seviyesi')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Kısa bir değerlendirme yazın...')
                .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('oryantasyon_score')
                .setLabel('Puan (1-5)')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('1 ile 5 arasında bir sayı girin')
                .setRequired(true)
            )
          );

        await interaction.showModal(modal);

        const submitted = await interaction.awaitModalSubmit({
          filter: (modalSubmit) => modalSubmit.customId === 'oryantasyon_bitir_modal' && modalSubmit.user.id === message.author.id,
          time: 120000
        }).catch(() => null);

        if (!submitted) {
          return interaction.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Oryantasyon bitirme modalı zaman aşımına uğradı.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        await submitted.deferReply({ flags: MessageFlags.Ephemeral });

        const answers = [
          submitted.fields.getTextInputValue('oryantasyon_commands'),
          submitted.fields.getTextInputValue('oryantasyon_note'),
          submitted.fields.getTextInputValue('oryantasyon_score')
        ];

        const score = parseInt(answers[2], 10);
        if (!score || score < 1 || score > 5) {
          return submitted.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Lütfen 1-5 arasında geçerli bir puan girin.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        }

        const finishedAt = Date.now();
        const duration = orientation.startedAt ? finishedAt - orientation.startedAt : 0;

        await Upstaff.updateOne({ _id: target.id }, { $set: {
          'Orientation.status': 'completed',
          'Orientation.finishedAt': finishedAt,
          'Orientation.duration': duration,
          'Orientation.score': score,
          'Orientation.completedBy': message.author.id
        } }, { upsert: true });

        await Users.updateOne({ _id: target.id }, {
          $push: {
            StaffLogs: {
              Date: finishedAt,
              Process: "ORYANTASYON TAMAMLANDI",
              Role: orientation.role || null,
              Author: message.author.id,
              Score: score,
              Duration: client.sureCevir(duration),
              VoiceChannel: orientation.voiceChannelId,
              Notes: answers[0],
              Comment: answers[1]
            }
          }
        }, { upsert: true });

        const targetRoleId = orientation.role;
        const targetRole = targetRoleId ? message.guild.roles.cache.get(targetRoleId) : null;
        const targetRoleDisplay = targetRole ? `${targetRole}` : "Bilinmiyor";
        const voiceChannelDisplay = getVoiceChannelDisplay(orientation.voiceChannelId, orientation.voiceChannelName);
        const completedContainer = buildContainer(
          `### Oryantasyon Tamamlandı
**Yetkili:** ${target}
**Sorumlu:** ${message.author}
**Rol:** ${targetRoleDisplay}
**Puan:** ${score} / 5
**Konu/Komut:** ${answers[0] || "Yok"}
**Not:** ${answers[1] || "Yok"}
**Süre:** ${client.sureCevir(duration)}`
        );

        if (logChannel) {
          const completionLogContainer = buildLogContainer(
            `${message.guild.emojiGöster(emojiler.Onay) || '✅'} Oryantasyon Tamamlandı`,
            [
              `${message.guild.emojiGöster(emojiler.uye) || '👤'} ${padLabel('Yetkili')} ${getMemberDisplay(target)}`,
              `${message.guild.emojiGöster(emojiler.sarıYıldız) || '✨'} ${padLabel('Sorumlu')} ${getMemberDisplay(message.author)}`,
              `${message.guild.emojiGöster(emojiler.staff) || '🎯'} ${padLabel('Rol')} ${targetRoleDisplay}`,
              `${message.guild.emojiGöster(emojiler.ses) || '🎧'} ${padLabel('Ses Kanalı')} ${voiceChannelDisplay}`,
              `${message.guild.emojiGöster(emojiler.kupaAltin) || '⭐'} ${padLabel('Puan')} ${score} / 5`,
              `${message.guild.emojiGöster(emojiler.saat) || '⏱'} ${padLabel('Süre')} ${client.sureCevir(duration)}`,
              `${message.guild.emojiGöster(emojiler.mesaj) || '📝'} ${padLabel('Konu/Komut')} ${answers[0] || "Yok"}`,
              `${message.guild.emojiGöster(emojiler.info) || '📝'} ${padLabel('Not')} ${answers[1] || "Yok"}`
            ]
          );
          logChannel.send({ content: '', components: [completionLogContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
        }

        await panel.edit({ content: '', components: [completedContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
        return submitted.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay)} Oryantasyon başarıyla tamamlandı.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
      }
    });

    collector.on('end', () => {
      if (panel && panel.editable) {
        panel.edit({ content: '', components: [], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
      }
    });
  }
};

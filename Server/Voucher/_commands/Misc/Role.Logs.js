const {
  Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder,
  StringSelectMenuBuilder, PermissionFlagsBits, MessageFlags,
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder,
  SeparatorSpacingSize, SectionBuilder, ThumbnailBuilder
} = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
  Isim: "rollog",
  Komut: ["rollog", "rolgeçmişi"],
  Kullanim: "rollog Arven",
  Aciklama: "Bir üyenin rol geçmişini görüntüler.",
  Kategori: "yönetim",
  Extend: true,

  onLoad: function (client) { },

  onRequest: async function (client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    }

    let uye = message.mentions.users.first() || message.guild.members.cache.get(args[0]) ||
      (args.length > 0 ? client.users.cache.filter(e => e.username.toLowerCase().includes(args.join(" ").toLowerCase())).first() : message.author) || message.author;
    if (!uye)
      return message.reply({ content: cevaplar.argümandoldur, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    uye = message.guild.members.cache.get(uye.id);

    const g = message.guild;
    const e = (key) => g.emojiGöster(emojiler[key]) || '';
    const eId = (key) => g.emojiGöster(emojiler[key])?.id;

    Users.findOne({ _id: uye.id }, async (err, res) => {

      // ── Veri bulunamadı ──
      const noDataContainer = () => {
        const container = new ContainerBuilder()
          .addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${e('Arrow')} Rol Geçmişi\n` +
                  `-# ${e('reply')} ${uye.user.displayName || uye.user.username}`
                )
              )
              .setThumbnailAccessory(
                new ThumbnailBuilder({ media: { url: uye.user.displayAvatarURL({ size: 256 }) } })
              )
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${e('unlem')} Bu üyeye ait herhangi bir rol kaydı bulunmuyor.`
            )
          );
        return message.channel.send({
          components: [container],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        }).then(x => setTimeout(() => x.delete().catch(() => { }), 7500));
      };

      if (!res || !res.Roles || !res.Roles.length) return noDataContainer();

      // ── İstatistikler ──
      const allRoles = res.Roles.sort((a, b) => b.tarih - a.tarih);
      const addCount = allRoles.filter(x => x.state === "Ekleme").length;
      const removeCount = allRoles.filter(x => x.state !== "Ekleme").length;

      // Mevcut + eski roller
      let oldRoleIDs = [...new Set(allRoles.flatMap(x => Array.isArray(x.rol) ? x.rol : [x.rol]))];
      oldRoleIDs = oldRoleIDs.filter(roleId => g.roles.cache.has(roleId));
      const currentRoles = uye.roles.cache.filter(r => r.id !== g.id).map(r => r.id);
      const missingRoles = oldRoleIDs.filter(id => !currentRoles.includes(id));

      // ── Filtre state ──
      let filterMode = 'all'; // 'all' | 'add' | 'remove'

      function getFilteredRoles() {
        if (filterMode === 'add') return allRoles.filter(x => x.state === "Ekleme");
        if (filterMode === 'remove') return allRoles.filter(x => x.state !== "Ekleme");
        return allRoles;
      }

      let filteredRoles = getFilteredRoles();
      let pages = filteredRoles.chunk(8);
      var currentPage = 1;

      if (!pages.length) return noDataContainer();

      // ── Select menü ──
      const designatedEmoji = g.emojiGöster("wortexasaa");
      const selectOptions = missingRoles.slice(0, 25).map(roleId => {
        let role = g.roles.cache.get(roleId);
        if (!role) return null;
        const opt = {
          label: role.name,
          value: roleId,
          description: `Üyede yok — tekrar ver`
        };
        if (designatedEmoji) opt.emoji = { id: designatedEmoji.id };
        return opt;
      }).filter(Boolean);

      // ── Sayfa builder ──
      function buildPageContainer(pageNum) {
        const page = pages[pageNum - 1];
        if (!page) return buildEndContainer();

        // Rol kayıtları
        const entries = page.map((x, index) => {
          const roleNames = Array.isArray(x.rol)
            ? x.rol.map(r => {
              const role = g.roles.cache.get(r);
              return role ? `<@&${r}>` : `~~Silinen Rol~~`;
            }).join(", ")
            : (() => {
              const role = g.roles.cache.get(x.rol);
              return role ? `<@&${x.rol}>` : `~~Silinen Rol~~`;
            })();

          const isAdd = x.state === "Ekleme";
          const stateIcon = isAdd ? e('Onay') : e('Iptal');
          const stateLabel = isAdd ? 'Eklendi' : 'Kaldırıldı';
          const globalIdx = (pageNum - 1) * 8 + index + 1;

          return `${e('AsagiList')} **${globalIdx}.** ${roleNames}\n` +
            `-# ${e('reply')} ${stateIcon} ${stateLabel} • <t:${String(x.tarih).slice(0, 10)}:R> • Yetkili: <@${x.mod || '0'}>`;
        }).join('\n');

        // İstatistik satırı
        const filterLabel = filterMode === 'add' ? '(Sadece Eklemeler)' : filterMode === 'remove' ? '(Sadece Kaldırmalar)' : '';
        const statsLine = `${e('SagArrow')} Toplam **${filteredRoles.length}** kayıt ${filterLabel}\n` +
          `-# ${e('reply')} ${e('Onay')} **${addCount}** ekleme • ${e('Iptal')} **${removeCount}** kaldırma • Eksik: **${missingRoles.length}** rol`;

        const container = new ContainerBuilder()
          .addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${e('Arrow')} Rol Geçmişi\n` +
                  `-# ${e('reply')} ${uye.user.displayName || uye.user.username} (\`${uye.id}\`)`
                )
              )
              .setThumbnailAccessory(
                new ThumbnailBuilder({ media: { url: uye.user.displayAvatarURL({ size: 256 }) } })
              )
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(statsLine))
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(entries))
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `-# ${e('info')} ${ayarlar.serverName || g.name} • Sayfa **${pageNum}**/**${pages.length}**`
            )
          );

        // Navigasyon + filtre butonları
        const navRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('geri').setEmoji("geri").setStyle(ButtonStyle.Secondary).setDisabled(pageNum <= 1),
          new ButtonBuilder().setCustomId('kapat').setLabel('Kapat').setEmoji(eId('Iptal') || "❌").setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId('ileri').setEmoji("wortex_arrow").setStyle(ButtonStyle.Secondary).setDisabled(pageNum >= pages.length)
        );
        container.addActionRowComponents(navRow);

        // Filtre + aksiyon butonları
        const actionRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('filter_all').setLabel('Tümü').setStyle(filterMode === 'all' ? ButtonStyle.Primary : ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId('filter_add').setLabel('Eklemeler').setEmoji(eId('Onay') || "✅").setStyle(filterMode === 'add' ? ButtonStyle.Success : ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId('filter_remove').setLabel('Kaldırmalar').setEmoji(eId('Iptal') || "❌").setStyle(filterMode === 'remove' ? ButtonStyle.Danger : ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId('give_old').setLabel(`Eksik Rolleri Ver (${missingRoles.length})`).setEmoji(eId('Onay') || "✅").setStyle(ButtonStyle.Success).setDisabled(missingRoles.length === 0)
        );
        container.addActionRowComponents(actionRow);

        // Select menü (eksik roller varsa)
        if (selectOptions.length > 0) {
          const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('select_roles')
            .setPlaceholder(`${missingRoles.length} eksik rolden seç ve ver...`)
            .setMinValues(1)
            .setMaxValues(Math.max(1, selectOptions.length))
            .addOptions(selectOptions);
          container.addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu));
        }

        return container;
      }

      // ── Süre doldu container ──
      function buildEndContainer() {
        return new ContainerBuilder()
          .addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${e('Arrow')} Rol Geçmişi\n` +
                  `-# ${e('reply')} ${uye.user.displayName || uye.user.username}`
                )
              )
              .setThumbnailAccessory(
                new ThumbnailBuilder({ media: { url: uye.user.displayAvatarURL({ size: 256 }) } })
              )
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${e('unlem')} Toplamda **${allRoles.length}** adet rol kaydı mevcut.\n` +
              `-# ${e('reply')} ${e('Onay')} **${addCount}** ekleme • ${e('Iptal')} **${removeCount}** kaldırma`
            )
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `-# ${e('info')} ${ayarlar.serverName || g.name} • Süre doldu`
            )
          );
      }

      // ── İlk mesaj ──
      const curPage = await message.channel.send({
        components: [buildPageContainer(currentPage)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      }).catch(err => {
        console.error("[ROL LOGS] Send error:", err);
        return null;
      });

      if (!curPage) {
        return message.reply({ content: "Mesaj gönderilirken bir hata oluştu.", allowedMentions: { parse: [] } }).catch(() => { });
      }

      // ── Collector ──
      const filter = (i) => i.user.id === message.member.id;
      const collector = curPage.createMessageComponentCollector({ filter, time: 60000 });

      collector.on("collect", async (i) => {
        collector.resetTimer();

        // Select menü — seçili rolleri ver
        if (i.isStringSelectMenu() && i.customId === 'select_roles') {
          try {
            await uye.roles.add(i.values, "Eski roller yeniden verildi (rollog)");
            const givenNames = i.values.map(id => g.roles.cache.get(id)?.name || id).join(', ');
            await i.reply({ content: `${e('Onay')} **${i.values.length}** rol başarıyla verildi: ${givenNames}`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
          } catch (err) {
            await i.reply({ content: `${e('Iptal')} Roller verilirken bir hata oluştu.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
          }
          return;
        }

        // Buton etkileşimleri
        const cid = i.customId;

        if (cid === 'kapat') {
          i.deferUpdate().catch(() => { });
          curPage.delete().catch(() => { });
          collector.stop('kapat');
          return message.react(eId('Onay')).catch(() => { });
        }

        if (cid === 'give_old') {
          try {
            await uye.roles.add(missingRoles, "Tüm eski roller yeniden verildi (rollog)");
            const givenNames = missingRoles.map(id => g.roles.cache.get(id)?.name || id).join(', ');
            await i.reply({ content: `${e('Onay')} Tüm eksik roller (**${missingRoles.length}**) başarıyla verildi:\n${givenNames}`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
          } catch (err) {
            await i.reply({ content: `${e('Iptal')} Roller verilirken bir hata oluştu.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
          }
          return;
        }

        // Filtre butonları
        if (cid === 'filter_all' || cid === 'filter_add' || cid === 'filter_remove') {
          filterMode = cid === 'filter_all' ? 'all' : cid === 'filter_add' ? 'add' : 'remove';
          filteredRoles = getFilteredRoles();
          pages = filteredRoles.chunk(8);
          currentPage = 1;
        }

        // Sayfalama
        if (cid === 'ileri' && currentPage < pages.length) currentPage++;
        if (cid === 'geri' && currentPage > 1) currentPage--;

        await i.deferUpdate().catch(() => { });
        if (curPage && !curPage.deleted && curPage.author?.id === client.user.id) {
          await curPage.edit({
            components: [buildPageContainer(currentPage)],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          }).catch(() => { });
        }
      });

      collector.on("end", (_, reason) => {
        if (reason === 'kapat') return;
        if (curPage && !curPage.deleted && curPage.author?.id === client.user.id) {
          curPage.edit({
            components: [buildEndContainer()],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          }).catch(() => { });
        }
      });
    });
  }
};

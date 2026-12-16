const {
  Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder,
  PermissionFlagsBits, MessageFlags,
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder,
  SeparatorSpacingSize, SectionBuilder, ThumbnailBuilder
} = require("discord.js");
const YetkiLog = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.YetkiLogs');

const PROCESS_META = {
  "BAŞLATILMA": { label: "Yetki Verildi", icon: "Onay" },
  "YÜKSELTİLME": { label: "Yükseltildi", icon: "Onay" },
  "DÜŞÜRÜLME": { label: "Düşürüldü", icon: "Iptal" },
  "GÜNCELLEME": { label: "Güncellendi", icon: "AsagiOk" }
};

module.exports = {
  Isim: "yetkilog",
  Komut: ["yetkilog", "yetkigecmisi", "yetki-log"],
  Kullanim: "yetkilog <@yetkili/rol/ID/etiket>",
  Aciklama: "Bir yetkiliye veya role ait tüm yetki verme geçmişini (kim, kime, hangi rolü verdi) koşulsuz şekilde listeler.",
  Kategori: "yönetim",
  Extend: true,

  onLoad: function (client) { },

  /**
  * @param {Client} client
  * @param {Message} message
  * @param {Array<String>} args
  */
  onRequest: async function (client, message, args) {
    if (!message.member) return;

    const hasKurucuRol = roller.kurucuRolleri && Array.isArray(roller.kurucuRolleri) && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku));
    const hasAdmin = message.member.permissions && message.member.permissions.has && message.member.permissions.has(PermissionFlagsBits.Administrator);
    const hasYukselticiRol = roller.yükselticiRoller && Array.isArray(roller.yükselticiRoller) && roller.yükselticiRoller.some(x => message.member.roles.cache.has(x));
    const hasLimitliYukselticiRol = roller.limitliYükselticiRolleri && Array.isArray(roller.limitliYükselticiRolleri) && roller.limitliYükselticiRolleri.some(x => message.member.roles.cache.has(x));
    const isTester = Array.isArray(ayarlar.staff) && ayarlar.staff.includes(message.member.id);

    if (!hasKurucuRol && !hasAdmin && !hasYukselticiRol && !hasLimitliYukselticiRol && !isTester) {
      return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    }

    const g = message.guild;
    const e = (key) => g.emojiGöster(emojiler[key]) || '';
    const eId = (key) => g.emojiGöster(emojiler[key])?.id;

    // ── Aranan hedef: kullanıcı, rol veya etiket (rol adı) ──
    let searchMode = 'self';
    let searchLabel = message.author.username;
    let query = { guildID: g.id };
    let searchedRole = null;
    let searchedUser = null;

    const mentionedRole = message.mentions.roles.first();
    const mentionedUser = message.mentions.users.first();

    if (mentionedRole) {
      searchedRole = mentionedRole;
      searchMode = 'role';
      searchLabel = mentionedRole.name;
      query.role = mentionedRole.id;
    } else if (mentionedUser) {
      searchedUser = mentionedUser;
      searchMode = 'user';
      searchLabel = mentionedUser.username;
      query.$or = [{ target: mentionedUser.id }, { author: mentionedUser.id }];
    } else if (args[0]) {
      const arg = args[0].replace(/[<>@&!]/g, '');
      if (/^\d{15,25}$/.test(arg)) {
        const roleById = g.roles.cache.get(arg);
        if (roleById) {
          searchedRole = roleById;
          searchMode = 'role';
          searchLabel = roleById.name;
          query.role = roleById.id;
        } else {
          let fetchedUser = g.members.cache.get(arg)?.user || await client.users.fetch(arg).catch(() => null);
          searchedUser = fetchedUser;
          searchMode = 'user';
          searchLabel = fetchedUser ? fetchedUser.username : arg;
          query.$or = [{ target: arg }, { author: arg }];
        }
      } else {
        const roleByName = g.roles.cache.find(r => r.name.toLowerCase().includes(arg.toLowerCase()));
        if (!roleByName) {
          return message.reply({ content: `${e('Iptal')} Belirtilen etiket/rol bulunamadı.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }
        searchedRole = roleByName;
        searchMode = 'role';
        searchLabel = roleByName.name;
        query.role = roleByName.id;
      }
    } else {
      query.$or = [{ target: message.author.id }, { author: message.author.id }];
    }

    const allLogs = await YetkiLog.find(query).lean().catch(() => []);

    const g2 = message.guild;
    const noDataContainer = () => {
      const container = new ContainerBuilder()
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## ${e('Arrow')} Yetki Logu\n` +
                `-# ${e('reply')} ${searchLabel}`
              )
            )
            .setThumbnailAccessory(
              new ThumbnailBuilder({ media: { url: searchedUser ? searchedUser.displayAvatarURL({ size: 256 }) : g2.iconURL({ size: 256 }) || "https://cdn.discordapp.com/embed/avatars/0.png" } })
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${e('unlem')} Bu arama için herhangi bir yetki kaydı bulunmuyor.`
          )
        );
      return message.channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      }).then(x => setTimeout(() => x.delete().catch(() => { }), 7500));
    };

    if (!allLogs.length) return noDataContainer();

    const sortedLogs = allLogs.sort((a, b) => b.date - a.date);
    const grantCount = sortedLogs.filter(x => x.process === "BAŞLATILMA" || x.process === "YÜKSELTİLME").length;
    const removeCount = sortedLogs.filter(x => x.process === "DÜŞÜRÜLME").length;
    const updateCount = sortedLogs.filter(x => x.process === "GÜNCELLEME").length;

    let filterMode = 'all'; // 'all' | 'grant' | 'remove' | 'update'
    function getFilteredLogs() {
      if (filterMode === 'grant') return sortedLogs.filter(x => x.process === "BAŞLATILMA" || x.process === "YÜKSELTİLME");
      if (filterMode === 'remove') return sortedLogs.filter(x => x.process === "DÜŞÜRÜLME");
      if (filterMode === 'update') return sortedLogs.filter(x => x.process === "GÜNCELLEME");
      return sortedLogs;
    }

    let filteredLogs = getFilteredLogs();
    let pages = filteredLogs.chunk(8);
    var currentPage = 1;
    if (!pages.length) return noDataContainer();

    function buildPageContainer(pageNum) {
      const page = pages[pageNum - 1];
      if (!page) return buildEndContainer();

      const entries = page.map((x, index) => {
        const roleMention = g2.roles.cache.has(x.role) ? `<@&${x.role}>` : `~~Silinen Rol~~`;
        const authorMention = `<@${x.author || '0'}>`;
        const targetMention = `<@${x.target || '0'}>`;
        const meta = PROCESS_META[x.process] || { label: x.process || 'Bilinmiyor', icon: 'info' };
        const globalIdx = (pageNum - 1) * 8 + index + 1;

        return `${e('AsagiList')} **${globalIdx}.** ${targetMention} — ${roleMention} ➜ ${authorMention}\n` +
          `-# ${e(meta.icon)} ${meta.label} • <t:${String(x.date).slice(0, 10)}:R>`;
      }).join('\n');

      const filterLabel = filterMode === 'grant' ? '(Sadece Verilenler)' : filterMode === 'remove' ? '(Sadece Düşürülenler)' : filterMode === 'update' ? '(Sadece Güncellemeler)' : '';
      const statsLine = `${e('SagArrow')} Toplam **${filteredLogs.length}** kayıt ${filterLabel}\n` +
        `-# ${e('reply')} ${e('Onay')} **${grantCount}** verildi • ${e('Iptal')} **${removeCount}** düşürüldü • ${e('AsagiOk')} **${updateCount}** güncellendi`;

      const container = new ContainerBuilder()
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## ${e('Arrow')} Yetki Logu\n` +
                `-# ${e('reply')} ${searchMode === 'role' ? `Rol: ${searchLabel}` : searchMode === 'user' ? `Kullanıcı: ${searchLabel}` : `Kullanıcı: ${searchLabel}`}`
              )
            )
            .setThumbnailAccessory(
              new ThumbnailBuilder({ media: { url: searchedUser ? searchedUser.displayAvatarURL({ size: 256 }) : (g2.iconURL({ size: 256 }) || "https://cdn.discordapp.com/embed/avatars/0.png") } })
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(statsLine))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(entries))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `-# ${e('info')} ${ayarlar.serverName || g2.name} • Sayfa **${pageNum}**/**${pages.length}**`
          )
        );

      const navRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('geri').setEmoji("geri").setStyle(ButtonStyle.Secondary).setDisabled(pageNum <= 1),
        new ButtonBuilder().setCustomId('kapat').setLabel('Kapat').setEmoji(eId('Iptal') || "❌").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('ileri').setEmoji("wortex_arrow").setStyle(ButtonStyle.Secondary).setDisabled(pageNum >= pages.length)
      );
      container.addActionRowComponents(navRow);

      const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('filter_all').setLabel('Tümü').setStyle(filterMode === 'all' ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('filter_grant').setLabel('Verilenler').setEmoji(eId('Onay') || "✅").setStyle(filterMode === 'grant' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('filter_remove').setLabel('Düşürülenler').setEmoji(eId('Iptal') || "❌").setStyle(filterMode === 'remove' ? ButtonStyle.Danger : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('filter_update').setLabel('Güncellemeler').setStyle(filterMode === 'update' ? ButtonStyle.Primary : ButtonStyle.Secondary)
      );
      container.addActionRowComponents(actionRow);

      return container;
    }

    function buildEndContainer() {
      return new ContainerBuilder()
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## ${e('Arrow')} Yetki Logu\n` +
                `-# ${e('reply')} ${searchLabel}`
              )
            )
            .setThumbnailAccessory(
              new ThumbnailBuilder({ media: { url: searchedUser ? searchedUser.displayAvatarURL({ size: 256 }) : (g2.iconURL({ size: 256 }) || "https://cdn.discordapp.com/embed/avatars/0.png") } })
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${e('unlem')} Toplamda **${sortedLogs.length}** adet yetki kaydı mevcut.\n` +
            `-# ${e('reply')} ${e('Onay')} **${grantCount}** verildi • ${e('Iptal')} **${removeCount}** düşürüldü • ${e('AsagiOk')} **${updateCount}** güncellendi`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `-# ${e('info')} ${ayarlar.serverName || g2.name} • Süre doldu`
          )
        );
    }

    const curPage = await message.channel.send({
      components: [buildPageContainer(currentPage)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    }).catch(err => {
      console.error("[YETKI LOGS] Send error:", err);
      return null;
    });

    if (!curPage) {
      return message.reply({ content: "Mesaj gönderilirken bir hata oluştu.", allowedMentions: { parse: [] } }).catch(() => { });
    }

    const filter = (i) => i.user.id === message.member.id;
    const collector = curPage.createMessageComponentCollector({ filter, time: 60000 });

    collector.on("collect", async (i) => {
      collector.resetTimer();
      const cid = i.customId;

      if (cid === 'kapat') {
        i.deferUpdate().catch(() => { });
        curPage.delete().catch(() => { });
        collector.stop('kapat');
        return message.react(eId('Onay')).catch(() => { });
      }

      if (cid === 'filter_all' || cid === 'filter_grant' || cid === 'filter_remove' || cid === 'filter_update') {
        filterMode = cid === 'filter_all' ? 'all' : cid === 'filter_grant' ? 'grant' : cid === 'filter_remove' ? 'remove' : 'update';
        filteredLogs = getFilteredLogs();
        pages = filteredLogs.chunk(8);
        currentPage = 1;
      }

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
  }
};

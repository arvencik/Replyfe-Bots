const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags,
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder,
  SeparatorSpacingSize, SectionBuilder, ThumbnailBuilder
} = require("discord.js");
const Seens = require('../../../../Global/Databases/Schemas/Guild.Users.Seens');

module.exports = {
  Isim: "rolbilgi",
  Komut: ["rol-bilgi", "rolinfo", "bilgirol"],
  Kullanim: "rolbilgi <@Rol/ID>",
  Aciklama: "Belirtilen roldeki üyeleri sayar.",
  Kategori: "yönetim",
  Extend: true,

  onLoad: function (client) { },

  onRequest: async function (client, message, args) {
    if (!roller.üstYönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
        !roller.yönetimRolleri.some(r => message.member.roles.cache.has(r)) &&
        !roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)) &&
        !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
    }

    const g = message.guild;
    const e = (key) => g.emojiGöster(emojiler[key]) || '';
    const eId = (key) => g.emojiGöster(emojiler[key])?.id;

    let role = message.mentions.roles.first() || g.roles.cache.get(args[0]);
    if (!role) {
      message.react(eId('Iptal')).catch(() => {});
      return message.reply({ content: `${e('Iptal')} Belirtilen argümanlarda role ait herhangi bir bilgi bulunamadı.`, allowedMentions: { parse: [] } })
        .then(x => setTimeout(() => x.delete().catch(() => {}), 5000));
    }

    message.member.Leaders("rol", 0.01, { type: "ROLE", role: role.id, channel: message.channel.id });

    // ── Üye kategorileri ──
    const isOffline = (x) => !x.presence || x.presence.status === "offline";
    const voiceActive = role.members.filter(x => !isOffline(x) && x.voice.channel);
    const textActive = role.members.filter(x => !isOffline(x) && !x.voice.channel);
    const offlineVoice = role.members.filter(x => isOffline(x) && x.voice.channel);
    const offlineMembers = role.members.filter(x => isOffline(x) && !x.voice.channel);

    const categories = [
      {
        key: 'voice',
        label: 'Seste Olanlar',
        icon: 'Onay',
        members: voiceActive,
        format: (m, idx) => `**${idx}.** ${m} — ${m.displayName}\n-# ${e('reply')} ${e('Onay')} ${m.voice.channel}`
      },
      {
        key: 'text',
        label: 'Aktif — Seste Olmayan',
        icon: 'SagArrow',
        members: textActive,
        format: (m, idx) => `**${idx}.** ${m} — ${m.displayName}`
      },
      {
        key: 'offvoice',
        label: 'Çevrim-Dışı — Seste',
        icon: 'unlem',
        members: offlineVoice,
        format: (m, idx) => `**${idx}.** ${m} — ${m.displayName}\n-# ${e('reply')} ${e('unlem')} ${m.voice.channel}`
      },
      {
        key: 'offline',
        label: 'Çevrim-Dışı',
        icon: 'Iptal',
        members: offlineMembers,
        format: (m, idx) => `**${idx}.** ${m} — ${m.displayName}`
      }
    ];

    // ── Filtre & sayfalama state ──
    let currentCat = 'all'; // 'all' | 'voice' | 'text' | 'offvoice' | 'offline'
    let currentPage = 1;
    const PER_PAGE = 15;

    function getEntries() {
      let idx = 0;
      if (currentCat === 'all') {
        const entries = [];
        for (const cat of categories) {
          if (cat.members.size === 0) continue;
          entries.push({ header: true, label: cat.label, icon: cat.icon, count: cat.members.size });
          cat.members.forEach(m => { idx++; entries.push({ header: false, text: cat.format(m, idx) }); });
        }
        return entries;
      }
      const cat = categories.find(c => c.key === currentCat);
      if (!cat) return [];
      const entries = [];
      cat.members.forEach(m => { idx++; entries.push({ header: false, text: cat.format(m, idx) }); });
      return entries;
    }

    function paginateEntries(entries) {
      const MAX_CHARS = 2800;
      const pages = [];
      let current = [];
      let charCount = 0;
      for (const entry of entries) {
        const entryText = entry.header
          ? `### ${e(entry.icon)} ${entry.label} (${entry.count})`
          : entry.text;
        const len = entryText.length + 1;
        if (!entry.header && charCount + len > MAX_CHARS && current.length > 0) {
          pages.push(current);
          current = [];
          charCount = 0;
        }
        current.push(entry);
        charCount += len;
      }
      if (current.length) pages.push(current);
      return pages.length ? pages : [[]];
    }

    function buildContainer(pageNum) {
      const entries = getEntries();
      const pages = paginateEntries(entries);
      const totalPages = pages.length;
      if (pageNum > totalPages) pageNum = totalPages;
      if (pageNum < 1) pageNum = 1;
      currentPage = pageNum;

      const page = pages[pageNum - 1] || [];

      // Sayfa içeriği
      let content = '';
      if (page.length === 0) {
        content = `${e('unlem')} Bu kategoride üye bulunamadı.`;
      } else {
        content = page.map(entry => {
          if (entry.header) return `### ${e(entry.icon)} ${entry.label} (${entry.count})`;
          return entry.text;
        }).join('\n');
      }

      // İstatistik
      const statsLine = `${e('Onay')} **${voiceActive.size}** seste • ` +
        `${e('SagArrow')} **${textActive.size}** aktif • ` +
        `${e('unlem')} **${offlineVoice.size}** çevrim-dışı seste • ` +
        `${e('Iptal')} **${offlineMembers.size}** çevrim-dışı`;

      // Filtre label
      const filterLabels = { all: 'Tümü', voice: 'Seste Olanlar', text: 'Aktif', offvoice: 'Çevrim-Dışı Seste', offline: 'Çevrim-Dışı' };

      const container = new ContainerBuilder()
        // Header
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${e('Arrow')} Rol Bilgisi`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        // Rol detayları
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${e('AsagiList')} **Rol:** <@&${role.id}>\n` +
            `-# ${e('reply')} \`${role.id}\` • Renk: **${role.hexColor}** • Pozisyon: **${role.rawPosition}**\n\n` +
            `${e('AsagiList')} **Toplam Üye:** **${role.members.size}**\n` +
            `-# ${e('reply')} ${statsLine}`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        // Üye listesi
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        // Footer
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `-# ${e('info')} ${ayarlar.serverName || g.name} • ${filterLabels[currentCat]} • Sayfa **${pageNum}**/**${totalPages}**`
          )
        );

      // Navigasyon butonları
      const navRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ri_prev').setEmoji("geri").setStyle(ButtonStyle.Secondary).setDisabled(pageNum <= 1),
        new ButtonBuilder().setCustomId('ri_close').setLabel('Kapat').setEmoji(eId('Iptal')).setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('ri_next').setEmoji("wortex_arrow").setStyle(ButtonStyle.Secondary).setDisabled(pageNum >= totalPages)
      );
      container.addActionRowComponents(navRow);

      // Filtre butonları
      const filterRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ri_all').setLabel('Tümü').setStyle(currentCat === 'all' ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('ri_voice').setLabel(`Seste (${voiceActive.size})`).setEmoji(eId('Onay')).setStyle(currentCat === 'voice' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('ri_text').setLabel(`Aktif (${textActive.size})`).setEmoji(eId('SagArrow')).setStyle(currentCat === 'text' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('ri_offline').setLabel(`Çevrim-Dışı (${offlineMembers.size})`).setEmoji(eId('Iptal')).setStyle(currentCat === 'offline' ? ButtonStyle.Danger : ButtonStyle.Secondary)
      );
      container.addActionRowComponents(filterRow);

      return container;
    }

    // ── Gönder ──
    const msg = await message.channel.send({
      components: [buildContainer(1)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    }).catch(err => {
      console.error("[ROL BILGI] Send error:", err);
      return null;
    });

    if (!msg) return;

    // ── Collector ──
    const filter = (i) => i.user.id === message.member.id;
    const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

    collector.on("collect", async (i) => {
      collector.resetTimer();
      const cid = i.customId;

      if (cid === 'ri_close') {
        i.deferUpdate().catch(() => {});
        msg.delete().catch(() => {});
        collector.stop('close');
        return message.react(eId('Onay')).catch(() => {});
      }

      // Filtreler
      if (cid === 'ri_all') { currentCat = 'all'; currentPage = 1; }
      if (cid === 'ri_voice') { currentCat = 'voice'; currentPage = 1; }
      if (cid === 'ri_text') { currentCat = 'text'; currentPage = 1; }
      if (cid === 'ri_offline') { currentCat = 'offline'; currentPage = 1; }

      // Sayfalama
      if (cid === 'ri_next') currentPage++;
      if (cid === 'ri_prev') currentPage--;

      await i.deferUpdate().catch(() => {});
      if (msg && !msg.deleted && msg.author?.id === client.user.id) {
        await msg.edit({
          components: [buildContainer(currentPage)],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        }).catch(() => {});
      }
    });

    collector.on("end", (_, reason) => {
      if (reason === 'close') return;
      if (msg && !msg.deleted && msg.author?.id === client.user.id) {
        const endContainer = new ContainerBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${e('Arrow')} Rol Bilgisi`
            )
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${e('AsagiList')} <@&${role.id}> — **${role.members.size}** üye\n` +
              `-# ${e('reply')} ${e('Onay')} **${voiceActive.size}** seste • ${e('SagArrow')} **${textActive.size}** aktif • ${e('Iptal')} **${offlineMembers.size}** çevrim-dışı`
            )
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `-# ${e('info')} ${ayarlar.serverName || g.name} • Süre doldu`
            )
          );
        msg.edit({
          components: [endContainer],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        }).catch(() => {});
      }
    });
  }
};

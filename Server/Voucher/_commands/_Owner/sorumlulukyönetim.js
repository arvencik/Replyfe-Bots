const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

// Emoji IDs
const SORUMLU_EMOJI = "Blue";
const DENETLEYICI_EMOJI = "Shield";

module.exports = {
  Isim: "sorumlulukver",
  Komut: ["sorumlulukver"],
  Kullanim: "sorumlulukver <@Arven|ID>",
  Aciklama:
    "Lider rolünüze göre başka bir üyeye Sorumlusu ve Denetleyicisi rolleri vermenizi/almanızı sağlar.",
  Kategori: "roller",
  Extend: true,

  onLoad: function (client) { },

  onRequest: async function (client, message, args) {
    // ─── Emoji Yardımcıları ─────────────────────────────────────────
    const getEmoji = (name) => {
      if (message.guild.emojiGöster) {
        let emoji = message.guild.emojiGöster(name);
        if (!emoji || (typeof emoji === "string" && emoji.includes("#EmojiBulunamadı"))) return null;
        return emoji;
      }
      return null;
    };

    const E = {
      onay: getEmoji("Onay") || getEmoji("wortexonay") || "✅",
      iptal: getEmoji("Iptal") || getEmoji("Wortexred") || "❌",
      arrow: getEmoji("Arrow") || getEmoji("wortexileri") || "➤",
      icon: getEmoji("Icon") || "🔹",
      uye: getEmoji("uye") || "👤",
      ruby: getEmoji("rubyBit") || "👑",
      info: getEmoji("info") || "ℹ️",
      kalkan: getEmoji("Shield") || "🛡️",
      stat: getEmoji("Stat") || getEmoji("wortex_stat") || "📊",
    };

    // ─── Hata mesajı gönderici (Components V2 styled) ───────────────
    const sendError = async (text) => {
      const container = new ContainerBuilder()
        .setAccentColor(0xFF3B3B)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${E.iptal} ${text}`)
        );
      const err = await message.channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
      setTimeout(() => err.delete().catch(() => { }), 5000);
    };

    // ─── Başarı mesajı gönderici ────────────────────────────────────
    const sendSuccess = async (text) => {
      const container = new ContainerBuilder()
        .setAccentColor(0x43B581)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${E.onay} ${text}`)
        );
      return message.channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    };

    // ═══════════════════════════════════════════════════════════════
    // 0) HEDEF KULLANICI KONTROLÜ
    // ═══════════════════════════════════════════════════════════════
    if (!args[0]) {
      return sendError("Lütfen bir kullanıcı belirtin (etiket veya ID ile).");
    }

    let targetMember = message.mentions.members.first();
    if (!targetMember) {
      try {
        targetMember = await message.guild.members.fetch(args[0]);
      } catch {
        return sendError("Geçersiz kullanıcı. Lütfen geçerli bir kullanıcı belirtin.");
      }
    }

    if (!targetMember) {
      return sendError("Kullanıcı bulunamadı. Lütfen geçerli bir kullanıcı belirtin.");
    }

    if (targetMember.id === message.author.id) {
      return sendError("Kendinize işlem yapamazsınız.");
    }

    // ═══════════════════════════════════════════════════════════════
    // 1) İZİN / ROL KONTROLÜ
    // ═══════════════════════════════════════════════════════════════
    const author = message.member;

    const leaderRoles = author.roles.cache.filter((r) => {
      const name = r.name.toLowerCase();
      return (
        name.endsWith("leader") ||
        name.endsWith("lideri") ||
        name.endsWith(" leader") ||
        name.endsWith(" lideri")
      );
    });

    const denetleyiciHolderRoles = author.roles.cache.filter((r) => {
      const name = r.name.toLowerCase();
      return name.endsWith("denetleyicisi") || name.endsWith("denetleyici");
    });

    const specialLeaderRoles = ["Yönetim Leader"];
    const isSpecialLeader = author.roles.cache.some((r) =>
      specialLeaderRoles.includes(r.name)
    );

    const isAdmin = author.permissions.has(PermissionFlagsBits.Administrator);
    const isAdminOrSpecial = isAdmin || isSpecialLeader;
    const hasPermission =
      isAdminOrSpecial || leaderRoles.size > 0 || denetleyiciHolderRoles.size > 0;

    if (!hasPermission) {
      return sendError(
        `Bu komutu kullanabilmek için **Leader**/**Lideri** veya **Denetleyici**/**Denetleyicisi** ile biten bir role veya şu rollerden birine sahip olmalısınız: ${specialLeaderRoles.join(", ")}.`
      );
    }

    // ═══════════════════════════════════════════════════════════════
    // 2) DEPARTMAN İSİMLERİNİ BELİRLE
    // ═══════════════════════════════════════════════════════════════
    const departments = [];

    if (!isAdminOrSpecial && leaderRoles.size > 0) {
      leaderRoles.forEach((role) => {
        let deptName = role.name;
        if (deptName.toLowerCase().endsWith("leader")) {
          deptName = deptName.slice(0, -6);
        } else if (deptName.toLowerCase().endsWith(" leader")) {
          deptName = deptName.slice(0, -7);
        } else if (deptName.toLowerCase().endsWith("lideri")) {
          deptName = deptName.slice(0, -6);
        } else if (deptName.toLowerCase().endsWith(" lideri")) {
          deptName = deptName.slice(0, -7);
        }
        deptName = deptName.trim();
        if (!departments.includes(deptName)) departments.push(deptName);
      });
    }

    if (!isAdminOrSpecial && denetleyiciHolderRoles.size > 0) {
      denetleyiciHolderRoles.forEach((role) => {
        let deptName = role.name;
        const lower = deptName.toLowerCase();
        if (lower.endsWith(" denetleyicisi")) {
          deptName = deptName.slice(0, -14);
        } else if (lower.endsWith("denetleyicisi")) {
          deptName = deptName.slice(0, -13);
        } else if (lower.endsWith(" denetleyici")) {
          deptName = deptName.slice(0, -12);
        } else if (lower.endsWith("denetleyici")) {
          deptName = deptName.slice(0, -11);
        }
        deptName = deptName.trim();
        if (!departments.includes(deptName)) departments.push(deptName);
      });
    }

    // ═══════════════════════════════════════════════════════════════
    // 3) MENÜ SEÇENEKLERİ
    // ═══════════════════════════════════════════════════════════════
    const buildOptions = (suffix, emoji) => {
      let roles = message.guild.roles.cache.filter((r) => r.name.endsWith(suffix));

      if (!isAdminOrSpecial && departments.length > 0) {
        roles = roles.filter((r) =>
          departments.some((dept) => r.name.startsWith(dept))
        );
      }

      return roles.map((r) => ({
        label: r.name,
        value: r.id,
        emoji: emoji,
        description: targetMember.roles.cache.has(r.id) ? "● Aktif — tıklayarak kaldırın" : "○ Pasif — tıklayarak verin",
      }));
    };

    // Sorumlu menüsü: Leader, Denetleyici veya admin/Yönetim Leader kullanabilir
    const canManageSorumlu =
      isAdminOrSpecial || leaderRoles.size > 0 || denetleyiciHolderRoles.size > 0;
    const sorumluOptions = canManageSorumlu ? buildOptions("Sorumlusu", SORUMLU_EMOJI) : [];

    // Denetleyici menüsü: sadece Leader veya admin/Yönetim Leader kullanabilir
    const canManageDenetleyici = isAdminOrSpecial || leaderRoles.size > 0;
    const denetleyiciOptions = canManageDenetleyici
      ? [
        ...buildOptions("Denetleyicisi", DENETLEYICI_EMOJI),
        ...buildOptions("Denetleyici", DENETLEYICI_EMOJI),
      ].filter((v, i, a) => a.findIndex((t) => t.value === v.value) === i)
      : [];

    let leaderOptions = [];
    if (isAdminOrSpecial) {
      leaderOptions = message.guild.roles.cache
        .filter((r) => {
          const name = r.name.toLowerCase();
          return (
            name.endsWith("leader") ||
            name.endsWith("lideri") ||
            name.endsWith(" leader") ||
            name.endsWith(" lideri")
          );
        })
        .map((r) => ({
          label: r.name,
          value: r.id,
          emoji: "👑",
          description: targetMember.roles.cache.has(r.id) ? "● Aktif — tıklayarak kaldırın" : "○ Pasif — tıklayarak verin",
        }));
    }

    if (
      sorumluOptions.length === 0 &&
      denetleyiciOptions.length === 0 &&
      leaderOptions.length === 0
    ) {
      return sendError("Sunucuda belirtilen kriterlere uyan hiçbir rol bulunamadı.");
    }

    // ═══════════════════════════════════════════════════════════════
    // 4) MEVCUT ROLLERİ GÖSTERİCİ
    // ═══════════════════════════════════════════════════════════════
    const currentRoles = targetMember.roles.cache
      .filter((r) => {
        const name = r.name.toLowerCase();
        return (
          name.endsWith("sorumlusu") ||
          name.endsWith("denetleyicisi") ||
          name.endsWith("denetleyici") ||
          name.endsWith("leader") ||
          name.endsWith("lideri")
        );
      })
      .sort((a, b) => b.position - a.position);

    const currentRolesText =
      currentRoles.size > 0
        ? currentRoles.map((r) => `> ${E.arrow} <@&${r.id}>`).join("\n")
        : `> ${E.info} *Henüz atanmış bir sorumluluk rolü yok.*`;

    // ═══════════════════════════════════════════════════════════════
    // 5) COMPONENTS V2 İLE PANEL OLUŞTUR
    // ═══════════════════════════════════════════════════════════════
    const guild = message.guild;
    const headerIcon = targetMember.user.displayAvatarURL({ size: 256 }) || guild.iconURL({ dynamic: true, size: 256 });

    // — Ana Konteyner —
    const mainContainer = new ContainerBuilder().setAccentColor(0x5865F2);

    // — Başlık Bölümü (Thumbnail ile) —
    const headerContent = [
      `## ${E.ruby} Sorumluluk Yönetim Paneli`,
      `${E.icon} **${guild.name}** sunucusunda rol atama işlemi`,
      ``,
      `${E.uye} **Hedef Üye:** ${targetMember} (\`${targetMember.user.tag}\`)`,
      `${E.stat} **İşlemi Yapan:** ${message.author} (\`${message.author.tag}\`)`,
    ].join("\n");

    const headerSection = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerContent));
    headerSection.setThumbnailAccessory(
      new ThumbnailBuilder().setURL(String(headerIcon))
    );
    mainContainer.addSectionComponents(headerSection);

    // — Ayırıcı —
    mainContainer.addSeparatorComponents(
      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
    );

    // — Mevcut Roller Bölümü —
    const currentRolesContent = [
      `### ${E.kalkan} Mevcut Sorumluluk Rolleri`,
      currentRolesText,
    ].join("\n");
    mainContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(currentRolesContent)
    );

    // — Ayırıcı —
    mainContainer.addSeparatorComponents(
      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
    );

    // — Bilgi Bölümü —
    const infoContent = [
      `### ${E.info} Kullanım Bilgisi`,
      `> Aşağıdaki menülerden rol seçerek **ekleyebilir** veya **kaldırabilirsiniz**.`,
      `> ${E.arrow} **Aktif** rollere tıklarsanız → rol kaldırılır`,
      `> ${E.arrow} **Pasif** rollere tıklarsanız → rol verilir`,
      `> ${appEmoji("saat") || "⏱️"} Menü **30 saniye** sonra otomatik kapanır.`,
    ].join("\n");
    mainContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(infoContent)
    );

    // ═══════════════════════════════════════════════════════════════
    // 6) SELECT MENÜLER
    // ═══════════════════════════════════════════════════════════════
    const selectRows = [];
    const uniqueKey = Date.now().toString(36);

    // Leader menüleri
    for (let i = 0; i < leaderOptions.length; i += 25) {
      const pageOptions = leaderOptions.slice(i, i + 25);
      if (pageOptions.length > 0) {
        selectRows.push(
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`sv_leader_${uniqueKey}_${Math.floor(i / 25)}`)
              .setPlaceholder(`👑 Leader Rolleri ${leaderOptions.length > 25 ? `(${Math.floor(i / 25) + 1})` : ""}`)
              .addOptions(pageOptions)
          )
        );
      }
    }

    // Sorumlu menüleri
    for (let i = 0; i < sorumluOptions.length; i += 25) {
      const pageOptions = sorumluOptions.slice(i, i + 25);
      if (pageOptions.length > 0) {
        selectRows.push(
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`sv_sorumlu_${uniqueKey}_${Math.floor(i / 25)}`)
              .setPlaceholder(`🔰 Sorumlu Rolleri ${sorumluOptions.length > 25 ? `(${Math.floor(i / 25) + 1})` : ""}`)
              .addOptions(pageOptions)
          )
        );
      }
    }

    // Denetleyici menüleri
    for (let i = 0; i < denetleyiciOptions.length; i += 25) {
      const pageOptions = denetleyiciOptions.slice(i, i + 25);
      if (pageOptions.length > 0) {
        selectRows.push(
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`sv_denet_${uniqueKey}_${Math.floor(i / 25)}`)
              .setPlaceholder(`🛡️ Denetleyici Rolleri ${denetleyiciOptions.length > 25 ? `(${Math.floor(i / 25) + 1})` : ""}`)
              .addOptions(pageOptions)
          )
        );
      }
    }

    // Menüleri container içine ekle
    selectRows.forEach((row) => mainContainer.addActionRowComponents(row));

    // — Footer —
    const footerText = `\n-# ${E.icon} ${guild.name} • Sorumluluk Yönetimi • <t:${Math.floor(Date.now() / 1000)}:R>`;
    mainContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(footerText)
    );

    // ═══════════════════════════════════════════════════════════════
    // 7) MESAJI GÖNDER
    // ═══════════════════════════════════════════════════════════════
    const sent = await message.channel.send({
      components: [mainContainer],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });

    // ═══════════════════════════════════════════════════════════════
    // 8) COLLECTOR
    // ═══════════════════════════════════════════════════════════════
    const filter = (i) =>
      (i.customId.startsWith(`sv_sorumlu_${uniqueKey}`) ||
        i.customId.startsWith(`sv_denet_${uniqueKey}`) ||
        i.customId.startsWith(`sv_leader_${uniqueKey}`)) &&
      i.user.id === message.author.id;

    const collector = sent.createMessageComponentCollector({
      filter,
      time: 30000,
    });

    collector.on("collect", async (interaction) => {
      await interaction.deferReply();

      const roleId = interaction.values[0];
      const isSorumlu = interaction.customId.startsWith(`sv_sorumlu_`);
      const isDenetleyici = interaction.customId.startsWith(`sv_denet_`);
      const isLeaderRole = interaction.customId.startsWith(`sv_leader_`);
      const role = message.guild.roles.cache.get(roleId);

      if (!role) {
        return interaction.editReply({
          content: `${E.iptal} Rol bulunamadı.`,
          allowedMentions: { parse: [] },
        });
      }

      let actionMsg;
      let actionColor;

      try {
        if (targetMember.roles.cache.has(roleId)) {
          // --- ROL KALDIRMA ---
          await targetMember.roles.remove(roleId);
          actionColor = 0xFF6B6B;

          if (isLeaderRole) {
            actionMsg = [
              `### ${E.iptal} Leader Rolü Kaldırıldı`,
              `> ${E.uye} **${targetMember.user.tag}** artık **${role.name}** pozisyonunda değil.`,
              `> ${E.stat} İşlemi yapan: ${message.author}`,
              `-# <t:${Math.floor(Date.now() / 1000)}:R>`,
            ].join("\n");
          } else {
            const typeLabel = isSorumlu ? "Sorumlu" : "Denetleyici";
            actionMsg = [
              `### ${E.iptal} ${typeLabel} Rolü Kaldırıldı`,
              `> ${E.uye} **${targetMember.user.tag}** üyesinden **${role.name}** rolü kaldırıldı.`,
              `> ${E.stat} İşlemi yapan: ${message.author}`,
              `-# <t:${Math.floor(Date.now() / 1000)}:R>`,
            ].join("\n");
          }
        } else {
          // --- ROL VERME ---
          await targetMember.roles.add(roleId);
          actionColor = 0x43B581;

          if (isLeaderRole) {
            actionMsg = [
              `### ${E.onay} Leader Atandı`,
              `> ${E.uye} **${targetMember.user.tag}** artık yeni bir **${role.name}** olarak görevlendirildi!`,
              `> ${E.stat} İşlemi yapan: ${message.author}`,
              `-# <t:${Math.floor(Date.now() / 1000)}:R>`,
            ].join("\n");
          } else {
            const typeLabel = isSorumlu ? "Sorumlu" : "Denetleyici";
            actionMsg = [
              `### ${E.onay} ${typeLabel} Rolü Verildi`,
              `> ${E.uye} **${targetMember.user.tag}** üyesine **${role.name}** rolü verildi!`,
              `> ${E.stat} İşlemi yapan: ${message.author}`,
              `-# <t:${Math.floor(Date.now() / 1000)}:R>`,
            ].join("\n");
          }
        }

        // Sonuç mesajını Components V2 ile gönder
        const resultContainer = new ContainerBuilder()
          .setAccentColor(actionColor)
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(actionMsg)
          );

        const replyMsg = await interaction.editReply({
          components: [resultContainer],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        });

        setTimeout(() => replyMsg.delete().catch(() => { }), 8000);
      } catch (err) {
        console.error("Sorumluluk rol işlemi hatası:", err);
        const errorContainer = new ContainerBuilder()
          .setAccentColor(0xFF3B3B)
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${E.iptal} Rol işlemi sırasında bir hata oluştu. Bot rolünün yeterli yetkiye sahip olduğundan emin olun.`
            )
          );
        await interaction.editReply({
          components: [errorContainer],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        }).catch(() => { });
      }
    });

    collector.on("end", () => {
      sent.delete().catch(() => { });
    });
  },
};

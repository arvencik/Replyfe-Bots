const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Users.Components');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
  Isim: "checklog",
  Komut: ["tıklamalog", "tiklamalog", "ilgilenme", "ilgilenmeler"],
  Kullanim: "ilgilenme <@arven/ID>",
  Aciklama: "Bir üyenin tıklama ve ilgi kayıtlarını görüntüler.",
  Kategori: "yönetim",
  Extend: true,

  onRequest: async function (client, message, args) {
    const ayarlar = global.ayarlar || {};
    const roller = global.roller || {};
    const emojiler = global.emojiler || {};
    const cevaplar = global.cevaplar || {};

    if (!roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply({ content: cevaplar.noyt || "Yeterli yetkiniz bulunmuyor.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    }

    let target = message.mentions.users.first() || (args[0] ? (message.guild.members.cache.get(args[0])?.user || await client.users.fetch(args[0]).catch(() => null)) : message.author);
    if (!target) return message.reply({ content: cevaplar.üye || "Lütfen bir üye belirtin.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

    const member = message.guild.members.cache.get(target.id) || await message.guild.members.fetch(target.id).catch(() => null);
    if (!member) return message.reply({ content: cevaplar.üyeyok || "Üye sunucuda bulunamadı.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

    try {
      const res = await Users.findOne({ _id: member.id });

      if (!res || !res.Checks || (Array.isArray(res.Checks) && res.Checks.length <= 0)) {
        return message.reply({
          embeds: [new genEmbed()
            .setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL({ dynamic: true }) })
            .setDescription(`${member} isimli üyenin ilgilenme bilgisi bulunamadı.`)
          ],
          allowedMentions: { parse: [] }
        }).then(x => setTimeout(() => { x.delete().catch(() => { }) }, 7500));
      }

      let checks = Array.isArray(res.Checks) ? [...res.Checks] : [];
      let geçerliolanlar = checks.filter(x => {
        let u = message.guild.members.cache.get(x.target);
        return u && (u.user.username.includes(ayarlar.tag) || roller.Yetkiler.some(r => u.roles.cache.has(r)));
      }).length;

      checks = checks.sort((a, b) => (b.date || 0) - (a.date || 0));
      let pages = checks.chunk(15);
      let currentPage = 1;

      const serverName = ayarlar.serverName || message.guild.name;
      const embed = new genEmbed()
        .setColor("White")
        .setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL({ dynamic: true }) })
        .setFooter({ text: `${serverName} • ${currentPage} / ${pages.length}`, iconURL: message.guild.iconURL({ dynamic: true }) });

      const button1 = new ButtonBuilder().setCustomId('geri').setLabel('◀ Geri').setStyle(ButtonStyle.Primary);
      const button2 = new ButtonBuilder().setCustomId('ileri').setLabel('İleri ▶').setStyle(ButtonStyle.Primary);

      const cancelEmoji = message.guild.emojiGöster(emojiler.Iptal);
      const buttonkapat = new ButtonBuilder().setCustomId('kapat').setStyle(ButtonStyle.Danger);
      if (cancelEmoji && cancelEmoji.id) buttonkapat.setEmoji(cancelEmoji.id);
      else buttonkapat.setLabel("Kapat");

      const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);

      const formatDescription = (cp) => {
        const onayE = message.guild.emojiGöster(emojiler.Onay);
        const iptalE = message.guild.emojiGöster(emojiler.Iptal);

        let desc = `Geçerli olan ilgilenmeler "${onayE}" olarak görülür, geçersiz olanlar ise "${iptalE}" olarak görüntülenir.\n\n`;
        desc += `Geçerli olan: \`${geçerliolanlar}\`\n`;
        desc += `Geçersiz olan: \`${checks.length - geçerliolanlar}\`\n\n`;

        desc += pages[cp - 1].map((x, index) => {
          let isOk = false;
          let u = message.guild.members.cache.get(x.target);
          if (u && (u.user.username.includes(ayarlar.tag) || roller.Yetkiler.some(r => u.roles.cache.has(r)))) isOk = true;
          return `\` ${index + 1} \` <@!${x.target}> <t:${String(Math.floor(x.date / 1000))}:R> [**${x.type}** | ${isOk ? onayE : iptalE}]`;
        }).join("\n");

        return desc;
      };

      const msg = await message.reply({
        embeds: [embed.setDescription(formatDescription(currentPage))],
        components: pages.length > 1 ? [row] : [new ActionRowBuilder().addComponents([buttonkapat])],
        fetchReply: true,
        allowedMentions: { parse: [] }
      }).catch(() => null);

      if (!msg) return;

      const filter = (i) => i.user.id === message.author.id;
      const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

      collector.on("collect", async (i) => {
        if (i.customId === "kapat") {
          await i.deferUpdate().catch(() => { });
          return msg.delete().catch(() => { });
        }

        if (i.customId === "ileri") {
          if (currentPage < pages.length) currentPage++;
        } else if (i.customId === "geri") {
          if (currentPage > 1) currentPage--;
        }

        await i.deferUpdate().catch(() => { });
        await msg.edit({
          embeds: [embed.setFooter({ text: `${serverName} • ${currentPage} / ${pages.length}`, iconURL: message.guild.iconURL({ dynamic: true }) }).setDescription(formatDescription(currentPage))],
          allowedMentions: { parse: [] }
        }).catch(() => { });
      });

      collector.on("end", () => {
        if (msg && msg.editable) msg.edit({ components: [] }).catch(() => { });
      });
    } catch (err) {
      console.error("[CHECKLOG HATA]", err);
      message.reply({ content: "Komut çalıştırılırken bir hata oluştu.", allowedMentions: { parse: [] } }).catch(() => { });
    }
  }
};
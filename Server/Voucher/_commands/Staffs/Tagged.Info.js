const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
  Isim: "taglılar",
  Komut: ["taglılarım", "taglıbilgisi"],
  Kullanim: "taglıbilgisi <@arven/ID>",
  Aciklama: "Belirlenen veya komutu kullanan kişinin taglı üye geçmişini gösterir.",
  Kategori: "stat",
  Extend: true,

  onRequest: async function (client, message, args) {
    const ayarlar = global.ayarlar || {};
    const roller = global.roller || {};
    const emojiler = global.emojiler || {};
    const cevaplar = global.cevaplar || {};

    if (!roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply({ content: cevaplar.noyt || "Yeterli yetkiniz bulunmuyor.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    }

    let target = message.mentions.users.first() || (args[0] ? (message.guild.members.cache.get(args[0])?.user || await client.users.fetch(args[0]).catch(() => null)) : message.author);
    if (!target) return message.reply({ content: cevaplar.üye || "Lütfen bir üye belirtin.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

    const member = message.guild.members.cache.get(target.id) || await message.guild.members.fetch(target.id).catch(() => null);
    if (!member) return message.reply({ content: cevaplar.üyeyok || "Üye sunucuda bulunamadı.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

    try {
      const res = await Users.findOne({ _id: member.id });

      if (!res || !res.Taggeds || (Array.isArray(res.Taggeds) && res.Taggeds.length <= 0)) {
        return message.channel.send({
          embeds: [new genEmbed()
            .setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL({ dynamic: true }) })
            .setDescription(`${member} isimli üyenin taglı bilgisi bulunamadı.`)
          ],
          allowedMentions: { parse: [] }
        }).then(x => setTimeout(() => { x.delete().catch(() => { }) }, 7500));
      }

      let taggeds = Array.isArray(res.Taggeds) ? [...res.Taggeds] : [];
      if (taggeds.length <= 0) {
        return message.channel.send({
          embeds: [new genEmbed()
            .setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL({ dynamic: true }) })
            .setDescription(`${member} isimli üyenin taglı geçmişi boş görünüyor.`)
          ],
          allowedMentions: { parse: [] }
        }).then(x => setTimeout(() => { x.delete().catch(() => { }) }, 7500));
      }

      taggeds = taggeds.sort((a, b) => (b.Date || b.Tarih || 0) - (a.Date || a.Tarih || 0));
      let pages = taggeds.chunk(20);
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
        return `${member} isimli üyenin toplamda \`${taggeds.length}\` adet taglısı mevcut.\n\n${pages[cp - 1].map((value, index) => {
          const u = message.guild.members.cache.get(value.id);
          const tarih = global.tarihsel ? global.tarihsel(value.Date || value.Tarih) : "Bilinmiyor";
          return `\` ${index + 1} \` ${u ? u : `<@${value.id}>`} (\`${tarih}\`)`;
        }).join("\n")}`;
      };

      const msg = await message.channel.send({
        embeds: [embed.setDescription(formatDescription(currentPage))],
        components: pages.length > 1 ? [row] : [new ActionRowBuilder().addComponents([buttonkapat])],
        allowedMentions: { parse: [] }
      }).catch(() => null);

      if (!msg) return;

      const filter = (i) => i.user.id === message.member.id;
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
        if (msg && msg.editable) msg.edit({ components: [], allowedMentions: { parse: [] } }).catch(() => { });
      });
    } catch (err) {
      console.error("[TAGLI HATA]", err);
      message.reply({ content: "Komut çalıştırılırken bir hata oluştu.", allowedMentions: { parse: [] } }).catch(() => { });
    }
  }
};

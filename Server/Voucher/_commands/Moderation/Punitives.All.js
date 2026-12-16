const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ChannelType } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require('../../../../Global/Init/Embed');

module.exports = {
  Isim: "tümcezalar",
  Komut: ["tümcezalar", "soncezalar", "son-cezalar", "tumcezalar"],
  Kullanim: "soncezalar",
  Aciklama: "Sunucu genelindeki bütün cezaları listeler.",
  Kategori: "diğer",
  Extend: true,

  onRequest: async function (client, message, args) {
    const ayarlar = global.ayarlar || {};
    const roller = global.roller || {};
    const emojiler = global.emojiler || {};
    const cevaplar = global.cevaplar || {};

    if (!roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply(cevaplar.noyt || "Yeterli yetkiniz bulunmuyor.").then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    }

    try {
      let res = await Punitives.find();
      if (!res || res.length <= 0) {
        return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.name} sunucusunda henüz bir ceza uygulanmamış.`)] }).then(x => setTimeout(() => { x.delete().catch(() => { }) }, 7500));
      }

      let sortedPunitives = res.sort((a, b) => b.Date - a.Date);
      let pages = sortedPunitives.chunk(10);
      let currentPage = 1;

      const serverName = ayarlar.serverName || message.guild.name;
      const embed = new genEmbed()
        .setColor("White")
        .setFooter({ text: `${serverName} • ${currentPage} / ${pages.length}`, iconURL: message.guild.iconURL({ dynamic: true }) });

      const button1 = new ButtonBuilder().setCustomId('geri').setLabel('◀ Geri').setStyle(ButtonStyle.Primary);
      const button2 = new ButtonBuilder().setCustomId('ileri').setLabel('İleri ▶').setStyle(ButtonStyle.Primary);

      const cancelEmoji = message.guild.emojiGöster(emojiler.Iptal);
      const buttonkapat = new ButtonBuilder().setCustomId('kapat').setStyle(ButtonStyle.Danger);
      if (cancelEmoji && cancelEmoji.id) buttonkapat.setEmoji(cancelEmoji.id);
      else buttonkapat.setLabel("Kapat");

      const row = new ActionRowBuilder().addComponents([button1, buttonkapat, button2]);

      const formatDescription = (cp) => {
        return pages[cp - 1].map((x) => `\` ${x.No} \` <@${x.Member}> <t:${String(Math.floor(x.Date / 1000))}:R> [**${x.Type}**] (<@${x.Staff}>)`).join("\n");
      };

      const msg = await message.reply({
        embeds: [embed.setDescription(formatDescription(currentPage))],
        components: pages.length > 1 ? [row] : [new ActionRowBuilder().addComponents([buttonkapat])],
        fetchReply: true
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
          embeds: [embed.setFooter({ text: `${serverName} • ${currentPage} / ${pages.length}`, iconURL: message.guild.iconURL({ dynamic: true }) }).setDescription(formatDescription(currentPage))]
        }).catch(() => { });
      });

      collector.on("end", () => {
        if (msg && msg.editable) msg.edit({ components: [] }).catch(() => { });
      });
    } catch (err) {
      console.error("[TUMCEZALAR HATA]", err);
      message.reply("Komut çalıştırılırken bir hata oluştu.").catch(() => { });
    }
  }
};
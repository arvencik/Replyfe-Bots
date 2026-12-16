const { Client, Message } = require("discord.js");
const { runEmojiSetup } = require("../../../../Global/Init/AppEmoji.Installer");
const AppEmojis = require("../../../../Global/Functions/AppEmojis");

const EDIT_INTERVAL_MS = 3000;
let running = false;

module.exports = {
  Isim: "emojikur",
  Komut: ["emkur"],
  Kullanim: "emojikur [deneme] [VOUCHER,LOGGER,...] [yenile:isim1,isim2]",
  Aciklama: "Global/Emojis klasöründeki emojileri tüm botların uygulama emojilerine yükler ve _emojis.json'u senkronize eder.",
  Kategori: "-",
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

  onRequest: async function (client, message, args) {
    const isOwner = Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(message.author.id);
    if (!isOwner && message.guild.ownerId !== message.author.id) {
      return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu yalnızca bot sahipleri kullanabilir.` }).catch(() => { });
    }
    if (running) {
      return message.reply({ content: `${message.guild.emojiGöster(emojiler.loading)} Emoji kurulumu zaten devam ediyor.` }).catch(() => { });
    }

    const dryRun = args.some((x) => ["deneme", "--dry-run", "dry"].includes(String(x).toLowerCase()));
    // yenile:isim1,isim2 → görseli değişen emojileri tüm botlarda silip yeniden yükler
    const replace = args.filter((x) => /^yenile:/i.test(x)).flatMap((x) => x.slice(7).split(",")).filter(Boolean);
    const only = args.filter((x) => /^[A-Z_#,]+$/i.test(x) && !["deneme", "dry"].includes(x.toLowerCase())).join(",").split(",").filter(Boolean);

    const lines = [];
    const status = await message.channel.send({ content: `${message.guild.emojiGöster(emojiler.loading)} Uygulama emojisi kurulumu başlatılıyor...` }).catch(() => null);

    const render = (title) => {
      const body = lines.slice(-18).join("\n").slice(-1700);
      return `${title}\n\`\`\`\n${body || "..."}\n\`\`\``;
    };
    const timer = setInterval(() => {
      if (status) status.edit({ content: render(`${message.guild.emojiGöster(emojiler.loading)} **Emoji kurulumu sürüyor...**`) }).catch(() => { });
    }, EDIT_INTERVAL_MS);

    running = true;
    try {
      const summary = await runEmojiSetup({
        dryRun,
        only,
        replace,
        log: (line) => {
          lines.push(line);
          client.logger.log(line, "load");
        },
      });

      // Bu süreçteki botların emoji listelerini hemen tazele (diğer botlar en geç 10 dk içinde alır)
      AppEmojis.reloadIdCache();
      await Promise.allSettled([client, ...(global.Distributors || [])].map((c) => AppEmojis.fetchAppEmojis(c, { force: true })));

      const total = summary.total || { created: 0, existing: 0, failed: 0 };
      const title = `${message.guild.emojiGöster(total.failed ? emojiler.Iptal : emojiler.Onay)} **Emoji kurulumu tamamlandı${dryRun ? " (deneme)" : ""}** — yeni: **${total.created}**, mevcut: **${total.existing}**, hatalı: **${total.failed}**`;
      if (status) await status.edit({ content: render(title) }).catch(() => { });
    } catch (err) {
      client.logger.log(`[emojikur] ${err?.stack || err}`, "error");
      if (status) await status.edit({ content: render(`${message.guild.emojiGöster(emojiler.Iptal)} **Emoji kurulumu hata ile durdu:** ${err?.message || err}`) }).catch(() => { });
    } finally {
      clearInterval(timer);
      running = false;
    }
  }
};

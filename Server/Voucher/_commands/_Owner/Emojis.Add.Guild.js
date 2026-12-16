const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const fetch = globalThis.fetch || require("undici").fetch;

module.exports = {
  Isim: "emojiyükle",
  Komut: ["emojioluştur", "emojiekle", "emekle", "emyükle"],
  Kullanim: "emojiyükle <Emoji/Emoji ID/Bağlantı> <Emoji Adı>",
  Aciklama: "",
  Kategori: "kurucu",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {

  },

  /**
  * @param {Client} client 
  * @param {Message} msg 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, msg, args) {

    if (!ayarlar.staff.includes(msg.member.id) && !msg.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.üstYönetimRolleri.some(oku => msg.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => msg.member.roles.cache.has(oku))) return msg.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    const hasEmoteRegex = /<a?:.+:\d+>/gm
    const emoteRegex = /<:(.+):(\d+)>/gm
    const animatedEmoteRegex = /<a:(.+):(\d+)>/gm
    const emojiIdRegex = /^\d+$/;

    let isim = `arvenemojis${Math.round((Math.random() * 9999))}`
    let emojiUrl = null;
    let isAnimated = false;

    // Emoji formatını kontrol et (<:name:id> veya <a:name:id>)
    const message = msg.content.match(hasEmoteRegex)
    if (message) {
      let emojiMatch;
      if (emojiMatch = animatedEmoteRegex.exec(message[0])) {
        // Animasyonlu emoji
        emojiUrl = "https://cdn.discordapp.com/emojis/" + emojiMatch[2] + ".gif?v=1";
        isim = emojiMatch[1] || isim;
        isAnimated = true;
      } else if (emojiMatch = emoteRegex.exec(message[0])) {
        // Normal emoji
        emojiUrl = "https://cdn.discordapp.com/emojis/" + emojiMatch[2] + ".png?v=1";
        isim = emojiMatch[1] || isim;
      }
    } else if (args[1]) {
      // Sadece emoji ID'si kontrolü
      if (emojiIdRegex.test(args[1])) {
        // Emoji ID'si verilmiş, otomatik olarak gif/png formatlarını dene
        if (args[2]) isim = args.slice(2).join(" ");
        return EmojiYükleOtomatik(args[1], isim, msg);
      } else if (args[1].startsWith("http://") || args[1].startsWith("https://")) {
        // URL verilmiş
        emojiUrl = args[1];
        if (args[2]) isim = args.slice(2).join(" ");
      } else {
        // İlk argüman emoji adı olabilir, URL bekleniyor
        return msg.channel.send(`${cevaplar.prefix} Lütfen bir emoji, emoji ID'si veya bağlantı belirtmelisin! __Örn:__ \`${sistem.botSettings.Prefixs[0]}${module.exports.Isim} <Emoji/Emoji ID/Bağlantı> <Emoji Adı>\``).then(x => setTimeout(() => { x.delete() }, 7500));
      }
    } else {
      return msg.channel.send(`${cevaplar.prefix} Lütfen bir emoji, emoji ID'si veya bağlantı belirtmelisin! __Örn:__ \`${sistem.botSettings.Prefixs[0]}${module.exports.Isim} <Emoji/Emoji ID/Bağlantı> <Emoji Adı>\``).then(x => setTimeout(() => { x.delete() }, 7500));
    }

    if (!emojiUrl) {
      return msg.channel.send(`${cevaplar.prefix} Geçersiz emoji formatı! Lütfen bir emoji, emoji ID'si veya bağlantı belirtin.`).then(x => setTimeout(() => { x.delete() }, 7500));
    }

    // Normal URL ile emoji yükle
    EmojiYükle(emojiUrl, isim, msg);
  }
};

// Emoji ID'si verildiğinde otomatik olarak gif/png formatlarını dene
async function EmojiYükleOtomatik(emojiId, ad, message) {
  try {
    // Önce animasyonlu (gif) olarak dene
    const gifLink = "https://cdn.discordapp.com/emojis/" + emojiId + ".gif?v=1";
    const gifResponse = await fetch(gifLink);

    if (gifResponse.ok) {
      // Gif bulundu, gif olarak ekle
      const buffer = await gifResponse.arrayBuffer();
      const emoji = await message.guild.emojis.create({ attachment: Buffer.from(buffer), name: ad });
      const embed = new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \`${emoji.name}\` adında animasyonlu emoji oluşturuldu. (${emoji})`);
      const sentMsg = await message.channel.send({ embeds: [embed] });
      if (message.guild.emojiGöster(emojiler.Onay)) {
        message.react(message.guild.emojiGöster(emojiler.Onay).id);
      }
      setTimeout(() => {
        sentMsg.delete().catch(err => { });
      }, 7500);
      return;
    }

    // Gif bulunamadı, normal (png) olarak dene
    const pngLink = "https://cdn.discordapp.com/emojis/" + emojiId + ".png?v=1";
    const pngResponse = await fetch(pngLink);

    if (pngResponse.ok) {
      // Png bulundu, png olarak ekle
      const buffer = await pngResponse.arrayBuffer();
      const emoji = await message.guild.emojis.create({ attachment: Buffer.from(buffer), name: ad });
      const embed = new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \`${emoji.name}\` adında emoji oluşturuldu. (${emoji})`);
      const sentMsg = await message.channel.send({ embeds: [embed] });
      if (message.guild.emojiGöster(emojiler.Onay)) {
        message.react(message.guild.emojiGöster(emojiler.Onay).id);
      }
      setTimeout(() => {
        sentMsg.delete().catch(err => { });
      }, 7500);
      return;
    }

    // Hiçbiri bulunamadı
    throw new Error("Emoji bulunamadı (ne gif ne png formatında)");
  } catch (err) {
    console.error("Emoji yükleme hatası:", err);
    message.channel.send(`${cevaplar.prefix} Emoji yüklenirken bir hata oluştu: ${err.message}`).then(x => setTimeout(() => { x.delete().catch(err => { }); }, 7500));
  }
}

async function EmojiYükle(link, ad, message) {
  try {
    // URL'yi indirip Buffer'a çevir
    const response = await fetch(link);
    if (!response.ok) {
      throw new Error("Emoji indirilemedi");
    }

    const buffer = await response.arrayBuffer();
    const emoji = await message.guild.emojis.create({ attachment: Buffer.from(buffer), name: ad });
    const embed = new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \`${emoji.name}\` adında emoji oluşturuldu. (${emoji})`);
    const sentMsg = await message.channel.send({ embeds: [embed] });
    if (message.guild.emojiGöster(emojiler.Onay)) {
      message.react(message.guild.emojiGöster(emojiler.Onay).id);
    }
    setTimeout(() => {
      sentMsg.delete().catch(err => { });
    }, 7500);
  } catch (err) {
    console.error("Emoji yükleme hatası:", err);
    message.channel.send(`${cevaplar.prefix} Emoji yüklenirken bir hata oluştu: ${err.message}`).then(x => setTimeout(() => { x.delete().catch(err => { }); }, 7500));
  }
}
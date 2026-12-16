const { Client, Message, EmbedBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const fetch = globalThis.fetch || require("undici").fetch;

module.exports = {
    Isim: "stickeryükle",
    Komut: ["stickeroluştur", "stickerekle", "stekle", "styükle"],
    Kullanim: "stickeroluştur",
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

  onRequest: async function (client, message, args) {

    if(!ayarlar.staff.includes(message.author.id) && !message.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => {}), 5000));

    const bilgi = await message.reply({ embeds: [
      new genEmbed()
        .setDescription(`2 dakika içinde bir sticker atın. Attığınız sticker bu sunucuya yüklenecektir.`)
    ]});

    const filter = (m) => m.author.id === message.author.id && m.stickers && m.stickers.size > 0;

    message.channel.awaitMessages({ filter, max: 1, time: 120000, errors: ["time"] })
    .then(async (collected) => {
      const gelen = collected.first();
      const sticker = gelen.stickers.first();
      if(!sticker) return message.reply(cevaplar.bilinmeyenhata || "Bir hata oluştu.").then(s => setTimeout(() => s.delete().catch(err => {}), 5000));

      const hamIsim = sticker.name || "sticker";
      const isim = sanitizeStickerName(hamIsim);
      const tag = sticker.tags || "sticker";
      const açıklama = sticker.description || `Yükleyen: ${message.author.tag}`;

      stickerOluştur(sticker.url, isim, tag, açıklama, message);
      if (bilgi && bilgi.deletable) setTimeout(() => bilgi.delete().catch(() => {}), 2000);
    })
    .catch(() => {
      if (bilgi && bilgi.deletable) bilgi.delete().catch(() => {});
      message.reply({ embeds: [
        new genEmbed().setDescription(`Süre dolduğu için işlem iptal edildi.`)
      ]}).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
    });
    }
};

/**
* @param {String} link 
* @param {String} ad  
* @param {String} tag 
* @param {String} açıklama
* @param {Object} message
* Sticker eklemesi için yapılan ufak bir fonksiyon.
*/


async function stickerOluştur(link, ad, tag, açıklama, message) {
  try {
    // URL'yi indirip Buffer'a çevir
    const response = await fetch(link);
    if (!response.ok) {
      throw new Error("Sticker indirilemedi");
    }
    
    const buffer = await response.arrayBuffer();
    
    // Discord.js v14 formatında sticker oluştur
    // tags bir array olmalı
    const tagsArray = Array.isArray(tag) ? tag : [tag];
    const sticker = await message.guild.stickers.create({
      file: Buffer.from(buffer),
      name: ad,
      tags: tagsArray,
      description: açıklama
    });
    
    const embed = new genEmbed()
      .setDescription(`Başarıyla **${ad}** isimli çıkartma \`${tag}\` tagı ile oluşturuldu. ${message.guild.emojiGöster(emojiler.Onay)}`);
    
    const sentMsg = await message.reply({ embeds: [embed] });
    
    if (message.guild.emojiGöster(emojiler.Onay)) {
      message.react(message.guild.emojiGöster(emojiler.Onay).id);
    }
    
    setTimeout(() => {
      sentMsg.delete().catch(err => {});
    }, 7500);
  } catch (err) {
    console.error("Sticker yükleme hatası:", err);
    message.reply({ embeds: [
      new genEmbed().setDescription(`${cevaplar.prefix} Sticker yüklenirken bir hata oluştu: ${err.message}`)
    ]}).then(x => setTimeout(() => { x.delete().catch(err => {}); }, 7500));
  }
}

function sanitizeStickerName(name) {
  try {
    let temiz = String(name).replace(/\s+/g, '_').replace(/[^\w-]/g, '');
    if (temiz.length < 2) temiz = `sticker_${Date.now()}`;
    if (temiz.length > 30) temiz = temiz.slice(0, 30);
    return temiz;
  } catch (e) {
    return `sticker_${Date.now()}`;
  }
}
const { Client, Message, EmbedBuilder } = require("discord.js");
const moment = require("moment");
const { genEmbed } = require("../../../../Global/Init/Embed");
require("moment-duration-format");
require("moment-timezone");
const Beklet = new Set();

module.exports = {
    Isim: "slots",
    Komut: ["slot", "s"],
    Kullanim: "slots <100-250000-all>",
    Aciklama: "",
    Kategori: "eco",
    Extend: true,
    
   /**
   * @param {Client} client 
   */
  onLoad: function (client) {
  },

   /**
   * @param {Client} client
   * @param {Message} message
   * @param {Array<String|Number>} args
   * @returns {Promise<void>}
   */

  onRequest: async function (client, message, args) {
    let uye = message.guild.members.cache.get(message.member.id);
    if (!uye) return;

    // Beklet kontrolü - aynı anda sadece bir oyun
    if (Beklet.has(message.author.id)) {
        return message.reply(`${cevaplar.prefix} Zaten bir slot oyunu oynuyorsunuz. Lütfen bekleyin.`).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
            setTimeout(() => x.delete().catch(() => {}), 7500);
        });
    }

    // Bet miktarını kontrol et
    if (!args[0]) {
        return message.reply(`${cevaplar.prefix} Lütfen bahis miktarını belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}slots 1000\` veya \`${sistem.botSettings.Prefixs[0]}slots all\`)`).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
            setTimeout(() => x.delete().catch(() => {}), 7500);
        });
    }

    // Bakiye kontrolü
    let balance = await client.Economy.viewBalance(uye.id, 1);
    if (!balance || balance <= 0) {
        return message.reply(`${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor.`).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
            setTimeout(() => x.delete().catch(() => {}), 7500);
        });
    }

    // Bahis miktarını hesapla
    let betAmount = 0;
    if (args[0].toLowerCase() === "all" || args[0].toLowerCase() === "tümü" || args[0].toLowerCase() === "hepsi") {
        betAmount = balance;
    } else {
        betAmount = Number(args[0]);
        if (isNaN(betAmount) || betAmount <= 0) {
            return message.reply(`${cevaplar.prefix} Geçerli bir bahis miktarı girin. (100-250000 arası veya "all")`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }
        if (betAmount < 100) {
            return message.reply(`${cevaplar.prefix} Minimum bahis miktarı 100 ${ayarlar.serverName} Parasıdır.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }
        if (betAmount > 250000) {
            return message.reply(`${cevaplar.prefix} Maksimum bahis miktarı 250000 ${ayarlar.serverName} Parasıdır.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => {}), 7500);
            });
        }
    }

    // Bakiye yeterli mi kontrol et
    if (betAmount > balance) {
        return message.reply(`${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor. Bakiyeniz: \`${balance}\``).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
            setTimeout(() => x.delete().catch(() => {}), 7500);
        });
    }

    // Bahisi düş
    await client.Economy.updateBalance(uye.id, betAmount, "remove", 1, 'slots');
    Beklet.add(message.author.id);

    // Slot sembolleri
    const symbols = ["🍒", "🍋", "🍊", "🍇", "🍉", "⭐", "💎", "7️⃣"];
    
    // Slot makinesi çalıştır
    const embed = new genEmbed()
        .setDescription(`${message.guild.emojiGöster(emojiler.Icon)} **Slot Makinesi**\n\nBahis: \`${betAmount}\` ${ayarlar.serverName} Parası\n\nSlotlar dönüyor...`)
        .setColor("#FFD700");

    const msg = await message.channel.send({ embeds: [embed] });

    // Animasyon için 3 kez güncelle
    for (let i = 0; i < 3; i++) {
        await new Promise(resolve => setTimeout(resolve, 500));
        const random1 = symbols[Math.floor(Math.random() * symbols.length)];
        const random2 = symbols[Math.floor(Math.random() * symbols.length)];
        const random3 = symbols[Math.floor(Math.random() * symbols.length)];
        
        const animEmbed = new genEmbed()
            .setDescription(`${message.guild.emojiGöster(emojiler.Icon)} **Slot Makinesi**\n\nBahis: \`${betAmount}\` ${ayarlar.serverName} Parası\n\n**\`[ ${random1} | ${random2} | ${random3} ]\`**`)
            .setColor("#FFD700");
        
        await msg.edit({ embeds: [animEmbed] });
    }

    // Final sonuç
    const final1 = symbols[Math.floor(Math.random() * symbols.length)];
    const final2 = symbols[Math.floor(Math.random() * symbols.length)];
    const final3 = symbols[Math.floor(Math.random() * symbols.length)];

    // Kazanç hesaplama
    let winAmount = 0;
    let won = false;
    let multiplier = 0;

    // 3 aynı sembol (en yüksek kazanç)
    if (final1 === final2 && final2 === final3) {
        if (final1 === "💎") {
            multiplier = 10; // Elmas 10x
        } else if (final1 === "7️⃣") {
            multiplier = 8; // 7 8x
        } else if (final1 === "⭐") {
            multiplier = 6; // Yıldız 6x
        } else {
            multiplier = 5; // Diğerleri 5x
        }
        won = true;
    }
    // 2 aynı sembol
    else if (final1 === final2 || final2 === final3 || final1 === final3) {
        multiplier = 2; // 2x
        won = true;
    }

    if (won) {
        winAmount = Math.floor(betAmount * multiplier);
        await client.Economy.updateBalance(uye.id, winAmount, "add", 1, 'slots');
        
        const winEmbed = new genEmbed()
            .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} **Tebrikler! Kazandınız!**\n\n**\`[ ${final1} | ${final2} | ${final3} ]\`**\n\nBahis: \`${betAmount}\` ${ayarlar.serverName} Parası\nÇarpan: **${multiplier}x**\nKazanç: \`${winAmount}\` ${ayarlar.serverName} Parası`)
            .setColor("#00FF00");
        
        await msg.edit({ embeds: [winEmbed] });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => {});
    } else {
        const loseEmbed = new genEmbed()
            .setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} **Kaybettiniz!**\n\n**\`[ ${final1} | ${final2} | ${final3} ]\`**\n\nBahis: \`${betAmount}\` ${ayarlar.serverName} Parası kaybedildi.`)
            .setColor("#FF0000");
        
        await msg.edit({ embeds: [loseEmbed] });
        message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => {});
    }

    Beklet.delete(message.author.id);
    setTimeout(() => msg.delete().catch(() => {}), 15000);
  }
};


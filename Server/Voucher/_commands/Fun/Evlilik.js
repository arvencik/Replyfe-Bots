const { Client, Message, EmbedBuilder } = require("discord.js");
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "evlilik",
    Komut: ["evlilik", "marriage", "esim"],
    Kullanim: "evlilik [@arven]",
    Aciklama: "Evlilik bilgilerini görüntüler.",
    Kategori: "fun",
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
        let target = message.mentions.users.first() || message.guild.members.cache.get(args[0]) || message.author;
        if (target.id !== message.author.id && !message.mentions.users.first() && !args[0]) {
            target = message.author;
        }

        target = message.guild.members.cache.get(target.id);
        if (!target) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Kullanıcı bulunamadı!` }).then(x => setTimeout(() => x.delete(), 5000));

        // Evlenme durumunu kontrol et
        const marriage = await Marriage.findOne({
            $or: [
                { userID: target.id },
                { partnerID: target.id }
            ],
            guildID: message.guild.id
        });

        if (!marriage) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target.displayName} evli değil!` }).then(x => setTimeout(() => x.delete(), 5000));
        }

        const partnerId = marriage.userID === target.id ? marriage.partnerID : marriage.userID;
        const partner = message.guild.members.cache.get(partnerId);

        if (!partner) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Eş bulunamadı!` }).then(x => setTimeout(() => x.delete(), 5000));
        }

        // Evlilik süresini hesapla
        const marriedDate = marriage.marriedAt ? new Date(marriage.marriedAt) : new Date();
        const now = new Date();
        const diffTime = Math.abs(now - marriedDate);
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        const diffHours = Math.floor((diffTime % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const diffMinutes = Math.floor((diffTime % (1000 * 60 * 60)) / (1000 * 60));

        let timeText = "";
        if (diffDays > 0) {
            timeText = `${diffDays} gün`;
            if (diffHours > 0) timeText += ` ${diffHours} saat`;
        } else if (diffHours > 0) {
            timeText = `${diffHours} saat`;
            if (diffMinutes > 0) timeText += ` ${diffMinutes} dakika`;
        } else {
            timeText = `${diffMinutes} dakika`;
        }

        // İlişki seviyesi hesapla ve bar oluştur
        let loveLevel = marriage.loveLevel || 0;
        const lastInteraction = marriage.lastInteraction ? new Date(marriage.lastInteraction) : (marriage.marriedAt ? new Date(marriage.marriedAt) : new Date());
        const nowTime = new Date();

        // Her 4 saatte 1 puan düşer (Günde 6 puan)
        const decayRate = 1 / (4 * 60 * 60 * 1000);
        const millisecondsPassed = Math.max(0, nowTime - lastInteraction);
        const decay = millisecondsPassed * decayRate;

        loveLevel = Math.max(0, Math.floor(loveLevel - decay));
        if (loveLevel > 100) loveLevel = 100;

        const maxLoveLevel = 100;
        let loveEmoji = message.guild.emojiGöster(emojiler.Terfi?.arven_heart) || message.guild.emojiGöster("Heart");
        let loveText = "Yeni Başlangıç";
        if (loveLevel >= 100) {
            loveText = "Aşk Dolu";
        } else if (loveLevel >= 50) {
            loveText = "Sevgi Dolu";
        } else if (loveLevel >= 25) {
            loveText = "İyi Gidiyor";
        } else if (loveLevel >= 10) {
            loveText = "Başlangıç";
        }

        // Progress bar fonksiyonu
        function createLoveProgressBar(value, maxValue, size = 10) {
            const progress = Math.round(size * ((value / maxValue) > 1 ? 1 : (value / maxValue)));
            const emptyProgress = size - progress > 0 ? size - progress : 0;
            let progressStart;

            if (value <= 0) {
                progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlangıçBar) || ""}`;
            } else {
                progressStart = `${message.guild.emojiGöster(emojiler.Terfi.başlamaBar) || ""}`;
            }

            const progressText = `${message.guild.emojiGöster(emojiler.Terfi.doluBar) || "█"}`.repeat(progress);
            const emptyProgressText = `${message.guild.emojiGöster(emojiler.Terfi.boşBar) || "░"}`.repeat(emptyProgress);
            const progressEnd = emptyProgress == 0
                ? `${message.guild.emojiGöster(emojiler.Terfi.doluBitişBar) || ""}`
                : `${message.guild.emojiGöster(emojiler.Terfi.boşBitişBar) || ""}`;

            return progressStart + progressText + emptyProgressText + progressEnd;
        }

        const loveProgressBar = loveLevel > 0 ? createLoveProgressBar(loveLevel, maxLoveLevel, 10) : "";

        const ringEmoji = message.guild.emojiGöster(emojiler.Icon) || message.guild.emojiGöster(emojiler.rubyBit) || message.guild.emojiGöster("rubyBit");
        const coupleEmoji = message.guild.emojiGöster(emojiler.uye) || message.guild.emojiGöster("uye");
        const dateEmoji = message.guild.emojiGöster(emojiler.Görev?.XP) || message.guild.emojiGöster("xp");
        const timeEmoji = message.guild.emojiGöster(emojiler.sarıYıldız) || message.guild.emojiGöster("sariYildiz");

        // Emoji string'e çevir - emojiGöster ya emoji objesi ya da string döndürür
        const ringEmojiStr = ringEmoji ? (typeof ringEmoji === 'string' ? ringEmoji : ringEmoji.toString()) : "";
        const coupleEmojiStr = coupleEmoji ? (typeof coupleEmoji === 'string' ? coupleEmoji : coupleEmoji.toString()) : "";
        const dateEmojiStr = dateEmoji ? (typeof dateEmoji === 'string' ? dateEmoji : dateEmoji.toString()) : "";
        const timeEmojiStr = timeEmoji ? (typeof timeEmoji === 'string' ? timeEmoji : timeEmoji.toString()) : "";
        const loveEmojiStr = loveEmoji ? (typeof loveEmoji === 'string' ? loveEmoji : loveEmoji.toString()) : "";

        let embed = new genEmbed()
            .setTitle(`${ringEmojiStr} Evlilik Bilgileri`)
            .setDescription(`${target} ve ${partner} evli! ${loveEmojiStr}`)
            .addFields({
                name: `${ringEmojiStr} Kullanılan Yüzük`,
                value: `\`${marriage.ringItemName || "Bilinmiyor"}\``,
                inline: true
            })
            .addFields({
                name: `${dateEmojiStr} Evlenme Tarihi`,
                value: `<t:${Math.floor(marriedDate.getTime() / 1000)}:F>`,
                inline: true
            })
            .addFields({
                name: `${timeEmojiStr} Evlilik Süresi`,
                value: `\`${timeText}\``,
                inline: true
            });

        // İlişki seviyesi sadece 0'dan büyükse göster
        if (loveLevel > 0) {
            embed.addFields({
                name: `${loveEmojiStr} İlişki Seviyesi`,
                value: `${loveProgressBar}\n\`${loveLevel}/${maxLoveLevel}\` - **${loveText}**`,
                inline: false
            });
        }

        embed
            .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 512 }))
            .setColor("#FF69B4")
            .setFooter({ text: `${target.displayName} & ${partner.displayName}` })
            .setTimestamp();

        message.reply({ embeds: [embed] });
    }
};


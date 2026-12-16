const { Client, Message, PermissionFlagsBits } = require("discord.js");
const RiskScore = require('../../../../Global/Functions/RiskScore.Helper');
const { genEmbed } = require('../../../../Global/Init/Embed');
const moment = require('moment');
require('moment-timezone');

const TYPE_LABELS = {
    warn: 'Uyarı', mute: 'Susturma', voiceMute: 'Ses Susturma',
    timeout: 'Timeout', kick: 'Kick', ban: 'Ban', newAccount: 'Yeni Hesap'
};

function hasRole(member, roleArray) {
    return roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
}

module.exports = {
    Isim: "riskskoru",
    Komut: ["risk", "risk-skoru", "riskscore"],
    Kullanim: "risk <@arven/ID>",
    Aciklama: "Belirtilen üyenin (veya kendinin) güncel risk skorunu ve puan dökümünü gösterir.",
    Kategori: "yönetim",
    Extend: true,

    onLoad: function (client) {

    },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */

    onRequest: async function (client, message, args) {
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!uye) uye = message.member;

        const isStaff = hasRole(message.member, roller.Yetkiler) || hasRole(message.member, roller.kurucuRolleri) || message.member.permissions.has(PermissionFlagsBits.Administrator);
        if (uye.id !== message.member.id && !isStaff) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        const settings = await RiskScore.getSettings(message.guild.id);
        if (!settings.enabled) return message.reply(`${cevaplar.prefix} Risk Skoru Sistemi bu sunucuda **devre-dışı**. \`.guard\` panelinden ${appEmoji("Shield") || "🛡️"} Risk Skoru butonuyla açabilirsiniz.`).then(s => setTimeout(() => s.delete().catch(err => { }), 7500));

        const [total, records] = await Promise.all([
            RiskScore.getTotal(message.guild.id, uye.id),
            RiskScore.getRecords(message.guild.id, uye.id, 10),
        ]);
        const level = RiskScore.getLevel(total, settings);

        const breakdown = records.reduce((acc, r) => {
            acc[r.type] = (acc[r.type] || 0) + r.points;
            return acc;
        }, {});
        const breakdownText = Object.keys(breakdown).length
            ? Object.entries(breakdown).map(([type, pts]) => `${message.guild.emojiGöster(emojiler.AsagiList)} ${TYPE_LABELS[type] || type}: **${pts}** puan`).join("\n")
            : "> *Aktif risk puanı bulunmuyor.*";

        const recentText = records.length
            ? records.slice(0, 5).map(r => `${message.guild.emojiGöster(emojiler.AsagiList)} **${TYPE_LABELS[r.type] || r.type}** (+${r.points}) — \`${r.reason}\` (<t:${Math.floor(new Date(r.createdAt).getTime() / 1000)}:R>, silinme: <t:${Math.floor(new Date(r.expiresAt).getTime() / 1000)}:R>)`).join("\n")
            : "> *Kayıt bulunmuyor.*";

        message.reply({
            embeds: [new genEmbed()
                .setDescription(`**${level.emoji} ${uye} — Risk Skoru: ${total} (${level.label})**

**${message.guild.emojiGöster(emojiler.staff)} Puan Dökümü**
${breakdownText}

**${message.guild.emojiGöster(emojiler.staff)} Son Kayıtlar**
${recentText}`)
                .setFooter(`Seviye Eşikleri: Orta ${settings.levels.medium} / Yüksek ${settings.levels.high} / Kritik ${settings.levels.critical} • Puanlar ${settings.expireDays} gün sonra otomatik silinir`)]
        });
    }
};

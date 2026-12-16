const { Client, Message, AttachmentBuilder } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const tm = require("../../../../Global/Plugins/Stats/Time.Manager");
const { drawVoiceHistoryCanvas } = require("./Helpers/VoiceHistoryCanvas");

const WINDOW_DAYS = 14;

module.exports = {
    Isim: "sesgecmisi",
    Komut: ["odageçmişi", "odagecmisi", "voicehistory", "sesgeçmişi"],
    Kullanim: ".sesgeçmişi [@arven]",
    Aciklama: "Bir üyenin son 14 günlük ses kanalı kullanım geçmişini (günlük grafik + en çok kullanılan kanallar) canvas görseli olarak gösterir.",
    Kategori: "stat",
    Extend: true,

    onLoad: function () { },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const uye = message.mentions.members.first() || message.guild.members.cache.get(args[0]) || message.member;

        const day = await tm.getDay(message.guild.id);
        const data = await Stats.findOne({ guildID: message.guild.id, userID: uye.id }).lean();
        const allVoice = data?.allVoice || {};

        const dailyTotals = [];
        const dayLabels = [];
        const channelTotals = {};

        for (let i = WINDOW_DAYS - 1; i >= 0; i--) {
            const dayKey = String(day - i);
            const dayData = allVoice[dayKey];
            let dayTotal = 0;
            if (dayData && typeof dayData === "object") {
                for (const [channelId, ms] of Object.entries(dayData)) {
                    const val = Number(ms) || 0;
                    dayTotal += val;
                    channelTotals[channelId] = (channelTotals[channelId] || 0) + val;
                }
            }
            dailyTotals.push(dayTotal);
            dayLabels.push(String(WINDOW_DAYS - i));
        }

        const totalMs = dailyTotals.reduce((a, b) => a + b, 0);
        const topChannels = Object.entries(channelTotals)
            .map(([channelId, ms]) => ({
                name: message.guild.channels.cache.get(channelId)?.name || "Silinmiş Kanal",
                ms,
            }))
            .sort((a, b) => b.ms - a.ms)
            .slice(0, 5);

        try {
            const buffer = await drawVoiceHistoryCanvas({ guild: message.guild, member: uye, dailyTotals, dayLabels, topChannels, totalMs });
            await message.reply({ files: [new AttachmentBuilder(buffer, { name: "ses-gecmisi.png" })], allowedMentions: { parse: [] } });
        } catch (err) {
            console.error('[SES_GECMISI] Hata:', err?.message || err);
            message.reply(`${cevaplar.prefix} Ses geçmişi oluşturulurken bir hata oluştu.`).catch(() => { });
        }
    }
};

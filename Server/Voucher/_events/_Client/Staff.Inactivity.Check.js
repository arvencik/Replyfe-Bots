const Seen = require('../../../../Global/Databases/Schemas/Guild.Users.Seens');
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');

const INACTIVITY_DAYS = 7;      // kaç gün mesaj+ses aktivitesi olmayan yetkili "inaktif" sayılsın
const WARN_COOLDOWN_DAYS = 7;   // aynı yetkiliye tekrar uyarı göndermeden önce beklenecek süre
const CHECK_INTERVAL = 6 * 60 * 60 * 1000; // 6 saatte bir kontrol et

module.exports = async () => {
    async function checkInactiveStaff() {
        try {
            const guild = client.guilds.cache.get(sistem.SERVER.ID);
            if (!guild) return;
            if (!roller.Yetkiler || !roller.Yetkiler.length) return;

            const cutoff = Date.now() - INACTIVITY_DAYS * 86400000;
            const staffMembers = guild.members.cache.filter(m => roller.Yetkiler.some(r => m.roles.cache.has(r)));

            for (const [, member] of staffMembers) {
                const seen = await Seen.findOne({ userID: member.id }).lean().catch(() => null);
                const lastMessage = seen?.lastMessage || 0;
                const lastVoice = seen?.lastVoice || 0;
                const lastActivity = Math.max(lastMessage, lastVoice);

                if (lastActivity >= cutoff) continue; // aktif, dokunma

                const upstaff = await Upstaff.findOne({ _id: member.id }).lean().catch(() => null);
                const lastWarn = upstaff?.lastInactivityWarn || 0;
                if (Date.now() - lastWarn < WARN_COOLDOWN_DAYS * 86400000) continue; // yakın zamanda zaten uyarıldı

                const inactiveDays = lastActivity ? Math.floor((Date.now() - lastActivity) / 86400000) : null;

                await member.send({
                    embeds: [new genEmbed().setDescription(
                        `${guild.name} sunucusunda yetkili olarak ${inactiveDays != null ? `**${inactiveDays} gündür**` : "uzun süredir"} aktif değilsiniz. Lütfen sunucuya dönüş yapın, aksi halde yetkiniz gözden geçirilebilir.`
                    )]
                }).catch(() => { });

                await Upstaff.updateOne({ _id: member.id }, { $set: { lastInactivityWarn: Date.now() } }, { upsert: true }).catch(() => { });

                // Terfi/düşürme işlemleriyle aynı log kanalına düşür — otomatik rütbe düşürme yapılmaz,
                // karar insan yetkilide kalır (.düşür komutu zaten mevcut).
                sendLog({
                    guildID: guild.id,
                    channelName: "terfi-log",
                    type: 'embed',
                    content: {
                        embeds: [new genEmbed().setDescription(
                            `${appEmoji("unlam") || "⚠️"} ${member} isimli yetkili ${inactiveDays != null ? `**${inactiveDays} gündür**` : "uzun süredir"} aktivite göstermiyor. Kendisine otomatik uyarı DM'i gönderildi. Gerekirse \`.düşür ${member.id}\` ile rütbesini düşürebilirsiniz.`
                        )]
                    }
                }).catch(() => { });
            }
        } catch (err) {
            console.error('[STAFF_INACTIVITY] Hata:', err?.message || err);
        }
    }

    // İlk çalıştırma: bot tam otursun diye 2 dakika sonra
    setTimeout(() => {
        checkInactiveStaff();
        setInterval(checkInactiveStaff, CHECK_INTERVAL);
    }, 120000);
}

module.exports.config = {
    Event: "clientReady"
}

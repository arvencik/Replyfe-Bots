const Guild = require("../../Databases/Schemas/Client.Guilds.Times");
const Stats = require("../../Databases/Schemas/Plugins/Client.Users.Stats");

class TimeManager {
    static weeklyResetUpdate() {
        return {
            $set: {
                voiceStats: new Map(),
                chatStats: new Map(),
                voiceCameraStats: new Map(),
                voiceStreamingStats: new Map(),
                totalVoiceStats: 0,
                totalChatStats: 0,
                upstaffVoiceStats: new Map(),
                upstaffChatStats: new Map(),
                upstaffStreamingStats: 0
            }
        };
    }

    static async resetWeeklyStats(id) {
        return Stats.updateMany({ guildID: id }, TimeManager.weeklyResetUpdate());
    }

    static async getDay(id) {
        let x = await Guild.findOne({ guildId: id}).exec().then((doc) => {
            if (!doc) {
                new Guild({ guildId: id, Day: 1, NextUpdate: new Date().setHours(24, 0, 0, 0) }).save();
                return 1;
            }
            else {
                return doc.Day;
            }
        });
        return x;
    }

    static async setToday(id) {
        await Guild.updateOne({ guildId: id}, { $set: { Day: 1, NextUpdate: new Date().setHours(24, 0, 0, 0) } }, { upsert: true })
    }

    static async addDay(id, value) {
        await Guild.updateOne({ guildId: id}, { $inc: { Day: value } }, { upsert: true, setDefaultsOnInsert: true }).exec((err, doc) => {
            if (err) console.error(err);
        });
    }
    static async sumDay(id, value) {
        await Guild.updateOne({ guildId: id}, { $inc: { Day: -value } }, { upsert: true, setDefaultsOnInsert: true }).exec((err, doc) => {
            if (err) console.error(err);
        });
    }

    static async checkDay(id) {
        let data = await Guild.findOne({ guildId: id})
        if (!data) return new Guild({ guildId: id, Day: 1, NextUpdate: new Date().setHours(24, 0, 0, 0), LastWeeklyReset: 1 }).save();
        if (data.NextUpdate < Date.now()) {
            data.NextUpdate = new Date().setHours(24, 0, 0, 0);
            data.Day += 1;

            if (data.Day - (data.LastWeeklyReset || 0) >= 7) {
                try {
                    await TimeManager.resetWeeklyStats(id);
                    data.LastWeeklyReset = data.Day;
                } catch (err) {
                    // Başarısız sıfırlamayı tamamlanmış sayma; bir sonraki kontrolde tekrar denensin.
                    console.error("[TimeManager] Haftalık stat sıfırlama hatası:", err);
                }
            }
        }
        await data.save();
    }
}

module.exports = TimeManager;

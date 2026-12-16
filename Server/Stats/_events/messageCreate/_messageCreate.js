const { Message, AttachmentBuilder, ChannelType } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings')
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const { rozetTrack } = require('../../../../Server/Voucher/_commands/Staffs/Rozet');
const Friendship = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Friendships');
const verileriki = new Map();
const Seens = require('../../../../Global/Databases/Schemas/Guild.Users.Seens');
let tm = require('../../../../Global/Plugins/Stats/Time.Manager');

const seenThrottle = new Map();
const SEEN_THROTTLE_TIME = 60000; // 60 seconds

/**
* @param {Message} message 
*/




async function trackMessageStats(message) {
    if (message.author.bot || !message.guild || message.webhookId || message.channel.type === ChannelType.DM || sistem.botSettings.Prefixs.some(x => message.content.startsWith(x))) return;
    
    const lastSeenUpdate = seenThrottle.get(message.author.id);
    const now = Date.now();
    if(!lastSeenUpdate || (now - lastSeenUpdate) >= SEEN_THROTTLE_TIME) {
        seenThrottle.set(message.author.id, now);
        setTimeout(() => seenThrottle.delete(message.author.id), SEEN_THROTTLE_TIME);
        
        await Seens.updateOne({ userID: message.author.id }, {
            $set: {
                "lastSeen": now,
                "lastMessage": now,
                "last": {
                    type: "MESSAGE",
                    date: now,
                    channel: message.channel.id,
                    text: message.content ? message.content : "İçerik Bulunamadı!",
                }
            }
        }, { upsert: true })
    }
    
    let kanalID = message.channel.parentId || message.channel.id;
    
    const updateOps = {
        $inc: {
            totalChatStats: 1,
            lifeTotalChatStats: 1,
            [`chatStats.${kanalID}`]: 1,
            [`lifeChatStats.${kanalID}`]: 1
        },
        $setOnInsert: {
            guildID: message.guild.id,
            userID: message.author.id,
            messageLevel: 1,
            messageXP: 0,
            voiceLevel: 1,
            voiceXP: 0,
            totalVoiceStats: 0,
            lifeTotalVoiceStats: 0,
            allVoice: {},
            allMessage: {},
            allCategory: {}
        }
    };
    
    if (_statSystem.system && _statSystem.staffs.some(x => message.member.roles.cache.has(x.rol))) {
        updateOps.$inc[`upstaffChatStats.${kanalID}`] = 1;
        
        if (message.channel.id === kanallar.chatKanalı && message.content) {
            try {
                await client.Upstaffs.addPoint(message.author.id, _statSystem.points.message, "Mesaj");
            } catch (err) { }
        }
        rozetTrack(message.author.id, message.guild, 'mesaj', 1).catch(() => {});
    }
    
    await Stats.updateOne(
        { guildID: message.guild.id, userID: message.author.id },
        updateOps,
        { upsert: true }
    );

    // Friendship tracking: reply/mesajlaşma
    try {
        const guildID = message.guild.id;
        const authorID = message.author.id;

        // Reply tracking — karşılıklı mesajlaşma sayacı
        if (message.reference?.messageId) {
            const refMsg = await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
            if (refMsg && !refMsg.author.bot && refMsg.author.id !== authorID) {
                const tid = refMsg.author.id;
                const today = new Date().toISOString().slice(0, 10);

                const updateStreak = async (uid, targetId) => {
                    const doc = await Friendship.findOne({ guildID, userID: uid });
                    const streak = doc?.streaks?.get(targetId) || { current: 0, best: 0, lastDate: '' };
                    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
                    if (streak.lastDate === today) return {};
                    if (streak.lastDate === yesterday) {
                        streak.current++;
                    } else {
                        streak.current = 1;
                    }
                    if (streak.current > streak.best) streak.best = streak.current;
                    streak.lastDate = today;
                    return { [`streaks.${targetId}`]: streak };
                };

                const [streakA, streakB] = await Promise.all([
                    updateStreak(authorID, tid),
                    updateStreak(tid, authorID)
                ]);

                Friendship.updateOne(
                    { guildID, userID: authorID },
                    {
                        $inc: { [`replyStats.${tid}`]: 1, [`weeklyReplyStats.${tid}`]: 1, [`monthlyReplyStats.${tid}`]: 1 },
                        $set: { updatedAt: new Date(), ...streakA },
                        $setOnInsert: { [`firstInteraction.${tid}`]: new Date() }
                    },
                    { upsert: true }
                ).catch(() => { });
                Friendship.updateOne(
                    { guildID, userID: tid },
                    {
                        $inc: { [`replyStats.${authorID}`]: 1, [`weeklyReplyStats.${authorID}`]: 1, [`monthlyReplyStats.${authorID}`]: 1 },
                        $set: { updatedAt: new Date(), ...streakB },
                        $setOnInsert: { [`firstInteraction.${authorID}`]: new Date() }
                    },
                    { upsert: true }
                ).catch(() => { });
            }
        }
    } catch { }
    
    await dayStatsUpdate(message.author.id, message.channel.id)
}

client.on("messageCreate", (message) => {
    trackMessageStats(message).catch((error) => {
        console.error(`[Stats/Message] ${message?.author?.id || "unknown"} kullanıcısının statı yazılamadı:`, error);
    });
});

async function dayStatsUpdate(id, channel) {
    let days = await tm.getDay(global.sistem.SERVER.ID)
    let kanal = client.channels.cache.get(channel)
    if (kanal) {
        let uye = kanal.guild.members.cache.get(id)
        if (uye && (kanallar.chatKanalı && kanallar.chatKanalı == kanal.id)) {
            let veri = verileriki.get(id) || 0
            if (veri >= 10) {
                uye.Leaders("chat", 0.10, { type: "MESSAGE", channel: kanal.id })
                verileriki.delete(id)
            } else {
                verileriki.set(id, veri + 1);
            }

        }
    }
    await Stats.updateOne({ userID: id, guildID: global.sistem.SERVER.ID }, { $inc: { [`allMessage.${days}.${channel}`]: 1 } })
}

module.exports = async (message) => {
    // Bu fonksiyon artık kullanılmıyor, puan hesaplama client.on("messageCreate") içinde yapılıyor
    // Ama event handler olarak kalması gerekiyor, bu yüzden boş bırakıyoruz
}

module.exports.config = {
    Event: "messageCreate"
}

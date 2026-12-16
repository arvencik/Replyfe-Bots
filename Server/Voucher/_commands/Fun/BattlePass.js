const {
    Client, Message,
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    MessageFlags, AttachmentBuilder, EmbedBuilder
} = require('discord.js');

const BPSeason = require('../../../../Global/Databases/Schemas/Plugins/BattlePass.Season');
const BPUser = require('../../../../Global/Databases/Schemas/Plugins/BattlePass.Users');
const emojiler = require('../../../../Global/Settings/_emojis.json');
const { createBattlePassCard, createRewardsCard, createLeaderboardCard, createTasksCard } = require('../../../../Global/Functions/BattlePassCard');

const XP_PER_LEVEL = 500;
const MAX_LEVEL = 30;
const CHECKIN_XP = 50;
const CHECKIN_COOLDOWN = 22 * 60 * 60 * 1000; // 22 saat
const PREMIUM_PRICE = 2_000_000;
const PREMIUM_FREESPINS = 100;

// Günlük görev eşikleri ve XP'leri
const TASK_DAILY = {
    ses:    { min: 60,  xp: 100, field: 'taskSes',    claimedField: 'taskSesClaimed',    label: 'Ses (60 dk)'   },
    mesaj:  { min: 50,  xp: 75,  field: 'taskMesaj',  claimedField: 'taskMesajClaimed',  label: 'Mesaj (50)'    },
    invite: { min: 3,   xp: 120, field: 'taskInvite', claimedField: 'taskInviteClaimed', label: 'Davet (3)'     },
    kamera: { min: 15,  xp: 85,  field: 'taskKamera', claimedField: 'taskKameraClaimed', label: 'Kamera (15dk)' },
    tepki:  { min: 20,  xp: 50,  field: 'taskTepki',  claimedField: 'taskTepkiClaimed',  label: 'Tepki (20)'    },
};

// Premium günlük görevler (daha kolay)
const TASK_PREMIUM = {
    mesaj: { min: 10, xp: 150, field: 'pTaskMesaj', claimedField: 'pTaskMesajClaimed', label: 'Mesaj (10)' },
    ses:   { min: 20, xp: 200, field: 'pTaskSes',   claimedField: 'pTaskSesClaimed',   label: 'Ses (20 dk)' },
};

// Haftalık görev eşikleri ve XP'leri (5x gereksinim, 3x XP)
const TASK_WEEKLY = {
    ses:    { min: 300, xp: 300, field: 'wTaskSes',    claimedField: 'wTaskSesClaimed',    label: 'Ses (300 dk)'  },
    mesaj:  { min: 250, xp: 225, field: 'wTaskMesaj',  claimedField: 'wTaskMesajClaimed',  label: 'Mesaj (250)'   },
    invite: { min: 15,  xp: 360, field: 'wTaskInvite', claimedField: 'wTaskInviteClaimed', label: 'Davet (15)'    },
    kamera: { min: 75,  xp: 255, field: 'wTaskKamera', claimedField: 'wTaskKameraClaimed', label: 'Kamera (75dk)' },
    tepki:  { min: 100, xp: 150, field: 'wTaskTepki',  claimedField: 'wTaskTepkiClaimed',  label: 'Tepki (100)'   },
};

/* ─── Yardımcı Fonksiyonlar ──────────────────────────────── */

function getWeekString(date = new Date()) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7)); // ISO hafta: Pazartesi başlar
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function getActiveSeason(guildID) {
    return BPSeason.findOne({ guildID, active: true });
}

async function getOrCreateUser(guildID, userID, seasonNumber) {
    return BPUser.findOneAndUpdate(
        { guildID, userID, seasonNumber },
        { $setOnInsert: { guildID, userID, seasonNumber } },
        { upsert: true, new: true }
    );
}

/**
 * Kullanıcıya XP ekle, seviye güncelle.
 * Dışarıdan import edip kullanılabilir: const { gainXP } = require('./BattlePass')
 * @returns {{ user, season, leveledUp, newLevel, oldLevel } | null}
 */
async function gainXP(guildID, userID, amount) {
    const season = await getActiveSeason(guildID);
    if (!season) return null;

    const user = await getOrCreateUser(guildID, userID, season.seasonNumber);
    const oldLevel = user.level;
    user.xp = user.xp + amount;
    user.level = Math.min(Math.floor(user.xp / XP_PER_LEVEL), MAX_LEVEL);
    const leveledUp = user.level > oldLevel;
    await user.save();

    return { user, season, leveledUp, newLevel: user.level, oldLevel };
}

function formatEmoji(e) {
    if (!e || typeof e === 'string') return null;
    return `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
}

function progressBar(current, max, guild, len = 12) {
    const filled = Math.min(Math.round((current / max) * len), len);
    const b = emojiler.Bar;
    const slot = (name) => formatEmoji(guild?.emojiGöster(name));
    const hasEmojis = guild && b && slot(b.EmptyStart);
    if (!hasEmojis) {
        return `\`[${'█'.repeat(filled)}${'░'.repeat(len - filled)}]\``;
    }
    let bar = '';
    for (let i = 0; i < len; i++) {
        const isFilled = i < filled;
        if (i === 0)             bar += slot(isFilled ? b.FilledStart : b.EmptyStart) || '░';
        else if (i === len - 1)  bar += slot(isFilled ? b.FilledEnd   : b.EmptyEnd)   || '░';
        else                     bar += slot(isFilled ? b.FilledMiddle : b.Empty)      || '░';
    }
    return bar;
}

/* ─── UI Builder Fonksiyonları ───────────────────────────── */

function profileButtons(guild) {
    function btnEmoji(key) {
        const e = guild?.emojiGöster(key);
        return e && typeof e !== 'string' ? { id: e.id, name: e.name, animated: !!e.animated } : null;
    }
    const bp = emojiler.BpButtons || {};
    const checkinE  = btnEmoji(bp.Checkin);
    const rewardsE  = btnEmoji(bp.Oduller);
    const gorevlerE = btnEmoji(bp.Gorevler);
    const liderE    = btnEmoji(bp.Liderlik);

    const checkinBtn = new ButtonBuilder().setCustomId('bp_checkin').setLabel('Günlük Giriş').setStyle(ButtonStyle.Success);
    const rewardsBtn = new ButtonBuilder().setCustomId('bp_rewards').setLabel('Ödüller').setStyle(ButtonStyle.Primary);
    const gorevBtn   = new ButtonBuilder().setCustomId('bp_gorevler').setLabel('Görevler').setStyle(ButtonStyle.Secondary);
    const liderBtn   = new ButtonBuilder().setCustomId('bp_leaderboard').setLabel('Sıralama').setStyle(ButtonStyle.Secondary);
    const premiumBtn = new ButtonBuilder().setCustomId('bp_premium').setLabel('Premium').setStyle(ButtonStyle.Danger).setEmoji(appEmoji("sariYildiz") || "⭐");
    if (checkinE) checkinBtn.setEmoji(checkinE); else checkinBtn.setEmoji(appEmoji("saat") || "⏰");
    if (rewardsE) rewardsBtn.setEmoji(rewardsE); else rewardsBtn.setEmoji(appEmoji("gift") || "🎁");
    if (gorevlerE) gorevBtn.setEmoji(gorevlerE); else gorevBtn.setEmoji(appEmoji("takvim") || "📅");
    if (liderE) liderBtn.setEmoji(liderE); else liderBtn.setEmoji(appEmoji("kupa1") || "🏆");

    return [
        new ActionRowBuilder().addComponents(checkinBtn, rewardsBtn, gorevBtn, liderBtn),
        new ActionRowBuilder().addComponents(premiumBtn)
    ];
}

async function buildProfileAttachment(user, season, member) {
    const guildID = member.guild.id;
    const today   = new Date().toISOString().slice(0, 10);
    const isToday = user.dailyTasksDate === today;

    const allUsers = await BPUser.find({ guildID, seasonNumber: season.seasonNumber })
        .sort({ level: -1, xp: -1 }).select('userID').lean();
    const rankIdx = allUsers.findIndex(u => u.userID === user.userID);
    const rank    = rankIdx >= 0 ? rankIdx + 1 : null;

    const tasks = {
        checkin: !!(user.lastCheckin && new Date(user.lastCheckin).toISOString().slice(0, 10) === today),
        ses:     isToday && !!user.taskSesClaimed,
        mesaj:   isToday && !!user.taskMesajClaimed,
        invite:  isToday && !!user.taskInviteClaimed,
        kamera:  isToday && !!user.taskKameraClaimed,
        tepki:   isToday && !!user.taskTepkiClaimed,
    };

    const buffer = await createBattlePassCard({
        username:       member.displayName,
        avatarURL:      member.user.displayAvatarURL({ extension: 'png' }),
        level:          user.level,
        xp:             user.xp,
        xpPerLevel:     XP_PER_LEVEL,
        maxLevel:       MAX_LEVEL,
        seasonName:     season.name,
        endDate:        season.endDate,
        claimedRewards: user.claimedRewards.length,
        totalRewards:   season.rewards.length,
        rank,
        tasks
    });

    return new AttachmentBuilder(buffer, { name: 'battlepass.png' });
}

async function buildRewardsAttachment(season, userLevel) {
    const buf = await createRewardsCard({
        seasonName: season.name,
        rewards:    season.rewards,
        userLevel,
        xpPerLevel: XP_PER_LEVEL
    });
    return new AttachmentBuilder(buf, { name: 'bp_rewards.png' });
}

async function buildLeaderboardAttachment(guildID, seasonNumber, guild) {
    const top = await BPUser.find({ guildID, seasonNumber }).sort({ level: -1, xp: -1 }).limit(10).lean();
    const entries = await Promise.all(top.map(async (u, i) => {
        const member = guild.members.cache.get(u.userID);
        return {
            rank:      i + 1,
            name:      member ? member.displayName : `Kullanıcı`,
            level:     u.level,
            xp:        u.xp,
            avatarURL: member ? member.user.displayAvatarURL({ extension: 'png' }) : null
        };
    }));
    const buf = await createLeaderboardCard({ seasonNumber, entries });
    return new AttachmentBuilder(buf, { name: 'bp_leaderboard.png' });
}

function buildGorevlerPayload(user, guild) {
    const today   = new Date().toISOString().slice(0, 10);
    const isToday = user.dailyTasksDate === today;

    const checkinDone   = !!(user.lastCheckin && new Date(user.lastCheckin).toISOString().slice(0, 10) === today);
    const sesCurrent    = isToday ? (user.taskSes    || 0) : 0;
    const mesajCurrent  = isToday ? (user.taskMesaj  || 0) : 0;
    const inviteCurrent = isToday ? (user.taskInvite || 0) : 0;
    const kameraCurrent = isToday ? (user.taskKamera || 0) : 0;
    const tepkiCurrent  = isToday ? (user.taskTepki  || 0) : 0;

    const D = TASK_DAILY;
    const sesDone    = sesCurrent    >= D.ses.min;
    const mesajDone  = mesajCurrent  >= D.mesaj.min;
    const inviteDone = inviteCurrent >= D.invite.min;
    const kameraDone = kameraCurrent >= D.kamera.min;
    const tepkiDone  = tepkiCurrent  >= D.tepki.min;

    const sesClaimed    = isToday && !!user.taskSesClaimed;
    const mesajClaimed  = isToday && !!user.taskMesajClaimed;
    const inviteClaimed = isToday && !!user.taskInviteClaimed;
    const kameraClaimed = isToday && !!user.taskKameraClaimed;
    const tepkiClaimed  = isToday && !!user.taskTepkiClaimed;

    const taskList = [
        { label: 'Günlük Giriş',   current: checkinDone ? 1 : 0, max: 1,          xp: CHECKIN_XP,  done: checkinDone, claimed: checkinDone },
        { label: D.ses.label,    current: sesCurrent,            max: D.ses.min,    xp: D.ses.xp,    done: sesDone,     claimed: sesClaimed    },
        { label: D.mesaj.label,  current: mesajCurrent,          max: D.mesaj.min,  xp: D.mesaj.xp,  done: mesajDone,   claimed: mesajClaimed  },
        { label: D.invite.label, current: inviteCurrent,         max: D.invite.min, xp: D.invite.xp, done: inviteDone,  claimed: inviteClaimed },
        { label: D.kamera.label, current: kameraCurrent,         max: D.kamera.min, xp: D.kamera.xp, done: kameraDone,  claimed: kameraClaimed },
        { label: D.tepki.label,  current: tepkiCurrent,          max: D.tepki.min,  xp: D.tepki.xp,  done: tepkiDone,   claimed: tepkiClaimed  },
    ];

    const claimRow1 = [];
    const claimRow2 = [];
    if (sesDone    && !sesClaimed)    claimRow1.push(new ButtonBuilder().setCustomId('bp_claim_ses').setLabel(`Ses +${D.ses.xp} XP`).setStyle(ButtonStyle.Success));
    if (mesajDone  && !mesajClaimed)  claimRow1.push(new ButtonBuilder().setCustomId('bp_claim_mesaj').setLabel(`Mesaj +${D.mesaj.xp} XP`).setStyle(ButtonStyle.Success));
    if (inviteDone && !inviteClaimed) claimRow1.push(new ButtonBuilder().setCustomId('bp_claim_invite').setLabel(`Davet +${D.invite.xp} XP`).setStyle(ButtonStyle.Success));
    if (kameraDone && !kameraClaimed) claimRow2.push(new ButtonBuilder().setCustomId('bp_claim_kamera').setLabel(`Kamera +${D.kamera.xp} XP`).setStyle(ButtonStyle.Success));
    if (tepkiDone  && !tepkiClaimed)  claimRow2.push(new ButtonBuilder().setCustomId('bp_claim_tepki').setLabel(`Tepki +${D.tepki.xp} XP`).setStyle(ButtonStyle.Success));

    const rows = [];
    if (claimRow1.length) rows.push(new ActionRowBuilder().addComponents(...claimRow1));
    if (claimRow2.length) rows.push(new ActionRowBuilder().addComponents(...claimRow2));
    rows.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('bp_gorevler_weekly').setLabel('Haftalık →').setStyle(ButtonStyle.Primary)
    ));

    return { taskList, components: rows };
}

function buildHaftalikPayload(user, guild) {
    const thisWeek    = getWeekString();
    const isThisWeek  = user.weeklyTasksDate === thisWeek;

    const W = TASK_WEEKLY;
    const sesCurrent    = isThisWeek ? (user.wTaskSes    || 0) : 0;
    const mesajCurrent  = isThisWeek ? (user.wTaskMesaj  || 0) : 0;
    const inviteCurrent = isThisWeek ? (user.wTaskInvite || 0) : 0;
    const kameraCurrent = isThisWeek ? (user.wTaskKamera || 0) : 0;
    const tepkiCurrent  = isThisWeek ? (user.wTaskTepki  || 0) : 0;

    const sesDone    = sesCurrent    >= W.ses.min;
    const mesajDone  = mesajCurrent  >= W.mesaj.min;
    const inviteDone = inviteCurrent >= W.invite.min;
    const kameraDone = kameraCurrent >= W.kamera.min;
    const tepkiDone  = tepkiCurrent  >= W.tepki.min;

    const sesClaimed    = isThisWeek && !!user.wTaskSesClaimed;
    const mesajClaimed  = isThisWeek && !!user.wTaskMesajClaimed;
    const inviteClaimed = isThisWeek && !!user.wTaskInviteClaimed;
    const kameraClaimed = isThisWeek && !!user.wTaskKameraClaimed;
    const tepkiClaimed  = isThisWeek && !!user.wTaskTepkiClaimed;

    const taskList = [
        { label: W.ses.label,    current: sesCurrent,    max: W.ses.min,    xp: W.ses.xp,    done: sesDone,    claimed: sesClaimed    },
        { label: W.mesaj.label,  current: mesajCurrent,  max: W.mesaj.min,  xp: W.mesaj.xp,  done: mesajDone,  claimed: mesajClaimed  },
        { label: W.invite.label, current: inviteCurrent, max: W.invite.min, xp: W.invite.xp, done: inviteDone, claimed: inviteClaimed },
        { label: W.kamera.label, current: kameraCurrent, max: W.kamera.min, xp: W.kamera.xp, done: kameraDone, claimed: kameraClaimed },
        { label: W.tepki.label,  current: tepkiCurrent,  max: W.tepki.min,  xp: W.tepki.xp,  done: tepkiDone,  claimed: tepkiClaimed  },
    ];

    const claimRow1 = [];
    const claimRow2 = [];
    if (sesDone    && !sesClaimed)    claimRow1.push(new ButtonBuilder().setCustomId('bp_wclaim_ses').setLabel(`Ses +${W.ses.xp} XP`).setStyle(ButtonStyle.Success));
    if (mesajDone  && !mesajClaimed)  claimRow1.push(new ButtonBuilder().setCustomId('bp_wclaim_mesaj').setLabel(`Mesaj +${W.mesaj.xp} XP`).setStyle(ButtonStyle.Success));
    if (inviteDone && !inviteClaimed) claimRow1.push(new ButtonBuilder().setCustomId('bp_wclaim_invite').setLabel(`Davet +${W.invite.xp} XP`).setStyle(ButtonStyle.Success));
    if (kameraDone && !kameraClaimed) claimRow2.push(new ButtonBuilder().setCustomId('bp_wclaim_kamera').setLabel(`Kamera +${W.kamera.xp} XP`).setStyle(ButtonStyle.Success));
    if (tepkiDone  && !tepkiClaimed)  claimRow2.push(new ButtonBuilder().setCustomId('bp_wclaim_tepki').setLabel(`Tepki +${W.tepki.xp} XP`).setStyle(ButtonStyle.Success));

    const rows = [];
    if (claimRow1.length) rows.push(new ActionRowBuilder().addComponents(...claimRow1));
    if (claimRow2.length) rows.push(new ActionRowBuilder().addComponents(...claimRow2));
    rows.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('bp_gorevler').setLabel('← Günlük').setStyle(ButtonStyle.Primary)
    ));

    return { taskList, components: rows };
}

function buildPremiumGorevlerPayload(user) {
    const today   = new Date().toISOString().slice(0, 10);
    const isToday = user.premiumTasksDate === today;

    const P = TASK_PREMIUM;
    const mesajCurrent = isToday ? (user.pTaskMesaj || 0) : 0;
    const sesCurrent   = isToday ? (user.pTaskSes   || 0) : 0;

    const mesajDone = mesajCurrent >= P.mesaj.min;
    const sesDone   = sesCurrent   >= P.ses.min;
    const mesajClaimed = isToday && !!user.pTaskMesajClaimed;
    const sesClaimed   = isToday && !!user.pTaskSesClaimed;

    const taskList = [
        { label: P.mesaj.label, current: mesajCurrent, max: P.mesaj.min, xp: P.mesaj.xp, done: mesajDone, claimed: mesajClaimed },
        { label: P.ses.label,   current: sesCurrent,   max: P.ses.min,   xp: P.ses.xp,   done: sesDone,   claimed: sesClaimed   },
    ];

    const claimRow = [];
    if (mesajDone && !mesajClaimed) claimRow.push(new ButtonBuilder().setCustomId('bp_pclaim_mesaj').setLabel(`Mesaj +${P.mesaj.xp} XP`).setStyle(ButtonStyle.Success));
    if (sesDone   && !sesClaimed)   claimRow.push(new ButtonBuilder().setCustomId('bp_pclaim_ses').setLabel(`Ses +${P.ses.xp} XP`).setStyle(ButtonStyle.Success));

    const rows = [];
    if (claimRow.length) rows.push(new ActionRowBuilder().addComponents(...claimRow));
    rows.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary)
    ));

    return { taskList, components: rows };
}

/* ─── Ödül Verme ─────────────────────────────────────────── */

async function grantPendingRewards(client, guild, user, season) {
    const ungranted = season.rewards.filter(r => r.level <= user.level && !user.claimedRewards.includes(r.level));
    if (ungranted.length === 0) return [];

    const member = guild.members.cache.get(user.userID) || await guild.members.fetch(user.userID).catch(() => null);
    const granted = [];

    for (const reward of ungranted) {
        try {
            if ((reward.type === 'coin') && reward.amount > 0) {
                await client.Economy.updateBalance(user.userID, reward.amount, 'add', 1);
            } else if (reward.type === 'gold' && reward.amount > 0) {
                await client.Economy.updateBalance(user.userID, reward.amount, 'add', 2);
            } else if (reward.type === 'role' && reward.roleID && member) {
                await member.roles.add(reward.roleID).catch(() => {});
            }
            user.claimedRewards.push(reward.level);
            granted.push(reward);
        } catch {}
    }

    if (granted.length > 0) await user.save();
    return granted;
}

/* ─── Komut ──────────────────────────────────────────────── */

async function trackTask(guildID, userID, seasonNumber, taskField, amount = 1) {
    const today    = new Date().toISOString().slice(0, 10);
    const thisWeek = getWeekString();
    const user = await BPUser.findOne({ guildID, userID, seasonNumber });
    if (!user) return;

    const $set = {};

    if (user.dailyTasksDate !== today) {
        Object.assign($set, {
            dailyTasksDate: today,
            taskSes: 0, taskMesaj: 0, taskInvite: 0, taskKamera: 0, taskTepki: 0,
            taskSesClaimed: false, taskMesajClaimed: false,
            taskInviteClaimed: false, taskKameraClaimed: false, taskTepkiClaimed: false
        });
    }

    // Premium günlük sıfırlama
    if (user.isPremium && user.premiumTasksDate !== today) {
        Object.assign($set, {
            premiumTasksDate: today,
            pTaskMesaj: 0, pTaskSes: 0,
            pTaskMesajClaimed: false, pTaskSesClaimed: false
        });
    }

    if (user.weeklyTasksDate !== thisWeek) {
        Object.assign($set, {
            weeklyTasksDate: thisWeek,
            wTaskSes: 0, wTaskMesaj: 0, wTaskInvite: 0, wTaskKamera: 0, wTaskTepki: 0,
            wTaskSesClaimed: false, wTaskMesajClaimed: false,
            wTaskInviteClaimed: false, wTaskKameraClaimed: false, wTaskTepkiClaimed: false
        });
    }

    // Haftalık karşılık field: taskSes → wTaskSes, taskMesaj → wTaskMesaj, ...
    const weeklyField = 'w' + taskField.charAt(0).toUpperCase() + taskField.slice(1);
    const $inc = { [taskField]: amount, [weeklyField]: amount };

    // Premium günlük karşılık: taskSes → pTaskSes, taskMesaj → pTaskMesaj
    if (user.isPremium) {
        const premMap = { taskSes: 'pTaskSes', taskMesaj: 'pTaskMesaj' };
        if (premMap[taskField]) $inc[premMap[taskField]] = amount;
    }

    const update = { $inc };
    if (Object.keys($set).length) update.$set = $set;

    await BPUser.findOneAndUpdate({ guildID, userID, seasonNumber }, update);
}

module.exports = {
    Isim: 'bp',
    Komut: ['bp', 'battlepass', 'pass'],
    Kullanim: 'bp [ödüller|lider|sezon başlat <isim>|sezon bitir|sezon xp @arven <miktar>]',
    Aciklama: 'Battle Pass sistemi — XP kazan, seviye atla, ödüller topla!',
    Kategori: 'fun',
    Extend: true,

    gainXP,
    trackTask,

    onLoad(client) {},

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {string[]} args
     */
    async onRequest(client, message, args) {
        const guild   = message.guild;
        const guildID = guild.id;
        const sub     = (args[0] || '').toLowerCase();
        const iptalEmoji = guild.emojiGöster(emojiler.Iptal);
        const onayEmoji  = guild.emojiGöster(emojiler.Onay);
        const tacEmoji = guild.emojiGöster(emojiler.tac);
        const sandikEmoji = guild.emojiGöster(emojiler.Görev.Sandık);
        const saatEmoji = guild.emojiGöster(emojiler.saat);
        const geriEmoji = guild.emojiGöster(emojiler.geri);
        const xpEmoji = guild.emojiGöster(emojiler.Görev.XP);

        const sendErr = (txt) => message.reply({ content: `${iptalEmoji} ${txt}`, allowedMentions: { parse: [] } })
            .then(x => setTimeout(() => x.delete().catch(() => {}), 6000));

        /* ── Admin: .bp sezon ── */
        if (sub === 'sezon') {
            const isAdmin = message.member.permissions.has(8n);
            if (!isAdmin) return sendErr('Bu komutu kullanmak için **Yönetici** yetkisi gereklidir.');

            const action = (args[1] || '').toLowerCase();

            /* Sezon Başlat */
            if (action === 'başlat' || action === 'baslat') {
                const existing = await getActiveSeason(guildID);
                if (existing) return sendErr(`Zaten aktif bir sezon mevcut: **${existing.name}** (Sezon ${existing.seasonNumber})`);

                const lastSeason = await BPSeason.findOne({ guildID }).sort({ seasonNumber: -1 }).lean();
                const nextNum = lastSeason ? lastSeason.seasonNumber + 1 : 1;
                const name = args.slice(2).join(' ') || `Sezon ${nextNum}`;
                const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

                const defaultRewards = [
                    { level: 5,  type: 'coin', amount: 2500,  description: '2.500 Coin' },
                    { level: 10, type: 'coin', amount: 7500,  description: '7.500 Coin' },
                    { level: 15, type: 'gold', amount: 5,     description: '5 Altın' },
                    { level: 20, type: 'coin', amount: 15000, description: '15.000 Coin' },
                    { level: 25, type: 'gold', amount: 15,    description: '15 Altın' },
                    { level: 30, type: 'coin', amount: 50000, description: '50.000 Coin + Şampiyonluk Rozeti' }
                ];

                await BPSeason.create({
                    guildID, seasonNumber: nextNum, name,
                    startDate: new Date(), endDate,
                    active: true, maxLevel: MAX_LEVEL,
                    xpPerLevel: XP_PER_LEVEL,
                    rewards: defaultRewards
                });

                return message.reply({ content: `${appEmoji("wortex_Onay") || "✅"} **${name}** (Sezon ${nextNum}) başlatıldı! Bitiş: <t:${Math.floor(endDate.getTime() / 1000)}:F>`, allowedMentions: { parse: [] } });
            }

            /* Sezon Bitir */
            if (action === 'bitir') {
                const season = await getActiveSeason(guildID);
                if (!season) return sendErr('Aktif sezon bulunamadı.');
                season.active = false;
                await season.save();

                return message.reply({ content: `🔴 **${season.name}** (Sezon ${season.seasonNumber}) kapatıldı.`, allowedMentions: { parse: [] } });
            }

            /* XP Ver */
            if (action === 'xp') {
                const target = message.mentions.members.first() || guild.members.cache.get(args[2]);
                const amount = parseInt(args[3] || args[2]) || 0;
                if (!target || amount <= 0) return sendErr('Kullanım: `.bp sezon xp @arven <miktar>`');

                const result = await gainXP(guildID, target.id, amount);
                if (!result) return sendErr('Aktif sezon bulunamadı.');

                const granted = await grantPendingRewards(client, guild, result.user, result.season);
                const rewardText = granted.length ? `\n${sandikEmoji} **Ödüller verildi:** ${granted.map(r => r.description).join(', ')}` : '';

                return message.reply({ content: `${onayEmoji} ${target} için **+${amount} XP** eklendi. Toplam: **${result.user.xp}** XP · Seviye: **${result.user.level}**${result.leveledUp ? ` — Seviye atladı!` : ''}${rewardText}`, allowedMentions: { parse: [] } });
            }
        }

        /* ── Aktif Sezon Kontrolü ── */
        const season = await getActiveSeason(guildID);
        if (!season) {
            return message.reply({ content: `⚔ Battle Pass — Şu an aktif bir sezon bulunmuyor. Yöneticiler \`.bp sezon başlat [isim]\` ile açabilir.`, allowedMentions: { parse: [] } });
        }

        /* ── Kullanıcı Verisi ── */
        const userData = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);

        /* Kısayollar: .bp ödüller / .bp lider */
        if (sub === 'ödüller' || sub === 'oduller' || sub === 'ödül') {
            const att = await buildRewardsAttachment(season, userData.level);
            return message.reply({ files: [att], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary))], allowedMentions: { parse: [] } });
        }

        if (sub === 'lider' || sub === 'leaderboard' || sub === 'top') {
            const att = await buildLeaderboardAttachment(guildID, season.seasonNumber, guild);
            return message.reply({ files: [att], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary))], allowedMentions: { parse: [] } });
        }

        /* ── Ana Profil Görünümü (Canvas) ── */
        const attachment = await buildProfileAttachment(userData, season, message.member);
        const mainMsg = await message.reply({
            files: [attachment],
            components: profileButtons(guild),
            allowedMentions: { parse: [] }
        });

        const collector = mainMsg.createMessageComponentCollector({
            filter: i => i.user.id === message.author.id,
            time: 5 * 60 * 1000
        });

        collector.on('collect', async (i) => {
            await i.deferUpdate().catch(() => {});

            /* Geri → canvas kartı yenile */
            if (i.customId === 'bp_back') {
                const fresh = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);
                const att   = await buildProfileAttachment(fresh, season, message.member);
                return mainMsg.edit({
                    files: [att], attachments: [],
                    components: profileButtons(guild), embeds: []
                }).catch(() => {});
            }

            /* Günlük Giriş */
            if (i.customId === 'bp_checkin') {
                const fresh       = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                const now         = Date.now();
                const lastCheckin = fresh?.lastCheckin ? fresh.lastCheckin.getTime() : 0;

                if (now - lastCheckin < CHECKIN_COOLDOWN) {
                    const nextTs     = Math.floor((lastCheckin + CHECKIN_COOLDOWN) / 1000);
                    const coolEmbed  = new EmbedBuilder()
                        .setTitle('⏰ Günlük Giriş')
                        .setDescription(`Zaten bugün giriş yaptın!\nSonraki giriş: <t:${nextTs}:R>`)
                        .setColor(0xFEE75C);
                    const backRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary)
                    );
                    return mainMsg.edit({ embeds: [coolEmbed], components: [backRow], files: [], attachments: [] }).catch(() => {});
                }

                const result = await gainXP(guildID, message.author.id, CHECKIN_XP);
                await BPUser.findOneAndUpdate(
                    { guildID, userID: message.author.id, seasonNumber: season.seasonNumber },
                    { $set: { lastCheckin: new Date() }, $inc: { checkinStreak: 1 } }
                );

                const granted = await grantPendingRewards(client, guild, result.user, result.season);
                const rewardLine = granted.length
                    ? `\n${appEmoji("gift") || "🎁"} **Ödüller alındı:** ${granted.map(r => r.description).join(', ')}`
                    : '';

                // Checkin sonrası canvas kartı yenile
                await BPUser.findOneAndUpdate(
                    { guildID, userID: message.author.id, seasonNumber: season.seasonNumber },
                    { $set: { lastCheckin: new Date() }, $inc: { checkinStreak: 1 } }
                );
                const freshUser = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);
                const att       = await buildProfileAttachment(freshUser, season, message.member);
                const checkinEmbed = new EmbedBuilder()
                    .setDescription(`${appEmoji("wortex_Onay") || "✅"} **+${CHECKIN_XP} XP** kazandın!${result.leveledUp ? `\n⚔ **Seviye atladın!** → ${result.newLevel}` : ''}${rewardLine}`)
                    .setColor(0x57F287);
                return mainMsg.edit({
                    files: [att], attachments: [],
                    embeds: [checkinEmbed],
                    components: profileButtons(guild)
                }).catch(() => {});
            }

            /* Ödüller */
            if (i.customId === 'bp_rewards') {
                const fresh = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);
                const att   = await buildRewardsAttachment(season, fresh.level);
                const backRow = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary));
                return mainMsg.edit({ files: [att], attachments: [], embeds: [], components: [backRow] }).catch(() => {});
            }

            /* Sıralama */
            if (i.customId === 'bp_leaderboard') {
                const att     = await buildLeaderboardAttachment(guildID, season.seasonNumber, guild);
                const backRow = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary));
                return mainMsg.edit({ files: [att], attachments: [], embeds: [], components: [backRow] }).catch(() => {});
            }

            /* Görevler — Günlük */
            if (i.customId === 'bp_gorevler') {
                const fresh = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);
                const { taskList, components } = buildGorevlerPayload(fresh, guild);
                const att   = await createTasksCard({ tasks: taskList, title: 'GÜNLÜK GÖREVLER', subtitle: 'Bugün ne yaptın?' });
                const gAtt  = new AttachmentBuilder(att, { name: 'bp_tasks.png' });
                return mainMsg.edit({ files: [gAtt], attachments: [], embeds: [], components }).catch(() => {});
            }

            /* Görevler — Haftalık */
            if (i.customId === 'bp_gorevler_weekly') {
                const fresh = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);
                const { taskList, components } = buildHaftalikPayload(fresh, guild);
                const att   = await createTasksCard({ tasks: taskList, title: 'HAFTALIK GÖREVLER', subtitle: 'Bu hafta ne yaptın?', weekly: true });
                const gAtt  = new AttachmentBuilder(att, { name: 'bp_weekly.png' });
                return mainMsg.edit({ files: [gAtt], attachments: [], embeds: [], components }).catch(() => {});
            }

            /* Günlük Görev Ödülü Talep */
            if (i.customId.startsWith('bp_claim_')) {
                const taskKey = i.customId.replace('bp_claim_', '');
                const taskDef = TASK_DAILY[taskKey];
                const fresh = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                if (!taskDef || !fresh) return;

                const today   = new Date().toISOString().slice(0, 10);
                const isToday = fresh.dailyTasksDate === today;
                if (!isToday || (fresh[taskDef.field] || 0) < taskDef.min || fresh[taskDef.claimedField]) {
                    const { taskList: tl, components: tc } = buildGorevlerPayload(fresh, guild);
                    const tBuf = await createTasksCard({ tasks: tl, title: 'GÜNLÜK GÖREVLER', subtitle: 'Bugün ne yaptın?' });
                    return mainMsg.edit({ files: [new AttachmentBuilder(tBuf, { name: 'bp_tasks.png' })], attachments: [], embeds: [], components: tc }).catch(() => {});
                }

                await BPUser.findOneAndUpdate(
                    { guildID, userID: message.author.id, seasonNumber: season.seasonNumber },
                    { $set: { [taskDef.claimedField]: true } }
                );

                const result  = await gainXP(guildID, message.author.id, taskDef.xp);
                const awarded = await grantPendingRewards(client, guild, result.user, result.season);

                const freshAfterClaim = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);
                const { taskList: tl2, components: tc2 } = buildGorevlerPayload(freshAfterClaim, guild);
                const tBuf2 = await createTasksCard({ tasks: tl2, title: 'GÜNLÜK GÖREVLER', subtitle: 'Bugün ne yaptın?' });
                return mainMsg.edit({ files: [new AttachmentBuilder(tBuf2, { name: 'bp_tasks.png' })], attachments: [], embeds: [], components: tc2 }).catch(() => {});
            }

            /* Haftalık Görev Ödülü Talep */
            if (i.customId.startsWith('bp_wclaim_')) {
                const taskKey = i.customId.replace('bp_wclaim_', '');
                const taskDef = TASK_WEEKLY[taskKey];
                const fresh = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                if (!taskDef || !fresh) return;

                const thisWeek    = getWeekString();
                const isThisWeek  = fresh.weeklyTasksDate === thisWeek;
                if (!isThisWeek || (fresh[taskDef.field] || 0) < taskDef.min || fresh[taskDef.claimedField]) {
                    const { taskList: tl, components: tc } = buildHaftalikPayload(fresh, guild);
                    const tBuf = await createTasksCard({ tasks: tl, title: 'HAFTALIK GÖREVLER', subtitle: 'Bu hafta ne yaptın?', weekly: true });
                    return mainMsg.edit({ files: [new AttachmentBuilder(tBuf, { name: 'bp_weekly.png' })], attachments: [], embeds: [], components: tc }).catch(() => {});
                }

                await BPUser.findOneAndUpdate(
                    { guildID, userID: message.author.id, seasonNumber: season.seasonNumber },
                    { $set: { [taskDef.claimedField]: true } }
                );

                const result  = await gainXP(guildID, message.author.id, taskDef.xp);
                const awarded = await grantPendingRewards(client, guild, result.user, result.season);

                const freshAfterClaim = await getOrCreateUser(guildID, message.author.id, season.seasonNumber);
                const { taskList: tl2, components: tc2 } = buildHaftalikPayload(freshAfterClaim, guild);
                const tBuf2 = await createTasksCard({ tasks: tl2, title: 'HAFTALIK GÖREVLER', subtitle: 'Bu hafta ne yaptın?', weekly: true });
                return mainMsg.edit({ files: [new AttachmentBuilder(tBuf2, { name: 'bp_weekly.png' })], attachments: [], embeds: [], components: tc2 }).catch(() => {});
            }

            /* ── Premium Satın Al ── */
            if (i.customId === 'bp_premium') {
                const fresh = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                if (fresh?.isPremium) {
                    const fsLeft = fresh.premiumFreespins || 0;
                    const premEmbed = new EmbedBuilder()
                        .setColor(0xFFD700)
                        .setTitle('⭐ Battle Pass Premium')
                        .setDescription([
                            '**Zaten Premium üyesiniz!**',
                            `Kalan bedava spin: **${fsLeft}**`,
                            '',
                            '**Premium Avantajları:**',
                            `• Seviye ödülleri **2× daha fazla** coin`,
                            `• **${PREMIUM_FREESPINS} adet** bedava spin (GO & SB)`,
                            `• Daha kolay günlük görevler (+%50 XP bonus)`,
                        ].join('\n'))
                        .setFooter({ text: 'Battle Pass Premium' });
                    const backRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId('bp_gorevler_premium').setLabel('Premium Görevlerim').setStyle(ButtonStyle.Success).setEmoji(appEmoji("sariYildiz") || "⭐")
                    );
                    return mainMsg.edit({ embeds: [premEmbed], files: [], attachments: [], components: [backRow] }).catch(() => {});
                }

                const balance = await client.Economy.viewBalance(message.author.id, 1);
                const premEmbed = new EmbedBuilder()
                    .setColor(0xFFD700)
                    .setTitle('⭐ Battle Pass Premium')
                    .setDescription([
                        `**Fiyat:** \`${PREMIUM_PRICE.toLocaleString()}\` Coin`,
                        `**Mevcut Bakiye:** \`${balance.toLocaleString()}\` Coin`,
                        '',
                        '**Premium Avantajları:**',
                        `• Seviye ödülleri **2× daha fazla** coin`,
                        `• **${PREMIUM_FREESPINS} adet** bedava spin (GO & SB)`,
                        `• Daha kolay günlük görevler (+%50 XP bonus)`,
                        '',
                        balance < PREMIUM_PRICE ? '❌ Yetersiz bakiye!' : '✅ Satın almak için aşağıdaki butona bas.',
                    ].join('\n'))
                    .setFooter({ text: 'Battle Pass Premium' });
                const buyRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary),
                    ...(balance >= PREMIUM_PRICE ? [new ButtonBuilder().setCustomId('bp_premium_buy').setLabel('Satın Al').setStyle(ButtonStyle.Success).setEmoji(appEmoji("sariYildiz") || "⭐")] : [])
                );
                return mainMsg.edit({ embeds: [premEmbed], files: [], attachments: [], components: [buyRow] }).catch(() => {});
            }

            /* ── Premium Satın Al (Onay) ── */
            if (i.customId === 'bp_premium_buy') {
                const fresh = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                if (fresh?.isPremium) return;

                const balance = await client.Economy.viewBalance(message.author.id, 1);
                if (balance < PREMIUM_PRICE) {
                    const errEmbed = new EmbedBuilder().setColor(0xFF4040).setDescription('' + (appEmoji("wortex_Iptal") || "❌") + ' Yetersiz bakiye!');
                    return mainMsg.edit({ embeds: [errEmbed], files: [], attachments: [], components: [] }).catch(() => {});
                }

                await client.Economy.updateBalance(message.author.id, PREMIUM_PRICE, 'remove', 1, true);
                await BPUser.findOneAndUpdate(
                    { guildID, userID: message.author.id, seasonNumber: season.seasonNumber },
                    { $set: { isPremium: true, premiumFreespins: PREMIUM_FREESPINS } }
                );

                const doneEmbed = new EmbedBuilder()
                    .setColor(0xFFD700)
                    .setTitle('⭐ Premium Aktif!')
                    .setDescription([
                        `${appEmoji("wortex_Onay") || "✅"} **${PREMIUM_PRICE.toLocaleString()} Coin** ödendi.`,
                        `${appEmoji("wortex_slot") || "🎰"} **${PREMIUM_FREESPINS} bedava spin** hesabınıza eklendi. (GO & SB'de otomatik kullanılır)`,
                        `${appEmoji("takvim") || "📅"} Daha kolay günlük görevler artık aktif!`,
                    ].join('\n'));
                const backRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bp_back').setLabel('← Geri').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('bp_gorevler_premium').setLabel('Premium Görevlerim').setStyle(ButtonStyle.Success).setEmoji(appEmoji("sariYildiz") || "⭐")
                );
                return mainMsg.edit({ embeds: [doneEmbed], files: [], attachments: [], components: [backRow] }).catch(() => {});
            }

            /* ── Premium Görevler ── */
            if (i.customId === 'bp_gorevler_premium') {
                const fresh = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                if (!fresh?.isPremium) {
                    return mainMsg.edit({ embeds: [new EmbedBuilder().setColor(0xFF4040).setDescription('' + (appEmoji("wortex_Iptal") || "❌") + ' Bu özellik sadece Premium üyeler için!')], files: [], attachments: [], components: [] }).catch(() => {});
                }
                const { taskList, components } = buildPremiumGorevlerPayload(fresh);
                const att  = await createTasksCard({ tasks: taskList, title: '⭐ PREMİUM GÖREVLER', subtitle: 'Premium kolay görevler (+%50 XP)', weekly: false });
                const gAtt = new AttachmentBuilder(att, { name: 'bp_premium_tasks.png' });
                return mainMsg.edit({ files: [gAtt], attachments: [], embeds: [], components }).catch(() => {});
            }

            /* ── Premium Görev Ödülü Talep ── */
            if (i.customId.startsWith('bp_pclaim_')) {
                const taskKey = i.customId.replace('bp_pclaim_', '');
                const taskDef = TASK_PREMIUM[taskKey];
                const fresh = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                if (!taskDef || !fresh?.isPremium) return;

                const today   = new Date().toISOString().slice(0, 10);
                const isToday = fresh.premiumTasksDate === today;
                if (!isToday || (fresh[taskDef.field] || 0) < taskDef.min || fresh[taskDef.claimedField]) {
                    const { taskList: tl, components: tc } = buildPremiumGorevlerPayload(fresh);
                    const tBuf = await createTasksCard({ tasks: tl, title: '⭐ PREMİUM GÖREVLER', subtitle: 'Premium kolay görevler (+%50 XP)' });
                    return mainMsg.edit({ files: [new AttachmentBuilder(tBuf, { name: 'bp_premium_tasks.png' })], attachments: [], embeds: [], components: tc }).catch(() => {});
                }

                const bonusXp = Math.floor(taskDef.xp * 1.5); // +%50 XP premium bonusu
                await BPUser.findOneAndUpdate(
                    { guildID, userID: message.author.id, seasonNumber: season.seasonNumber },
                    { $set: { [taskDef.claimedField]: true } }
                );

                const result  = await gainXP(guildID, message.author.id, bonusXp);
                await grantPendingRewards(client, guild, result.user, result.season);

                const freshAfterClaim = await BPUser.findOne({ guildID, userID: message.author.id, seasonNumber: season.seasonNumber });
                const { taskList: tl2, components: tc2 } = buildPremiumGorevlerPayload(freshAfterClaim);
                const tBuf2 = await createTasksCard({ tasks: tl2, title: '⭐ PREMİUM GÖREVLER', subtitle: `+${bonusXp} XP (Premium %50 bonus!)` });
                return mainMsg.edit({ files: [new AttachmentBuilder(tBuf2, { name: 'bp_premium_tasks.png' })], attachments: [], embeds: [], components: tc2 }).catch(() => {});
            }
        });

        collector.on('end', () => {
            mainMsg.edit({ components: [] }).catch(() => {});
        });
    }
};

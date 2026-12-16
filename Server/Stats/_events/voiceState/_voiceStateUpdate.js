const { VoiceState, AttachmentBuilder, Collection } = require("discord.js"); const { ChannelType } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const VoiceSessions = require("../../../../Global/Databases/Schemas/Plugins/Voice.Sessions");
const { rozetTrack } = require('../../../../Server/Voucher/_commands/Staffs/Rozet');
const Upstaffs = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs");
const Tasks = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Tasks');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings')
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
const mscik = require('ms')
const statRecods = new Collection();
const moment = require('moment')
const Voices = new Collection();
const Seens = require('../../../../Global/Databases/Schemas/Guild.Users.Seens');
const Friendship = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Friendships');
let tm = require('../../../../Global/Plugins/Stats/Time.Manager');
const CameraModel = require('../../../../Global/Databases/Schemas/Camera');
const client = global.client;
const sistem = new Proxy({}, {
  get: (_, prop) => (global.sistem || global.system || require('../../../../Global/Settings/_system.json'))[prop]
});
const kanallar = new Proxy({}, {
  get: (_, prop) => (global.kanallar || global.channels || global.ayarlar || global._settings || {})[prop]
});
const roller = new Proxy({}, {
  get: (_, prop) => (global.roller || global._roles || global.ayarlar || global._settings || {})[prop]
});

const statErrorLogTimes = new Map();
function reportStatError(scope, error) {
  const now = Date.now();
  const lastLog = statErrorLogTimes.get(scope) || 0;
  if (now - lastLog < 60000) return;
  statErrorLogTimes.set(scope, now);
  console.error(`[Stats/Voice:${scope}] Stat verisi yazılamadı:`, error);
}

/**
* @param {VoiceState} oldState
* @param {VoiceState} newState 
*/

client.on("clientReady", async () => {
  if (!client) return;
  client.logger.log("İstatistik, davet, yetki sistemi verileri güncellendi.", "stat")
  const guild = client.guilds.cache.get(sistem.SERVER.ID);
  if (!guild) return;

  guild.channels.cache.filter(e => e.type === ChannelType.GuildVoice && e.members.size > 0).forEach(channel => {
    channel.members.filter(member => !member.user.bot).forEach(member => {

      Voices.set(member.id, {
        ChannelID: channel.id,
        Time: Date.now()
      });
      initDeafState(member.id, member.voice.selfDeaf);

      if (kanallar.ayrıkKanallar.some(x => channel.id == x)) {
        statRecods.set(member.id, {
          channel: channel.id,
          duration: Date.now()
        });
      } else {
        statRecods.set(member.id, {
          channel: channel.parentId || channel.id,
          duration: Date.now()
        });
      }

      // Aktif kamera ve yayın durumlarını başlat
      if (member.voice.selfVideo) {
        CameraModel.findOneAndUpdate(
          { userID: member.id },
          { $push: { sessions: { channelID: channel.id, Start: Date.now(), End: 0 } } },
          { upsert: true }
        ).catch(err => { });
      }
      if (member.voice.streaming) {
        Users.findOneAndUpdate(
          { _id: member.id },
          { $push: { Streaming: { id: channel.id, Start: Date.now(), End: 0 } } },
          { upsert: true }
        ).catch(err => { });
      }
    });
  });

  // Bot başlarken açık kalmış tüm oturumları kapat (Stale data temizliği)
  await CameraModel.updateMany(
    { "sessions.End": 0 },
    { $set: { "sessions.$[elem].End": Date.now() } },
    { arrayFilters: [{ "elem.End": 0 }] }
  ).catch(err => { });
  await Users.updateMany(
    { "Streaming.End": 0 },
    { $set: { "Streaming.$[elem].End": Date.now() } },
    { arrayFilters: [{ "elem.End": 0 }] }
  ).catch(err => { });

  // ── Ses oturumu geri yükleme ─────────────────────────────────────────────
  try {
    // 12 saatten eski (muhtemelen hard crash) oturumları temizle
    await VoiceSessions.deleteMany({ savedAt: { $lt: Date.now() - 12 * 60 * 60 * 1000 } }).catch(() => { });

    const savedSessions = await VoiceSessions.find({}).lean();
    const now = Date.now();

    for (const session of savedSessions) {
      try {
        const member = guild.members.cache.get(session._id);

        if (member?.voice?.channelId) {
          // Kullanıcı hâlâ seste — oturumu kaldığı yerden devam ettir
          const totalMs = now - session.segmentStart; // offline + işlenmemiş süre
          Voices.set(session._id, { ChannelID: member.voice.channelId, Time: now });
          statRecods.set(session._id, { channel: session.categoryId, duration: session.segmentStart });
          // Offline süreyi "normal" (ceza yok) olarak normalAccum'a yükle
          VoiceDeafState.set(session._id, {
            isDeaf: member.voice.selfDeaf || false,
            lastToggle: now,
            deafAccum: 0,
            normalAccum: totalMs,
          });
          console.log(`[VoiceSession] Oturum geri yüklendi: ${session._id} (${Math.round(totalMs / 60000)} dk)`);
        } else {
          // Kullanıcı bot kapalıyken kanaldan çıkmış — kapatılmamış süreyi işle
          const unprocessedMs = session.savedAt - session.segmentStart;
          if (unprocessedMs > 5000) {
            await voiceInit(session._id, session.categoryId, unprocessedMs, session.channelId);
            console.log(`[VoiceSession] Çıkış sonrası süre işlendi: ${session._id} (${Math.round(unprocessedMs / 60000)} dk)`);
          }
        }
      } catch { }
      await VoiceSessions.deleteOne({ _id: session._id }).catch(() => { });
    }
  } catch (e) {
    console.error('[VoiceSession] Yükleme hatası:', e?.message);
  }
  // ─────────────────────────────────────────────────────────────────────────

  setInterval(() => {
    Voices.each((value, key) => {
      Voices.set(key, {
        ChannelID: value.ChannelID,
        Time: Date.now()
      });
      dayStatsUpdate(key, value.ChannelID, Date.now() - value.Time).catch((error) => reportStatError("daily", error));
    })
    statRecods.each((value, key) => {
      const voiceData = Voices.get(key);
      voiceInit(key, value.channel, getDuraction(value.duration), voiceData ? voiceData.ChannelID : null);
      statRecods.set(key, {
        channel: value.channel,
        duration: Date.now()
      });
    });

    // Friendship voice-together tracking
    try {
      const channelUsers = new Map();
      Voices.each((value, key) => {
        if (!channelUsers.has(value.ChannelID)) channelUsers.set(value.ChannelID, []);
        channelUsers.get(value.ChannelID).push(key);
      });
      const guildID = sistem.SERVER.ID;
      channelUsers.forEach((users) => {
        if (users.length < 2) return;
        for (let i = 0; i < users.length; i++) {
          const incObj = {};
          for (let j = 0; j < users.length; j++) {
            if (i !== j) {
              incObj[`voiceStats.${users[j]}`] = 60000;
              incObj[`weeklyVoiceStats.${users[j]}`] = 60000;
              incObj[`monthlyVoiceStats.${users[j]}`] = 60000;
            }
          }
          const setOnInsert = {};
          for (let j = 0; j < users.length; j++) {
            if (i !== j) setOnInsert[`firstInteraction.${users[j]}`] = new Date();
          }
          Friendship.updateOne(
            { guildID, userID: users[i] },
            { $inc: incObj, $set: { updatedAt: new Date() }, $setOnInsert: setOnInsert },
            { upsert: true }
          ).catch(() => { });
        }
      });
    } catch { }
  }, 60000);

  // Periyodik stale session temizliği (5 dakikada bir)
  setInterval(async () => {
    try {
      const guild = client.guilds.cache.get(sistem.SERVER.ID);
      if (!guild) return;

      // In-memory map temizliği — seste olmayan kullanıcıları sil
      Voices.each((value, key) => {
        const member = guild.members.cache.get(key);
        if (!member || !member.voice || !member.voice.channelId) {
          // Son süreyi kaydet, sonra sil
          const elapsed = Date.now() - value.Time;
          if (elapsed > 10000) dayStatsUpdate(key, value.ChannelID, elapsed).catch((error) => reportStatError("daily-stale", error));
          Voices.delete(key);
        }
      });
      statRecods.each((value, key) => {
        const member = guild.members.cache.get(key);
        if (!member || !member.voice || !member.voice.channelId) {
          const voiceData = Voices.get(key);
          const elapsed = Date.now() - value.duration;
          if (elapsed > 10000) voiceInit(key, value.channel, getDuraction(value.duration), voiceData ? voiceData.ChannelID : null);
          statRecods.delete(key);
          VoiceDeafState.delete(key);
        }
      });

      // DB orphan session temizliği — End=0 olan 6 saatten eski oturumları kapat
      const staleThreshold = Date.now() - (6 * 60 * 60 * 1000);
      await CameraModel.updateMany(
        { "sessions": { $elemMatch: { End: 0, Start: { $lt: staleThreshold } } } },
        { $set: { "sessions.$[elem].End": Date.now() } },
        { arrayFilters: [{ "elem.End": 0, "elem.Start": { $lt: staleThreshold } }] }
      ).catch(() => { });
      await Users.updateMany(
        { "Streaming": { $elemMatch: { End: 0, Start: { $lt: staleThreshold } } } },
        { $set: { "Streaming.$[elem].End": Date.now() } },
        { arrayFilters: [{ "elem.End": 0, "elem.Start": { $lt: staleThreshold } }] }
      ).catch(() => { });
    } catch (e) { }
  }, 5 * 60 * 1000);
});


const STAT_EXCLUDED_ROLE = '1506427932879491214';

// Rozet kategori/kanal sabitleri
const ROZET_PUBLIC_KATEGORI = '1499071912674857150';
const ROZET_STREAMER_KATEGORI = '1499071904613404744';
const ROZET_AFK_KANAL = '1499072021705789480';

// Kulaklık durumu takibi (deaf penalty için)
// userId -> { isDeaf, lastToggle, deafAccum, normalAccum }
const VoiceDeafState = new Map();

function initDeafState(userId, isDeaf) {
  VoiceDeafState.set(userId, { isDeaf: isDeaf || false, lastToggle: Date.now(), deafAccum: 0, normalAccum: 0 });
}

// Bir segment için efektif süreyi hesapla (kulaklık kapalıyken %10, açıkken %100)
// Akümülatörleri sıfırlar ama map entry'yi silmez (kullanıcı hâlâ kanalda olabilir)
function computeRozetDuration(userId, rawDuration, categoryId) {
  if (categoryId !== ROZET_PUBLIC_KATEGORI && categoryId !== ROZET_STREAMER_KATEGORI && categoryId !== ROZET_AFK_KANAL) return rawDuration;
  const state = VoiceDeafState.get(userId);
  if (!state) return rawDuration;
  const elapsed = Date.now() - state.lastToggle;
  const deafTotal = state.deafAccum + (state.isDeaf ? elapsed : 0);
  const normalTotal = state.normalAccum + (state.isDeaf ? 0 : elapsed);
  // Akümülatörleri sıfırla (periyodik çağrılar için)
  state.deafAccum = 0;
  state.normalAccum = 0;
  state.lastToggle = Date.now();
  return Math.min(normalTotal + Math.floor(deafTotal * 0.1), rawDuration);
}

module.exports = async (oldState, newState) => {
  if ((oldState.member && oldState.member.user.bot) || (newState.member && newState.member.user.bot)) return;
  const member = newState.member || oldState.member;
  if (member?.roles?.cache?.has(STAT_EXCLUDED_ROLE)) return;

  // Son ses görünmesini güncelle (voiceChannelJoin/Switch)
  if (newState.channelId) {
    Seens.updateOne({ userID: newState.id }, { $set: { lastSeen: Date.now(), lastVoice: Date.now() } }, { upsert: true }).catch(() => { });
  }

  // Kulaklık (deaf) durum değişikliği — aynı kanalda
  if (oldState.channelId && newState.channelId && oldState.channelId === newState.channelId &&
    oldState.selfDeaf !== newState.selfDeaf) {
    const ds = VoiceDeafState.get(newState.id);
    if (ds) {
      const elapsed = Date.now() - ds.lastToggle;
      if (ds.isDeaf) ds.deafAccum += elapsed;
      else ds.normalAccum += elapsed;
      ds.isDeaf = newState.selfDeaf || false;
      ds.lastToggle = Date.now();
    }
  }

  if (!oldState.channelId && newState.channelId) {
    Voices.set(oldState.id, {
      Time: Date.now(),
      ChannelID: newState.channelId
    });
    initDeafState(newState.id, newState.selfDeaf);
    if (kanallar.ayrıkKanallar.some(x => newState.channelId == x)) {
      statRecods.set(oldState.id, {
        channel: newState.channelId,
        duration: Date.now()
      });
    } else {
      statRecods.set(oldState.id, {
        channel: newState.guild.channels.cache.get(newState.channelId).parentId || newState.channelId,
        duration: Date.now()
      });
    }
  }

  if (!Voices.has(oldState.id)) {
    Voices.set(oldState.id, {
      Time: Date.now(),
      ChannelID: (oldState.channelId || newState.channelId)
    });
  }
  if (!statRecods.has(oldState.id)) {
    if (kanallar.ayrıkKanallar.some(x => newState.channelId == x) && kanallar.ayrıkKanallar.some(x => oldState.channelId == x)) {
      statRecods.set(oldState.id, {
        channel: newState.channelId,
        duration: Date.now()
      });
    } else {
      const channel = newState.guild.channels.cache.get(oldState.channelId || newState.channelId);
      statRecods.set(oldState.id, {
        channel: channel ? (channel.parentId || channel.id) : newState.channelId,
        duration: Date.now()
      });
    }
  }
  let data = statRecods.get(oldState.id);
  let duration = getDuraction(data.duration);

  if (oldState.channelId && !newState.channelId) {
    let datacik = Voices.get(oldState.id);
    if (datacik) {
      Voices.delete(oldState.id);
      let durationtwo = Date.now() - datacik.Time;
      dayStatsUpdate(oldState.id, datacik.ChannelID, durationtwo, "VOICE", true).catch((error) => reportStatError("daily-leave", error));
    }

    voiceInit(oldState.id, data.channel, duration, oldState.channelId);
    statRecods.delete(oldState.id);
    VoiceDeafState.delete(oldState.id);
  } else if (oldState.channelId && newState.channelId) {
    let datacik = Voices.get(oldState.id);
    if (datacik) {
      Voices.set(oldState.id, {
        Time: Date.now(),
        ChannelID: newState.channelId
      });
      let durationtwo = Date.now() - datacik.Time;
      dayStatsUpdate(oldState.id, datacik.ChannelID, durationtwo, "VOICE").catch((error) => reportStatError("daily-switch", error));
    }
    voiceInit(oldState.id, data.channel, duration, oldState.channelId);
    initDeafState(newState.id, newState.selfDeaf);
    if (kanallar.ayrıkKanallar.some(x => newState.channelId == x)) {
      statRecods.set(oldState.id, {
        channel: newState.channelId,
        duration: Date.now()
      });
    } else {
      statRecods.set(oldState.id, {
        channel: newState.guild.channels.cache.get(newState.channelId).parentId || newState.channelId,
        duration: Date.now()
      });
    }
  }

  // Kamera & Yayın Kayıt Sistemi
  // Kanal Değişikliği Durumu (Aktif oturumları yeni kanala taşıma)
  if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
    if (newState.selfVideo) {
      await CameraModel.updateOne(
        { userID: newState.id, "sessions.End": 0 },
        { $set: { "sessions.$[elem].End": Date.now() } },
        { arrayFilters: [{ "elem.End": 0 }] }
      ).catch(err => { });
      await CameraModel.findOneAndUpdate(
        { userID: newState.id },
        { $push: { sessions: { channelID: newState.channelId, Start: Date.now(), End: 0 } } },
        { upsert: true }
      );
    }
    if (newState.streaming) {
      await Users.updateOne(
        { _id: newState.id, "Streaming.End": 0 },
        { $set: { "Streaming.$[elem].End": Date.now() } },
        { arrayFilters: [{ "elem.End": 0 }] }
      ).catch(err => { });
      await Users.findOneAndUpdate(
        { _id: newState.id },
        { $push: { Streaming: { id: newState.channelId, Start: Date.now(), End: 0 } } },
        { upsert: true }
      );
    }
  }

  // Kamera açma/kapama (Aynı kanal içinde)
  if (!oldState.selfVideo && newState.selfVideo) {
    if (oldState.channelId === newState.channelId) {
      await CameraModel.updateOne(
        { userID: newState.id, "sessions.End": 0 },
        { $set: { "sessions.$[elem].End": Date.now() } },
        { arrayFilters: [{ "elem.End": 0 }] }
      ).catch(err => { });

      await CameraModel.findOneAndUpdate(
        { userID: newState.id },
        { $push: { sessions: { channelID: newState.channelId, Start: Date.now(), End: 0 } } },
        { upsert: true }
      );
    }
  } else if (oldState.selfVideo && !newState.selfVideo) {
    await CameraModel.updateOne(
      { userID: newState.id, "sessions.End": 0 },
      { $set: { "sessions.$[elem].End": Date.now() } },
      { arrayFilters: [{ "elem.End": 0 }] }
    ).catch(err => { });
  }

  // Yayın açma/kapama (Aynı kanal içinde)
  if (!oldState.streaming && newState.streaming) {
    if (oldState.channelId === newState.channelId) {
      await Users.updateOne(
        { _id: newState.id, "Streaming.End": 0 },
        { $set: { "Streaming.$[elem].End": Date.now() } },
        { arrayFilters: [{ "elem.End": 0 }] }
      ).catch(err => { });

      await Users.findOneAndUpdate(
        { _id: newState.id },
        { $push: { Streaming: { id: newState.channelId, Start: Date.now(), End: 0 } } },
        { upsert: true }
      );
    }
  } else if (oldState.streaming && !newState.streaming) {
    // Yayın süresini upstaffStreamingStats'a ekle (yetkili ise)
    try {
      let streamUye = newState.guild.members.cache.get(newState.id);
      if (streamUye && _statSystem.system && _statSystem.staffs.some(x => streamUye.roles.cache.has(x.rol))) {
        let userData = await Users.findOne({ _id: newState.id });
        if (userData && userData.Streaming && userData.Streaming.length > 0) {
          let lastSession = userData.Streaming.filter(s => s.End === 0).sort((a, b) => b.Start - a.Start)[0];
          if (lastSession && lastSession.Start) {
            let streamDuration = Date.now() - lastSession.Start;
            await Stats.updateOne(
              { guildID: sistem.SERVER.ID, userID: newState.id },
              { $inc: { upstaffStreamingStats: streamDuration } },
              { upsert: true }
            );
            // stream rozeti artık kategori bazlı ses süresiyle takip ediliyor (voiceInit içinde)
          }
        }
      }
    } catch (err) { }
    await Users.updateOne(
      { _id: newState.id, "Streaming.End": 0 },
      { $set: { "Streaming.$[elem].End": Date.now() } },
      { arrayFilters: [{ "elem.End": 0 }] }
    ).catch(err => { });
  }

  // Kanaldan tamamen çıkış durumunda açık kalan oturumları kapat
  if (oldState.channelId && !newState.channelId) {
    await CameraModel.updateOne(
      { userID: oldState.id, "sessions.End": 0 },
      { $set: { "sessions.$[elem].End": Date.now() } },
      { arrayFilters: [{ "elem.End": 0 }] }
    ).catch(err => { });

    // Yayın süresini upstaffStreamingStats'a ekle (kanaldan çıkış - yetkili ise)
    try {
      let exitUye = oldState.guild.members.cache.get(oldState.id);
      if (exitUye && _statSystem.system && _statSystem.staffs.some(x => exitUye.roles.cache.has(x.rol))) {
        let userData = await Users.findOne({ _id: oldState.id });
        if (userData && userData.Streaming && userData.Streaming.length > 0) {
          let lastSession = userData.Streaming.filter(s => s.End === 0).sort((a, b) => b.Start - a.Start)[0];
          if (lastSession && lastSession.Start) {
            let streamDuration = Date.now() - lastSession.Start;
            await Stats.updateOne(
              { guildID: sistem.SERVER.ID, userID: oldState.id },
              { $inc: { upstaffStreamingStats: streamDuration } },
              { upsert: true }
            );
          }
        }
      }
    } catch (err) { }

    await Users.updateOne(
      { _id: oldState.id, "Streaming.End": 0 },
      { $set: { "Streaming.$[elem].End": Date.now() } },
      { arrayFilters: [{ "elem.End": 0 }] }
    ).catch(err => { });
  }
}

module.exports.config = {
  Event: "voiceStateUpdate"
}
client.arvenSaatYap = (date) => { return moment.duration(date).format('H'); };

// ── Ses oturumu kaydetme (restart öncesi) ────────────────────────────────────
async function saveVoiceSessions() {
  try {
    const ops = [];
    const now = Date.now();
    statRecods.forEach((value, userId) => {
      const voiceData = Voices.get(userId);
      ops.push({
        updateOne: {
          filter: { _id: userId },
          update: {
            $set: {
              guildId: global.sistem?.SERVER?.ID || '',
              channelId: voiceData?.ChannelID || '',
              categoryId: value.channel,
              segmentStart: value.duration, // mevcut segmentin başlangıcı
              savedAt: now,
            }
          },
          upsert: true
        }
      });
    });
    if (ops.length > 0) {
      await VoiceSessions.bulkWrite(ops);
      console.log(`[VoiceSession] ${ops.length} ses oturumu kaydedildi.`);
    }
  } catch (e) {
    console.error('[VoiceSession] Kayıt hatası:', e?.message);
  }
}

const _vsShutdown = (signal) => {
  saveVoiceSessions()
    .catch(() => { })
    .finally(() => process.exit(0));
};
process.on('SIGTERM', _vsShutdown);
process.on('SIGINT', _vsShutdown);
// ─────────────────────────────────────────────────────────────────────────────
function getDuraction(ms) {
  return Date.now() - ms;
};

async function voiceInit(memberID, categoryID, duraction, realChannelId) {
  try {
    const updateOps = {
      $inc: {
        [`voiceStats.${categoryID}`]: duraction,
        [`lifeVoiceStats.${categoryID}`]: duraction,
        totalVoiceStats: duraction,
        lifeTotalVoiceStats: duraction
      },
      $setOnInsert: {
        guildID: sistem.SERVER.ID,
        userID: memberID,
        messageLevel: 1,
        messageXP: 0,
        voiceLevel: 1,
        voiceXP: 0,
        totalChatStats: 0,
        lifeTotalChatStats: 0,
        allVoice: {},
        allMessage: {},
        allCategory: {}
      }
    };

    let uye = client.guilds.cache.get(sistem.SERVER.ID).members.cache.get(memberID);
    if (uye && _statSystem.system) {
      if (_statSystem.staffs.some(x => uye.roles.cache.has(x.rol))) {
        // sleepRoom (AFK kanalı) ise ses süresini yarıya düşür
        let staffVoiceDuration = duraction;
        const kontrolKanal = realChannelId || (uye.voice && uye.voice.channelId);
        if (kanallar.sleepRoom && kontrolKanal === kanallar.sleepRoom) {
          staffVoiceDuration = Math.floor(duraction / 2);
        }
        let datacikcik = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
        if (datacikcik && datacikcik.Ayarlar) {
          let guildData = datacikcik.Ayarlar;
          if (guildData && guildData.Etkinlik == true && (guildData.etkinlikIzinliler && guildData.etkinlikIzinliler.some(x => x == categoryID))) {
            // Puanlı sistem açıksa normal puan ekle
            if (guildData.puanliYetkiSistemi !== false) {
              await client.Upstaffs.addPoint(uye.id, guildData.etkinlikPuan ? guildData.etkinlikPuan : "0.001", "Etkinlik");
            } else {
              // Puanlı sistem kapalıysa (istatistik bazlı), etkinlikte ses süresini 2x yap
              staffVoiceDuration = staffVoiceDuration * 2;
            }
          }
        }
        updateOps.$inc[`upstaffVoiceStats.${categoryID}`] = staffVoiceDuration;

        // Public kategorisi → ses rozeti (deaf penalty uygulanır)
        if (String(categoryID) === ROZET_PUBLIC_KATEGORI) {
          const rozetDur = computeRozetDuration(memberID, staffVoiceDuration, categoryID);
          rozetTrack(uye.id, uye.guild, 'ses', rozetDur).catch(() => { });
        }
        // Streamer kategorisi → stream rozeti (deaf penalty uygulanır)
        else if (String(categoryID) === ROZET_STREAMER_KATEGORI) {
          const rozetDur = computeRozetDuration(memberID, staffVoiceDuration, categoryID);
          rozetTrack(uye.id, uye.guild, 'stream', rozetDur).catch(() => { });
        }
        // AFK kanalı → afk rozeti (deaf penalty uygulanır, gerçek bulunma kontrolü için)
        if (String(kontrolKanal) === ROZET_AFK_KANAL) {
          const rozetAfkDur = computeRozetDuration(memberID, duraction, kontrolKanal);
          rozetTrack(uye.id, uye.guild, 'afk', rozetAfkDur).catch(() => { });
        }
      }

      let data2 = await Upstaffs.findOne({ _id: uye.id });
      if (data2 && data2.Mission) {
        updateOps.$inc[`taskVoiceStats.${categoryID}`] = duraction;
        const data = await Stats.findOne({ guildID: sistem.SERVER.ID, userID: memberID });
        if (data) checkTasks(uye, data2);
      }
    }

    await Stats.updateOne(
      { guildID: sistem.SERVER.ID, userID: memberID },
      updateOps,
      { upsert: true }
    );
  } catch (err) {
    reportStatError("weekly", err);
  }
}

/**
* @param {String} id 
* @param {String} channel 
* @param {Number} value 
* @param {String} type
*/

async function dayStatsUpdate(id, channel, value, type, ver) {
  let days = await tm.getDay(global.sistem.SERVER.ID)
  let kategori = client.channels.cache.get(channel)
  if (ver && kategori && (kanallar.publicKategorisi && kanallar.publicKategorisi == kategori.parentId)) {
    let uye = kategori.guild.members.cache.get(id)
    if (uye && uye.voice && (uye.voice.selfMute || uye.voice.selfDeaf)) {
      uye.Leaders("pub", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
    } else if (uye) {
      uye.Leaders("pub", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
    }
  }
  if (ver && kategori && (kanallar.registerKategorisi && kanallar.registerKategorisi == kategori.parentId)) {
    let uye = kategori.guild.members.cache.get(id)
    if (uye && uye.voice && (uye.voice.selfMute || uye.voice.selfDeaf)) {
      uye.Leaders("reg", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
      uye.Leaders("teyit", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
      uye.Leaders("kayıt", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
    } else if (uye) {
      uye.Leaders("reg", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
      uye.Leaders("teyit", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
      uye.Leaders("kayıt", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
    }
  }

  if (ver && kategori && (kanallar.streamerKategorisi && kanallar.streamerKategorisi == kategori.parentId)) {
    let uye = kategori.guild.members.cache.get(id)
    if (uye && uye.voice && (uye.voice.selfMute || uye.voice.selfDeaf)) {
      uye.Leaders("stream", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
      uye.Leaders("cam", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
      uye.Leaders("yayın", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
    } else if (uye) {
      uye.Leaders("stream", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
      uye.Leaders("yayın", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
      uye.Leaders("cam", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
    }
  }
  if (ver && kategori && (kanallar.sorunCozmeKategorisi && kanallar.sorunCozmeKategorisi == kategori.parentId)) {
    let uye = kategori.guild.members.cache.get(id)
    if (uye && uye.voice && (uye.voice.selfMute || uye.voice.selfDeaf)) {
      uye.Leaders("sorun", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
      uye.Leaders("criminal", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
      uye.Leaders("ceza", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
    } else if (uye) {
      uye.Leaders("sorun", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
      uye.Leaders("criminal", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
      uye.Leaders("ceza", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
    }
  }
  let kategoriget = client.channels.cache.get(kategori ? kategori.parentId : "123")
  if (ver && kategori && kategoriget && (kategoriget.name.includes("Etkinlik") || kategoriget.name.includes("etkinlik"))) {
    let uye = kategori.guild.members.cache.get(id)
    if (uye && uye.voice && (uye.voice.selfMute || uye.voice.selfDeaf)) {
      uye.Leaders("etkinlik", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
    } else if (uye) {
      uye.Leaders("etkinlik", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
    }
  }
  if (ver && kategori && kategoriget && (kategoriget.name.includes("oyun") || kategoriget.name.includes("Oyun") || kategoriget.name.includes("OYUN"))) {
    let uye = kategori.guild.members.cache.get(id)
    if (uye && uye.voice && (uye.voice.selfMute || uye.voice.selfDeaf)) {
      uye.Leaders("oyun", (value / 1000 / 60 / 2) * 2, { type: "VOICE", channel: kategori })
    } else if (uye) {
      uye.Leaders("oyun", (value / 1000 / 60 / 2) * 10, { type: "VOICE", channel: kategori })
    }
  }
  if (kategori && kategori.parentId) {
    await Stats.updateOne({ userID: id, guildID: global.sistem.SERVER.ID }, { $inc: { [`allVoice.${days}.${channel}`]: value, [`allCategory.${days}.${kategori.parentId}`]: value } })
  } else {
    await Stats.updateOne({ userID: id, guildID: global.sistem.SERVER.ID }, { $inc: { [`allVoice.${days}.${channel}`]: value } })
  }

}


async function checkTasks(uye, data2) {
  let data = await Stats.findOne({ guildID: sistem.SERVER.ID, userID: uye.id })
  let logEmbed = new genEmbed().setThumbnail("https://preview.redd.it/qlne8pqzf0301.png?auto=webp&s=70da263d61a6d13378ff2b4aaab10e0bfa233fcf")
  let exRoleYetki = _statSystem.staffs.find(x => x.No == data2.staffExNo);
  let MissionData = await Tasks.findOne({ roleID: exRoleYetki ? exRoleYetki.rol : 0, Active: true }) || await Tasks.findOne({ roleID: uye.roles.hoist ? uye.roles.hoist.id : 0 }) || await Tasks.findOne({ roleID: uye.roles.highest ? uye.roles.highest.id : 0 }) || await Tasks.findOne({ Users: uye.id })
  let görevLog = uye.guild.kanalBul("görev-tamamlayan")
  if (!MissionData) return;
  if (!MissionData.Active) return;
  if (MissionData.Active && MissionData.Time && MissionData.Time > 0 && Date.now() >= MissionData.Time) {
    let amınakodumunKanalı = uye.guild.kanalBul("bildirimler")
    let tamamlayanlar = MissionData.Completed || []
    let tamamlamayanlar = []
    let rolGetir = uye.guild.roles.cache.get(MissionData.roleID)
    if (rolGetir) {
      rolGetir.members.forEach(x => {
        if (!MissionData.Completed.includes(x.id)) tamamlamayanlar.push(x.id)
      })
      if (amınakodumunKanalı) amınakodumunKanalı.send({
        content: `${rolGetir}`, embeds: [new genEmbed()
          .setAuthor({ name: rolGetir.name, iconURL: rolGetir.guild.emojiGöster("uye")?.imageURL?.() || undefined })
          .setDescription(`Görev tamamlama zamanınız <t:${String(Date.now()).slice(0, 10)}:R> doldu!

**İlk görevi tamamlayan**: ${uye.guild.members.cache.get(tamamlayanlar[0]) ? `${uye.guild.members.cache.get(tamamlayanlar[0])}` : `\` Tespit Edilmedi! \``}
**Görevi tamamlayan**: \` ${tamamlayanlar.length} Kişi \`
**Görevi tamamlamayanlar**: \` ${tamamlamayanlar.length} Kişi \`

Görevi tamamlamayanlar yönetici onayı ile otomatik olarak düşürülecektir.
Görevi tamamlayanlar ise yönetici onayı ile otomatik olarak yükseltilecektir veya yeni göreve tabi tutulacaktır.
`).setFooter(`Anlık güncelleme ile "${rolGetir.name}" rolüne ait görev tamamiyle bitmiştir.`)],

      })
    }
    await Tasks.updateOne({ roleID: MissionData.roleID }, { $set: { "Active": false } }, { upsert: true });
    return;
  }

  let public = 0;
  let register = 0;
  let genelses = 0;

  if (data) {
    data.taskVoiceStats.forEach(c => genelses += Number(c));
    if (roller.teyitciRolleri && roller.teyitciRolleri.some(x => uye.roles.cache.has(x))) {
      data.taskVoiceStats.forEach((value, key) => {
        if (key == kanallar.registerKategorisi) public += Number(value)
      })
    } else {
      data.taskVoiceStats.forEach((value, key) => {
        if (key == kanallar.publicKategorisi) public += Number(value)
        if (key == kanallar.streamerKategorisi) public += Number(value)
      });
    }

    if (!data2.Mission.CompletedAllVoice) {
      if (Number(client.arvenSaatYap(genelses)) >= MissionData.AllVoice) {
        if (MissionData.AllVoice <= 0) return;
        if (görevLog) görevLog.send({ embeds: [logEmbed.setDescription(`${uye} isimli görev sahibi, **Genel Ses** görevini <t:${String(Date.now()).slice(0, 10)}:R> tamamlayarak \`${MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5)}  Görev Puanı\` kazandı.`)] })
        await Users.updateOne({ _id: uye.id }, { $inc: { "Coin": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5) } }, { upsert: true })
        await Upstaffs.updateOne({ _id: uye.id }, { $set: { "Mission.CompletedAllVoice": true } }, { upsert: true })
        //await Stats.updateOne({guildID: sistem.SERVER.ID, userID: uye.id}, {$set: {"taskVoiceStats": new Map()}}, {upsert: true})
        await Upstaffs.updateOne({ _id: uye.id }, {
          $inc: {
            "Mission.completedMission": 1,
            "Point": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5),
            "ToplamPuan": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5),
            "Görev": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5),
          }
        }, { upsert: true });
        await client.Economy.updateBalance(uye.id, Number(MissionData.Reward), "add", 1)
        return;
      }
    }

    if (!data2.Mission.CompletedPublicVoice) {
      if (Number(client.arvenSaatYap(public)) >= MissionData.publicVoice) {
        if (MissionData.public <= 0) return;
        if (görevLog) görevLog.send({ embeds: [logEmbed.setDescription(`${uye} isimli görev sahibi, Ses **(**\`Sohbet, Streamer ve Kayıt\`**)**  görevini <t:${String(Date.now()).slice(0, 10)}:R> tamamlayarak \`${MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5)}  Görev Puanı\` kazandı.`)] })
        await Users.updateOne({ _id: uye.id }, { $inc: { "Coin": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5) } }, { upsert: true })
        await Upstaffs.updateOne({ _id: uye.id }, { $set: { "Mission.CompletedPublicVoice": true } }, { upsert: true })
        //await Stats.updateOne({guildID: sistem.SERVER.ID, userID: uye.id}, {$set: {"taskVoiceStats": new Map()}}, {upsert: true})
        await Upstaffs.updateOne({ _id: uye.id }, {
          $inc: {
            "Mission.completedMission": 1,
            "Point": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5),
            "ToplamPuan": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5),
            "Görev": MissionData.Reward ? MissionData.Reward : (global._statSystem?.points?.tasks || global.ayarlar?.görevPuan || 5),
          }
        }, { upsert: true });
        await client.Economy.updateBalance(uye.id, Number(MissionData.Reward), "add", 1)
        return;
      }
    }

    if (MissionData.countTasks && Number(MissionData.countTasks) > 0 && Number(data2.Mission.completedMission) && Number(data2.Mission.completedMission) >= 1) {
      if (Number(data2.Mission.completedMission) >= Number(MissionData.countTasks)) {
        if (MissionData.Completed && MissionData.Completed.length > 0 && MissionData.Completed.includes(uye.id)) return;
        if (görevLog) görevLog.send({
          content: `${uye}`, embeds: [new genEmbed()
            .setThumbnail("https://cdn.discordapp.com/attachments/985356878034911313/985361738813808700/unknown.png")
            .setDescription(`${uye} (\`${uye.id}\`) isimli görev sahibi, görev gereksinimlerini başarıyla <t:${String(Date.now()).slice(0, 10)}:R> tamamladı. ${uye.guild.emojiGöster(emojiler.Onay)}
${MissionData.Completed.length > 0 ? `Onunla beraber <@&${MissionData.roleID}> rolünün görevini **${MissionData.Completed.filter(x => x != uye.id).length}** kişi tamamladı.` : `Tebrik Ederim İlk <@&${MissionData.roleID}> Rolünün Görevini Tamamladı!`}`)
          ]
        })
        await Tasks.updateOne({ roleID: MissionData.roleID }, { $push: { "Completed": uye.id } }, { upsert: true })
      }
    }
  }
}

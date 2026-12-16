const { Client, Message, AttachmentBuilder } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const Friendship = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Friendships");
const tm = require("../../../../Global/Plugins/Stats/Time.Manager");
const { genEmbed } = require("../../../../Global/Init/Embed");
const { computeRanks, drawUserStatCanvas } = require("./Helpers/UserStatCanvas");
const { resolveStatMember } = require("./Helpers/resolveStatMember");

function toPlainMapObject(value) {
  if (!value) return {};
  if (value instanceof Map) return Object.fromEntries(value);
  if (Array.isArray(value)) return Object.fromEntries(value);
  if (typeof value === "object") return value;
  return {};
}

/** Sıralama ve en aktif kanal toplamları için kullanılan sabit gün penceresi */
const STAT_WINDOW_DAYS = 31;

module.exports = {
  Isim: "detay",
  Komut: ["detay", "seslerim", "mesajlarım", "istatistikdetay"],
  Kullanim: "detay [@arven/ID]",
  Aciklama: "Üye istatistiklerini canvas görseli olarak gösterir.",
  Kategori: "stat",
  Extend: true,

  onLoad: function () {},

  /**
   * @param {Client} client
   * @param {Message} message
   * @param {Array<String>} args
   */
  onRequest: async function (client, message, args) {
    const day = await tm.getDay(message.guild.id);
    const uye = resolveStatMember(message, args);

    const data = await Stats.findOne({ guildID: message.guild.id, userID: uye.id }).lean();

    if (!data) {
      await message.react(message.guild.emojiGöster(emojiler.red)).catch(() => {});
      return message
        .reply({
          embeds: [
            new genEmbed().setDescription(
              `${uye} kullanıcısının **${message.guild.name}** sunucusuna ait istatistik verisi bulunamadı.`
            ),
          ],
          allowedMentions: { parse: [] },
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 5000))
        .catch(() => {});
    }

    let günlükmesaj = 0,
      haftalıkmesaj = 0,
      aylıkmesaj = 0,
      toplammesaj = 0;
    let günlükses = 0,
      haftalıkses = 0,
      aylıkses = 0,
      toplamses = 0;

    if (data.allMessage) {
      const days = Object.keys(data.allMessage);
      days.forEach((_day) => {
        let sum = Object.values(data.allMessage[_day]).reduce((x, y) => x + y, 0);
        toplammesaj += sum;
        if (day == Number(_day)) {
          günlükmesaj += sum;
        }
        if (Number(_day) > day - 7) {
          haftalıkmesaj += sum;
        }
        if (Number(_day) > day - 30) {
          aylıkmesaj += sum;
        }
      });
    }

    if (data.allVoice && data.allCategory) {
      const days = Object.keys(data.allVoice || {});
      days.forEach((_day) => {
        let sum = Object.values(data.allVoice[_day]).reduce((x, y) => x + y, 0);
        toplamses += sum;
        if (day == Number(_day)) {
          günlükses += sum;
        }
        if (Number(_day) > day - 7) {
          haftalıkses += sum;
        }
        if (Number(_day) > day - 30) {
          aylıkses += sum;
        }
      });
    }

    const totalMessageChannels = {};
    if (data.allMessage) {
      Object.keys(data.allMessage)
        .filter((x) => Number(x) > day - STAT_WINDOW_DAYS)
        .forEach((_day) => {
          Object.keys(data.allMessage[_day]).forEach((channelId) => {
            totalMessageChannels[channelId] =
              (totalMessageChannels[channelId] || 0) + data.allMessage[_day][channelId];
          });
        });
    }

    const totalVoiceChannels = {};
    if (data.allVoice) {
      Object.keys(data.allVoice)
        .filter((x) => Number(x) > day - STAT_WINDOW_DAYS)
        .forEach((_day) => {
          Object.keys(data.allVoice[_day]).forEach((channelId) => {
            totalVoiceChannels[channelId] =
              (totalVoiceChannels[channelId] || 0) + data.allVoice[_day][channelId];
          });
        });
    }

    const topMsgEntry = Object.entries(totalMessageChannels).sort((a, b) => b[1] - a[1])[0];
    const topVoiceEntry = Object.entries(totalVoiceChannels).sort((a, b) => b[1] - a[1])[0];

    const topTextCh = {
      name: topMsgEntry
        ? message.guild.channels.cache.get(topMsgEntry[0])?.name || "Silinmiş"
        : "—",
      count: topMsgEntry ? topMsgEntry[1] : 0,
    };
    const topVoiceCh = {
      name: topVoiceEntry
        ? message.guild.channels.cache.get(topVoiceEntry[0])?.name || "Silinmiş"
        : "—",
      ms: topVoiceEntry ? topVoiceEntry[1] : 0,
    };

    let friendMsgName = null;
    let friendVoiceName = null;
    const friendData = await Friendship.findOne({ guildID: message.guild.id, userID: uye.id }).lean();
    if (friendData) {
      const rMap = toPlainMapObject(friendData.replyStats);
      const vMap = toPlainMapObject(friendData.voiceStats);
      const topMsg = Object.entries(rMap).sort((a, b) => b[1] - a[1])[0];
      const topV = Object.entries(vMap).sort((a, b) => b[1] - a[1])[0];
      if (topMsg) {
        friendMsgName =
          message.guild.members.cache.get(topMsg[0])?.displayName || `User ${topMsg[0].slice(0, 6)}`;
      }
      if (topV) {
        friendVoiceName =
          message.guild.members.cache.get(topV[0])?.displayName || `User ${topV[0].slice(0, 6)}`;
      }
    }

    const ranks = await computeRanks(message.guild, uye.id, day, STAT_WINDOW_DAYS);

    const snapshot = {
      toplamMesaj: toplammesaj,
      gunlukMesaj: günlükmesaj,
      haftaMesaj: haftalıkmesaj,
      ayMesaj: aylıkmesaj,
      toplamSes: toplamses,
      gunlukSes: günlükses,
      haftaSes: haftalıkses,
      aySes: aylıkses,
    };

    const buffer = await drawUserStatCanvas({
      guild: message.guild,
      member: uye,
      displayName: uye.displayName,
      snapshot,
      ranks,
      topTextCh,
      topVoiceCh,
      friendMsgName,
      friendVoiceName,
    });

    await message.react(message.guild.emojiGöster(emojiler.Onay)).catch(() => {});
    const STAT_CARD_TTL_MS = 90_000;
    return message
      .reply({
        files: [new AttachmentBuilder(buffer, { name: "stat-card.png" })],
        allowedMentions: { parse: [] },
      })
      .then((msg) => {
        setTimeout(() => msg.delete().catch(() => {}), STAT_CARD_TTL_MS);
      })
      .catch(() => {});
  },
};

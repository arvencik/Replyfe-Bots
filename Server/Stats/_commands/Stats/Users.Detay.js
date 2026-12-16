const {
  Client, Message, ActionRowBuilder, StringSelectMenuBuilder, MessageFlags, TextDisplayBuilder, ContainerBuilder,
  SeparatorSpacingSize, SectionBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, AttachmentBuilder
} = require("discord.js");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const Upstaff = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const Users = require('../../../../Global/Databases/Schemas/Client.Users')
const moment = require('moment');
const { genEmbed } = require("../../../../Global/Init/Embed");
const tm = require('../../../../Global/Plugins/Stats/Time.Manager')
const Camera = require('../../../../Global/Databases/Schemas/Camera');
const Invite = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const Friendship = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Friendships');
const { resolveStatMember } = require('./Helpers/resolveStatMember');
const { renderActivityGif } = require('./Helpers/ActivityChartGif');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
require('moment-duration-format');
require('moment-timezone');

const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_MS = 2 * 60 * 1000;   // Menünün aktif kalma süresi
const CHART_DAYS = 7;
const NO_MENTIONS = { parse: [] };
const V2 = MessageFlags.IsComponentsV2;

let ScreenData = new Map()

/* ------------------------------ Yardımcılar ------------------------------ */

const num = (v) => Number(v) || 0;
const sumValues = (obj) => Object.values(obj || {}).reduce((a, b) => a + num(b), 0);
const fmtNum = (v) => num(v).toLocaleString("tr-TR");

function fmtDur(ms) {
  ms = num(ms);
  if (ms < 60000) return ms >= 1000 ? `${Math.floor(ms / 1000)} sn` : "0 dk";
  const totalMin = Math.floor(ms / 60000);
  const d = Math.floor(totalMin / 1440), h = Math.floor((totalMin % 1440) / 60), m = totalMin % 60;
  const parts = [];
  if (d) parts.push(`${d} gün`);
  if (h) parts.push(`${h} sa`);
  if (m || !parts.length) parts.push(`${m} dk`);
  return parts.join(" ");
}

function bar(value, max, size = 12) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const filled = Math.round(ratio * size);
  return "▰".repeat(filled) + "▱".repeat(size - filled);
}

function truncate(text, maxLen) {
  if (text.length <= maxLen) return text;
  const lines = text.split('\n');
  let result = '';
  for (const line of lines) {
    if ((result + '\n' + line).length > maxLen - 30) { result += '\n-# ...liste kesildi'; break; }
    result += (result ? '\n' : '') + line;
  }
  return result;
}

const topEntries = (obj, n = 5) => Object.entries(obj).filter(([, v]) => num(v) > 0).sort((a, b) => b[1] - a[1]).slice(0, n);
const addTo = (target, source) => { for (const [k, v] of Object.entries(source || {})) target[k] = (target[k] || 0) + num(v); };

/** Oturum listesinden (yayın/kamera) dönemsel toplamları ve kanal dağılımını çıkarır. */
function sessionSummary(list, channelKey, limitMs) {
  const now = Date.now();
  const out = { day: 0, week: 0, month: 0, total: 0, window: 0, count: 0, channels: {}, valid: [] };
  for (const s of Array.isArray(list) ? list : []) {
    const start = num(s?.Start), end = num(s?.End), dur = end - start;
    if (!start || !end || dur <= 0) continue;
    out.count++;
    out.total += dur;
    out.valid.push(s);
    if (end > now - DAY_MS) out.day += dur;
    if (end > now - 7 * DAY_MS) out.week += dur;
    if (end > now - 30 * DAY_MS) out.month += dur;
    if (end > now - limitMs) {
      out.window += dur;
      const ch = s[channelKey];
      if (ch) out.channels[ch] = (out.channels[ch] || 0) + dur;
    }
  }
  return out;
}

/* ------------------------------ Komut ------------------------------ */

module.exports = {
  Isim: "stat",
  Komut: ["stat", "stats", "istatistik"],
  Kullanim: "stat [@arven/ID] [gün]",
  Aciklama: "Üyenin ses, mesaj, yayın ve kamera istatistiklerini animasyonlu analiz grafiğiyle gösterir.",
  Kategori: "stat",
  Extend: true,

  /**
  * @param {Client} client
  */
  onLoad: function (client) {
    client.on("voiceStreamingStart", (member, voiceChannel) => {
      ScreenData.set(member.id, {
        channelId: voiceChannel.id,
        Start: Date.now(),
      })
    });

    client.on("voiceStreamingStop", async (member, voiceChannel) => {
      const data = ScreenData.get(member.id)
      if (!data) return;
      ScreenData.delete(member.id);
      try {
        await Users.updateOne({ _id: member.id }, {
          $push: { "Streaming": { id: voiceChannel.id, Start: data.Start, End: Date.now() } }
        }, { upsert: true })
        const yayınSüresi = moment.duration(Date.now() - data.Start).format('Y [yıl,] M [ay,] d [gün,] h [saat,] m [dakika] s [saniye]')
        // Üye sesten çıkarak yayını bitirmiş olabilir, kanal üyeleri kanaldan okunur
        const members = [...(voiceChannel.members?.values() || [])];
        const list = members.length <= 8
          ? members.map(x => x.user.tag).join("\n")
          : `${members.slice(0, 8).map(x => x.user.tag).join("\n")} ve ${members.length - 8} kişi daha.`;
        const streamerEmbed = new genEmbed().setDescription(`${member} isimli üye ${voiceChannel} kanalında **${yayınSüresi}** boyunca yayın açtı.

**Ses kanalında bulunan üyeler**:
\`\`\`
${list || "Kanalda kimse kalmadı."}
\`\`\``).setFooter(`${member.user.tag} • ${voiceChannel.name} • ${yayınSüresi}`, member.user.avatarURL({}));
        sendLog({ guildID: member.guild.id, channelName: "streamer-log", content: { embeds: [streamerEmbed] }, type: "embed" }).catch(() => { });
      } catch (err) {
        console.error("[STAT] Yayın kaydı yazılamadı:", err?.message || err);
      }
    });

    client.sureCevir = (duration) => {
      let dr = moment.duration(duration).format('Y [yıl,] M [ay,] d [gün,] h [saat,] m [dk]')
      return dr + "."
    };
  },

  /**
  * @param {Client} client
  * @param {Message} message
  * @param {Array<String>} args
  */
  onRequest: async function (client, message, args) {
    const guild = message.guild;
    const day = num(await tm.getDay(guild.id)) || 1;
    const limitArg = args.find(x => /^\d{1,4}$/.test(x));
    const limit = Math.max(1, Math.min(day, limitArg ? Number(limitArg) : day));
    const limitMs = limit * DAY_MS;
    const uye = resolveStatMember(message, args);

    const [data, staffData, userData, cameraData, inviteData] = await Promise.all([
      Stats.findOne({ guildID: guild.id, userID: uye.id }).lean(),
      Upstaff.findOne({ _id: uye.id }).lean(),
      Users.findOne({ _id: uye.id }).lean(),
      Camera.findOne({ userID: uye.id }).lean(),
      Invite.findOne({ guildID: guild.id, userID: uye.id }).lean(),
    ]).catch((err) => { console.error("[STAT] Veri okunamadı:", err?.message || err); return []; });

    if (!data) {
      message.react(guild.emojiGöster(emojiler.red)).catch(() => { });
      return message.reply({
        components: [new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${uye} kullanıcısının **${guild.name}** sunucusuna ait istatistik verisi bulunamadı.`)
        )],
        flags: V2, allowedMentions: NO_MENTIONS
      }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000)).catch(() => { });
    }

    uye._views?.()?.catch?.(() => { });

    /* ---------- Günlük ses / mesaj verileri ---------- */
    const allVoice = data.allVoice || {}, allMessage = data.allMessage || {}, allCategory = data.allCategory || {};
    const period = (source) => {
      const p = { day: 0, week: 0, month: 0, total: 0, window: 0, channels: {} };
      for (const [key, channels] of Object.entries(source)) {
        const d = Number(key), sum = sumValues(channels);
        p.total += sum;
        if (d === day) p.day += sum;
        if (d > day - 7) p.week += sum;
        if (d > day - 30) p.month += sum;
        if (d > day - limit) { p.window += sum; addTo(p.channels, channels); }
      }
      return p;
    };
    const voice = period(allVoice), msgs = period(allMessage);
    const categories = {};
    for (const [key, cats] of Object.entries(allCategory)) if (Number(key) > day - limit) addTo(categories, cats);

    const stream = sessionSummary(userData?.Streaming, "id", limitMs);
    const camera = sessionSummary(cameraData?.sessions, "channelID", limitMs);
    const records = Array.isArray(userData?.Records) ? userData.Records : (userData?.Records && typeof userData.Records === "object" ? Object.values(userData.Records) : []);

    /* ---------- Animasyonlu analiz grafiği ---------- */
    let gif = null;
    try {
      const today = moment().tz("Europe/Istanbul");
      const chartDays = [];
      for (let i = CHART_DAYS - 1; i >= 0; i--) {
        const d = day - i, m = today.clone().subtract(i, "days");
        chartDays.push({ date: new Date(m.year(), m.month(), m.date()), voice: sumValues(allVoice[d]), message: sumValues(allMessage[d]) });
      }
      let prevVoice = 0, prevMessage = 0;
      for (let d = day - 2 * CHART_DAYS + 1; d <= day - CHART_DAYS; d++) { prevVoice += sumValues(allVoice[d]); prevMessage += sumValues(allMessage[d]); }
      gif = await renderActivityGif({ days: chartDays, prevVoice, prevMessage });
    } catch (err) {
      console.error("[STAT] Analiz grafiği oluşturulamadı:", err?.message || err);
    }

    /* ---------- Metin parçaları ---------- */
    const chName = (id) => guild.channels.cache.has(id) ? `<#${id}>` : "`Silinmiş Kanal`";
    const ranking = (obj, total, format) => {
      const rows = topEntries(obj);
      if (!rows.length) return "-# Bu dönemde veri bulunmuyor.";
      return rows.map(([id, v], i) => `\`${i + 1}.\` ${chName(id)} · \`${format(v)}\`${total > 0 ? ` · %${Math.round((v / total) * 100)}` : ""}`).join("\n");
    };
    const periodBlock = (p, format, totalOverride) =>
      `Günlük \`${format(p.day)}\` · Haftalık \`${format(p.week)}\`\nAylık \`${format(p.month)}\` · Toplam \`${format(totalOverride ?? p.total)}\``;
    const msgFmt = (v) => `${fmtNum(v)} mesaj`;
    const scope = limit >= day ? "Tüm zamanlar" : `Son ${limit} gün`;

    const levelBlock = () => {
      const vNeed = (num(data.voiceLevel) + 1) * 447, mNeed = (num(data.messageLevel) + 1) * 647;
      const vXP = num(data.voiceXP), mXP = num(data.messageXP);
      return [
        `**Ses Seviyesi** · \`${num(data.voiceLevel)}. seviye\``,
        `\`${bar(vXP, vNeed)}\` %${Math.min(100, Math.floor((vXP / vNeed) * 100))} · \`${vXP.toFixed(1)} / ${vNeed}\``,
        `**Mesaj Seviyesi** · \`${num(data.messageLevel)}. seviye\``,
        `\`${bar(mXP, mNeed)}\` %${Math.min(100, Math.floor((mXP / mNeed) * 100))} · \`${mXP.toFixed(1)} / ${mNeed}\``,
      ].join("\n");
    };

    const badgeBlock = () => {
      if (!ayarlar?.statRozet || !kanallar?.publicKategorisi) return null;
      const publicMs = num(data.lifeVoiceStats?.[kanallar.publicKategorisi]);
      const tiers = [
        [54000000, roller.statRozetOne], [108000000, roller.statRozetTwo], [162000000, roller.statRozetThree],
        [216000000, roller.statRozetFour], [288000000, roller.statRozetFive],
      ];
      const next = tiers.findIndex(([need]) => publicMs < need);
      if (next === -1) return `**Ses Rozeti** · <@&${tiers[4][1]}> · En yüksek rozete ulaşıldı.`;
      const [need, role] = tiers[next], prevNeed = next > 0 ? tiers[next - 1][0] : 0;
      const current = next > 0 ? `<@&${tiers[next - 1][1]}>` : "Henüz rozet yok";
      return `**Ses Rozeti** · ${current}\n\`${bar(publicMs - prevNeed, need - prevNeed)}\` <@&${role}> için \`${fmtDur(need - publicMs)}\` kaldı`;
    };

    /* ---------- Menü ---------- */
    const getEmoji = (key) => {
      const e = key ? guild.emojiGöster(key) : null;
      return e && e.id ? { id: e.id } : undefined;
    };
    const pages = [
      { label: "Genel Bakış", value: "genel", description: "Özet, analiz grafiği ve seviyeler", emoji: getEmoji(emojiler.home) },
      { label: "Ses İstatistikleri", value: "ses_istatistik", description: "Kategori ve kanal dağılımı", emoji: getEmoji(emojiler.ses) },
      { label: "Mesaj İstatistikleri", value: "mesaj_istatistik", description: "Kanal bazlı mesaj dağılımı", emoji: getEmoji(emojiler.mesaj) },
      { label: "Yayın İstatistikleri", value: "yayın", description: "Yayın süreleri ve son yayınlar", emoji: getEmoji(emojiler.pc) },
      { label: "Kamera İstatistikleri", value: "kamera_istatistik", description: "Kamera süreleri ve kanallar", emoji: getEmoji(emojiler.kamera) },
      { label: "Davet İstatistikleri", value: "davet_istatistik", description: "Davet ve ayrılma verileri", emoji: getEmoji(emojiler.reply) },
      { label: "Arkadaşlık İstatistikleri", value: "arkadaslik_istatistik", description: "En çok etkileşim kurulan üyeler", emoji: getEmoji(emojiler.Konfeti) },
    ];
    if (records.length) pages.push({ label: "Kayıt İstatistikleri", value: "kayit_istatistik", description: "Yapılan kayıtlar", emoji: getEmoji(emojiler.user) });
    if (staffData?.Yönetim) {
      pages.push(
        { label: "Görevleri Görüntüle", value: "panelaç", description: `${uye.user.username} üyesinin görevlerini görüntüle.` },
        { label: "Yükseltim Paneli", value: "buttonpanel", description: `${uye.user.username} üyesinin yetki kontrolünü sağlar.` }
      );
    } else if (Array.isArray(roller?.Yetkiler) && roller.Yetkiler.some(x => uye.roles.cache.has(x))) {
      pages.push({ label: "Yetkili İstatistikleri", value: "panelaç", description: `${uye.user.username} üyesinin yetkili verilerini görüntüle.` });
    }
    pages.push({ label: "Kapat", value: "buttoniptal", description: "Paneli kapatır", emoji: getEmoji(emojiler.wortex_Iptal) });

    const menuRow = (current, disabled = false) => new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("listStats")
        .setPlaceholder(disabled ? "Panelin süresi doldu" : "Görüntülemek istediğin bölümü seç")
        .setDisabled(disabled)
        .setOptions(pages.map(p => {
          const o = { label: p.label.slice(0, 100), value: p.value, default: p.value === current };
          if (p.description) o.description = p.description.slice(0, 100);
          if (p.emoji) o.emoji = p.emoji;
          return o;
        }))
    );

    /* ---------- Sayfalar ---------- */
    const header = (title, sub) => new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${title}\n${sub}`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(uye.displayAvatarURL({ extension: "png", size: 256 })));

    const base = (title, sub) => new ContainerBuilder()
      .addSectionComponents(header(title, sub))
      .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small));
    const text = (c, content) => c.addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
    const sep = (c) => c.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small));
    const name = uye.displayName;
    const joined = uye.joinedTimestamp ? ` · Katılım <t:${Math.floor(uye.joinedTimestamp / 1000)}:R>` : "";

    const builders = {
      genel: () => {
        const c = base(`${name} · İstatistikler`, `${uye} · ${uye.roles.highest}\n-# ${scope} verileri${joined}`);
        text(c, [
          `**Ses** \`${fmtDur(voice.window)}\` · **Mesaj** \`${fmtNum(msgs.window)}\``,
          `**Yayın** \`${fmtDur(stream.window)}\` · **Kamera** \`${fmtDur(camera.window)}\``,
          `-# Bugün: ${fmtDur(voice.day)} ses · ${fmtNum(msgs.day)} mesaj`,
        ].join("\n"));
        sep(c);
        text(c, `**Kategori Sıralaması**\n${ranking(categories, sumValues(categories), fmtDur)}`);
        sep(c);
        text(c, `**Ses Kanalları** · ${Object.keys(voice.channels).length} kanal\n${ranking(voice.channels, voice.window, fmtDur)}`);
        sep(c);
        text(c, `**Mesaj Kanalları** · ${Object.keys(msgs.channels).length} kanal\n${ranking(msgs.channels, msgs.window, msgFmt)}`);
        sep(c);
        text(c, levelBlock());
        const badge = badgeBlock();
        if (badge) { sep(c); text(c, badge); }
        return c;
      },
      ses_istatistik: () => {
        const c = base(`${name} · Ses`, `-# ${scope} verileri`);
        text(c, `**Dönemsel Ses**\n${periodBlock(voice, fmtDur)}`);
        sep(c);
        text(c, `**Kategori Sıralaması** · ${fmtDur(sumValues(categories))}\n${ranking(categories, sumValues(categories), fmtDur)}`);
        sep(c);
        text(c, `**Ses Kanalları** · ${Object.keys(voice.channels).length} kanal\n${ranking(voice.channels, voice.window, fmtDur)}`);
        return c;
      },
      mesaj_istatistik: () => {
        const c = base(`${name} · Mesaj`, `-# ${scope} verileri`);
        text(c, `**Dönemsel Mesaj**\n${periodBlock(msgs, msgFmt)}`);
        sep(c);
        text(c, `**Mesaj Kanalları** · ${fmtNum(msgs.window)} mesaj\n${ranking(msgs.channels, msgs.window, msgFmt)}`);
        return c;
      },
      yayın: () => {
        const c = base(`${name} · Yayın`, `-# ${scope} verileri`);
        text(c, `**Dönemsel Yayın**\n${periodBlock(stream, fmtDur)}\n-# Toplam ${fmtNum(stream.count)} yayın açılmış`);
        sep(c);
        text(c, `**Yayın Kanalları**\n${ranking(stream.channels, stream.window, fmtDur)}`);
        sep(c);
        const last = [...stream.valid].sort((a, b) => num(b.End) - num(a.End)).slice(0, 8)
          .map(s => `${chName(s.id)} · \`${fmtDur(s.End - s.Start)}\` · <t:${Math.floor(num(s.End) / 1000)}:R>`).join("\n");
        text(c, `**Son Yayınlar**\n${last || "-# Henüz yayın verisi bulunmuyor."}`);
        return c;
      },
      kamera_istatistik: () => {
        const c = base(`${name} · Kamera`, `-# ${scope} verileri`);
        text(c, `**Dönemsel Kamera**\n${periodBlock(camera, fmtDur)}\n-# Toplam ${fmtNum(camera.count)} kamera oturumu`);
        sep(c);
        text(c, `**Kamera Kanalları**\n${ranking(camera.channels, camera.window, fmtDur)}`);
        return c;
      },
      davet_istatistik: () => {
        const total = num(inviteData?.total), regular = num(inviteData?.regular), bonus = num(inviteData?.bonus);
        const leave = num(inviteData?.leave), fake = num(inviteData?.fake);
        const c = base(`${name} · Davet`, `-# Tüm zamanlar`);
        text(c, [
          `**Toplam Davet** \`${fmtNum(total + bonus)}\``,
          `Düzenli \`${fmtNum(regular)}\` · Bonus \`${fmtNum(bonus)}\``,
          `Ayrılan \`${fmtNum(leave)}\` · Sahte \`${fmtNum(fake)}\``,
          regular + leave + fake > 0 ? `-# Kalıcılık oranı %${Math.round((regular / (regular + leave + fake)) * 100)}` : null,
        ].filter(Boolean).join("\n"));
        return c;
      },
      kayit_istatistik: () => {
        const now = Date.now();
        const valid = records.filter(x => x && typeof x === "object");
        const male = valid.filter(x => x.Gender === "Erkek").length, female = valid.filter(x => x.Gender === "Kadın").length;
        const c = base(`${name} · Kayıt`, `-# Tüm zamanlar`);
        text(c, [
          `**Toplam Kayıt** \`${fmtNum(valid.length)}\` · Erkek \`${fmtNum(male)}\` · Kadın \`${fmtNum(female)}\``,
          `Günlük \`${valid.filter(x => num(x.Date) > now - DAY_MS).length}\` · Haftalık \`${valid.filter(x => num(x.Date) > now - 7 * DAY_MS).length}\` · Aylık \`${valid.filter(x => num(x.Date) > now - 30 * DAY_MS).length}\``,
        ].join("\n"));
        sep(c);
        const last = valid.filter(x => x.User).sort((a, b) => num(b.Date) - num(a.Date)).slice(0, 10).map((r, i) => {
          const isim = String(r.Name || "Bilinmiyor").replace(/[`*_~|>]/g, "");
          const tarih = num(r.Date) ? `<t:${Math.floor(num(r.Date) / 1000)}:R>` : "";
          return `\`${i + 1}.\` <@${r.User}> · ${isim} ${tarih}`;
        }).join("\n");
        text(c, truncate(`**Son Kayıtlar**\n${last || "-# Henüz kayıt bulunmuyor."}`, 1800));
        return c;
      },
      arkadaslik_istatistik: async () => {
        const c = base(`${name} · Arkadaşlık`, `-# Tüm zamanlar`);
        const friendData = await Friendship.findOne({ guildID: guild.id, userID: uye.id }).lean().catch(() => null);
        if (!friendData) { text(c, "-# Henüz etkileşim verisi bulunmuyor."); return c; }
        const rMap = friendData.replyStats || {}, vMap = friendData.voiceStats || {};
        const ids = new Set([...Object.keys(rMap), ...Object.keys(vMap)]);
        const score = (x) => x.messages + x.voiceMs / 120000;
        const sorted = [...ids].map(uid => ({ uid, messages: num(rMap[uid]), voiceMs: num(vMap[uid]) })).sort((a, b) => score(b) - score(a));
        const level = (s) => s >= 500 ? "En İyi Dost" : s >= 200 ? "Yakın Arkadaş" : s >= 50 ? "Arkadaş" : s >= 10 ? "Tanıdık" : "Yeni";
        text(c, `**Toplam Etkileşim** \`${fmtNum(ids.size)} kişi\`\nMesaj \`${fmtNum(sumValues(rMap))}\` · Ses \`${fmtDur(sumValues(vMap))}\``);
        sep(c);
        const top = sorted.slice(0, 10).map((x, i) => {
          const parts = [];
          if (x.messages > 0) parts.push(`${fmtNum(x.messages)} mesaj`);
          if (x.voiceMs > 0) parts.push(fmtDur(x.voiceMs));
          return `\`${i + 1}.\` <@${x.uid}> · **${level(score(x))}**\n-# ${parts.join(" · ") || "Veri yok"}`;
        }).join("\n");
        text(c, truncate(`**En Yakın Arkadaşlar**\n${top || "-# Veri bulunmuyor."}`, 2500));
        return c;
      },
    };

    const render = async (page, disabled = false) => {
      const c = await builders[page]();
      c.addActionRowComponents(menuRow(page, disabled));
      // Analiz grafiği Genel Bakış sayfasında menünün altında yer alır
      if (page === "genel" && gif) {
        c.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL("attachment://analiz.gif").setDescription(`${name} son ${CHART_DAYS} gün etkinlik analizi`)
        ));
        text(c, `-# Son ${CHART_DAYS} günün ses ve mesaj grafiği, yüzdeler bir önceki haftaya göre değişimdir.`);
      }
      return c;
    };

    /* ---------- Gönderim ---------- */
    let msg;
    try {
      msg = await message.reply({
        components: [await render("genel")],
        files: gif ? [new AttachmentBuilder(gif, { name: "analiz.gif" })] : [],
        flags: V2, allowedMentions: NO_MENTIONS
      });
    } catch (err) {
      console.error("[STAT] Panel gönderilemedi:", err?.message || err);
      return message.reply({ content: "İstatistik paneli oluşturulurken bir hata oluştu, lütfen tekrar dene.", allowedMentions: NO_MENTIONS }).catch(() => { });
    }
    message.react(guild.emojiGöster(emojiler.Onay)).catch(() => { });

    let current = "genel", closed = false;
    const collector = msg.createMessageComponentCollector({ time: SESSION_MS });
    collector.on('collect', async (i) => {
      try {
        if (i.user.id !== message.author.id) {
          return i.reply({ content: "Bu paneli yalnızca komutu kullanan kişi yönetebilir.", flags: MessageFlags.Ephemeral });
        }
        const value = i.values?.[0];
        if (value === "buttoniptal" || value === "panelaç" || value === "buttonpanel") {
          closed = true;
          collector.stop("closed");
          await i.deferUpdate().catch(() => { });
          await msg.delete().catch(() => { });
          if (value === "buttoniptal") return;
          const kom = client.commands.find(x => x.Isim === (value === "panelaç" ? "görevlerim" : "yetkiyönetim"));
          if (kom) await kom.onRequest(client, message, args);
          return;
        }
        if (!builders[value]) return i.deferUpdate();
        current = value;
        // Analiz grafiği mesajda ek olarak kalır, yalnızca Genel Bakış sayfasında gösterilir
        await i.update({ components: [await render(value)], allowedMentions: NO_MENTIONS });
        collector.resetTimer();
      } catch (err) {
        if (![10008, 10062, 40060].includes(err?.code)) console.error("[STAT] Menü hatası:", err?.message || err);
      }
    });
    collector.on('end', async () => {
      if (closed) return;
      try {
        await msg.edit({ components: [await render(current, true)], allowedMentions: NO_MENTIONS });
      } catch { }
    });
  }
};

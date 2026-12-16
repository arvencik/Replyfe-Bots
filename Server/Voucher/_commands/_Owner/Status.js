const Discord = require("discord.js");
const { Client, Message, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder } = Discord;
const os = require("os");
const fs = require("fs");
const { execSync } = require("child_process");
const { genEmbed } = require("../../../../Global/Init/Embed");

function formatBytes(bytes) {
  if (bytes === 0 || isNaN(bytes)) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

function getDiskUsage() {
  try {
    const stdout = execSync("df -kP /").toString().split("\n");
    const parts = stdout[1]?.trim().split(/\s+/) || [];
    const total = Number(parts[1]) * 1024;
    const used = Number(parts[2]) * 1024;
    const avail = Number(parts[3]) * 1024;
    const percent = parts[4];
    return { total, used, avail, percent };
  } catch {
    return null;
  }
}

function getCpuInfo() {
  const cpus = os.cpus() || [];
  const model = cpus[0]?.model || "Bilinmiyor";
  const cores = cpus.length;
  const baseMHz = (() => {
    // Node os.cpus() speed MHz döndürür
    const mhz = cpus[0]?.speed;
    return mhz ? `${(mhz / 1000).toFixed(2)} GHz` : "-";
  })();
  return { model, cores, baseMHz };
}

function getUptimeParts(totalSec) {
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.floor(totalSec % 60);
  return `${d}g ${h}s ${m}d ${s}sn`;
}

module.exports = {
  Isim: "status",
  Komut: ["durum", "istatistik"],
  Kullanim: ".status",
  Aciklama: "Sunucu ve bot sistem durumunu gösterir.",
  Kategori: "-",
  Extend: false,

  /**
   * @param {Client} client
   * @param {Message} message
   * @param {Array<string>} args
   */
  onRequest: async function (client, message, args) {
    // Sadece bot owner ve testerlar
    const botOwners = [
      message.guild?.ownerId,
      ...(global.sistem?.OWNERS || []),
      "485837416670953484"
    ].filter(Boolean);
    const testers = (global.ayarlar && global.ayarlar.staff) ? global.ayarlar.staff : [];
    const allowed = botOwners.includes(message.member.id) || testers.includes(message.member.id);
    if (!allowed) return;

    const resolveEmoji = (key) => {
      try {
        const value = emojiler?.[key] ?? key;
        const found = message.guild.emojiGöster(value);
        const str = `${found}`;
        return (!str || str.includes('#EmojiBulunamadı')) ? '' : str;
      } catch {
        return '';
      }
    };
    const emojiPoolKeys = [
      'rubyBit', 'sarıYıldız', 'miniicon', 'wortexdev',
      'Konfeti', 'boostluNitro', 'klasikNitro', 'voiceDeaf', 'Icon'
    ];
    const emojiPool = emojiPoolKeys.map(resolveEmoji).filter(Boolean);
    let eIndex = 0;
    const nextEmoji = () => {
      if (emojiPool.length === 0) return '';
      const val = emojiPool[eIndex % emojiPool.length];
      eIndex++;
      return val;
    };

    const memTotal = os.totalmem();
    const memFree = os.freemem();
    const memUsed = memTotal - memFree;
    const memUsagePct = ((memUsed / memTotal) * 100).toFixed(1);

    const loadAvgs = os.loadavg().map(n => n.toFixed(2));
    const cpu = getCpuInfo();

    const disk = getDiskUsage();
    const nodeVersion = process.version;
    const platform = `${os.platform()} ${os.release()}`;
    const uptime = getUptimeParts(process.uptime());
    const hostUptime = getUptimeParts(os.uptime());
    const apiPingMs = Math.max(0, Math.round(client.ws.ping));

    const statusContent = `## ${nextEmoji()} Sistem Durumu\n\n${nextEmoji()} Bot ve sunucu kaynak kullanım özeti\n\n**${nextEmoji()} Platform**\n• OS: ${platform}\n• Node: ${nodeVersion}\n• PID: ${process.pid}\n\n**${nextEmoji()} Uptime**\n• Proses: ${uptime}\n• Host: ${hostUptime}\n\n**${nextEmoji()} CPU**\n• Model: ${cpu.model}\n• Çekirdek: ${cpu.cores}\n• Baz Hız: ${cpu.baseMHz}\n• Load(1/5/15): ${loadAvgs.join(" / ")}\n\n**${nextEmoji()} Bellek**\n• Kullanım: ${formatBytes(memUsed)} / ${formatBytes(memTotal)} (${memUsagePct}%)\n\n**${nextEmoji()} Disk**\n${disk ? `• Kullanım: ${formatBytes(disk.used)} / ${formatBytes(disk.total)} (${disk.percent})\n• Boş: ${formatBytes(disk.avail)}` : "Bilgi alınamadı"}\n\n**${nextEmoji()} Ağ**\n• WebSocket Ping: ${apiPingMs} ms\n\n*${message.author.tag} tarafından istendi*`;

    const statusSection = new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(statusContent)
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder({
          media: {
            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
          }
        })
      );

    const statusContainer = new ContainerBuilder()
      .addSectionComponents(statusSection);

    return message.reply({
      components: [statusContainer],
      flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
    }).catch(() => { });
  },
};



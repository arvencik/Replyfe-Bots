const Discord = require("discord.js");
const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder } = Discord;
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
  Isim: "ping",
  Komut: ["latency"],
  Kullanim: ".ping",
  Aciklama: "Botun gecikme değerlerini gösterir.",
  Kategori: "-",
  Extend: true,

  /**
   * @param {Client} client
   */
  onLoad: function (client) {
    client.on('interactionCreate', async (interaction) => {
      if (!interaction.isButton()) return;
      if (interaction.customId !== 'ping_speedtest') return;

      await interaction.deferUpdate();

      // Speedtest yap
      const testResult = await performFullSpeedTest(interaction);

      const E = getEmojis(interaction.guild);

      const speedtestContent = `## ${E.title} Speedtest Sonuçları\n\n${E.duration} Detaylı hız testi tamamlandı!\n\n**${E.ws} WebSocket Ping**\n\`${testResult.wsPing} ms\`\n\n**${E.rest} REST Gecikmesi**\n\`${testResult.restPing} ms\`\n\n**${E.speed} Download Speed (Cloudflare #1)**\n\`${testResult.cloudflare.speed}\`\nVeri: \`${testResult.cloudflare.size}\`\nSüre: \`${testResult.cloudflare.time} ms\`\n\n**${E.speed} Download Speed (Cloudflare #2)**\n\`${testResult.fast.speed}\`\nVeri: \`${testResult.fast.size}\`\nSüre: \`${testResult.fast.time} ms\`\n\n**${E.duration} Toplam Test Süresi**\n\`${testResult.totalTime} ms\`\n\n**${appEmoji("Chart") || "📊"} Ortalama Hız**\n\`${testResult.avgSpeed}\`\n\n*${interaction.user.tag} tarafından istendi*`;

      const speedtestSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(speedtestContent)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: interaction.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
            }
          })
        );

      const speedtestContainer = new ContainerBuilder()
        .addSectionComponents(speedtestSection);

      await interaction.message.edit({
        components: [speedtestContainer],
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    });
  },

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

    const E = getEmojis(message.guild);
    const wsPingMs = Math.max(0, Math.round(client.ws.ping));

    // Hızlı REST ping ölçümü
    let restLatencyMs = null;
    try {
      const sendStart = Date.now();
      const measuringMsg = await message.channel.send({ content: `${E.duration} Ölçülüyor...`, allowedMentions: { parse: [] } });
      const sendLatency = Math.max(0, Date.now() - sendStart);

      const editStart = Date.now();
      await measuringMsg.edit({ content: `${E.duration} Hesaplanıyor...`, allowedMentions: { parse: [] } });
      const editLatency = Math.max(0, Date.now() - editStart);

      restLatencyMs = Math.min(sendLatency, editLatency);

      // Speedtest butonu
      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('ping_speedtest')
            .setLabel('🚀 Speedtest Yap')
            .setStyle(ButtonStyle.Primary)
        );

      const pingContent = `## ${E.title} Ping Bilgisi\n\n${E.duration} Temel gecikme değerleri:\n\nDetaylı hız testi için aşağıdaki butona basın.\n\n**${E.ws} WebSocket Ping**\n\`${wsPingMs} ms\`\n\n**${E.rest} REST Gecikmesi**\n\`${restLatencyMs} ms\`\n\n*${message.author.tag} tarafından istendi*`;

      const pingSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(pingContent)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
            }
          })
        );

      const pingContainer = new ContainerBuilder()
        .addSectionComponents(pingSection)
        .addActionRowComponents(row);

      return measuringMsg.edit({
        content: null,
        components: [pingContainer],
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      }).catch(() => { });
    } catch (error) {
      console.error('Ping komutu hatası:', error);
      const errorPingContent = `## ${E.title} Ping Bilgisi\n\n${E.duration} Anlık gecikme değerleri:\n\n**${E.ws} WebSocket Ping**\n\`${wsPingMs} ms\`\n\n*${message.author.tag} tarafından istendi*`;

      const errorPingSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(errorPingContent)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
            }
          })
        );

      const errorPingContainer = new ContainerBuilder()
        .addSectionComponents(errorPingSection);

      return message.reply({
        components: [errorPingContainer],
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      }).catch(() => { });
    }
  },
};

// Helper Functions
function getEmojis(guild) {
  const resolveEmoji = (key) => {
    try {
      const value = emojiler?.[key] ?? key;
      const found = guild.emojiGöster(value);
      const str = `${found}`;
      return (!str || str.includes('#EmojiBulunamadı')) ? '' : str;
    } catch {
      return '';
    }
  };

  return {
    title: resolveEmoji('Icon') || resolveEmoji('rubyBit') || resolveEmoji('miniicon'),
    ws: resolveEmoji('wortexdev') || resolveEmoji('miniicon'),
    rest: resolveEmoji('miniicon') || resolveEmoji('rubyBit'),
    speed: resolveEmoji('boostluNitro') || resolveEmoji('klasikNitro') || resolveEmoji('Konfeti'),
    duration: resolveEmoji('sarıYıldız') || resolveEmoji('miniicon'),
  };
}

// Speedtest fonksiyonu - Birden fazla kaynak kullanarak daha doğru sonuç
async function performFullSpeedTest(interaction) {
  const startTime = Date.now();
  const wsPing = Math.max(0, Math.round(interaction.client.ws.ping));

  // REST ping hesapla
  const restStart = Date.now();
  await interaction.message.edit({ content: 'Speedtest yapılıyor...', allowedMentions: { parse: [] } }).catch(() => { });
  const restPing = Math.max(0, Date.now() - restStart);

  // Farklı speedtest kaynakları - Güvenilir CDN'ler
  const sources = [
    { name: 'Cloudflare', url: 'https://speed.cloudflare.com/__down?bytes=104857600', maxBytes: 100 * 1024 * 1024 }, // 100MB
    { name: 'Google', url: 'https://www.google.com/images/branding/googlelogo/2x/googlelogo_color_272x92dp.png', maxBytes: 10 * 1024 * 1024 }, // Küçük test
  ];

  const cloudflareResult = await performSpeedTest(sources[0].url, sources[0].maxBytes, 30000);

  // Google için daha büyük bir dosya - Birden fazla istek atarak
  const googleTests = [];
  for (let i = 0; i < 3; i++) {
    const result = await performSpeedTest('https://speed.cloudflare.com/__down?bytes=52428800', 50 * 1024 * 1024, 15000); // 50MB
    if (result.mbps) googleTests.push(result);
  }

  // En iyi Google sonucunu al
  const googleResult = googleTests.length > 0
    ? googleTests.reduce((best, curr) => curr.mbps > best.mbps ? curr : best)
    : { mbps: null, bytes: 0, ms: 0 };

  // Ortalama hız hesapla
  const speeds = [];
  if (cloudflareResult.mbps) speeds.push(cloudflareResult.mbps);
  if (googleResult.mbps) speeds.push(googleResult.mbps);
  const avgMbps = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : null;

  const totalTime = Date.now() - startTime;

  return {
    wsPing: `${wsPing}`,
    restPing: `${restPing}`,
    cloudflare: {
      speed: cloudflareResult.mbps ? `${cloudflareResult.mbps.toFixed(2)} Mbps` : 'N/A',
      size: `${(cloudflareResult.bytes / (1024 * 1024)).toFixed(2)} MB`,
      time: cloudflareResult.ms
    },
    fast: {
      speed: googleResult.mbps ? `${googleResult.mbps.toFixed(2)} Mbps` : 'N/A',
      size: `${(googleResult.bytes / (1024 * 1024)).toFixed(2)} MB`,
      time: googleResult.ms
    },
    avgSpeed: avgMbps ? `${avgMbps.toFixed(2)} Mbps` : 'N/A',
    totalTime
  };
}

async function performSpeedTest(url, maxBytes = 1024 * 1024 * 100, timeoutMs = 30000) {
  const https = require('https');
  return await new Promise((resolve) => {
    let bytes = 0;
    const start = Date.now();
    let finished = false;

    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      resolve({ mbps: null, bytes, ms: Date.now() - start });
    }, timeoutMs);

    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': '*/*'
      }
    }, (res) => {
      res.on('data', (chunk) => {
        bytes += chunk.length;
        if (bytes >= maxBytes && !finished) {
          finished = true;
          clearTimeout(timer);
          req.destroy();
          const ms = Date.now() - start;
          const mbps = ms > 0 ? ((bytes * 8) / (ms / 1000)) / 1e6 : null;
          resolve({ mbps, bytes, ms });
        }
      });

      res.on('end', () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        const ms = Date.now() - start;
        const mbps = ms > 0 ? ((bytes * 8) / (ms / 1000)) / 1e6 : null;
        resolve({ mbps, bytes, ms });
      });
    });

    req.on('error', () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({ mbps: null, bytes, ms: 0 });
    });
  });
}



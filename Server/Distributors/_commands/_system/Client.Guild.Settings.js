const {
  ActionRowBuilder,
  ButtonBuilder,
  StringSelectMenuBuilder,
  ButtonStyle,
  MessageFlags,
  ContainerBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ChannelType,
  ComponentType,
} = require('discord.js');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const dcmodal = require('discord-modals');
const {
  Modal,
  TextInputComponent,
  showModal
} = dcmodal;let değişkenler = require('../../../../Global/Settings/_settings');
const SetupPanel = require('../../../../Global/Init/SetupPanel');
// Süresiz çalışan ana menülerin mesaj kimlikleri (bot yeniden başlayınca boşalır)
const canlıMenüler = new Set();

let özellikler = değişkenler.değişkenler || []

const { Client, Message } = require("discord.js");
const { genEmbed } = require('../../../../Global/Init/Embed');
const { type } = require('os');
module.exports = {
  Isim: "setup",
  Komut: ["server", "install", "settings", "sunucu-yönet", "bot-yönet", "sunucuyönet", "kurulum", "lisans"],
  Kullanim: "",
  Aciklama: "",
  Kategori: "-",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    client.on('interactionCreate', async (interaction) => {
      if (!interaction.customId) return;
      if (interaction.customId.startsWith(`${SetupPanel.PREFIX}|`)) return SetupPanel.etkileşim(interaction);

      // Bot yeniden başladıktan sonra eski ana menüye tıklanırsa: ayar listesi yine açılır, diğerleri için yönlendirilir
      if (interaction.customId === 'ayarciklar' && interaction.isStringSelectMenu() && !canlıMenüler.has(interaction.message.id)) {
        if (!SetupPanel.yetkiliMi(interaction.member)) return interaction.reply({ content: cevaplar.noyt, flags: MessageFlags.Ephemeral }).catch(() => { });
        if (interaction.values[0] === 'ayarlistesi') {
          return interaction.reply({ ...await SetupPanel.panelOluştur(interaction.guild), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral }).catch(err => console.error('[SETUP] Panel açılamadı:', err));
        }
        return interaction.reply({ content: `Bu menü bot yeniden başlatılmadan önce açılmış. **${sistem.botSettings.Prefixs[0]}setup** yazarak yeniden açabilirsin.`, flags: MessageFlags.Ephemeral }).catch(() => { });
      }
    });

    client.on('modalSubmit', async (modal) => {
      if (modal.customId == "senkYükleme") {
        let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
        if (!guild) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
        }
        let uye = guild.members.cache.get(modal.user.id)
        if (!uye) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
        }
        let senkronkodu = modal.getTextInputValue('nameee')
        if (!senkronkodu) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
        }
        let backupSettings = require('../../../../Global/Databases/Schemas/Guild.Settings.Backup');
        let getir = await backupSettings.find()
        let kodbul = await backupSettings.findOne({ Code: senkronkodu })
        if (!getir) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `Hiç senkronize yapılmadığından işlem iptal edildi. ${cevaplar.prefix}`, flags: MessageFlags.Ephemeral })
        }
        if (!kodbul) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `Belirtilen \`${senkronkodu}\` sistemde bulunamadı.`, flags: MessageFlags.Ephemeral })
        }
        await GUILD_SETTINGS.updateOne({ _id: "1" }, {
          $set: {
            guildID: guild.id,
            Ayarlar: kodbul.Ayarlar,
            talentPerms: kodbul.talentPerms,
            Caches: kodbul.Caches
          }
        }, { upsert: true })

        await modal.deferReply({ flags: MessageFlags.Ephemeral })
        return await modal.followUp({ content: `${guild.emojiGöster(emojiler.Onay)} Başarıyla **${guild.name} => ${kodbul.Ayarlar.serverName}** sunucu ayarı yüklendi.`, flags: MessageFlags.Ephemeral })
      }
    })
  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    const isOwner = Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(message.member.id);
    if (!isOwner && !(ayarlar && ayarlar.staff && ayarlar.staff.includes(message.member.id)) && message.guild.ownerId != message.member.id) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    // Eski argümanlı kullanım kaldırıldı: artık tamamen menü/panel üzerinden yönetiliyor.
    let _yedekdosyası = message.attachments.first()?.url
    if (_yedekdosyası) {
      const fetch = globalThis.fetch || require("undici").fetch;
      let yükleme = await message.reply({ content: `Komut işlenirken bir dosya eklendiği için dosya yedek dosyası olarak kontrol edilmektedir. Lütfen bekleyin!` })
      let _yüklenecekveriler;
      try {
        const response = await fetch(_yedekdosyası);
        if (!response.ok) return yükleme.edit({ content: `Bu dosya okunamadığından dolayı işlem iptal edildi.` }), setTimeout(() => {
          yükleme.delete().catch(err => { })
        }, 5000);
        let text = await response.text()
        if (text) {
          _yüklenecekveriler = JSON.parse(text)
          if (_yüklenecekveriler) {
            const yedekContent = `Başarıyla ${_yüklenecekveriler.Date} tarihinde alınan ${_yüklenecekveriler.Ayarlar.serverName} sunucu ismine ait yedek kuruldu. ${message.guild.emojiGöster(emojiler.Onay)}`;
            const yedekSection = new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## Yedek Kurulumu\n\n${yedekContent}`)
              )
              .setThumbnailAccessory(
                new ThumbnailBuilder({
                  media: {
                    url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                  }
                })
              );
            const yedekComponents = [
              new ContainerBuilder()
                .addSectionComponents(yedekSection)
            ];
            yükleme.edit({ content: null, components: yedekComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 })
            _yüklenecekveriler.Date = Date.now()
            await GUILD_SETTINGS.updateOne({ _id: "1" }, { $set: _yüklenecekveriler }, { upsert: true })
          }
        } else {

          yükleme.edit({ content: `Bu bir yedekleme dosyası olmadığı için işlem iptal edildi.` })
          setTimeout(() => {
            yükleme.delete().catch(err => { })
          }, 5000);
          return
        }
      } catch (err) {

      }
      return;
    }
    const buttonSatir = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("ayarciklar")
        .setPlaceholder("Aşağıdan bir işlem kategorisi seçiniz...")
        .setOptions(

          { label: "Değiştirilebilir Ayarlar", emoji: "ayarlar", description: "Düzenlenmesi münkün olan ayarların listesi bulunmaktadır.", value: "ayarlistesi" },
          { label: "Güvenlik Sistemi", emoji: "Shield", description: "Sunucu üzerinde ki güvenliğin kontrolünü sağlayan ayarlar bulunmaktadır.", value: "ayarlar2" },
          { label: "Bot Düzenleme", emoji: "Pencil", description: "Belirtilen botun profil resmi, isim ve hakkındasını düzenlenebilir.", value: "botsettings" },
          { label: "Yedekleme", emoji: "Dot", description: "Anlık sunucunun verilerini ve içeriklerini yedeklemektedir.", value: "ayarlar1" },
          { label: "Özel Komut Sistemi", emoji: "White", description: "Bot üzerinden komut oluşturarak, rol alıp/vermenize yarayan sistemdir.", value: "özelkomut" },
          { label: "Ekip Sistemi", emoji: "Tag", description: "Sunucu üzerinde istediğiniz kadar ekip oluşturabilir/silebilirsiniz.", value: "ekipcik" },
          { label: "Yasaklı Tag Sistemi", emoji: "Tag", description: "Sunucu üyelerinin isminde, istemediğiniz bir sembolü yasaklayabilir/kaldırabilirsiniz.", value: "yasaklıtag" },
          { label: "Rol & Seçenek Kurulumu", emoji: "Details", description: "Sunucu üzerinde olan menü ve düğme sistemini kurulumunu sağlar.", value: "seçenekkur" },
          { label: "Log Kurulumu", emoji: "Shield", description: "Sunucu da gerekli olan tüm işlem kayıtlarının kurulumu ve düzenlemesini sağlar.", value: "logkur" },
          { label: "Emoji Kurulumu", emoji: "kalp", description: "Botların ihtiyacı olan, emoji kurulumunu sağlar.", value: "emojikur" },
          { label: "Süre & Ödeme İşlemleri", emoji: "para", description: "Ödeme zamanı ve süre işlemlerini görüntüler.", value: "sure" },
          { label: "İstatistikleri Sıfırla", emoji: "takvim", description: "Sunucunun tüm genel ve haftalık istatistiklerini temizler.", value: "stattemizle" },
          { label: "Tüm Ayarları Sıfırla", emoji: "Block", description: "Sunucunun tüm veritabanını ve yedeklerini kalıcı olarak temizler.", value: "ayarlar3" },
          { label: "Bot Yönetimi", emoji: "restore", description: "Botları başlatma, durdurma ve yeniden başlatma işlemlerini yönetin.", value: "restleaq" },
          { label: "Yedek Listesi", emoji: "ayarlar", description: "Sunucu ayarlarının yedeklerini listelemektedir.", value: "ayarlar31" },
          { label: "Yedek Kur", emoji: "wortexx", description: "Sunucu ayarlarının yedeklerini yüklemektedir.", value: "ayarlar62" },
        )
    )
    const ödeme = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("qıeuıqwjel12312qkw")
        .setLabel("Lisans & Üyelik İşlemleri")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("UnLock"),
      new ButtonBuilder()
        .setCustomId("qıeuıqwj123elqkw")
        .setLabel("Paket İşlemleri")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("sandik"),
      new ButtonBuilder()
        .setCustomId("qıeuıqw24234jelqkw")
        .setLabel("İade İşlemleri")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("para"),
      new ButtonBuilder()
        .setCustomId("23432rwerwerw")
        .setDisabled(true)
        .setLabel("Ödeme Tamamlanmış (2.750₺)")
        .setStyle(ButtonStyle.Success)
        .setEmoji("support")
    )
    let bilgilendirme = [
      `Sunucu için gereken tüm ayarları listelemek mi istiyorsun? "Değiştirilebilir Ayarlar" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Sunucunun tüm rol, kanal, ayarlar ve emojilerinin yedeklemesini almak mı istiyorsun? "Yedekleme" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Sunucuna ekip geldi ve ayrı göstermek mi istiyorsun? "Ekip Sistemi" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Sunucunun ve botunuzun log kanalları yok mu? "Log Kurulumu" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Botunun tüm emojileriniz eksik mi? "Emoji Kurulumu" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Botunun süresi mi bitti? "Süre & Ödeme İşlemleri" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `İstatistikleri temizlemek mi istiyorsun? "İstatistikleri Sıfırla" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Botlarını yeniden başlatmak mı istiyorsun? "Yeniden Başlat" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Herşeyi sıfırlamak mı istiyorsun (Sil Baştan)? "Tüm Ayarları Sıfırla" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Sunucun için rol verip/alan bir komut mu eklemek istiyorsun? "Özel Komut Sistemi" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Sunucunun güvenliği için gereken tüm sistemi görmek mi istiyorsun? "Güvenlik Sistemi" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Bot resimlerini, isimlerini ve hakkındasını düzenlemek mi istiyorsun? "Bot Düzenleme" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Rol seçim menüsü veya düğme sistemi kurmak mı istiyorsun? "Rol & Seçenek Kurulumu" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Botlarını kontrol etmek, durdurmak veya başlatmak mı istiyorsun? "Bot Yönetimi" kategorisine göz atabilirsin. ${message.guild.emojiGöster(emojiler.wortexdev)}`,
      `Herşeyi dilediğiniz gibi düzenleyebileceksiniz, artık sizin elinizde tüm ayarlarınız. ${message.guild.emojiGöster(emojiler.wortexdev)}`
    ]
    let Database = await GUILD_SETTINGS.findOne({ guildID: message.guild.id })
    const data = Database.Ayarlar
    // Artık tamamen menü tabanlı kullanım: .setup <değişken> akışı kapalı.
    let secim = null;
    const embed = new genEmbed()
    if (!secim || typeof secim !== 'string' || !özellikler.some(ozellik => ozellik && ozellik.name && typeof ozellik.name === 'string' && ozellik.name.toLowerCase() == secim.toLowerCase())) {
      const setupContent = `${message.guild.emojiGöster(emojiler.SagArrow)} **${message.guild.name}**   ~~Sunucu Yönetim Paneline hoş geldiniz! Botunuzu, sunucunuzu ve ayarlarınızı buradan yönetebilir, lisans ve üyelik işlemlerinizi gerçekleştirebilirsiniz.~~

${message.guild.emojiGöster(emojiler.SagArrow)}  **Bilgilendirme**
> ${bilgilendirme[Math.floor(Math.random() * bilgilendirme.length)]}`;

      const setupSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${message.member.user.tag} - Sunucu Yönetim Paneli\n\n${setupContent}`)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
            }
          })
        );

      const setupComponents = [
        new ContainerBuilder()
          .addSectionComponents(setupSection)
          .addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
          )
          .addActionRowComponents(buttonSatir)
      ];

      return message.channel.send({ components: setupComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(async (x) => {
        const filter = i => i.user.id === message.member.id && i.customId == "ayarciklar";

        const collector = await x.createMessageComponentCollector({ filter });
        canlıMenüler.add(x.id);
        collector.on('end', () => canlıMenüler.delete(x.id));

        collector.on('collect', async i => {
          if (i.values[0] === 'emojikur') {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}emojikur** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "emojikur")
            kom.onRequest(client, message, args)
          }
          if (i.values[0] === 'ekipcik') {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}ekip** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "ekip")
            kom.onRequest(client, message, args)
          }
          if (i.values[0] === 'yasaklıtag') {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}yasak-tag** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "yasak-tag")
            kom.onRequest(client, message, args)
          }
          if (i.values[0] === 'stattemizle') {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}stattemizle** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "stattemizle")
            kom.onRequest(client, message, args)
          }
          if (i.values[0] === 'logkur') {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}logkur** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "logkur")
            kom.onRequest(client, message, args)
          }
          if (i.values[0] == "seçenekkur") {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}seçenek** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "seçenek")
            kom.onRequest(client, message, args)
          }
          if (i.values[0] == "özelkomut") {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}tp** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "tp")
            kom.onRequest(client, message, args)
          }
          if (i.values[0] == "restleaq") {
            const children = require("child_process");
            const os = require("os");
            x.delete().catch(err => { });
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined);

            const botListesi = [
              { label: "Mainframe", value: "0", description: "Voucher / Ana bot" },
              { label: "Controller", value: "1", description: "Controller botu" },
              { label: "Security_I", value: "2", description: "Guard I botu" },
              { label: "Security_II", value: "3", description: "Guard II botu" },
              { label: "Distributors", value: "4", description: "Distributors botu" },
              { label: "UrlSniper", value: "5", description: "UrlSniper botu" },
              { label: "Stats", value: "6", description: "İstatistik botu" },
              { label: "RoleSync", value: "7", description: "RoleSync botu" },
              { label: "Logger", value: "8", description: "Logger botu" },
            ];

            const formatBytes = (b) => b >= 1073741824 ? (b / 1073741824).toFixed(1) + " GB" : b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : (b / 1024).toFixed(1) + " KB";
            const formatUptime = (s) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return `${d}g ${h}s ${m}d`; };

            const getSistemBilgi = () => [
              `${message.guild.emojiGöster(emojiler.Info) || "ℹ"} **Sistem Durumu**`,
              `\` • \` **CPU:** \`${os.cpus()[0]?.model || "Bilinmiyor"}\``,
              `\` • \` **RAM:** \`${formatBytes(os.totalmem() - os.freemem())} / ${formatBytes(os.totalmem())}\``,
              `\` • \` **Sistem Uptime:** \`${formatUptime(os.uptime())}\``,
              `\` • \` **Bot Ping:** \`${client.ws.ping}ms\``,
              `\` • \` **Platform:** \`${os.type()} ${os.arch()}\``,
              `\` • \` **Hostname:** \`${os.hostname()}\``,
            ].join("\n");

            const buildPowerPanel = (seciliBotIsim) => {
              const sistemBilgi = getSistemBilgi();
              const botSecimMenu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                  .setCustomId("power_bot_sec")
                  .setPlaceholder(seciliBotIsim ? `Seçili: ${seciliBotIsim}` : "Bireysel bot seçin...")
                  .addOptions(botListesi)
              );
              const topluButonlar = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("power_all_restart").setLabel("Tümünü Yeniden Başlat").setStyle(ButtonStyle.Success).setEmoji(message.guild.emojiGöster(emojiler.Onay)?.id ? { id: message.guild.emojiGöster(emojiler.Onay).id } : { name: "✅" }),
                new ButtonBuilder().setCustomId("power_all_stop").setLabel("Tümünü Durdur").setStyle(ButtonStyle.Danger).setEmoji(message.guild.emojiGöster(emojiler.Iptal)?.id ? { id: message.guild.emojiGöster(emojiler.Iptal).id } : { name: "❌" }),
                new ButtonBuilder().setCustomId("power_all_start").setLabel("Tümünü Başlat").setStyle(ButtonStyle.Primary).setEmoji({ name: "▶" }),
              );
              const bireyselButonlar = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("power_one_restart").setLabel("Seçili: Yeniden Başlat").setStyle(ButtonStyle.Success).setDisabled(!seciliBotIsim),
                new ButtonBuilder().setCustomId("power_one_stop").setLabel("Seçili: Durdur").setStyle(ButtonStyle.Danger).setDisabled(!seciliBotIsim),
                new ButtonBuilder().setCustomId("power_one_start").setLabel("Seçili: Başlat").setStyle(ButtonStyle.Primary).setDisabled(!seciliBotIsim),
                new ButtonBuilder().setCustomId("power_kapat").setLabel("Kapat").setStyle(ButtonStyle.Secondary),
              );
              const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.miniicon) || "⚙"} Bot Yönetimi\n\n${sistemBilgi}${seciliBotIsim ? `\n\n${message.guild.emojiGöster(emojiler.SagArrow) || "→"} **Seçili Bot:** \`${seciliBotIsim}\`` : ""}`))
                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 }) } }));
              return {
                components: [new ContainerBuilder().addSectionComponents(section).addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)).addActionRowComponents(botSecimMenu).addActionRowComponents(topluButonlar).addActionRowComponents(bireyselButonlar)],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
              };
            };

            let seciliBotPmId = null;
            let seciliBotIsim = null;

            const powerReply = await i.reply(buildPowerPanel(null));
            const powerRef = await i.fetchReply().catch(() => null);
            if (!powerRef) return;

            const powerFilter = (it) => it.user.id === message.author.id && it.message.id === powerRef.id;
            const powerCollector = powerRef.createMessageComponentCollector({ filter: powerFilter, time: 5 * 60 * 1000 });

            powerCollector.on("collect", async (it) => {
              try {
                if (it.isStringSelectMenu() && it.customId === "power_bot_sec") {
                  seciliBotPmId = it.values[0];
                  seciliBotIsim = botListesi.find(b => b.value === seciliBotPmId)?.label || seciliBotPmId;
                  return it.update(buildPowerPanel(seciliBotIsim)).catch(() => { });
                }
                if (it.isButton() && it.customId === "power_kapat") {
                  await it.deferUpdate().catch(() => { });
                  powerCollector.stop();
                  return powerRef.delete().catch(() => { });
                }
                if (it.isButton()) {
                  let cmd;
                  if (it.customId === "power_all_restart") cmd = `pm2 restart all`;
                  else if (it.customId === "power_all_stop") cmd = `pm2 stop all`;
                  else if (it.customId === "power_all_start") cmd = `pm2 start all`;
                  else if (it.customId === "power_one_restart" && seciliBotPmId) cmd = `pm2 restart ${seciliBotPmId}`;
                  else if (it.customId === "power_one_stop" && seciliBotPmId) cmd = `pm2 stop ${seciliBotPmId}`;
                  else if (it.customId === "power_one_start" && seciliBotPmId) cmd = `pm2 start ${seciliBotPmId}`;
                  if (!cmd) return it.deferUpdate().catch(() => { });
                  await it.deferUpdate().catch(() => { });
                  children.exec(cmd, () => {
                    it.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay) || "✅"} İşlem tamamlandı: \`${cmd}\``, flags: MessageFlags.Ephemeral }).catch(() => { });
                  });
                }
              } catch (e) {
                console.error("[BOT YÖNETİMİ]", e);
              }
            });
          }
          if (i.values[0] === 'botsettings') {
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla istek gönderildi! komutu bu paneli açmadan kullanmak için: **${sistem.botSettings.Prefixs[0]}update-bots** komutu ile kullanabilirsiniz.`, flags: MessageFlags.Ephemeral })
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "bot")
            kom.onRequest(client, message, args)
          }
          // Web Yönetim Paneli kaldırıldı - bot yönetimi artık .setup menüsünde
          if (i.values[0] === 'sure') {
            if (!(global.sistem?.OWNERS || []).includes(i.user.id)) return await i.reply({ content: `${cevaplar.prefix} Sistemde profilin girili olmadığı için süre ve ödeme işlemlerine ulaşamazsın.`, flags: MessageFlags.Ephemeral }),
              message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined),
              x.delete().catch(err => { })

            const sureContent = `${message.guild.emojiGöster(emojiler.Icon)} **Merhaba!** Sayın. Arven (\`ceo@Arven.com\`), ${message.guild.name} (\`ÖMÜR BOYU - LİFE END\`) Sunucusunun ödeme, süre ve paket işlemleri için aşağıda bilgilendirmesi yapılmış ufak kategorilerden kontrol edebilir veya düğmelerden işlem yaparak yada websitesi üzerinden güncelleme gibi işlemleri yapabilirsiniz.

\` ••❯ \` **Ödeme Durumu**
\` • \` **Ödeme Tipi**: Sanal Pos (\`VISA\`)
\` • \` **Ödeme Tarihi**: 16.12.2021 17:42
\` • \` **Onay Tarihi**: 16.12.2021 17:43

\` ••❯ \` **Lisans Bilgisi**
\` • \` Lisans Tipi: \`Business\`
\` • \` Lisans Numarası: \`Arven (Owner)\``;
            const sureSection = new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## Süre & Ödeme İşlemleri\n\n${sureContent}`)
              )
              .setThumbnailAccessory(
                new ThumbnailBuilder({
                  media: {
                    url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                  }
                })
              );
            const sureComponents = [
              new ContainerBuilder()
                .addSectionComponents(sureSection)
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(ödeme)
            ];
            await i.reply({ components: sureComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })

            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
          }
          if (i.values[0] === "ayarlistesi") {
            await i.reply({ ...await SetupPanel.panelOluştur(message.guild), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral }).catch(err => console.error('[SETUP] Panel açılamadı:', err));
          }

          if (i.values[0] === "ayarlar2") {
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            x.delete().catch(err => { })
            let kom = client.commands.find(x => x.Isim == "güvenlik")
            kom.onRequest(client, message, args)
            i.deferUpdate().catch(err => { })
          }
          if (i.values[0] === "ayarlar62") {
            x.delete().catch(err => { })
            let senkronEt = new Modal()
              .setCustomId('senkYükleme')
              .setTitle(`Senkronize Yedek Yükleme`)
              .addComponents(
                new TextInputComponent()
                  .setCustomId('nameee')
                  .setLabel('Senkronize Kodu (S.K):')
                  .setStyle('SHORT')
                  .setMinLength(5)
                  .setMaxLength(50)
                  .setPlaceholder(`Örn: KY-7K6Tv`)
                  .setRequired(true)
              );
            showModal(senkronEt, {
              client: client,
              interaction: i,
            })
          }
          if (i.values[0] === "ayarlar31") {
            const backupSettings = require('../../../../Global/Databases/Schemas/Guild.Settings.Backup');
            let getir = await backupSettings.find()
            if (!getir) await i.reply({ content: `Bu sunucunun hiç bir ayar yedeklemesi bulunamadı.`, flags: MessageFlags.Ephemeral })

            x.delete().catch(err => { })
            await i.reply({
              content: `Aşağıda ${message.guild.name} sunucusuna ait __son 10 adet yedekleme__ bulunmaktadır.
Kurulum yapmak için tekrardan kurulum ekranından "Yedek Kur" seçeneğini seçerek ekrana gelen menüye senkronize kodunu girmeniz yeterli olacaktır.

${getir.sort((a, b) => b.Date - a.Date).slice(0, 10).map((x, value) => `\` ${value + 1} \` Senkronize Kodu: **\`${x.Code}\`** (<t:${String(Date.parse(x.Date)).slice(0, 10)}:R>)`).join("\n")}`, flags: MessageFlags.Ephemeral
            })
          }
          if (i.values[0] === "ayarlar3") {
            await GUILD_SETTINGS.deleteOne({ _id: "1" });
            await GUILD_SETTINGS.updateOne({ _id: "1", guildID: message.guild.id }, { $set: { "Date": Date.now() } }, { upsert: true })
            x.delete().catch(err => { })
            await i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla sunucunun tüm ayar verileri temizlendi.`, flags: MessageFlags.Ephemeral })
          }
          if (i.values[0] === "ayarlar1") {
            function secretOluştur(length) {
              var result = '';
              var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
              var charactersLength = characters.length;
              for (var i = 0; i < length; i++) {
                result += characters.charAt(Math.floor(Math.random() * charactersLength));
              }
              return result;
            }
            const backupSettings = require('../../../../Global/Databases/Schemas/Guild.Settings.Backup');
            let _datas = {
              guildID: message.guild.id,
              Ayarlar: ayarlar,
              talentPerms: Database.talentPerms,
              Caches: Database.Caches,
              Date: tarihsel(Date.now())
            }

            await backupSettings.updateOne({ Code: `BW-${secretOluştur(5)}` }, { $set: { guildID: message.guild.id, "Ayarlar": ayarlar, "talentPerms": Database.talentPerms, "Caches": Database.Caches, "Date": Date.now() } }, { upsert: true })

            x.delete().catch(err => { })
            await i.reply({
              files: [{
                attachment: Buffer.from(JSON.stringify(_datas)),
                name: `KY-${secretOluştur(5)}.Arven`,
              }], content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla sunucunun anlık verileri yedeklenmesi alındı.
Size verilen dosyayı indirerek \`.setup\` komutunu kullanırken ek olarak eklendiğinde bu aldığınız yedeklemeyi tekrardan kurabileceksiniz.`, flags: MessageFlags.Ephemeral
            })
          }

          if (i.values[0] === 'ayarlar') {
            let sunucu = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a && v.category == "guild")).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element.map(tag => `${tag}`).join(', ') || " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element.map(role => message.guild.roles.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.channels.cache.get(role)).filter(c => c).join(', ') || "` Ayarlı Değil! `" : "` Ayarlı Değil! `"}`
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).join(', ') || "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${message.guild.roles.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${message.guild.channels.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``

            }).join('\n');
            let register = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a && v.category == "register")).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element.map(tag => `${tag}`).join(', ') || " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element.map(role => message.guild.roles.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element.map(role => message.guild.channels.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).join(', ') || "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${message.guild.roles.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${message.guild.channels.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``
            }).join('\n');
            let limit = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a && v.category == "limit")).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element.map(tag => `${tag}`).join(', ') || " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element.map(role => message.guild.roles.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element.map(role => message.guild.channels.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).join(', ') || "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${message.guild.roles.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${message.guild.channels.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``
            }).join('\n');
            let role = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a && v.category == "role")).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element.map(tag => `${tag}`).join(', ') || " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element.map(role => message.guild.roles.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element.map(role => message.guild.channels.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).join(', ') || "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${message.guild.roles.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${message.guild.channels.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``
            }).join('\n');
            let punitives = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a && v.category == "punitives")).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element.map(tag => `${tag}`).join(', ') || " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element.map(role => message.guild.roles.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element.map(role => message.guild.channels.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).join(', ') || "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${message.guild.roles.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${message.guild.channels.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``

            }).join('\n');
            let channel = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a && v.category == "channel")).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element.map(tag => `${tag}`).join(', ') || " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element.map(role => message.guild.roles.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.channels.cache.get(role)).filter(c => c).join(', ') || "` Ayarlı Değil! `" : "` Ayarlı Değil! `"}`
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).join(', ') || "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${message.guild.roles.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${message.guild.channels.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``


            }).join('\n');
            let stat = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a && v.category == "stat")).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element.map(tag => `${tag}`).join(', ') || " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element.map(role => message.guild.roles.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element.map(role => message.guild.channels.cache.get(role)).join(', ') || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).join(', ') || "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${message.guild.roles.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${message.guild.channels.cache.get(element) || "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``

            }).join('\n');
            let listeTum = Object.keys(data || {}).filter(a => özellikler.find(v => v && v.name && v.name == a)).map(o => {
              let element = data[o];
              let ozellik = özellikler.find(z => z && z.name && z.name == o);
              if (!ozellik || !ozellik.type) return `\` • \` ${o} - \`Ayarlı Değil!\``;
              if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
              else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element && Array.isArray(element) ? element.map(tag => `${tag}`).join(', ') : " Ayarlı Değil! "}\``
              else if (ozellik.type == "roller") return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.roles.cache.get(role)).filter(r => r).join(', ') || "` Ayarlı Değil! `" : "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanallar") {
                return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.channels.cache.get(role)).filter(c => c).join(', ') || "` Ayarlı Değil! `" : "` Ayarlı Değil! `"}`;
              }
              else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).filter(m => m).join(', ') || "` Liste Boş! `" : "` Liste Boş! `"}`
              else if (ozellik.type == "rol") return `\` • \` ${o} - ${element ? (message.guild.roles.cache.get(element) || "` Ayarlı Değil! `") : "` Ayarlı Değil! `"}`
              else if (ozellik.type == "kanal") return `\` • \` ${o} - ${element ? (message.guild.channels.cache.get(element) || "` Ayarlı Değil! `") : "` Ayarlı Değil! `"}`
              else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
              else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``
              return `\` • \` ${o} - \`Ayarlı Değil!\``;
            }).join('\n');
            await i.reply({ content: 'Başarıyla! Tüm sunucu içinde yapılan ayarları aşağıda ki düğmelerden seçerek listeleyebilirsiniz.', flags: MessageFlags.Ephemeral });
            let Rows = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("ayarlar_tum")
                .setLabel("Tüm Ayarları Görüntüle")
                .setStyle(ButtonStyle.Danger)
                .setEmoji("staffscik"),
              new ButtonBuilder()
                .setCustomId("ayarlar_sunucu")
                .setLabel("Genel Sunucu Ayarları")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("ayarlar"),
              new ButtonBuilder()
                .setCustomId("ayarlar_role")
                .setLabel("Rol Ayarları")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("Channel"),
              new ButtonBuilder()
                .setCustomId("ayarlar_channel")
                .setLabel("Kanal Ayarları")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("WortexMessage"),
              new ButtonBuilder()
                .setCustomId("ayarlar_punitives")
                .setLabel("Cezalandırma Ayarları")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("UnsafeMember"),
            )
            let RowsTWO = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("ayarlar_register")
                .setLabel("Teyit Ayarları")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("Members"),
              new ButtonBuilder()
                .setCustomId("ayarlar_limit")
                .setLabel("Limit Ayarları")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("clock"),
              new ButtonBuilder()
                .setCustomId("ayarlar_stat")
                .setLabel("Diğer Ayarlar")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("unlam"),
            )
            x.delete().catch(err => { })
            const ayarlistContent = `${message.guild.emojiGöster(emojiler.Onay)} Aşağıda ki ayarlar kategorisinden hangi yapılan ayar listesini görüntülemek istediğini seçerek görüntüleyebilirsiniz.`;
            const ayarlistSection = new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## Gerçekleşen Ayarlar\n\n${ayarlistContent}`)
              )
              .setThumbnailAccessory(
                new ThumbnailBuilder({
                  media: {
                    url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                  }
                })
              );
            const ayarlistComponents = [
              new ContainerBuilder()
                .addSectionComponents(ayarlistSection)
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(Rows)
                .addActionRowComponents(RowsTWO)
            ];
            let ayarlist = await message.channel.send({ components: ayarlistComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(async (msg) => {
              const filter = i => i.user.id === message.member.id && (i.customId == "ayarlar_sunucu"
                || i.customId == "ayarlar_tum"
                || i.customId == "ayarlar_register"
                || i.customId == "ayarlar_limit"
                || i.customId == "ayarlar_role"
                || i.customId == "ayarlar_punitives"
                || i.customId == "ayarlar_channel"
                || i.customId == "ayarlar_stat")
              const collector = await msg.createMessageComponentCollector({ filter, time: 60000 });
              collector.on('collect', async (i) => {
                if (i.customId == "ayarlar_tum") {
                  await i.deferReply({ flags: MessageFlags.Ephemeral });

                  try {
                    // listeTum'ı yeniden hesapla
                    let listeTum = Object.keys(data || {}).filter(a => özellikler && özellikler.length > 0 && özellikler.find(v => v && v.name && typeof v.name === 'string' && v.name == a)).map(o => {
                      let element = data[o];
                      let ozellik = özellikler.find(z => z && z.name && typeof z.name === 'string' && z.name == o);
                      if (!ozellik || !ozellik.type || typeof ozellik.type !== 'string') return `\` • \` ${o} - \`Ayarlı Değil!\``;
                      try {
                        if (ozellik.type == "tekil") return `\` • \` ${o} - \`${element || "` Ayarlı Değil! `"}\``
                        else if (ozellik.type == "cogul") return `\` • \` ${o} - \`${element && Array.isArray(element) ? element.map(tag => `${tag}`).join(', ') : " Ayarlı Değil! "}\``
                        else if (ozellik.type == "roller") return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.roles.cache.get(role)).filter(r => r).join(', ') || "` Ayarlı Değil! `" : "` Ayarlı Değil! `"}`
                        else if (ozellik.type == "kanallar") return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.channels.cache.get(role)).filter(c => c).join(', ') || "` Ayarlı Değil! `" : "` Ayarlı Değil! `"}`
                        else if (ozellik.type == "üyeler") return `\` • \` ${o} - ${element && Array.isArray(element) ? element.map(role => message.guild.members.cache.get(role) || message.guild.channels.cache.get(role) || message.guild.roles.cache.get(role)).filter(m => m).join(', ') || "` Liste Boş! `" : "` Liste Boş! `"}`
                        else if (ozellik.type == "rol") return `\` • \` ${o} - ${element ? (message.guild.roles.cache.get(element) || "` Ayarlı Değil! `") : "` Ayarlı Değil! `"}`
                        else if (ozellik.type == "kanal") return `\` • \` ${o} - ${element ? (message.guild.channels.cache.get(element) || "` Ayarlı Değil! `") : "` Ayarlı Değil! `"}`
                        else if (ozellik.type == "acmali") return `\` • \` ${o} - \`${element ? "Açık!" : "Kapalı!"}\``
                        else if (ozellik.type == "type") return `\` • \` ${o} - \`${element ? "Taglı!" : "Tagsız!"}\``
                      } catch (err) {
                        console.error(`[SETUP] ListeTum hatası (${o}):`, err);
                        return `\` • \` ${o} - \`Hata!\``;
                      }
                      return `\` • \` ${o} - \`Ayarlı Değil!\``;
                    }).join('\n');

                    if (!listeTum || listeTum.trim() === '') {
                      listeTum = 'Henüz ayar bulunmamaktadır.';
                    }

                    // Mesaj bölme fonksiyonu - Discord limiti 2000 karakter
                    function splitMessage(text, maxLength = 1900) {
                      if (!text || text.length <= maxLength) return [text];
                      const parts = [];
                      const lines = text.split('\n');
                      let currentPart = '';

                      for (const line of lines) {
                        const lineWithNewline = line + '\n';
                        if ((currentPart + lineWithNewline).length > maxLength) {
                          if (currentPart) {
                            parts.push(currentPart.trim());
                            currentPart = '';
                          }
                          // Eğer tek satır maxLength'den uzunsa, satırı böl
                          if (line.length > maxLength) {
                            for (let i = 0; i < line.length; i += maxLength - 3) {
                              parts.push(line.substring(i, i + maxLength - 3) + '...');
                            }
                          } else {
                            currentPart = lineWithNewline;
                          }
                        } else {
                          currentPart += lineWithNewline;
                        }
                      }
                      if (currentPart.trim()) {
                        parts.push(currentPart.trim());
                      }
                      return parts.length > 0 ? parts : [text];
                    }

                    const headerText = `\`\`\`fix\nTüm Sunucu Ayarları (Genel [Kategori İçermez])\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n\n`;

                    // ListeTum'ı böl (header'ı dikkate alarak - Discord limit: 2000 karakter)
                    const headerLength = headerText.length;
                    const titleLength = 50; // "## Tüm Sunucu Ayarları\n\n" uzunluğu
                    const maxContentLength = 1800 - headerLength - titleLength - 100; // Güvenlik marjı

                    const arr = splitMessage(listeTum, maxContentLength);

                    if (!arr || arr.length === 0) {
                      await i.editReply({ content: "Ayar listesi oluşturulamadı.", flags: MessageFlags.Ephemeral }).catch(err => { });
                      return;
                    }

                    // İlk mesajı editReply ile gönder, diğerlerini followUp ile
                    for (let idx = 0; idx < arr.length; idx++) {
                      const partText = idx === 0 ? headerText + arr[idx] : arr[idx];
                      const titleText = idx === 0 ? '## Tüm Sunucu Ayarları' : `## Tüm Sunucu Ayarları (Devam ${idx + 1}/${arr.length})`;
                      const fullContent = `${titleText}\n\n${partText}`;

                      // Uzunluk kontrolü
                      if (fullContent.length > 1900) {
                        console.error(`[SETUP] Mesaj çok uzun (${fullContent.length} karakter), daha küçük parçalara bölünüyor...`);
                        continue;
                      }

                      const tumSection = new SectionBuilder()
                        .addTextDisplayComponents(
                          new TextDisplayBuilder().setContent(fullContent)
                        )
                        .setThumbnailAccessory(
                          new ThumbnailBuilder({
                            media: {
                              url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                            }
                          })
                        );
                      const tumComponents = [
                        new ContainerBuilder()
                          .addSectionComponents(tumSection)
                      ];

                      try {
                        // İlk mesajı editReply ile gönder
                        if (idx === 0) {
                          await i.editReply({ components: tumComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                        } else {
                          // Kısa bir bekleme ekle (rate limit için)
                          await new Promise(resolve => setTimeout(resolve, 500));
                          await i.followUp({ components: tumComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                        }
                      } catch (err) {
                        console.error(`[SETUP] Mesaj gönderme hatası (${idx + 1}/${arr.length}):`, err.message);
                        // Eğer hata oluşursa, içeriği daha küçük parçalara böl
                        if (err.message && err.message.includes('length')) {
                          const smallerParts = splitMessage(partText, 2000);
                          for (const smallPart of smallerParts) {
                            await new Promise(resolve => setTimeout(resolve, 300));
                            try {
                              const smallSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                  new TextDisplayBuilder().setContent(`${titleText}\n\n${smallPart}`)
                                );
                              const smallComponents = [new ContainerBuilder().addSectionComponents(smallSection)];
                              if (idx === 0 && smallerParts.indexOf(smallPart) === 0) {
                                await i.editReply({ components: smallComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                              } else {
                                await i.followUp({ components: smallComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                              }
                            } catch (e) {
                              console.error(`[SETUP] Küçük parça gönderme hatası:`, e.message);
                            }
                          }
                        }
                      }
                    }
                  } catch (err) {
                    console.error(`[SETUP] Ayarlar_tum hatası:`, err);
                    await i.followUp({ content: `Bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral }).catch(e => { });
                  }
                }


                if (i.customId == "ayarlar_sunucu") {
                  const sunucuSection = new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`## Genel Sunucu Ayarları\n\n\`\`\`fix\nGenel Sunucu Ayarları (Rol & Kanal & Diğer)\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n${sunucu}`)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                        }
                      })
                    );
                  const sunucuComponents = [
                    new ContainerBuilder()
                      .addSectionComponents(sunucuSection)
                  ];
                  await i.reply({ components: sunucuComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })
                }
                if (i.customId == "ayarlar_register") {
                  const registerSection = new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`## Kayıt Ayarları\n\n\`\`\`fix\nKayıt Ayarlar (Rol & Kanal & Diğer)\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n${register}`)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                        }
                      })
                    );
                  const registerComponents = [
                    new ContainerBuilder()
                      .addSectionComponents(registerSection)
                  ];
                  await i.reply({ components: registerComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })
                }
                if (i.customId == "ayarlar_limit") {
                  const limitSection = new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`## Limit Ayarları\n\n\`\`\`fix\nLimit Ayarları\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n${limit}`)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                        }
                      })
                    );
                  const limitComponents = [
                    new ContainerBuilder()
                      .addSectionComponents(limitSection)
                  ];
                  await i.reply({ components: limitComponents, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })
                }
                if (i.customId == "ayarlar_role") {
                  const roleSection = new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`## Rol Ayarları\n\n\`\`\`fix\nRol Ayarları\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n${role}`)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                        }
                      })
                    );
                  const roleComponents = [
                    new ContainerBuilder()
                      .addSectionComponents(roleSection)
                  ];
                  await i.reply({ components: roleComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })
                }
                if (i.customId == "ayarlar_punitives") {
                  const punitivesSection = new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`## Ceza Ayarları\n\n\`\`\`fix\nCeza Ayarları (Rol & Kanal & Diğer)\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n${punitives}`)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                        }
                      })
                    );
                  const punitivesComponents = [
                    new ContainerBuilder()
                      .addSectionComponents(punitivesSection)
                  ];
                  await i.reply({ components: punitivesComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })
                }
                if (i.customId == "ayarlar_channel") {
                  const channelSection = new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`## Kanal Ayarları\n\n\`\`\`fix\nKanal Ayarları\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n${channel}`)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                        }
                      })
                    );
                  const channelComponents = [
                    new ContainerBuilder()
                      .addSectionComponents(channelSection)
                  ];
                  await i.reply({ components: channelComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })
                }
                if (i.customId == "ayarlar_stat") {
                  const statSection = new SectionBuilder()
                    .addTextDisplayComponents(
                      new TextDisplayBuilder().setContent(`## Diğer Ayarlar\n\n\`\`\`fix\nDiğer Ayarlar (Rol & Kanal & Diğer)\`\`\`\n\` ••❯ \` **Doğru Kullanım!** **\`${sistem.botSettings.Prefixs[0]}setup <[Ayar İsmi]> <[Yeni Ayar]>\`**\n${stat}`)
                    )
                    .setThumbnailAccessory(
                      new ThumbnailBuilder({
                        media: {
                          url: i.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                        }
                      })
                    );
                  const statComponents = [
                    new ContainerBuilder()
                      .addSectionComponents(statSection)
                  ];
                  await i.reply({ components: statComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral })
                }
              })
              collector.on('end', collected => {
                msg.delete().catch(err => { })
              });
            })

          }

        });

        collector.on('end', collected => {
          x.edit({ components: [] }).catch(() => { })
        });
      })

    }
    if (!secim || typeof secim !== 'string') return;

    let ozellik = özellikler.find(o => o && o.name && typeof o.name === 'string' && o.name.toLowerCase() === secim.toLowerCase());

    if (!ozellik) return;

    if (ozellik.type == "tekil") {
      // -temizle kontrolü
      if (args[1] == "-temizle") {
        let logKanal = message.guild.kanalBul("guild-log")
        if (logKanal) {
          const logContent = `Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından temizlendi.

**Ayar Bilgisi**
> Ayar İsmi: **\`${ozellik.name}\`**
> Yeni Verisi: **Temizlendi!**
> Eski Verisi: **\`${ayarlar[`${ozellik.name}`] ? ayarlar[`${ozellik.name}`] : "Daha önce ayarlanmamış!"}\`**
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**

*${message.member.user.tag} tarafından temizlendi.*`;
          const logSection = new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`## Ayar Temizlendi\n\n${logContent}`)
            )
            .setThumbnailAccessory(
              new ThumbnailBuilder({
                media: {
                  url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                }
              })
            );
          const logComponents = [
            new ContainerBuilder()
              .addSectionComponents(logSection)
          ];
          logKanal.send({ components: logComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 })
        }
        await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $unset: { [`Ayarlar.${ozellik.name}`]: "" } }, { upsert: true }).catch(e => console.log(e))
        const basariContent = `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli ayar temizlendi.`;
        const basariSection = new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Başarılı\n\n${basariContent}`)
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder({
              media: {
                url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
              }
            })
          );
        const basariComponents = [
          new ContainerBuilder()
            .addSectionComponents(basariSection)
        ];
        return message.channel.send({ components: basariComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(x => setTimeout(() => {
          x.delete().catch(err => { })
          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
        }, 7500));
      }

      let metin = args.splice(1).join(" ");
      if (!metin) {
        const hataContent = `${message.guild.emojiGöster(emojiler.Iptal)} **\`${ozellik.name}\`** isimli ayarı nasıl yapmamı düşünüyorsun?`;
        const hataSection = new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Hata\n\n${hataContent}`)
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder({
              media: {
                url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
              }
            })
          );
        const hataComponents = [
          new ContainerBuilder()
            .addSectionComponents(hataSection)
        ];
        return message.channel.send({ components: hataComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(x => setTimeout(() => {
          x.delete()
        }, 7500));
      }
      let logKanal = message.guild.kanalBul("guild-log")
      if (logKanal) {
        const logContent = `Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından güncellendi.

**Ayar Bilgisi**
> Ayar İsmi: **\`${ozellik.name}\`**
> Yeni Verisi: **\`${metin}\`**
> Eski Verisi: **\`${ayarlar[`${ozellik.name}`] ? ayarlar[`${ozellik.name}`] : "Daha önce ayarlanmamış!"}\`**
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**

*${message.member.user.tag} tarafından güncellendi.*`;
        const logSection = new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Ayar Güncellendi\n\n${logContent}`)
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder({
              media: {
                url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
              }
            })
          );
        const logComponents = [
          new ContainerBuilder()
            .addSectionComponents(logSection)
        ];
        logKanal.send({ components: logComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 })
      }
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: String(metin) } }, { upsert: true }).catch(e => console.log(e))
      const basariContent = `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli ayar veritabanına \`${metin}\` olarak ayarlandı.`;
      const basariSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## Başarılı\n\n${basariContent}`)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: message.member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
            }
          })
        );
      const basariComponents = [
        new ContainerBuilder()
          .addSectionComponents(basariSection)
      ];
      return message.channel.send({ components: basariComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
    else if (ozellik.type == "roller") {
      let roller;
      if (message.mentions.roles.size >= 1)
        roller = message.mentions.roles.map(role => role.id);
      else roller = args.splice(1).filter(role => message.guild.roles.cache.some(role2 => role == role2.id));
      if (roller.length <= 0) return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Was? **\`${ozellik.name}\`** isimli ayarı nasıl yapmamı düşünüyorsun?`)] }).then(x => setTimeout(() => {
        x.delete()
      }, 7500));
      let logKanal = message.guild.kanalBul("guild-log")
      if (logKanal) logKanal.send({
        embeds: [new genEmbed().setColor("Orange").setFooter({ text: message.member.user.tag + " tarafından güncellendi.", iconURL: message.member.user.avatarURL({}) })
          .setDescription(`Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından güncellendi.`).addFields({
            name: `Ayar Bilgisi`, value: `
> Ayar İsmi: **\`${ozellik.name}\`**
> Yeni Verisi: ${roller.map(role => message.guild.roles.cache.filter(role2 => role == role2.id).map(role => role.toString())).join(", ")}
> Eski Verisi: ${ayarlar[`${ozellik.name}`] ? ayarlar[`${ozellik.name}`].map(role => message.guild.roles.cache.filter(role2 => role == role2.id).map(role => role.toString())).join(", ") : "**`Daha önce ayarlanmamış!`**"}
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**`
          })]
      })
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: roller } }, { upsert: true }).catch(e => console.log(e))
      return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli rol ayarını ${roller.map(role => message.guild.roles.cache.filter(role2 => role == role2.id).map(role => role.toString())).join(", ")} olarak tanımladın.`)] }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
    else if (ozellik.type == "kanallar") {
      let kanallar1;
      if (message.mentions.channels.size >= 1)
        kanallar1 = message.mentions.channels.map(role => role.id);
      else kanallar1 = args.splice(1).filter(role => message.guild.channels.cache.some(role2 => role == role2.id));
      if (kanallar1.length <= 0) return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Was? **\`${ozellik.name}\`** isimli ayarı nasıl yapmamı düşünüyorsun?`)] }).then(x => setTimeout(() => {
        x.delete()
      }, 7500));

      let logKanal = message.guild.kanalBul("guild-log")
      if (logKanal) logKanal.send({
        embeds: [new genEmbed().setColor("Orange").setFooter({ text: message.member.user.tag + " tarafından güncellendi.", iconURL: message.member.user.avatarURL({}) })
          .setDescription(`Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından güncellendi.`).addFields({
            name: `Ayar Bilgisi`, value: `
> Ayar İsmi: **\`${ozellik.name}\`**
> Yeni Verisi: ${kanallar1.map(role => message.guild.channels.cache.filter(role2 => role == role2.id).map(role => role.toString())).join(", ")}
> Eski Verisi: ${ayarlar[`${ozellik.name}`] ? ayarlar[`${ozellik.name}`].map(role => message.guild.channels.cache.filter(role2 => role == role2.id).map(role => role.toString())).join(", ") : "**`Daha önce ayarlanmamış!`**"}
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**`
          })]
      })
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: kanallar1 } }, { upsert: true }).catch(e => console.log(e))
      return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli kanal ayarını ${kanallar1.map(role => message.guild.channels.cache.filter(role2 => role == role2.id).map(role => role.toString())).join(", ")} olarak tanımladın.`)] }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
    else if (ozellik.type == "üyeler") {
      let kanallar1;
      if (message.mentions.members.size >= 1)
        kanallar1 = message.mentions.members.map(role => role.id)
      else kanallar1 = args.splice(1).filter(role => message.guild.members.cache.some(role2 => role == role2.id));
      if (kanallar1.length <= 0) return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Was? **\`${ozellik.name}\`** isimli ayarı nasıl yapmamı düşünüyorsun?`)] }).then(x => setTimeout(() => {
        x.delete()
      }, 7500));
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: kanallar1 } }, { upsert: true }).catch(e => console.log(e))
      return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli üye listesini ${kanallar1.map(role => message.guild.members.cache.filter(role2 => role == role2.id).map(role => role.toString())).join(", ")} olarak tanımladın.`)] }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
    else if (ozellik.type == "rol") {
      let rol = message.mentions.roles.first() || message.guild.roles.cache.get(args.splice(1)[0]) || message.guild.roles.cache.find(r => r.name === args.splice(1).join(' '));
      if (!rol) return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Was? **\`${ozellik.name}\`** isimli ayarı nasıl yapmamı düşünüyorsun?`)] }).then(x => setTimeout(() => {
        x.delete()
      }, 7500));
      let logKanal = message.guild.kanalBul("guild-log")
      if (logKanal) logKanal.send({
        embeds: [new genEmbed().setColor("Orange").setFooter({ text: message.member.user.tag + " tarafından güncellendi.", iconURL: message.member.user.avatarURL({}) })
          .setDescription(`Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından güncellendi.`).addFields({
            name: `Ayar Bilgisi`, value: `
> Ayar İsmi: **\`${ozellik.name}\`**
> Yeni Verisi: ${rol}
> Eski Verisi: ${ayarlar[`${ozellik.name}`] ? message.guild.roles.cache.has(ayarlar[`${ozellik.name}`]) ? message.guild.roles.cache.get(ayarlar[`${ozellik.name}`]) : "**`Daha önce ayarlanmamış!`**" : "**`Daha önce ayarlanmamış!`**"}
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**`
          })]
      })
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: rol.id } }, { upsert: true }).catch(e => console.log(e))
      return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli rol ayarını ${rol} olarak tanımladın.`)] }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
    else if (ozellik.type == "kanal") {
      let channel = message.guild.channels.cache.get(args.splice(1)[0]) || message.mentions.channels.first();
      if (!channel) return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Was? **\`${ozellik.name}\`** isimli ayarı nasıl yapmamı düşünüyorsun?`)] }).then(x => setTimeout(() => {
        x.delete()
      }, 7500));
      let logKanal = message.guild.kanalBul("guild-log")
      if (logKanal) logKanal.send({
        embeds: [new genEmbed().setColor("Orange").setFooter({ text: message.member.user.tag + " tarafından güncellendi.", iconURL: message.member.user.avatarURL({}) })
          .setDescription(`Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından güncellendi.`).addFields({
            name: `Ayar Bilgisi`, value: `
> Ayar İsmi: **\`${ozellik.name}\`**
> Yeni Verisi: ${channel}
> Eski Verisi: ${ayarlar[`${ozellik.name}`] ? message.guild.channels.cache.has(ayarlar[`${ozellik.name}`]) ? message.guild.channels.cache.get(ayarlar[`${ozellik.name}`]) : "**`Daha önce ayarlanmamış!`**" : "**`Daha önce ayarlanmamış!`**"}
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**`
          })]
      })
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: channel.id } }, { upsert: true }).catch(e => console.log(e))
      return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli kanal ayarını ${channel} olarak tanımladın.`)] }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
    else if (ozellik.type == "cogul") {
      if (args[1] == "-temizle") {
        let logKanal = message.guild.kanalBul("guild-log")
        if (logKanal) logKanal.send({
          embeds: [new genEmbed().setColor("Orange").setFooter({ text: message.member.user.tag + " tarafından temizlendi.", iconURL: message.member.user.avatarURL({}) })
            .setDescription(`Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından temizlendi.`).addFields({
              name: `Ayar Bilgisi`, value: `
> Ayar İsmi: **\`${ozellik.name}\`**
> Yeni Verisi: **Temizlendi!**
> Eski Verisi: **\`${ayarlar[`${ozellik.name}`] ? ayarlar[`${ozellik.name}`].join(", ") : "Daha önce ayarlanmamış!"}\`**
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**`
            })]
        })
        await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $unset: { [`Ayarlar.${ozellik.name}`]: [] } }, { upsert: true }).catch(e => console.log(e))


        return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli çoklu ayar temizlendi.`)] }).then(x => setTimeout(() => {
          x.delete().catch(err => { })
          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
        }, 7500));
      } else {
        let tag = args.splice(1).join(' ');
        if (!tag) return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Was? **\`${ozellik.name}\`** isimli ayarı nasıl yapmamı düşünüyorsun?`)] }).then(x => setTimeout(() => {
          x.delete()
        }, 7500));
        let arr = ayarlar[`${ozellik.name}`] || []
        let eskiArr = [...arr]; // Eski listeyi kaydet
        let index = arr.find(e => e == tag);
        let kaldirildiMi = false;
        let kaldirilanId = null; // Kaldırılan ID'yi kaydet

        if (index) {
          if (ozellik.name === "yasaklıguildid") {
            return message.channel.send({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Belirttiğiniz ID (\`${tag}\`) zaten yasaklı guild listesinde bulunuyor.`)] }).then(x => setTimeout(() => x.delete().catch(() => { }), 7500));
          }
          kaldirilanId = tag; // Kaldırılan ID'yi kaydet
          arr.splice(arr.indexOf(tag), 1);
          kaldirildiMi = true;
        } else {
          arr.push(tag);
        }
        let logKanal = message.guild.kanalBul("guild-log")
        if (logKanal) {
          const actionText = kaldirildiMi ? "Listeden Kaldırıldı" : "Listeye Eklendi";
          const logEmoji = kaldirildiMi ? "➖" : "➕";

          logKanal.send({
            embeds: [new genEmbed().setColor(kaldirildiMi ? "Red" : "Green").setFooter({ text: message.member.user.tag + " tarafından güncellendi.", iconURL: message.member.user.avatarURL({}) })
              .setDescription(`Sunucuda **${ozellik.name}** ayar listesine bir işlem yapıldı.`).addFields({
                name: `İşlem Bilgisi`, value: `
> İşlem: **${logEmoji} ${actionText}**
> Değişen Veri: **\`${tag}\`**
> Güncel Liste: **\`${arr.length > 0 ? arr.join(", ") : "Liste Boş"}\`**
> Eski Liste: **\`${eskiArr.length > 0 ? eskiArr.join(", ") : "Daha önce ayarlanmamış!"}\`**
> Güncellenme Tarihi: **\`${tarihsel(Date.now())}\`**`
              })]
          })
        }
        await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: arr } }, { upsert: true }).catch(e => console.log(e))

        // Yasaklı guild ID işlemleri artık .yasaklıguild komutu üzerinden yapılıyor.
        // Burada sadece liste güncellemesi yapılıp log tutuluyor.

        return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli ayara \`${tag}\` ayarın eklendi. \`${arr.join(", ")}\` bulunuyor.`)] }).then(x => setTimeout(() => {
          x.delete().catch(err => { })
          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
        }, 7500));
      }
    }
    else if (ozellik.type == "acmali") {
      let ozellikGetir = data[ozellik.name]
      let currentVal = (ozellikGetir === undefined) ? (ozellik.default ?? false) : ozellikGetir;
      let newVal = !currentVal;
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: newVal } }, { upsert: true }).catch(e => console.log(e))
      let logKanal = message.guild.kanalBul("guild-log")
      if (logKanal) logKanal.send({
        embeds: [new genEmbed().setColor("Random").setFooter({ text: message.member.user.tag + " tarafından güncellendi.", iconURL: message.member.user.avatarURL({}) })
          .setDescription(`Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından **${newVal ? "açıldı!" : "kapatıldı!"}**`)]
      })
      return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla **\`${ozellik.name}\`** isimli ayar ${newVal ? "açıldı!" : "kapatıldı!"}`)] }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
    else if (ozellik.type == "type") {
      let ozellikGetir = data[ozellik.name]
      let currentVal = (ozellikGetir === undefined) ? (ozellik.default ?? false) : ozellikGetir;
      let newVal = !currentVal;
      await GUILD_SETTINGS.findOneAndUpdate({ guildID: message.guild.id }, { $set: { [`Ayarlar.${ozellik.name}`]: newVal } }, { upsert: true }).catch(e => console.log(e))
      let logKanal = message.guild.kanalBul("guild-log")
      if (logKanal) logKanal.send({
        embeds: [new genEmbed().setColor("Random").setFooter({ text: message.member.user.tag + " tarafından güncellendi.", iconURL: message.member.user.avatarURL({}) })
          .setDescription(`Sunucuda **${ozellik.name}** ayar'ı ${message.member} tarafından **${newVal ? "taglı" : "tagsız"}** olarak ayarlandı.`)]
      })
      return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \` ${message.guild.name} \` sunucusu isimli ${newVal ? "**taglı** sisteme geçti!" : "**tagsız** sisteme geçti."}`)] }).then(x => setTimeout(() => {
        x.delete().catch(err => { })
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
      }, 7500));
    }
  }
};


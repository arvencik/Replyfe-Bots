const {
  ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, MessageFlags,
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ChannelType
} = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings')
module.exports = {
    Isim: "etkinlik",
    Komut: ["etkinlikyönetim","etkinlik-yonetim","etkinlik-yönetim"],
    Kullanim: "etkinlik",
    Aciklama: "Belirlenen yetkilinin sunucu içerisinde ki bilgileri gösterir ve yükseltir düşürür.",
    Kategori: "kurucu",
    Extend: true,

  onLoad: async function (client) {},

  onRequest: async function (client, message, args) {
    const g = message.guild;
    const emojiBul = (key) => {
      const emoji = g.emojiGöster(emojiler[key]);
      return typeof emoji === 'object' ? emoji : null;
    };
    const e = (key) => emojiBul(key) || '';
    const eId = (key) => emojiBul(key)?.id;

    if (
      !roller.kurucuRolleri?.some(oku => message.member.roles.cache.has(oku)) &&
      !roller.etkinlikSorumlusu?.some(oku => message.member.roles.cache.has(oku)) &&
      !message.member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      message.react(eId('Iptal')).catch(() => {});
      return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => {}), 7500));
    }

    let etkinlikDurumu = ayarlar?.Etkinlik || false;
    let etkinlikKanalları = ayarlar?.etkinlikIzinliler || [];
    let etkinlikSaniyelikPuan = ayarlar?.etkinlikPuan || 0.001;
    let puanliSistem = ayarlar?.puanliYetkiSistemi !== false;

    const kategoriler = etkinlikKanalları.length >= 1
      ? etkinlikKanalları.map(x => g.channels.cache.get(x)?.name).filter(Boolean).join(', ')
      : 'Ayarlanmamış!';

    // Üste taşınmadan önceki kategori sıraları: { kategoriID: sıra }
    const guildData = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID }).lean().catch(() => null);
    let eskiKonum = guildData?.Ayarlar?.etkinlikEskiKonum || null;

    // Etkinlik ayarındaki kanallardan kategorileri çıkar (kanal verilmişse üst kategorisi alınır)
    function etkinlikKategorileri() {
      const set = new Map();
      for (const id of etkinlikKanalları) {
        const ch = g.channels.cache.get(id);
        if (!ch) continue;
        const kategori = ch.type === ChannelType.GuildCategory ? ch : ch.parent;
        if (kategori) set.set(kategori.id, kategori);
      }
      return [...set.values()];
    }

    function siraliKategoriler() {
      return [...g.channels.cache.filter(c => c.type === ChannelType.GuildCategory).values()]
        .sort((a, b) => a.position - b.position);
    }

    async function siralamayiUygula(liste) {
      await g.channels.setPositions(liste.map((channel, position) => ({ channel: channel.id, position })));
    }

    async function usteTasi() {
      const hedefler = etkinlikKategorileri();
      if (!hedefler.length) return 'Etkinlik kategorisi ayarlanmamış! `.setup etkinlikIzinliler` ile ayarlayabilirsin.';
      if (eskiKonum) return 'Etkinlik kategorileri zaten en üstte.';

      const tumu = siraliKategoriler();
      const hedefIdleri = new Set(hedefler.map(c => c.id));
      const konumlar = {};
      tumu.forEach((c, i) => { if (hedefIdleri.has(c.id)) konumlar[c.id] = i; });

      await siralamayiUygula([...tumu.filter(c => hedefIdleri.has(c.id)), ...tumu.filter(c => !hedefIdleri.has(c.id))]);
      await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { 'Ayarlar.etkinlikEskiKonum': konumlar } }, { upsert: true });
      eskiKonum = konumlar;
      return null;
    }

    async function eskiYerineCek() {
      if (!eskiKonum) return null;
      const tasinanlar = Object.entries(eskiKonum)
        .map(([id, sira]) => ({ kanal: g.channels.cache.get(id), sira }))
        .filter(x => x.kanal)
        .sort((a, b) => a.sira - b.sira);

      // Taşınan kategoriler çıkarılıp eski sıralarına geri yerleştirilir
      const liste = siraliKategoriler().filter(c => !(c.id in eskiKonum));
      for (const { kanal, sira } of tasinanlar) liste.splice(Math.min(sira, liste.length), 0, kanal);

      await siralamayiUygula(liste);
      await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $unset: { 'Ayarlar.etkinlikEskiKonum': 1 } });
      eskiKonum = null;
      return null;
    }

    async function baslat() {
      await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { 'Ayarlar.Etkinlik': true } }, { upsert: true });
      etkinlikDurumu = true;
      return null;
    }

    async function bitir() {
      await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { 'Ayarlar.Etkinlik': false } }, { upsert: true });
      etkinlikDurumu = false;
      try {
        await eskiYerineCek();
      } catch (err) {
        return `Etkinlik bitirildi ancak kategoriler eski yerine taşınamadı: \`${err.message}\``;
      }
      return null;
    }

    function buildMenu() {
      const secenek = (value, label, description, emojiKey) => {
        const option = new StringSelectMenuOptionBuilder().setValue(value).setLabel(label).setDescription(description);
        const id = eId(emojiKey);
        if (id) option.setEmoji({ id });
        return option;
      };

      const secenekler = [
        etkinlikDurumu
          ? secenek('etkinlik_bitir', 'Etkinliği Bitir', 'Etkinliği sonlandırır, kategorileri eski yerine çeker.', 'Iptal')
          : secenek('etkinlik_baslat', 'Etkinliği Başlat', 'Etkinlik modunu açar.', 'Konfeti'),
      ];
      if (!eskiKonum) secenekler.push(secenek('etkinlik_ustetasi', 'Üste Taşı', 'Etkinlik kategorilerini sunucuda en üste çeker.', 'Arrow'));

      return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('etkinlik_menu')
          .setPlaceholder('Bir işlem seç...')
          .addOptions(secenekler)
      );
    }

    function buildEtkinlikContainer() {
      const actionRow = new ActionRowBuilder().addComponents(
        etkinlikDurumu
          ? new ButtonBuilder().setCustomId('bitir').setLabel('Etkinlik Bitir').setEmoji(eId('Iptal')).setStyle(ButtonStyle.Danger)
          : new ButtonBuilder().setCustomId('aktif').setEmoji("Yellow").setLabel('Etkinlik Başlat').setStyle(ButtonStyle.Success)
      );

      return new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${e('Arrow')} Etkinlik Yönetimi`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${etkinlikDurumu ? e('Konfeti') : e('Konfeti')} **Merhaba!** ${ayarlar?.serverName || g.name} sunucusunda ${etkinlikDurumu ? 'etkinlik **aktif** durdurmak için aşağıda ki düğmeyi kullanabilirsin.' : 'etkinlik şuan da **kapalı**. Etkinliği başlatmak için aşağıda ki düğmeyi kullanabilirsin.'}`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${e('AsagiList')} **Etkinlik Durumu**\n` +
            `-# ${e('reply')} Durum: **${etkinlikDurumu ? 'Başlatılmış!' : 'Sonlandırılmış!'}**\n\n` +
            `${e('AsagiList')} **Mod:** ${puanliSistem ? '**Puanlı** — Etkinlik puanı eklenir' : '**İstatistik** — Ses süresi **2x** olarak yansır'}\n\n` +
            (puanliSistem ? (
              `${e('AsagiList')} **Puan Bilgisi**\n` +
              `-# ${e('reply')} **Saatlik:** \`+${3600 * etkinlikSaniyelikPuan}\` • **Dakikalık:** \`+${60 * etkinlikSaniyelikPuan}\` • **Saniyelik:** \`+${etkinlikSaniyelikPuan}\`\n\n`
            ) : (
              `${e('AsagiList')} **Çarpan Bilgisi**\n` +
              `-# ${e('reply')} 30dk → **1 saat** • 1 saat → **2 saat** olarak yansır\n\n`
            )) +
            `${e('AsagiList')} **Kategoriler:** \`${kategoriler}\`\n` +
            `-# ${e('reply')} Konum: **${eskiKonum ? 'En üstte' : 'Normal yerinde'}**`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `-# ${e('info')} ${ayarlar?.serverName || g.name} • Etkinlik puanlamasını websitesi veya kurulum panelinden değiştirebilirsiniz.`
          )
        )
        .addActionRowComponents(buildMenu())
        .addActionRowComponents(actionRow);
    }

    const msg = await message.channel.send({
      components: [buildEtkinlikContainer()],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    }).catch(err => { console.error('[ETKINLIK] Send error:', err); return null; });

    if (!msg) return;

    const filter = (i) => i.user.id === message.member.id;
    const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

    collector.on('collect', async (i) => {
      collector.resetTimer();
      const islem = i.isStringSelectMenu() ? i.values[0] : i.customId;
      const islemler = {
        aktif: baslat,
        bitir: bitir,
        etkinlik_baslat: baslat,
        etkinlik_bitir: bitir,
        etkinlik_ustetasi: usteTasi,
      };
      if (!islemler[islem]) return;

      await i.deferUpdate().catch(() => {});
      let hata;
      try {
        hata = await islemler[islem]();
      } catch (err) {
        hata = `İşlem gerçekleştirilemedi: \`${err.message}\``;
      }

      if (hata) {
        message.react(eId('Iptal')).catch(() => {});
        i.followUp({ content: `${e('Iptal')} ${hata}`, flags: MessageFlags.Ephemeral }).catch(() => {});
      } else {
        message.react(eId('Onay')).catch(() => {});
      }
      msg.edit({
        components: [buildEtkinlikContainer()],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      }).catch(() => {});
    });

    collector.on('end', (_, reason) => {
      if (msg && !msg.deleted && msg.author?.id === client.user.id) {
        const endContainer = new ContainerBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## ${e('Arrow')} Etkinlik Yönetimi`)
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${e('AsagiList')} Etkinlik: **${etkinlikDurumu ? 'Aktif' : 'Kapalı'}**\n` +
              `-# ${e('reply')} Saniyelik: \`+${etkinlikSaniyelikPuan}\` • Kategoriler: \`${kategoriler}\``
            )
          )
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`-# ${e('info')} ${ayarlar?.serverName || g.name} • Süre doldu`)
          );
        msg.edit({
          components: [endContainer],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        }).catch(() => {});
      }
    });
  }
};

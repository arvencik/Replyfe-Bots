const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags, TextDisplayBuilder, ContainerBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const Kullanici = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
  Isim: "topteyit",
  Komut: ["Topteyit", "teyit-sıralama", "teyitsiralama"],
  Kullanim: "topteyit",
  Aciklama: "Sunucu genelindeki teyit sıralamasını gösterir.",
  Kategori: "stat",
  Extend: true,

  onRequest: async function (client, message, args) {
    const kayitYapanYetkililer = await Kullanici.find({ "Records.0": { $exists: true } });
    kayitYapanYetkililer.sort((a, b) => b.Records.length - a.Records.length);

    if (kayitYapanYetkililer.length === 0) {
      return message.reply({
        components: [
          new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`Sunucuda henüz teyit verisi bulunamadı.`)
            )
        ],
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
      });
    }

    const toplamKayitVerisiSayisi = kayitYapanYetkililer.length;
    const uye = message.member;

    const komutYetkiKontrolu = (roller.teyitciRolleri && roller.teyitciRolleri.some(rolId => uye.roles.cache.has(rolId))) ||
      uye.permissions.has("Administrator") ||
      (roller.Yetkiler && roller.Yetkiler.some(x => uye.roles.cache.has(x)));

    const uyeSiralamaPozisyonu = kayitYapanYetkililer.findIndex(x => x._id === uye.id) + 1;
    const uyeKayitVerisi = kayitYapanYetkililer.find(x => x._id === uye.id);

    const toplamSayfaSayisi = Math.ceil(kayitYapanYetkililer.length / 10);
    let suankiSayfa = 1;

    let sonKayitVerisi = null;
    kayitYapanYetkililer.forEach(x => {
      if (!x.Records || x.Records.length === 0) return;
      const last = x.Records[x.Records.length - 1];
      if (!sonKayitVerisi || (last && last.Date > sonKayitVerisi.Date)) {
        sonKayitVerisi = last;
      }
    });
    const sunucuSonKayitZamani = sonKayitVerisi && sonKayitVerisi.Date ? `<t:${Math.floor(sonKayitVerisi.Date / 1000)}:R>` : "`Bilinmiyor`";

    const containerCreate = (sayfaNo, islemBitti = false) => {
      const baslangicIndeksi = (sayfaNo - 1) * 10;
      const bitisIndeksi = baslangicIndeksi + 10;
      const sayfalikVeriListesi = kayitYapanYetkililer.slice(baslangicIndeksi, bitisIndeksi);
      const container = new ContainerBuilder();

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## Aşağı da en çok kayıt yapanların sıralaması belirtilmiştir.`)
      );

      if (komutYetkiKontrolu) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        let kisiselKayitMetni = `## Benim İstatistiğim\n`;
        if (uyeKayitVerisi) {
          const siralamaYuzdeligi = ((uyeSiralamaPozisyonu / toplamKayitVerisiSayisi) * 100).toFixed(1);
          const erkekKayitSayisi = uyeKayitVerisi.Records.filter(v => v.Gender === "Erkek").length || 0;
          const kadinKayitSayisi = uyeKayitVerisi.Records.filter(v => v.Gender === "Kadın").length || 0;
          const toplamKayitSayisi = erkekKayitSayisi + kadinKayitSayisi;


          kisiselKayitMetni += `Kullanıcı: **${uye}**\n`;
          kisiselKayitMetni += `Sıran: **#${uyeSiralamaPozisyonu}** *(yüzdelik dilimin: %${siralamaYuzdeligi})*\n`;
          kisiselKayitMetni += `Kayıt: **${toplamKayitSayisi}** (**${erkekKayitSayisi}** Erkek / **${kadinKayitSayisi}** Kadın)`;
        } else {
          kisiselKayitMetni += `-# Kullanıcı: **${uye}**\n-# Henüz bir kayıt veriniz bulunmuyor.`;
        }

        const beniBulButonu = new ButtonBuilder()
          .setCustomId("beni_bul")
          .setLabel("Beni Bul")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(islemBitti || !uyeSiralamaPozisyonu);

        const bilgiEmoji = message.guild.emojiGöster(emojiler.info);
        if (bilgiEmoji && bilgiEmoji !== "#EmojiBulunamadı") {
          try {
            beniBulButonu.setEmoji(bilgiEmoji.id || bilgiEmoji);
          } catch (hata) { }
        }

        const kisiselIstatistikBolumu = new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(kisiselKayitMetni))
          .setButtonAccessory(beniBulButonu);

        container.addSectionComponents(kisiselIstatistikBolumu);
      }

      container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

      const siralamaListeMetni = sayfalikVeriListesi.map((veri, indeks) => {
        const siraNo = baslangicIndeksi + indeks + 1;
        let siraSembolu = '';

        if (siraNo === 1) siraSembolu = `${message.guild.emojiGöster(emojiler.kupaAltin)}`;
        else if (siraNo === 2) siraSembolu = `${message.guild.emojiGöster(emojiler.kupaGumuş)}`;
        else if (siraNo === 3) siraSembolu = `${message.guild.emojiGöster(emojiler.kupaBronz)}`;
        else siraSembolu = `**${siraNo}.**`;

        const kullaniciToplamKayit = veri.Records.length;
        const erkekSayisi = veri.Records.filter(v => v.Gender === "Erkek").length || 0;
        const kadinSayisi = veri.Records.filter(v => v.Gender === "Kadın").length || 0;

        return `${siraSembolu} <@${veri._id}> - Kayıt: \`${kullaniciToplamKayit}\`\n-# Erkek: ${erkekSayisi} / Kadın: ${kadinSayisi}`;
      }).join("\n");

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(siralamaListeMetni)
      );

      container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

      const altBilgiMetni = new TextDisplayBuilder().setContent(`-# Toplam **${toplamKayitVerisiSayisi}** kullanıcı bulundu. • Son Kayıt: ${sunucuSonKayitZamani}\n`);
      container.addTextDisplayComponents(altBilgiMetni);

      const navigasyonButonSatiri = new ActionRowBuilder();
      navigasyonButonSatiri.addComponents(
        new ButtonBuilder()
          .setCustomId("geri")
          .setLabel("Geri")
          .setStyle(ButtonStyle.Primary)
          .setDisabled(islemBitti || sayfaNo === 1),
        new ButtonBuilder()
          .setCustomId("sayfa_bilgi")
          .setLabel(`Sayfa: ${sayfaNo} / ${toplamSayfaSayisi}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId("ileri")
          .setLabel("İleri")
          .setStyle(ButtonStyle.Primary)
          .setDisabled(islemBitti || sayfaNo === toplamSayfaSayisi)
      );

      container.addActionRowComponents(navigasyonButonSatiri);

      return container;
    };

    const islemMesaji = await message.reply({
      components: [containerCreate(suankiSayfa)],
      allowedMentions: { parse: [] },
      flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
    });

    const etkilesimFiltresi = etkilesim => etkilesim.user.id === message.author.id;
    const butonEtkilesimToplayici = islemMesaji.createMessageComponentCollector({ filter: etkilesimFiltresi, time: 60000 });

    butonEtkilesimToplayici.on("collect", async etkilesim => {
      if (etkilesim.customId === "geri") {
        suankiSayfa--;
      } else if (etkilesim.customId === "ileri") {
        suankiSayfa++;
      } else if (etkilesim.customId === "beni_bul") {
        suankiSayfa = Math.ceil(uyeSiralamaPozisyonu / 10);
      }

      await etkilesim.update({
        components: [containerCreate(suankiSayfa)],
        allowedMentions: { parse: [] }
      }).catch(() => { });
    });

    butonEtkilesimToplayici.on("end", () => {
      islemMesaji.edit({ components: [containerCreate(suankiSayfa, true)], allowedMentions: { parse: [] } }).catch(() => { });
    });
  }
};

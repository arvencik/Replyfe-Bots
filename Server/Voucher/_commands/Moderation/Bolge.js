const { Client, Message, PermissionFlagsBits, ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

// Aynı kanalda art arda değişiklik yapılıp rate limit yenmesin diye
const COOLDOWN = 10 * 1000;
const lastChange = new Map();

module.exports = {
  Isim: "bölge",
  Komut: ["bolge", "region"],
  Kullanim: "bölge [Kanal ID] [bölge]",
  Aciklama: "Ses kanalının bölgesini değiştirerek ses sunucusunun IP adresini yeniler (DDoS durumunda).",
  Kategori: "yetkili",
  Extend: true,

  /**
  * @param {Client} client
  */
  onLoad: function (client) {

  },

  /**
  * @param {Client} client
  * @param {Message} message
  * @param {Array<String>} args
  */
  onRequest: async function (client, message, args) {
    const member = message.member;
    const testers = (global.ayarlar && Array.isArray(global.ayarlar.staff)) ? global.ayarlar.staff : [];
    const hasRoleNamed = (name) => member.roles.cache.some(r => r.name.toLocaleLowerCase("tr").includes(name));
    const allowed = member.permissions.has(PermissionFlagsBits.Administrator)
      || hasRoleNamed("etkinlik lideri")
      || hasRoleNamed("tester")
      || testers.includes(member.id);
    if (!allowed) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    // Kanal: ID/etiket verilmişse o, yoksa kullanıcının bulunduğu ses kanalı
    let kanal = message.mentions.channels.first() || message.guild.channels.cache.get(args[0]);
    if (kanal) args.shift();
    else kanal = member.voice.channel;
    if (!kanal) return message.reply(`${cevaplar.prefix} \`Kanal Bulunamadı!\` Bir ses kanalında olmalısın ya da kanal ID'si belirtmelisin.`).then(x => setTimeout(() => x.delete().catch(err => { }), 8500));
    if (kanal.type !== ChannelType.GuildVoice && kanal.type !== ChannelType.GuildStageVoice) return message.reply(`${cevaplar.prefix} \`Ses kanalı değil!\` Belirtilen kanal ses kanalı değil.`).then(x => setTimeout(() => x.delete().catch(err => { }), 8500));

    const kalan = (lastChange.get(kanal.id) || 0) + COOLDOWN - Date.now();
    if (kalan > 0) return message.reply(`${cevaplar.prefix} Bu kanalın bölgesi az önce değiştirildi, \`${Math.ceil(kalan / 1000)} saniye\` sonra tekrar dene.`).then(x => setTimeout(() => x.delete().catch(err => { }), 8500));

    const regions = (await client.fetchVoiceRegions().catch(() => null))?.filter(r => !r.deprecated && !r.custom);
    if (!regions || !regions.size) return message.reply(`${cevaplar.prefix} Ses bölgeleri Discord'dan alınamadı, tekrar dene.`).then(x => setTimeout(() => x.delete().catch(err => { }), 8500));

    let hedef;
    if (args[0]) {
      const aranan = args.join(" ").toLowerCase();
      hedef = regions.find(r => r.id === aranan || r.name.toLowerCase() === aranan);
      if (!hedef) return message.reply(`${cevaplar.prefix} \`Geçersiz bölge!\` Kullanılabilir bölgeler: ${regions.map(r => `\`${r.id}\``).join(", ")}`).then(x => setTimeout(() => x.delete().catch(err => { }), 15000));
    } else {
      // Mevcut bölgeden farklı rastgele bir bölge seç
      const adaylar = regions.filter(r => r.id !== kanal.rtcRegion);
      hedef = adaylar.random();
    }

    const eski = kanal.rtcRegion ? (regions.get(kanal.rtcRegion)?.name || kanal.rtcRegion) : "Otomatik";
    try {
      await kanal.setRTCRegion(hedef.id, `${message.author.tag} tarafından .bölge komutu ile değiştirildi`);
    } catch (err) {
      return message.reply(`${cevaplar.prefix} Bölge değiştirilemedi: \`${err.message}\``).then(x => setTimeout(() => x.delete().catch(err => { }), 8500));
    }
    lastChange.set(kanal.id, Date.now());

    message.reply({
      embeds: [new genEmbed().setDescription(`${kanal} kanalının bölgesi **${eski}** → **${hedef.name}** olarak değiştirildi.\nSes sunucusu ve IP adresi yenilendi, kanaldakiler otomatik olarak yeni sunucuya bağlanacak.`)]
    }).catch(err => { });
  }
};

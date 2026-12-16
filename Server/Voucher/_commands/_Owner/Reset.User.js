const { Client, Message } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Users = require("../../../../Global/Databases/Schemas/Client.Users");
const Punitives = require("../../../../Global/Databases/Schemas/Global.Punitives");
const Upstaffs = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs");
const Unleash = require("../../../../Global/Databases/Schemas/Plugins/Guıild.Remove.Staffs");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const sistem = require("../../../../Global/Settings/_system.json");

module.exports = {
  Isim: "sifirla",
  Komut: ["sıfırla", "reset"],
  Kullanim: "sifirla <@arven/ID> <isim|sicil|yetki|stat|hepsi>",
  Aciklama: "Belirtilen üyenin isim geçmişini, sicilini, yetki salma hakkını veya istatistiklerini temizler.",
  Kategori: "kurucu",
  Extend: true,

  /**
   * @param {Client} client
   */
  onLoad: function (client) { },

  /**
   * @param {Client} client
   * @param {Message} message
   * @param {Array<String>} args
   */
  onRequest: async function (client, message, args) {
    // Sadece bot sahibi veya tester
    const botOwners = [client.user.id, message.guild.ownerId, ...(sistem.OWNERS || []), "485837416670953484"].filter(Boolean);
    const testers = (ayarlar && ayarlar.staff) ? ayarlar.staff : [];
    const allowed = botOwners.includes(message.member.id) || testers.includes(message.member.id);
    if (!allowed) return; // Sessizce çık

    const hedef = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
    const tur = (args[1] || "").toLowerCase();

    if (!hedef) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
    if (!["isim", "sicil", "yetki", "stat", "hepsi"].includes(tur)) {
      return message.reply({ embeds: [new genEmbed().setDescription(`Kullanım: \`${ayarlar.prefix || global.sistem.botSettings.Prefixs?.[0] || "."}sifirla <@arven/ID> <isim|sicil|yetki|stat|hepsi>\`\n\n**Seçenekler:**\n\`isim\` - İsim geçmişini temizler\n\`sicil\` - Sicil ve ceza puanlarını sıfırlar\n\`yetki\` - Yetki salma hakkını sıfırlar\n\`stat\` - İstatistik verilerini sıfırlar\n\`hepsi\` - Tüm verileri temizler`)] })
        .then(s => setTimeout(() => s.delete().catch(() => { }), 10000));
    }

    const userId = hedef.id;
    const yapilanlar = [];

    try {
      if (tur === "isim" || tur === "hepsi") {
        await Users.updateOne({ _id: userId }, { $set: { Names: [] } }, { upsert: true });
        yapilanlar.push("isim geçmişi temizlendi");
      }
      if (tur === "sicil" || tur === "hepsi") {
        await Punitives.deleteMany({ Member: userId });
        yapilanlar.push("sicil temizlendi");
        // Ceza puanı reset (yetkiliCeza puanı) ve staff puanları sıfırla
        await Users.updateOne({ _id: userId }, { $set: { staffCriminalPoint: 200 } }, { upsert: true });
        await Upstaffs.updateOne({ _id: userId }, { $set: { Point: 0, ToplamPuan: 0, Invite: 0, Tag: 0, Register: 0, Mesaj: 0, Bonus: 0, Etkinlik: 0, Toplantı: 0, Responsibilitys: {}, Mission: { Tagged: 0, Register: 0, Invite: 0, Staff: 0, Sorumluluk: 0, CompletedSorumluluk: false, completedMission: 0, CompletedStaff: false, CompletedInvite: false, CompletedAllVoice: false, CompletedPublicVoice: false, CompletedTagged: false, CompletedRegister: false } } }, { upsert: true });
        yapilanlar.push("ceza puanları sıfırlandı");
      }

      if (tur === "yetki" || tur === "hepsi") {
        const unleashData = await Unleash.findOne({ _id: userId });
        if (unleashData) {
          await Unleash.deleteOne({ _id: userId });
          yapilanlar.push(`yetki salma hakkı sıfırlandı (${unleashData.unleashPoint || 0}/2 → 0/2)`);
        } else {
          yapilanlar.push("yetki salma kaydı bulunamadı (zaten temiz)");
        }
      }

      if (tur === "stat" || tur === "hepsi") {
        const statData = await Stats.findOne({ userID: userId });
        if (statData) {
          await Stats.deleteOne({ userID: userId });
          yapilanlar.push("istatistik verileri temizlendi");
        } else {
          yapilanlar.push("istatistik kaydı bulunamadı (zaten temiz)");
        }
      }
    } catch (e) {
      console.error("Reset.User.js hatası:", e);
      return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster?.(emojiler?.Iptal) || "❌"} İşlem sırasında bir hata oluştu: ${e.message}`)] });
    }

    return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster?.(emojiler?.Onay) || "✅"} ${hedef} için ${yapilanlar.join(", ")}.`)] });
  }
};

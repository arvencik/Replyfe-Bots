const { Client, Message, PermissionFlagsBits, ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
	Isim: "kayıtsız-temizle",
	Komut: ["kayitsiz-temizle", "kayıtsızperm-temizle", "unreg-clean"],
	Kullanim: "kayıtsız-temizle",
	Aciklama: "Erkek/Kadın rolü olup üzerinde kayıtsız rol(ler)i bulunan üyelerden kayıtsız rol(ler)ini kaldırır.",
	Kategori: "Yönetim",
	Extend: true,

	/**
	 * @param {Client} client
	 * @param {Message} message
	 * @param {Array<String>} args
	 */
	onRequest: async function (client, message, args) {
		// Yetki kontrolü (Yönetici veya sunucu sahibi ya da staff listesinde olmalı)
		if (!message.member.permissions.has(PermissionFlagsBits.Administrator) && message.guild.ownerId != message.member.id && !(global.ayarlar && Array.isArray(global.ayarlar.staff) && global.ayarlar.staff.includes(message.member.id))) {
			return message.reply({ content: `Bu komutu kullanmak için yeterli yetkiye sahip değilsin!` });
		}

		const embed = new genEmbed();

		// Tüm üyeleri önbelleğe al
		await message.guild.members.fetch().catch(() => {});

		// Erkek/Kadın rolü olan ve üzerinde kayıtsız rol(ler) bulunan üyeleri filtrele
		let hedefUyeler = message.guild.members.cache.filter(uye => {
			if (uye.user.bot) return false;
			if (!uye.manageable) return false;
			const kayitsizVar = Array.isArray(roller?.kayıtsızRolleri) && roller.kayıtsızRolleri.some(r => uye.roles.cache.has(r));
			const cinsiyetli = (Array.isArray(roller?.erkekRolleri) && roller.erkekRolleri.some(r => uye.roles.cache.has(r))) || (Array.isArray(roller?.kadınRolleri) && roller.kadınRolleri.some(r => uye.roles.cache.has(r)));
			return kayitsizVar && cinsiyetli;
		});

		if (hedefUyeler.size === 0) {
			return message.reply({ embeds: [embed.setDescription(`Üzerinde erkek/kadın rolü olup hâlâ kayıtsız rol(ler)i bulunan üye bulunamadı.`)] });
		}

		let basarili = 0;
		let basarisiz = 0;

		for (const uye of hedefUyeler.values()) {
			try {
				const kaldirilacaklar = roller.kayıtsızRolleri.filter(r => uye.roles.cache.has(r));
				if (kaldirilacaklar.length > 0) {
					await uye.roles.remove(kaldirilacaklar).catch(() => {});
					basarili++;
				}
			} catch (e) {
				basarisiz++;
			}
		}

		return message.channel.send({ embeds: [
			embed.setDescription(`Toplam ${hedefUyeler.size} üyeden kayıtsız rol(ler)i kaldırma işlemi tamamlandı.\n${appEmoji("wortex_Onay") || "✅"} Başarılı: **${basarili}**\n${appEmoji("wortex_Iptal") || "❌"} Başarısız: **${basarisiz}**`)
		] }).then(s => setTimeout(() => s.delete().catch(() => {}), 15000)).catch(() => {});
	}
};



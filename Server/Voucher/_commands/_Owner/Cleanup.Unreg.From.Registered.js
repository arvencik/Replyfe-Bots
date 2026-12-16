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
		// Yetki: owner, staff veya ADMINISTRATOR
		const isOwner = message.guild?.ownerId === message.member.id || (global.sistem?.OWNERS || []).includes(message.member.id);
		const isStaff = Array.isArray(global.ayarlar?.staff) && global.ayarlar.staff.includes(message.member.id);
		const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator);
		if (!isOwner && !isStaff && !isAdmin) return;

		const startMsg = await message.reply({ content: `${appEmoji("loading") || "⏳"} Kayıtsız rol(leri) temizleniyor, lütfen bekleyin...` }).catch(() => {});
		const embed = new genEmbed();

		// Üyeleri önbelleğe al
		await message.guild.members.fetch().catch(() => {});

		let hedefUyeler = message.guild.members.cache.filter(uye => {
			if (uye.user.bot) return false;
			if (!uye.manageable) return false;
			const kayitsizVar = Array.isArray(roller?.kayıtsızRolleri) && roller.kayıtsızRolleri.some(r => uye.roles.cache.has(r));
			const cinsiyetli = (Array.isArray(roller?.erkekRolleri) && roller.erkekRolleri.some(r => uye.roles.cache.has(r))) || (Array.isArray(roller?.kadınRolleri) && roller.kadınRolleri.some(r => uye.roles.cache.has(r)));
			return kayitsizVar && cinsiyetli;
		});

		if (hedefUyeler.size === 0) {
			if (startMsg) startMsg.delete().catch(() => {});
			return message.reply({ embeds: [embed.setDescription(`Üzerinde erkek/kadın rolü olup hâlâ kayıtsız rol(ler)i bulunan üye bulunamadı.`)] });
		}

		let basarili = 0;
		let basarisiz = 0;
		let islenen = 0;
		const kayitsizList = Array.isArray(roller?.kayıtsızRolleri) ? roller.kayıtsızRolleri : [];

		// İlerleme güncellemesi için periyodik edit
		let progressTimer;
		if (startMsg && hedefUyeler.size > 50) {
			progressTimer = setInterval(() => {
				startMsg.edit({ content: `${appEmoji("loading") || "⏳"} İşlem sürüyor... (${islenen}/${hedefUyeler.size}) ${appEmoji("wortex_Onay") || "✅"} ${basarili} | ${appEmoji("wortex_Iptal") || "❌"} ${basarisiz}` }).catch(() => {});
			}, 5000);
		}

		try {
			for (const uye of hedefUyeler.values()) {
				try {
					const kaldirilacaklar = kayitsizList.filter(r => uye.roles.cache.has(r));
					if (kaldirilacaklar.length > 0) {
						await uye.roles.remove(kaldirilacaklar).catch(() => { basarisiz++; });
						basarili++;
					}
				} catch (e) {
					basarisiz++;
				}
				islenen++;
				// Oranlı yavaşlatma (rate limit güvenliği)
				if (islenen % 5 === 0) await new Promise(r => setTimeout(r, 300));
			}
		} finally {
			if (progressTimer) clearInterval(progressTimer);
		}

		if (startMsg) startMsg.delete().catch(() => {});
		return message.channel.send({ embeds: [
			embed.setDescription(`Toplam ${hedefUyeler.size} üyeden kayıtsız rol(ler)i kaldırma işlemi tamamlandı.\n${appEmoji("wortex_Onay") || "✅"} Başarılı: **${basarili}**\n${appEmoji("wortex_Iptal") || "❌"} Başarısız: **${basarisiz}**`)
		] }).then(s => setTimeout(() => s.delete().catch(() => {}), 15000)).catch(() => {});
	}
};



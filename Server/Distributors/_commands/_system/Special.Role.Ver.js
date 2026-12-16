const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const SpecialRole = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Special.Roles");

module.exports = {
    Isim: "special",
    Komut: ["özelrol", "specialrol", "spver"],
    Kullanim: "special <@bgul/ID>",
    Aciklama: "Belirtilen kullanıcıya özelrol verir ve görevlerini başlatır.",
    Kategori: "kurucu",
    Extend: true,

    onRequest: async function (client, message, args) {
        if (!roller.kurucuRolleri.some(x => message.member.roles.cache.has(x)) && !message.member.permissions.has(8n)) {
            let errorMsg = await message.reply({ content: "Bu komutu kullanmak için gerekli yetkiye sahip değilsiniz." });
            setTimeout(() => { if (errorMsg && errorMsg.delete) errorMsg.delete().catch(err => { }) }, 5000);
            return;
        }

        let üye = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!üye) {
            let userMsg = await message.reply({ content: "Lütfen geçerli bir kullanıcı belirtin." });
            setTimeout(() => { if (userMsg && userMsg.delete) userMsg.delete().catch(err => { }) }, 5000);
            return;
        }

        if (!ayarlar.specialRol) {
            let roleMsg = await message.reply({ content: "Sistemde ayarlanmış bir özel rol bulunamadı." });
            setTimeout(() => { if (roleMsg && roleMsg.delete) roleMsg.delete().catch(err => { }) }, 5000);
            return;
        }

        if (üye.roles.cache.has(ayarlar.specialRol)) {
            await üye.roles.remove(ayarlar.specialRol).catch(() => { });

            const components = [
                new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.Iptal)} Özel Rol Alındı\n${üye} kullanıcısının ${message.guild.roles.cache.get(ayarlar.specialRol)} rolü ve görevleri iptal edildi.`),
                    )
            ];

            let takeMsg = await message.reply({
                components: components,
                flags: (MessageFlags.IsComponentsV2 || 32768)
            });
            setTimeout(() => { if (takeMsg && takeMsg.delete) takeMsg.delete().catch(err => { }) }, 20000);

            let logKanalı = message.guild.kanalBul("rol-al-log");
            if (logKanalı) {
                logKanalı.send({
                    content: `**Özel Rol Alındı**\n\n${üye} kullanıcısının özel rolü ${message.author} tarafından geri alındı.\n\n${message.guild.emojiGöster(emojiler.miniicon)} **Geri Alınan Rol:** ${message.guild.roles.cache.get(ayarlar.specialRol)}\n${message.guild.emojiGöster(emojiler.miniicon)} **Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`
                });
            }
            return;
        }

        let istatistikVeri = await Stats.findOne({ guildID: message.guild.id, userID: üye.id });
        let başlangıçSes = istatistikVeri ? istatistikVeri.totalVoiceStats : 0;
        let başlangıçMesaj = istatistikVeri ? istatistikVeri.totalChatStats : 0;

        await SpecialRole.updateOne({ guildID: message.guild.id, userID: üye.id }, {
            $set: {
                giverID: message.author.id,
                date: Date.now(),
                voiceStat: başlangıçSes,
                chatStat: başlangıçMesaj
            }
        }, { upsert: true });

        await üye.roles.add(ayarlar.specialRol).catch(() => { });

        const components = [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.onay)} Özel Rol Verildi\n${üye} kullanıcısına ${message.guild.roles.cache.get(ayarlar.specialRol)} rolü tanımlandı.\n\n### ${message.guild.emojiGöster(emojiler.saat)} Haftalık Görevler\n ${message.guild.emojiGöster(emojiler.miniicon)} **Ses:** \`${ayarlar.specialStask || 0} Saat\`\n ${message.guild.emojiGöster(emojiler.miniicon)} **Mesaj:** \`${ayarlar.specialMtask || 0} Adet\``),
                )
        ];

        let giveMsg = await message.reply({
            components: components,
            flags: (MessageFlags.IsComponentsV2 || 32768)
        });
        setTimeout(() => { if (giveMsg && giveMsg.delete) giveMsg.delete().catch(err => { }) }, 20000);

        let logKanalı = message.guild.kanalBul("rol-ver-log");
        if (logKanalı) {
            logKanalı.send({
                content: `**Özel Rol Verildi**\n\n${üye} kullanıcısına ${message.author} tarafından özel rol verildi.\n\n${message.guild.emojiGöster(emojiler.miniicon)} **Verilen Rol:** ${message.guild.roles.cache.get(ayarlar.specialRol)}\n${message.guild.emojiGöster(emojiler.miniicon)} **Ses Başlangıç:** \`${(başlangıçSes / (1000 * 60 * 60)).toFixed(2)} Saat\`\n${message.guild.emojiGöster(emojiler.miniicon)} **Mesaj Başlangıç:** \`${başlangıçMesaj} Mesaj\`\n${message.guild.emojiGöster(emojiler.miniicon)} **Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`
            });
        }
    }
};

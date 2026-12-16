const { ContainerBuilder, TextDisplayBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize, PermissionFlagsBits } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const SpecialRole = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Special.Roles");

module.exports = {
    Isim: "specialstat",
    Komut: ["özelstatistik", "özelstat", "specialstat", "spstat", "sps"],
    Kullanim: "specialstat",
    Aciklama: "Özel rol görevlerinizdeki ilerlemenizi gösterir.",
    Kategori: "stat",
    Extend: true,
    Everyone: true,

    onRequest: async function (client, message, args) {
        if (!global.ayarlar || !global.emojiler) return;
        let ayarlar = global.ayarlar;
        let emojiler = global.emojiler;

        let üye = message.mentions.members.first() || message.guild.members.cache.get(args[0]) || message.member;

        if (!üye.roles.cache.has(ayarlar.specialRol)) {
            let errorMsg = await message.reply({ content: `${üye.id === message.member.id ? "Özel rolünüz bulunmuyor." : "Belirttiğiniz kullanıcının özel rolü bulunmuyor."}` });
            setTimeout(() => { if (errorMsg && errorMsg.delete) errorMsg.delete().catch(err => { }) }, 5000);
            return;
        }

        if (üye.id !== message.member.id) {
            let yetkiliKontrol = (ayarlar.staff && ayarlar.staff.includes(message.member.id)) ||
                (global.sistem.OWNERS && global.sistem.OWNERS.includes(message.member.id)) ||
                (roller.kurucuRolleri && roller.kurucuRolleri.some(rol => message.member.roles.cache.has(rol))) ||
                message.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!yetkiliKontrol) {
                let errorMsg = await message.reply({ content: "Başkalarının özel rol istatistiklerine bakmak için yetkili olmalısınız." });
                setTimeout(() => { if (errorMsg && errorMsg.delete) errorMsg.delete().catch(err => { }) }, 5000);
                return;
            }
        }

        let özelVeri = await SpecialRole.findOne({ guildID: message.guild.id, userID: üye.id });
        if (!özelVeri) {
            let errorMsg = await message.reply({ content: `${üye.id === message.member.id ? "Özel rol veriniz bulunamadı." : "Belirttiğiniz kullanıcının özel rol verisi bulunamadı."} Lütfen bir yetkiliye danışın.` });
            setTimeout(() => { if (errorMsg && errorMsg.delete) errorMsg.delete().catch(err => { }) }, 5000);
            return;
        }

        let istatistikVeri = await Stats.findOne({ guildID: message.guild.id, userID: üye.id });
        let güncelSes = istatistikVeri ? istatistikVeri.totalVoiceStats : 0;
        let güncelMesaj = istatistikVeri ? istatistikVeri.totalChatStats : 0;

        let sesFarkı = güncelSes - özelVeri.voiceStat;
        let mesajFarkı = güncelMesaj - özelVeri.chatStat;

        let hedefSes = (Number(ayarlar.specialStask) || 0) * 1000 * 60 * 60;
        let hedefMesaj = Number(ayarlar.specialMtask) || 0;

        let sesYüzde = hedefSes > 0 ? Math.min(100, (sesFarkı / hedefSes) * 100) : 100;
        let mesajYüzde = hedefMesaj > 0 ? Math.min(100, (mesajFarkı / hedefMesaj) * 100) : 100;

        const progresBarYüzde = (yüzde, guild) => {
            let doluluk = Math.floor(yüzde / 10);
            let bar = "";
            let progressStart = (yüzde > 0 ? guild.emojiGöster(emojiler.Terfi.başlamaBar) : guild.emojiGöster(emojiler.Terfi.başlangıçBar));

            if (doluluk === 0) {
                bar += progressStart;
                bar += guild.emojiGöster(emojiler.Terfi.boşBar).repeat(8);
                bar += guild.emojiGöster(emojiler.Terfi.boşBitişBar);
            } else if (doluluk >= 10) {
                bar += guild.emojiGöster(emojiler.Terfi.başlamaBar);
                bar += guild.emojiGöster(emojiler.Terfi.doluBar).repeat(8);
                bar += guild.emojiGöster(emojiler.Terfi.doluBitişBar);
            } else {
                bar += guild.emojiGöster(emojiler.Terfi.başlamaBar);
                bar += guild.emojiGöster(emojiler.Terfi.doluBar).repeat(doluluk - 1);
                bar += guild.emojiGöster(emojiler.Terfi.boşBar).repeat(9 - doluluk);
                bar += guild.emojiGöster(emojiler.Terfi.boşBitişBar);
            }
            return bar;
        };

        const components = [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.Stat)} Özel Rol İstatistikleri\n${üye} kullanıcısının haftalık special görev ilerlemesi aşağıda listelenmiştir;`),
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ${message.guild.emojiGöster(emojiler.Görev.Ses)} Ses Aktifliği\n${progresBarYüzde(sesYüzde, message.guild)} %${sesYüzde.toFixed(1)}\n\`${(sesFarkı / (1000 * 60 * 60)).toFixed(1)} / ${ayarlar.specialStask || 0} Saat\``),
                )
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ${message.guild.emojiGöster(emojiler.Görev.Mesaj)} Mesaj Aktifliği\n${progresBarYüzde(mesajYüzde, message.guild)} %${mesajYüzde.toFixed(1)}\n\`${mesajFarkı} / ${ayarlar.specialMtask || 0} Mesaj\``),
                )
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                )
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${message.guild.emojiGöster(emojiler.miniicon)} Özel rolü korumak için görevleri tamamlamayı unutmayın! **Bitiş:** <t:${Math.floor((özelVeri.date + (7 * 24 * 60 * 60 * 1000)) / 1000)}:R>`),
                )
        ];

        let x = await message.reply({
            components: components,
            flags: (MessageFlags.IsComponentsV2 || 32768)
        });
        setTimeout(() => { if (x && x.delete) x.delete().catch(err => { }) }, 30000);
    }
};

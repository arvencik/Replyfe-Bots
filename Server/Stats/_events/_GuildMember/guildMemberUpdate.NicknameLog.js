const { AuditLogEvent, EmbedBuilder } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require('../../../../Global/Init/Embed');
const sendLog = require('../../../../Global/Functions/Logger.Helper');

// Global flag - bot nickname işlemi yaparken döngüyü engelle
let isProcessingNickname = false;

module.exports = async (oldMember, newMember) => {
    // Nickname değişikliği kontrolü
    if (oldMember.nickname === newMember.nickname) return;

    // Bot kontrolü
    if (newMember.user.bot) return;

    // Guard kontrolü
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({ guildID: newMember.guild.id })

    const client = newMember.client || global.client;
    if (!client) return;

    // Audit log'dan işlemi yapanı bul
    let entry = await newMember.guild.fetchAuditLogs({
        limit: 1,
        type: AuditLogEvent.MemberUpdate
    }).then(audit => audit.entries.first());

    // Bot tarafından yapılan değişiklikleri kontrol et
    if (entry && entry.executor && (entry.executor.bot || entry.executor.id === client.user.id)) return;
    if (isProcessingNickname) return;

    // entry.executor null olabilir, kontrol ekleyelim
    const executorId = (entry && entry.executor) ? entry.executor.id : newMember.id;
    const isSelfChange = executorId === newMember.id;

    // Guard açıksa koruma yap
    if (Data && Data.nicknameGuard) {
        // Beyaz liste kontrolü (Bot Owners, Bot Staff, unManageable/Dokunulmaz, fullAccess, memberAccess)
        // client.checkMember artık bu grupları doğru şekilde kontrol ediyor.
        let isProtected = await client.checkMember(executorId, "member", "Sağ-Tık İsim Değiştirme!");

        if (isProtected) {
            // Beyaz listedeki kişi - Log at ve çık
            const state = isSelfChange ? "Kendi İsmini Değiştirme" : "Sağ-Tık Değiştirme";
            await Users.updateOne({ _id: newMember.id }, { $push: { "Names": { Staff: executorId, Name: newMember.nickname || newMember.user.username, State: state, Date: Date.now() } } }, { upsert: true })

            const isimLogEmbed = new EmbedBuilder()
                .setColor("Blue")
                .setDescription(`${newMember} (__${newMember.id}__) üyesinin ismi \`${oldMember.nickname || newMember.user.username} => ${newMember.nickname || newMember.user.username}\` olarak ${entry && entry.executor ? `${entry.executor} (__${entry.executor.id}__)` : "kendisi"} tarafından **${global.tarihsel(Date.now())}** güncellendi.`);
            
            sendLog({
                guildID: newMember.guild.id,
                channelName: "isim-log",
                content: { embeds: [isimLogEmbed] },
                type: "embed"
            }).catch(() => {});
            return;
        }

        // İzinsiz değişiklik - İsim geri yükle
        const newNickname = newMember.nickname || newMember.user.username;
        const oldNickname = oldMember.nickname || newMember.user.username;

        isProcessingNickname = true;
        try {
            await newMember.setNickname(oldNickname);
        } catch (err) {
            console.error(`[GUARD_NICKNAME] Nickname geri yüklenemedi:`, err);
        } finally {
            setTimeout(() => { isProcessingNickname = false; }, 1000);
        }

        const executorInfo = entry && entry.executor ? `${entry.executor} (__${entry.executor.id}__)` : `Bilinmeyen/Kendi (__${newMember.id}__)`;

        const guardEmbed = new EmbedBuilder()
            .setColor("Yellow")
            .setTitle("Sunucuda İzinsiz İsim Değiştirme!")
            .setDescription(`**Hedef Üye:** ${newMember} (__${newMember.id}__)\n**İşlem Yapan:** ${executorInfo}\n**İşlem:** İzinsiz İsim Değiştirme\n**Eski İsim:** \`${oldNickname}\`\n**Yeni İsim:** \`${newNickname}\`\n\n**Sonuç:** İsim değişikliği geri alındı.\n\n---\n**${global.tarihsel(Date.now())}**`);

        let loged = newMember.guild.kanalBul("guard-log");
        if (loged) await loged.send({ embeds: [guardEmbed] }).catch(err => { });
        const owner = await newMember.guild.fetchOwner();
        if (owner) owner.send({ embeds: [guardEmbed] }).catch(err => { });

        client.processGuard({
            type: "İzinsiz İsim Değiştirme!",
            target: executorId,
            member: newMember.id,
        })
        return;
    } else {
        // Guard kapalıysa normal log işlemi yap
        if (entry && entry.executor && !entry.executor.bot) {
            // Son 5 saniye içinde yapılan değişiklikleri kontrol et
            if (entry.createdTimestamp <= Date.now() - 5000) return;

            const oldNickname = oldMember.nickname || newMember.user.username;
            const newNickname = newMember.nickname || newMember.user.username;

            await Users.updateOne(
                { _id: newMember.id },
                { $push: { "Names": { Staff: entry.executor.id, Name: newNickname, State: isSelfChange ? "Kendi İsmini Değiştirme" : "Sağ-Tık Değiştirme", Date: Date.now() } } },
                { upsert: true }
            );

            const isimLogEmbed = new genEmbed()
                .setColor("Blue")
                .setDescription(`${newMember} (__${newMember.id}__) üyesinin ismi \`${oldNickname} => ${newNickname}\` olarak ${entry.executor} (__${entry.executor.id}__) tarafından **${global.tarihsel(Date.now())}** güncellendi.`);
            
            sendLog({
                guildID: newMember.guild.id,
                channelName: "isim-log",
                content: { embeds: [isimLogEmbed] },
                type: "embed"
            }).catch(() => {});
        }
    }
}

module.exports.config = {
    Event: "guildMemberUpdate"
}

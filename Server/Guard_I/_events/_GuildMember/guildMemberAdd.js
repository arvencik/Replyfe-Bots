const { GuildMember, AuditLogEvent, EmbedBuilder } = require("discord.js");
const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');

/**
* @param {GuildMember} member
*/

module.exports = async (member) => {
    // ── RİSK SKORU: Yeni hesap kontrolü (mevcut bot-guard mantığından bağımsız) ──
    if (!member.user.bot) {
        const RiskScore = require('../../../../Global/Functions/RiskScore.Helper');
        RiskScore.getSettings(member.guild.id).then(settings => {
            if (!settings.newAccount?.enabled) return;
            const accountAge = Date.now() - member.user.createdTimestamp;
            if (accountAge < settings.newAccount.days * 86400000) {
                RiskScore.addRiskPoint(member, 'newAccount', { id: client.user.id }, `Yeni Hesap (< ${settings.newAccount.days} gün)`).catch(() => {});
            }
        }).catch(() => {});
    }

    // lean() ile hızlı sorgu - sadece read-only
    const Data = await Guard.findOne({ guildID: member.guild.id }).lean();
    if (Data && !Data.botGuard) return;
    let entry = await member.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd }).then(audit => audit.entries.first());
    if (!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000 || await client.checkMember(entry.executor.id, "bot", "Sunucuya Bot Ekleme!")) return;
    client.punitivesAdd(entry.executor.id, "jail")
    client.punitivesAdd(member.id, "ban")
    client.allPermissionClose(entry.executor, "Üye Eklendi")

    const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
    const guardEmbed = new EmbedBuilder()
        .setColor("Yellow")
        .setTitle("Sunucuya Bot Eklendi!")
        .setDescription(`**Eklenen Bot:** ${member} (\`${member.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Bot Ekleme\n\n**Sonuç:** Eklenen bot ve ekleyen üye cezalandırıldı.\n\n---\n\`\`\`\n${timestamp}\n\`\`\``);

    // Log ve owner bildirimi paralel
    const loged = member.guild.kanalBul("guard-log");
    const ownerPromise = member.guild.fetchOwner().catch(() => null);

    if (loged) loged.send({ embeds: [guardEmbed] }).catch(() => { });

    const owner = await ownerPromise;
    if (owner) owner.send({ embeds: [guardEmbed] }).catch(() => { });
    client.processGuard({
        type: "Bot Ekleme!",
        target: entry.executor.id,
        member: member.id,
    })
}

module.exports.config = {
    Event: "guildMemberAdd"
}

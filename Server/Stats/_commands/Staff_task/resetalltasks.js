const { Client, Message, MessageFlags, TextDisplayBuilder, ContainerBuilder } = require("discord.js");
const Tasks = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Tasks');
const TaskSelectors = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.TaskSelectors');

module.exports = {
    Isim: "görevlerisıfırla",
    Komut: ["görevlerisıfırla", "tumgorevlerisifirla"],
    Kullanim: "görevlerisıfırla",
    Aciklama: "Tüm görevleri sıfırlar ve veritabanındaki tüm görevleri temizler.",
    Kategori: "stat",
    Extend: true,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        // Check if user has administrator permissions
        const { PermissionFlagsBits } = require("discord.js");
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: "Bu komutu sadece yöneticiler kullanabilir." });
        }

        try {
            // Confirm action with user
            if (!args[0] || args[0].toLowerCase() !== 'onay') {
                return message.reply({
                    content: "Tüm görevleri sıfırlamak istediğinize emin misiniz? Bu işlem geri alınamaz.\nOnaylamak için `.görevlerisıfırla onay` komutunu kullanın."
                });
            }

            console.log(`[RESET ALL TASKS] Starting complete task reset by ${message.author.tag} (${message.author.id})`);

            // Get counts before reset for reporting
            const totalTasksBefore = await Tasks.countDocuments({});
            const totalSelectorsBefore = await TaskSelectors.countDocuments({});
            const activeTasksBefore = await Tasks.countDocuments({ Active: true });

            // 1. COMPLETELY DELETE all tasks from Tasks collection
            const deleteTasksResult = await Tasks.deleteMany({});
            console.log(`[RESET ALL TASKS] Deleted ${deleteTasksResult.deletedCount} tasks from Tasks collection`);

            // 2. COMPLETELY DELETE all task selectors from TaskSelectors collection
            const deleteSelectorsResult = await TaskSelectors.deleteMany({});
            console.log(`[RESET ALL TASKS] Deleted ${deleteSelectorsResult.deletedCount} task selectors from TaskSelectors collection`);

            // 3. Reset user staff mission data (optional - uncomment if needed)
            // const Upstaffs = require('../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
            // const resetStaffResult = await Upstaffs.updateMany(
            //     {},
            //     { 
            //         $set: { 
            //             "Mission.Register": 0,
            //             "Mission.Invite": 0,
            //             "Mission.Mesaj": 0,
            //             "Mission.Ses": 0,
            //             "Mission.CompletedRegister": false,
            //             "Mission.CompletedInvite": false,
            //             "Mission.CompletedMesaj": false,
            //             "Mission.CompletedSes": false
            //         }
            //     }
            // );
            // console.log(`[RESET ALL TASKS] Reset mission data for ${resetStaffResult.modifiedCount} staff members`);

            // Send detailed success message
            const successContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${appEmoji("Block") || "🗑️"} **TÜM GÖREVLER TAMAMEN SIFIRLANDI!** ${appEmoji("Block") || "🗑️"}\n\n${appEmoji("Chart") || "📊"} **İstatistikler:**\n• Toplam ${totalTasksBefore} görev silindi\n• ${activeTasksBefore} aktif görev silindi\n• ${totalSelectorsBefore} görev seçici kaydı silindi\n\n${appEmoji("wortex_Onay") || "✅"} **Sonuç:**\n• Tüm görevler veritabanından tamamen kaldırıldı\n• Tüm görev seçici kayıtları temizlendi\n• Kullanıcılar artık sıfırdan görev seçebilir\n\n${appEmoji("unlam") || "⚠️"} **Uyarı:** Bu işlem geri alınamaz!`))
                .setAccentColor(0x000000);

            return message.reply({
                components: [successContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error('Error resetting all tasks:', error);
            return message.reply({ content: "Görevler sıfırlanırken bir hata oluştu. Lütfen konsolu kontrol edin." });
        }
    }
};
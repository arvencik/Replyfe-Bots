const {
    Client,
    Message,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ThumbnailBuilder,
    SectionBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    PermissionFlagsBits
} = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Tasks = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Tasks');
const TaskSelectors = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.TaskSelectors');
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const InviteData = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const GuildSettings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const emojiler = require("../../../../Global/Settings/_emojis.json");


const getEmoji = (guild, emoji) => {
    let res = guild.emojiGöster(emoji);
    if (!res || res === '#EmojiBulunamadı') return undefined;
    if (typeof res === 'object' && res.id) return { id: res.id, name: res.name, animated: !!res.animated };
    if (typeof res === 'string') {
        if (res.includes(":") || /^\d{17,20}$/.test(res)) return res;
        return undefined;
    }
    return undefined;
};

module.exports = {
    Isim: "gorevpanel",
    Komut: ["gorevpanel", "görev-panel"],
    Kullanim: "gorevpanel <#kanal>",
    Aciklama: "Görev seçimi panelini belirtilen kanala gönderir.",
    Kategori: "stat",
    Extend: true,

    onLoad: function (client) {
        const interactionHandler = async (interaction) => {
            if (!interaction.isButton()) return;
            if (!["task_message", "task_voice", "task_invite", "task_register", "task_info"].includes(interaction.customId)) return;
            if (interaction.replied || interaction.deferred) return;

            const { member, guild, user } = interaction;

            // Check if user is staff
            const staffData = await Upstaffs.findOne({ _id: user.id });
            if (!staffData) {
                return interaction.reply({ content: "Bu özelliği sadece yetkililer kullanabilir.", flags: MessageFlags.Ephemeral });
            }

            if (interaction.customId === "task_info") {
                return interaction.reply({
                    content: "Görev sistemi hakkında bilgi:\n- Alınan görevler haftalık olarak yenilenebilir.\n- Görev puanları yetki atlamanıza yardımcı olur.\n- Mevcut görevinizi `.görevlerim` komutu ile görebilirsiniz.",
                    flags: MessageFlags.Ephemeral
                });
            }

            // Check how many active tasks the user has
            const activeTasksCount = await Tasks.countDocuments({ Users: user.id, Active: true });
            if (activeTasksCount >= 2) {
                return interaction.reply({ content: "Aynı anda en fazla 2 aktif göreviniz olabilir! Lütfen önce mevcut görevlerinizden birini tamamlayın veya iptal edin.", flags: MessageFlags.Ephemeral });
            }

            // Task difficulty settings
            const guildSettings = await GuildSettings.findOne({ guildID: guild.id });
            const ayarlar = guildSettings ? guildSettings.Ayarlar : {};

            let difficulty = "altYönetim";
            if (ayarlar.üstYönetimRolleri && member.roles.cache.some(r => ayarlar.üstYönetimRolleri.includes(r.id))) difficulty = "üstYönetim";
            else if (ayarlar.yönetimRolleri && member.roles.cache.some(r => ayarlar.yönetimRolleri.includes(r.id))) difficulty = "yönetim";

            const taskDifficulties = {
                altYönetim: {
                    task_message: { count: 500, reward: 10 },
                    task_voice: { hours: 10, reward: 15 },
                    task_invite: { count: 5, reward: 20 },
                    task_register: { count: 10, reward: 25 }
                },
                yönetim: {
                    task_message: { count: 1000, reward: 20 },
                    task_voice: { hours: 20, reward: 30 },
                    task_invite: { count: 10, reward: 40 },
                    task_register: { count: 20, reward: 50 }
                },
                üstYönetim: {
                    task_message: { count: 2000, reward: 40 },
                    task_voice: { hours: 40, reward: 60 },
                    task_invite: { count: 20, reward: 80 },
                    task_register: { count: 40, reward: 100 }
                }
            };

            const selectedTask = taskDifficulties[difficulty][interaction.customId];
            const taskType = interaction.customId.replace("task_", "");

            // Görev alındığı andaki istatistikler – ilerleme sadece bundan sonra yapılanlara göre hesaplanır
            const currentStats = await Stats.findOne({ guildID: guild.id, userID: user.id });
            const currentInvites = await InviteData.findOne({ userID: user.id }) || { total: 0 };
            const currentUserData = await Users.findOne({ _id: user.id });
            const currentRegisterCount = (currentUserData && currentUserData.Records) ? Object.keys(currentUserData.Records).length : 0;

            const startingStats = {
                message: Number(currentStats?.totalChatStats) || 0,
                voice: Number(currentStats?.totalVoiceStats) || 0,
                invite: Number(currentInvites.total) || 0,
                register: Number(currentRegisterCount) || 0
            };

            // Create new task
            const newTask = new Tasks({
                guildID: guild.id,
                roleID: member.roles.highest.id,
                Active: true,
                Date: Date.now(),
                Time: Date.now() + (1000 * 60 * 60 * 24 * 7), // 7 days duration
                Users: [user.id],
                Reward: selectedTask.reward || 0,
                [taskType === "message" ? "countTasks" :
                    taskType === "voice" ? "publicVoice" :
                        taskType === "invite" ? "Invite" :
                            "Register"]: selectedTask.count || (selectedTask.hours * 3600000),
                StartingStats: startingStats
            });

            const savedTask = await newTask.save();

            // Update user's task selector
            await TaskSelectors.updateOne(
                { _id: user.id },
                {
                    $set: {
                        activeTask: savedTask._id,
                        taskType: taskType,
                        lastTaskSelection: Date.now()
                    }
                },
                { upsert: true }
            );

            await interaction.reply({
                content: `${guild.emojiGöster(emojiler.Onay)} Başarıyla **${taskType === "message" ? "Mesaj" : taskType === "voice" ? "Ses" : taskType === "invite" ? "Davet" : "Kayıt"}** görevi aldınız!\nİlerleyişinizi \`.görevlerim\` komutu ile takip edebilirsiniz.`,
                flags: MessageFlags.Ephemeral
            });
        };

        if (global._taskPanelHandler) {
            client.off("interactionCreate", global._taskPanelHandler);
        }
        global._taskPanelHandler = interactionHandler;
        client.on("interactionCreate", global._taskPanelHandler);
    },

    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: "Bu komutu sadece yöneticiler kullanabilir." });
        }

        let channel = message.mentions.channels.first() || message.guild.channels.cache.get(args[0]);
        if (!channel) {
            channel = message.channel;
        }

        const guild = message.guild;

        try {
            const container = new ContainerBuilder();

            const niceGifURL = 'https://cdn.discordapp.com/attachments/448816367198666753/1250151556548923392/nice.gif?';
            const guildIconURL = guild.iconURL({ extension: 'png', size: 256 }) || 'https://cdn.discordapp.com/embed/avatars/0.png';
            const thumbnailGuild = new ThumbnailBuilder().setURL(guildIconURL);

            // Üst: nice.gif
            container.addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(niceGifURL))
            );
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            container.addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `# ${guild.emojiGöster(emojiler.kupaAltin)}  Görev Seçim Paneli\n` +
                            `Aşağıdaki butonları kullanarak kendinize uygun bir görev seçebilirsiniz.\n\n` +
                            `${guild.emojiGöster(emojiler.Görev.Mesaj)} **Mesaj Görevi:** Belirlenen miktarda mesaj gönderin.\n` +
                            `${guild.emojiGöster(emojiler.Görev.Ses)} **Ses Görevi:** Ses odalarında aktiflik gösterin.\n` +
                            `${guild.emojiGöster(emojiler.Görev.Yetkili)} **Davet Görevi:** Sunucuya yeni üyeler kazandırın.\n` +
                            `${guild.emojiGöster(emojiler.uye)} **Kayıt Görevi:** Yeni gelen üyelerin kaydını gerçekleştirin.\n\n` +
                            `*Göreviniz 7 gün boyunca geçerli kalacaktır.*`
                        )
                    )
                    .setThumbnailAccessory(thumbnailGuild)
            );
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            // Butonlar + emojiler (gorevlerim/emojiler ile aynı)
            const buttonRow = new ActionRowBuilder();
            const btnConfigs = [
                { id: "task_message", label: "Mesaj Görevi", emoji: emojiler.Görev.Mesaj },
                { id: "task_voice", label: "Ses Görevi", emoji: emojiler.Görev.Ses },
                { id: "task_invite", label: "Davet Görevi", emoji: emojiler.Görev.Yetkili },
                { id: "task_register", label: "Kayıt", emoji: emojiler.uye },
                { id: "task_info", label: "Bilgi", emoji: emojiler.Görev.OK }
            ];

            for (const config of btnConfigs) {
                const btn = new ButtonBuilder()
                    .setCustomId(config.id)
                    .setLabel(config.label)
                    .setStyle(ButtonStyle.Secondary);
                const em = getEmoji(guild, config.emoji);
                if (em) btn.setEmoji(typeof em === 'object' ? em.id : em);
                buttonRow.addComponents(btn);
            }

            container.addActionRowComponents(buttonRow);

            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent('*Görevlerin ilerlemesi otomatik olarak takip edilir ve veritabanına gerçek zamanlı olarak yazılır.*')
            );

            // Alt: nice.gif
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            container.addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(niceGifURL))
            );

            await channel.send({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });

            await message.reply({ content: `${guild.emojiGöster(emojiler.Onay)} Panel başarıyla gönderildi: ${channel}` });

        } catch (error) {
            console.error('Error sending task panel:', error);
            if (error.errors) console.error('Detailed errors:', JSON.stringify(error.errors, null, 2));
            await message.reply({ content: " Panel gönderilirken bir hata oluştu. Logları kontrol edin." });
        }
    }
};
const { Client, Message, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ButtonStyle, Collection, PermissionFlagsBits, ChannelType, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const voiceCollection = new Collection()
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Private = require('../../../../Global/Databases/Schemas/Plugins/Guild.Private.Rooms.js');
const { VoiceChannels, TextChannels, CategoryChannels, Roles } = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Sync");
let vkKategori = "1008826074592968779"
let dcKategori = "1008826046105260113"
let aktiviteKategori = "964168000997572678"
let fetch = globalThis.fetch || require("undici").fetch;

let check_user = new Map();

const dcmodal = require('discord-modals');
const {
    Modal,
    TextInputComponent,
    showModal
} = dcmodal;module.exports = {
    Isim: "yapayzeka-kayit",
    Komut: ["yapayzeka-kayit"],
    Kullanim: "",
    Aciklama: "",
    Kategori: "-",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {
        client.on('interactionCreate', async i => {
            if (i.customId != "yapayzekakayit" || !i.guild) return;
            let user = i.guild.members.cache.get(i.user.id)
            if (!user) return;

            // Check if AI registration is disabled first
            const _findServer = await GUILDS_SETTINGS.findOne({ guildID: i.guild.id });
            const _set = _findServer?.Ayarlar;

            if (!_set || !_set.yapayzekakayit) {
                return await i.reply({
                    content: `${i.guild.emojiGöster(emojiler.Iptal)} Yapay zeka kayıt sistemi şu anda devre dışı! Lütfen ses teyit vererek kayıt olun.`,
                    flags: MessageFlags.Ephemeral
                });
            }

            if (roller.erkekRolleri.some(x => user.roles.cache.has(x))) return i.reply({ content: `Kayıtlı olduğunuz için kayıt edemiyorum!`, flags: MessageFlags.Ephemeral })
            if (roller.kadınRolleri.some(x => user.roles.cache.has(x))) return i.reply({ content: `Kayıtlı olduğunuz için kayıt edemiyorum!`, flags: MessageFlags.Ephemeral })
            if (ayarlar.taglıalım && ayarlar.taglıalım != false && !user.user.username.includes(ayarlar.tag) && !user.roles.cache.has(roller.boosterRolü) && !user.roles.cache.has(roller.vipRolü)) return i.reply({ content: `Taglı-Alım modu açık olduğu için tagımızı alarak tekrar deneyin. Bu sonuç için üzgünüz!`, flags: MessageFlags.Ephemeral })
            if (user.permissions.has(PermissionFlagsBits.Administrator)) return i.reply({ content: `Yönetici yetkisine sahip olduğunuz için kayıt işlemi yapılamaz!`, flags: MessageFlags.Ephemeral });
            if (check_user.has(i.user.id)) return i.reply({ content: `Şuan da işleminiz gerçekleştiriliyor neden sabırsız davranıyorsun?`, flags: MessageFlags.Ephemeral });

            check_user.set(i.user.id, true)
            const reply = await i.reply({ content: `İşleminiz baya uzun sürebilir. Bu işlem yapılırken lütfen bekleyiniz!`, flags: MessageFlags.Ephemeral });

            try {
                const API_ENDPOINT = `https://api2.wortex.xyz/api/user?id=${i.user.id}`;
                const response = await fetch(API_ENDPOINT, { signal: AbortSignal.timeout(8000) }).catch(() => null);

                if (!response || !response.ok) {
                    check_user.delete(i.user.id);
                    return await i.editReply({
                        content: `${i.guild.emojiGöster(emojiler.Iptal)} API bağlantısında bir sorun oluştu. Lütfen ses teyit vererek kayıt olun.`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                const data = await response.json();

                if (!data || !data.TopName || !data.TopAge || !data.TopSex) {
                    check_user.delete(i.user.id);
                    return await i.editReply({
                        content: `${i.guild.emojiGöster(emojiler.Iptal)} Yapay zeka tarafından onay verilmediniz. Lütfen ses teyit vererek kayıt olun!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Minimum yaş kontrolü
                const minYas = ayarlar.minYaş || 15; // Varsayılan minimum yaş 15
                if (parseInt(data.TopAge) < minYas) {
                    check_user.delete(i.user.id);
                    return await i.editReply({ content: `Üzgünüm, yaşınız sunucumuzun minimum yaş sınırının (${minYas}) altında olduğu için otomatik kayıt yapılamıyor. Lütfen ses teyit vererek kayıt olun.`, flags: MessageFlags.Ephemeral });
                }

                let setName = ayarlar.isimyas ? `${data.TopName} | ${data.TopAge}` : `${data.TopName}`;
                let gender = data.TopSex.toLowerCase() === 'erkek' ? "Erkek" : data.TopSex.toLowerCase() === 'kadın' ? "Kadın" : null;

                if (!gender) {
                    check_user.delete(i.user.id);
                    return await i.editReply({ content: `İsminizin iki farklı cinsiyeti bulunması nedeniyle. Kayıt edemiyorum ama isminizi ve yaşınızı belirttim ses odalarımıza girerek kayıt olabilirsiniz.`, flags: MessageFlags.Ephemeral })
                }

                // Rolleri ver
                let rolver = gender == "Erkek" ? roller.erkekRolleri : roller.kadınRolleri;
                let rol = rolver.map(x => user.guild.roles.cache.get(x)).join(",");
                await user.recordSetRoles(rolver);

                // İsmi güncelle
                let finalNickname = setName;
                try {
                    if (ayarlar.type) {
                        if (user.user.username.includes(ayarlar.tag)) {
                            finalNickname = `${ayarlar.tag} ${setName}`;
                        } else if (ayarlar.tagsiz) {
                            finalNickname = `${ayarlar.tagsiz} ${setName}`;
                        }
                    } else if (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                        finalNickname = `${ayarlar.tagsiz} ${setName}`;
                    }
                    if (user.manageable) {
                        await user.setNickname(finalNickname);
                    }
                } catch (err) {
                    console.error(`[RENAME] Nickname değiştirilemedi:`, err);
                }

                // Database'e kaydet - user için
                await Users.updateOne({ _id: user.id },
                    { $set: { "Name": setName, "Gender": gender, "Registrant": "yapayzeka" }, $push: { "Names": { Staff: "", Name: setName, State: rol, Date: Date.now() } } },
                    { upsert: true });

                // Yapayzeka istatistikleri
                await Users.updateOne(
                    { _id: "yapayzeka" },
                    { $push: { "Records": { User: user.id, Name: setName, Gender: gender, Age: data.TopAge, Date: Date.now() } } },
                    { upsert: true }
                );

                // Kayıt log
                let kayıtLog = user.guild.kanalBul("kayıt-log");
                if (kayıtLog) kayıtLog.send({ embeds: [new genEmbed().setDescription(`${user} isimli üye Yapay Zeka tarafından <t:${String(Date.now()).slice(0, 10)}:R> **${gender}** olarak \`${user.guild.name}\` sunucusuna kayıt edildi.`)] });

                // Yapayzeka log
                let updatedData = await Users.findOne({ _id: "yapayzeka" });
                let newTotal = updatedData?.Records?.length || 0;
                let newErkek = updatedData?.Records?.filter(x => x.Gender === "Erkek").length || 0;
                let newKadin = updatedData?.Records?.filter(x => x.Gender === "Kadın").length || 0;

                let regEmbed = new genEmbed()
                    .setColor(gender === "Erkek" ? "BLUE" : "#FF69B4")
                    .setImage("https://cdn.discordapp.com/attachments/996903857084960778/1220468372697907370/x.gif")
                    .setDescription(`
${i.guild.emojiGöster(emojiler.uye)} **Yapayzeka İstatistikleri**  ${i.guild.emojiGöster(emojiler.unlem)} **Yapayzeka'nın Kayıt Bilgileri**
${i.guild.emojiGöster(emojiler.Stat)} **Toplam Kayıt:** ${newTotal}  ${i.guild.emojiGöster(emojiler.miniicon)} **Kayıt Edilen Kullanıcı:** ${user}
${i.guild.emojiGöster(emojiler.Stat)} **Erkek Kayıt:** ${newErkek}  ${i.guild.emojiGöster(emojiler.miniicon)} **Kullanıcı'nın İsmi:** ${data.TopName}
${i.guild.emojiGöster(emojiler.Stat)} **Kadın Kayıt:** ${newKadin}  ${ayarlar.isimyas ? `${i.guild.emojiGöster(emojiler.miniicon)} **Kullanıcı'nın Yaşı:** ${data.TopAge}` : ""}
${gender === "Erkek" ? `${i.guild.emojiGöster(emojiler.erkekTepkiID)}` : `${i.guild.emojiGöster(emojiler.kadınTepkiID)}`} **Cinsiyet:** ${gender}  ${i.guild.emojiGöster(emojiler.miniicon)} **Tarih:** ${(i.guild && i.guild.tarihsel ? i.guild.tarihsel(Date.now()) : Date.now())}
                        `);

                let logChannel = user.guild.kanalBul("yapayzeka-log");
                if (logChannel) logChannel.send({ embeds: [regEmbed] });

                // Chat mesajı
                // Filtreleme mantığını düzelt: musicRooms içinde OLMAYAN kanalları al
                const filteredChannels = user.guild.channels.cache.filter(x => {
                    const isPublicCategory = x.parentId === kanallar.publicKategorisi;
                    const isVoiceChannel = x.type === ChannelType.GuildVoice;
                    const isNotSleepRoom = x.id !== kanallar.sleepRoom;
                    const isNotMusicRoom = !_statSystem.musicRooms || !_statSystem.musicRooms.some(kanal => x.id === kanal);

                    return isPublicCategory && isVoiceChannel && isNotSleepRoom && isNotMusicRoom;
                });

                // En az kişi olan kanala taşı (dengeli dağılım için)
                let seskanal = null;
                if (filteredChannels.size > 0) {
                    const channelsArray = Array.from(filteredChannels.values());
                    // Her kanaldaki üye sayısına göre sırala (en az kişi olan önce)
                    channelsArray.sort((a, b) => {
                        const aMembers = a.members ? a.members.size : 0;
                        const bMembers = b.members ? b.members.size : 0;
                        return aMembers - bMembers;
                    });
                    // En az kişi olan kanalı seç (eğer birden fazla en az kişi olan varsa random seç)
                    const minMembers = channelsArray[0].members ? channelsArray[0].members.size : 0;
                    const leastPopulatedChannels = channelsArray.filter(ch => (ch.members ? ch.members.size : 0) === minMembers);
                    seskanal = leastPopulatedChannels[Math.floor(Math.random() * leastPopulatedChannels.length)];
                }
                let chatkanalı = user.guild.channels.cache.get(kanallar.chatKanalı);
                let otomatikTaşıma = ayarlar.otomatikTaşıma || false;

                // Otomatik taşıma kontrolü - kayıt edildikten sonra kullanıcı ses kanalındaysa pub odalarına taşı
                if (otomatikTaşıma && seskanal) {
                    // Kullanıcı ID'sini ve guild'i sakla
                    const userId = user.id;
                    const guild = user.guild;
                    const targetChannel = seskanal;
                    setTimeout(async () => {
                        try {
                            // Kayıt edildikten sonra kullanıcıyı tekrar fetch et ve ses kanalını kontrol et
                            const member = await guild.members.fetch(userId).catch(() => null);

                            if (member && member.voice && member.voice.channel) {
                                const konfetiEmoji = member.guild.emojiGöster(emojiler.Konfeti) || "🎉";
                                const onayEmoji = member.guild.emojiGöster(emojiler.Onay) || "✅";
                                const yildizEmoji = member.guild.emojiGöster(emojiler.sarıYıldız) || "⭐";
                                const iconEmoji = member.guild.emojiGöster(emojiler.Icon) || member.guild.emojiGöster(emojiler.rubyBit) || "";

                                const welcomeContent = `## ${konfetiEmoji} Sunucumuza Hoşgeldiniz! ${konfetiEmoji}

${iconEmoji} **${ayarlar.serverName}** sunucusuna kayıt olduğunuz için teşekkür ederiz! ${onayEmoji}

${yildizEmoji} Kayıt işleminiz tamamlandıktan sonra ses kanalında bulunduğunuzdan dolayı **Bot** tarafından otomatik olarak <#${targetChannel.id}> odasına taşındınız.

${konfetiEmoji} Sana iyi sohbetler dilerim! ${konfetiEmoji}${konfetiEmoji}`;

                                const welcomeSection = new SectionBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(welcomeContent)
                                    )
                                    .setThumbnailAccessory(
                                        new ThumbnailBuilder({
                                            media: {
                                                url: member.guild.iconURL({ size: 512 }) || member.client.user.displayAvatarURL({ size: 512 })
                                            }
                                        })
                                    );

                                const welcomeContainer = new ContainerBuilder()
                                    .addSectionComponents(welcomeSection)
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                                    );

                                member.send({
                                    components: [welcomeContainer],
                                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                                }).catch(() => { })

                                await member.voice.setChannel(targetChannel).catch(() => { });
                            }
                        } catch (err) {
                            // Hata durumunda sessizce devam et
                        }
                    }, 3000);
                }

                if (kanallar.chatKanalı) {
                    let kanal = user.guild.channels.cache.get(kanallar.chatKanalı);
                    if (ayarlar.type) {
                        if (kanal) {
                            if (user.user.username.includes(ayarlar.tag)) kanal.send(`${i.guild.emojiGöster(emojiler.Konfeti)} ${user} ailemize katıldı! ailemize hoş geldin, İyi Eğlenceler.`).then(x => { setTimeout(() => { x.delete() }, 15250) })
                            if (!user.user.username.includes(ayarlar.tag)) kanal.send(`${i.guild.emojiGöster(emojiler.Konfeti)} ${user} aramıza katıldı! Sen de bizden biri olmak ister misin? O zaman ${ayarlar.serverName} tagı (\` ${ayarlar.tag} \`) almalısın, şimdiden iyi eğlenceler.`).then(x => { setTimeout(() => { x.delete() }, 20000) })
                        }
                    } else {
                        if (kanal) kanal.send(`:tada: ${user} ailemize katıldı! ailemize hoş geldin, İyi Eğlenceler.`).then(x => { setTimeout(() => { x.delete() }, 15250) })
                    }
                }

                // DM Bildirimi
                let dmEmbed = new genEmbed()
                    .setTitle(`${i.guild.name} Sunucusu - Yapayzeka Kayıt`)
                    .setDescription(`Merhaba ${data.TopName}! ${i.guild.emojiGöster(emojiler.Ayi)}\nSunucumuzda yapay zeka sistemimiz tarafından otomatik olarak kayıt edildiniz.\n\n${i.guild.emojiGöster(emojiler.Dans)} **Kayıt Bilgileriniz**\n${i.guild.emojiGöster(emojiler.miniicon)} İsim: \`${data.TopName}\`\n${ayarlar.isimyas ? `${i.guild.emojiGöster(emojiler.miniicon)} Yaş: \`${data.TopAge}\`\n` : ""}${i.guild.emojiGöster(emojiler.miniicon)} Cinsiyet: \`${gender}\`\n\nEğer bilgilerinizde bir yanlışlık varsa lütfen yetkililere bildirin.`)
                    .setColor(gender === "Erkek" ? "BLUE" : "PURPLE")
                    .setTimestamp();
                user.send({ embeds: [dmEmbed] }).catch(() => { });
                check_user.delete(i.user.id);


                await i.editReply({
                    content: `Hoş geldin! ${data.TopName}
Sunucumuza hoş geldiniz. Yapay zeka sistemi ile seni kaydettim.
Seni bekletmediğimiz ve seni yormadığımız için size minnettarız. İyi eğlenceler!
                    `, flags: MessageFlags.Ephemeral
                })

            } catch (error) {
                console.error('Kayıt işlemi sırasında bir hata oluştu:', error.message);
                check_user.delete(i.user.id);

                try {
                    await i.editReply({
                        content: `${i.guild.emojiGöster(emojiler.Iptal)} Yapay zeka kayıt sisteminde bir sorun oluştu. Lütfen ses teyit vererek kayıt olun!`,
                        flags: MessageFlags.Ephemeral
                    });
                } catch (editError) {
                    try {
                        await i.followUp({
                            content: `${i.guild.emojiGöster(emojiler.Iptal)} Yapay zeka kayıt sisteminde bir sorun oluştu. Lütfen ses teyit vererek kayıt olun!`,
                            flags: MessageFlags.Ephemeral
                        });
                    } catch (followUpError) {
                        console.error('Error sending error message:', followUpError);
                    }
                }
            }
        })
    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */
    onRequest: async function (client, message, args) {
        if (!ayarlar.yapayzekakayit) {
            try {
                const reply = await message.reply({
                    content: `${message.guild.emojiGöster(emojiler.Iptal)} Yapay zeka kayıt sistemi şu anda devre dışı! Sistem kapalı olduğu için buton oluşturulamıyor.`
                });

                setTimeout(async () => {
                    try {
                        if (reply && !reply.deleted) {
                            await reply.delete();
                        }
                    } catch (err) {
                        console.error('Error deleting message:', err);
                    }
                }, 5000);

                return;
            } catch (err) {
                console.error('Error sending message:', err);
                return;
            }
        }

        let Row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("yapayzekakayit")
                .setLabel('Kayıt Olmak İçin Tıklaa')
                .setEmoji("wortex_Onay")
                .setStyle(ButtonStyle.Secondary)
        )
        message.channel.send({
            content: `${message.guild.emojiGöster(emojiler.rubyBit)} **Yapay Zeka Kayıt Sistemine Hoş Geldiniz!** ${message.guild.emojiGöster(emojiler.rubyBit)}

Hoş geldiniz! Geçmiş verilerinizi güvenle kontrol ederek hızlı ve doğru bir şekilde kaydınızı gerçekleştiriyoruz. 
Kayıt işleminiz sorunsuz tamamlandıysa, keyifli vakit geçirmenizi dileriz!

Bir sorun mu yaşadınız? Ya da kayıt bilgilerinizde bir hata mı var? Endişelenmeyin, 
hemen Yetkililerle İletişime Geçin!

Hızlı Kayıt İçin: Aşağıdaki düğmeye tıklayarak diğer sunuculardaki bilgilerinizi kullanarak hızlıca kayıt olabilirsiniz.
Şimdiden iyi eğlenceler ve keyifli vakitler..! ${message.guild.emojiGöster(emojiler.Konfeti)}`, components: [Row]
        })
    }
};

function başHarfBüyült(string) {
    return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
}
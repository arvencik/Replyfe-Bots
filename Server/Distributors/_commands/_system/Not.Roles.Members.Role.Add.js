const { Client, Message, GatewayIntentBits, PermissionFlagsBits, PresenceUpdateStatus } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const system = require("../../../../Global/Settings/_system.json");
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Genders = require('../../../../Global/Settings/Genders.json');

// İlerleme çubuğu parçaları (uygulama emojileri, çizim anında çözülür)
const BAR = { EMPTY_START: "startEmpty", EMPTY_MIDDLE: "midEmpty", EMPTY_END: "endEmpty", FILLED_START: "startFill", FILLED_MIDDLE: "midFill", FILLED_END: "endFill" };

function createProgressBar(current, total, size = 20) {
    const progress = Math.round((current / total) * size);
    let bar = "";
    const part = (key) => `${appEmoji(BAR[key])}`;

    for (let i = 0; i < size; i++) {
        if (i === 0) {
            bar += part(i < progress ? "FILLED_START" : "EMPTY_START");
        } else if (i === size - 1) {
            bar += part(i < progress ? "FILLED_END" : "EMPTY_END");
        } else {
            bar += part(i < progress ? "FILLED_MIDDLE" : "EMPTY_MIDDLE");
        }
    }

    return bar;
}

module.exports = {
    Isim: "rolsüzver123",
    Komut: ["rolsüzver123"],
    Kullanim: "rolsüzver123",
    Aciklama: "Erkek ve kadın rolleri olmayan üyelere isim bazlı cinsiyet rolü verir",
    Kategori: "kurucu",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        let embed = new genEmbed()
        const kurucuRolleri = Array.isArray(global.roller?.kurucuRolleri) ? global.roller.kurucuRolleri : [];
        const kayitsizRolleri = Array.isArray(global.roller?.kayıtsızRolleri) ? global.roller.kayıtsızRolleri : [];
        const erkekRolleri = Array.isArray(global.roller?.erkekRolleri) ? global.roller.erkekRolleri : [];
        const kadınRolleri = Array.isArray(global.roller?.kadınRolleri) ? global.roller.kadınRolleri : [];

        if (!kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(global.cevaplar?.noyt || "Bu komutu kullanma yetkiniz yok.").then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        // Settings'ten ayarları al
        const _findServer = await Settings.findOne({ guildID: message.guild.id });
        const _set = _findServer?.Ayarlar || {};

        // Erkek ve kadın rolleri olmayan üyeleri bul
        const erkekRolIDs = erkekRolleri || [];
        const kadınRolIDs = kadınRolleri || [];

        let rolsuzuye = message.guild.members.cache.filter(m => {
            // Botları atla
            if (m.user.bot) return false;
            // Erkek veya kadın rolü olanları atla
            const hasErkek = erkekRolIDs.some(rol => m.roles.cache.has(rol));
            const hasKadın = kadınRolIDs.some(rol => m.roles.cache.has(rol));
            return !hasErkek && !hasKadın;
        });

        const totalMembers = rolsuzuye.size;
        let processedMembers = 0;
        let erkekCount = 0;
        let kadınCount = 0;
        let kayitsizCount = 0;

        if (totalMembers === 0) {
            return message.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(global.emojiler?.Iptal) || "❌"} İşlenecek üye bulunamadı!`)] }).then(msg => setTimeout(() => msg.delete().catch(err => { }), 5000));
        }

        // Get all bots from DISTS array
        const bots = system.TOKENS.SECURITY.DISTS.filter(token => token !== "");

        if (bots.length === 0) {
            return message.reply("DISTS'te bot bulunamadı!").then(msg => setTimeout(() => msg.delete().catch(err => { }), 5000));
        }

        // Create initial embed with progress bar
        const progressMessage = await message.channel.send({
            embeds: [embed.setImage("https://cdn.discordapp.com/attachments/996903857084960778/1220468372697907370/x.gif").setDescription(`Sunucuda erkek/kadın rolü olmayan \`${totalMembers}\` üyeye cinsiyet rolü verilmeye başlandı!\n\n${createProgressBar(0, totalMembers)}\nİşlenen: 0/${totalMembers}`)]
        });

        // Create bot clients for each token
        const botClients = await Promise.all(bots.map(async (token) => {
            try {
                const bot = new Client({
                    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
                    restTimeOffset: 0
                });
                await bot.login(token);
                // Set bot status to DND
                bot.user.setStatus(PresenceUpdateStatus.DoNotDisturb);
                return bot;
            } catch (error) {
                console.error(`Bot login hatası: ${error}`);
                return null;
            }
        }));

        // Filter out failed bot logins
        const activeBots = botClients.filter(bot => bot !== null);

        if (activeBots.length === 0) {
            return message.reply("Hiçbir bot bağlanamadı!").then(msg => setTimeout(() => msg.delete().catch(err => { }), 5000));
        }

        // Split members into chunks for parallel processing
        const memberArray = Array.from(rolsuzuye.values());
        const chunkSize = Math.ceil(memberArray.length / activeBots.length);
        const chunks = [];

        for (let i = 0; i < memberArray.length; i += chunkSize) {
            chunks.push(memberArray.slice(i, i + chunkSize));
        }

        // Process chunks in parallel
        await Promise.all(chunks.map(async (chunk, index) => {
            const currentBot = activeBots[index % activeBots.length];

            try {
                const guild = await currentBot.guilds.fetch(message.guild.id);
                if (!guild) {
                    console.error(`Bot sunucuya erişemedi: ${currentBot.user.tag}`);
                    return;
                }

                // Process members in the chunk
                for (const member of chunk) {
                    try {
                        const targetMember = await guild.members.fetch(member.id);
                        if (targetMember) {
                            // İsimden cinsiyet tespiti
                            const displayName = targetMember.user.displayName || targetMember.user.username;
                            const genderMatch = Genders.Names.find(g =>
                                displayName.toLowerCase().includes(g.name.toLowerCase())
                            );

                            let verilecekRoller;
                            if (genderMatch) {
                                if (genderMatch.sex === "E" && erkekRolleri.length > 0) {
                                    verilecekRoller = erkekRolleri;
                                    erkekCount++;
                                } else if (genderMatch.sex === "K" && kadınRolleri.length > 0) {
                                    verilecekRoller = kadınRolleri;
                                    kadınCount++;
                                } else {
                                    verilecekRoller = kayitsizRolleri;
                                    kayitsizCount++;
                                }
                            } else {
                                // Genders.json'da eşleşme yoksa kayıtsız ver
                                verilecekRoller = kayitsizRolleri;
                                kayitsizCount++;
                            }

                            if (verilecekRoller && verilecekRoller.length > 0) {
                                await targetMember.roles.add(verilecekRoller);
                                processedMembers++;

                                // Update progress bar more frequently
                                if (processedMembers % 2 === 0 || processedMembers === totalMembers) {
                                    const progressBar = createProgressBar(processedMembers, totalMembers);
                                    await progressMessage.edit({
                                        embeds: [embed.setImage("https://cdn.discordapp.com/attachments/996903857084960778/1220468372697907370/x.gif").setDescription(`Sunucuda erkek/kadın rolü olmayan \`${totalMembers}\` üyeye cinsiyet rolü verilmeye başlandı!\n\n${progressBar}\nİşlenen: ${processedMembers}/${totalMembers}\n\n${appEmoji("erkek") || "👨"} Erkek: ${erkekCount} | ${appEmoji("kadin") || "👩"} Kadın: ${kadınCount} | ${appEmoji("Information") || "❓"} Kayıtsız: ${kayitsizCount}`)]
                                    });
                                }
                            }
                        }
                    } catch (err) {
                        console.error(`Üye işlenirken hata: ${member.id}`, err);
                    }
                }
            } catch (err) {
                console.error(`Sunucu erişim hatası: ${err}`);
            }
        }));

        // Final update with completed bar
        await progressMessage.edit({
            embeds: [embed.setImage("https://cdn.discordapp.com/attachments/996903857084960778/1220468372697907370/x.gif").setDescription(`İşlem tamamlandı! \`${processedMembers}\` üyeye rol verildi!\n\n${createProgressBar(totalMembers, totalMembers)}\n\n${appEmoji("erkek") || "👨"} Erkek: ${erkekCount} | ${appEmoji("kadin") || "👩"} Kadın: ${kadınCount} | ${appEmoji("Information") || "❓"} Kayıtsız: ${kayitsizCount}`)]
        });

        // Set all bots to offline and destroy them
        await Promise.all(activeBots.map(async (bot) => {
            try {
                await bot.user.setStatus(PresenceUpdateStatus.Invisible);
                await bot.destroy();
            } catch (err) {
                console.error(`Bot kapatma hatası: ${err}`);
            }
        }));

        // Delete the message after 7.5 seconds
        setTimeout(() => {
            progressMessage.delete().catch(err => { });
        }, 7500);

        const onayEmoji = message.guild.emojiGöster(global.emojiler?.Onay);
        if (onayEmoji) message.react(onayEmoji.id || onayEmoji);
    }
};
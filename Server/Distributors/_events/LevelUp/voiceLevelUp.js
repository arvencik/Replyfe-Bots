const { AttachmentBuilder, Collection, ChannelType } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const moment = require('moment');
const { registerFont } = require('canvas');
const path = require('path');

const FONTS_DIR = path.resolve(__dirname, '../../../Voucher/_commands/Economy/_fonts');
registerFont(path.join(FONTS_DIR, 'Outfit-Regular.ttf'), { family: 'Outfit' });
registerFont(path.join(FONTS_DIR, 'Outfit-SemiBold.ttf'), { family: 'Outfit SemiBold' });
registerFont(path.join(FONTS_DIR, 'Outfit-ExtraBold.ttf'), { family: 'Outfit ExtraBold' });
registerFont(path.join(FONTS_DIR, 'Outfit-Black.ttf'), { family: 'Outfit Black' });

function cleanUsername(name) {
    return name.replace(/[^\w\s\u00C0-\u024F\u0400-\u04FF\u011E\u011F\u0130\u0131\u015E\u015F\u00C7\u00E7\u00D6\u00F6\u00DC\u00FC._ -]/g, '').trim() || name.replace(/[^\x20-\x7E]/g, '').trim() || 'User';
}

const statRecods = new Collection();

client.on("clientReady", async () => {
    let guild = client.guilds.cache.get(sistem.SERVER.ID);
    if (!guild) return;
    guild.channels.cache.filter(e => e.type === ChannelType.GuildVoice && e.members.size > 0).forEach(channel => {
        channel.members.filter(member => member.user && !member.user.bot).forEach(member => {
            statRecods.set(member.id, Date.now());
        });
    });

    setInterval(() => {
        statRecods.each((value, key) => {
            voiceLevelCheck(key, Date.now() - value);
            statRecods.set(key, Date.now());
        });
    }, 10000);
});

module.exports = async (oldState, newState) => {
    if ((oldState.member && (!oldState.member.user || oldState.member.user.bot)) || (newState.member && (!newState.member.user || newState.member.user.bot))) return;

    if (!oldState.channelId && newState.channelId) {
        statRecods.set(oldState.id, Date.now());
    }

    if (oldState.channelId && !newState.channelId) {
        let data = statRecods.get(oldState.id);
        if (data) {
            let duration = Date.now() - data;
            voiceLevelCheck(oldState.id, duration);
            statRecods.delete(oldState.id);
        }
    } else if (oldState.channelId && newState.channelId) {
        let data = statRecods.get(oldState.id);
        if (data) {
            let duration = Date.now() - data;
            voiceLevelCheck(oldState.id, duration);
            statRecods.set(oldState.id, Date.now());
        }
    }
};

async function voiceLevelCheck(memberID, duration) {
    let datacikcik = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
    let guildData = datacikcik ? datacikcik.Ayarlar : null;
    if (guildData && guildData.seviyeSistemi) {
        await voiceXP(memberID, duration / 1000);
    }
}

async function voiceXP(id, xp) {
    let vXP = ((Math.random() * 0.025) + 0.001).toFixed(3);
    await Stats.updateOne({ guildID: sistem.SERVER.ID, userID: id }, { $inc: { "voiceXP": xp * vXP } }, { upsert: true });
    let _getStat = await Stats.findOne({ guildID: sistem.SERVER.ID, userID: id });
    if (_getStat) {
        let yeniLevel = _getStat.voiceLevel * 447;
        if (yeniLevel <= _getStat.voiceXP) {
            // XP'yi sıfırlamak yerine gerekli miktarı düşür
            let kalan = _getStat.voiceXP - yeniLevel;
            await Stats.updateOne({ guildID: sistem.SERVER.ID, userID: id }, { $inc: { "voiceLevel": 1 }, $set: { "voiceXP": kalan } }, { upsert: true });

            // Güncellenmiş veriyi çek
            _getStat = await Stats.findOne({ guildID: sistem.SERVER.ID, userID: id });

            const { Canvas } = require('canvas-constructor');
            const { loadImage } = require('canvas');
            const { join } = require('path');
            const guild = client.guilds.cache.get(sistem.SERVER.ID);
            if (!guild) return;
            const uye = guild.members.cache.get(id);
            if (!uye) return;

            let avatar;
            try {
                avatar = await loadImage(uye.user.displayAvatarURL({ forceStatic: true, extension: "png", size: 512 }));
            } catch (err) {
                try {
                    avatar = await loadImage(uye.user.defaultAvatarURL);
                } catch (e) {
                    avatar = await loadImage("https://cdn.discordapp.com/embed/avatars/0.png");
                }
            }

            const nextLevel = _getStat.voiceLevel + 1;

            // Configuration
            const width = 930;
            const height = 280;
            const canvas = new Canvas(width, height);

            // COLORS
            const colors = {
                bg: "#000000",
                cardBg: "#050505",
                accent: "#FFD700",
                textMain: "#FFFFFF",
                textDim: "#71717A"
            };

            // 1. Background
            canvas.setShadowColor(colors.accent)
                .setShadowBlur(5)
                .setColor("#111111")
                .printRoundedRectangle(5, 5, width - 10, height - 10, 35)
                .setShadowBlur(0);

            canvas.setColor(colors.cardBg)
                .printRoundedRectangle(10, 10, width - 20, height - 20, 30);

            // 2. Abstract Elements
            canvas.setColor("#0A0A0A")
                .printCircle(width, 0, 350)
                .printCircle(0, height, 200);

            // 3. Left Gold Stripe
            canvas.setColor(colors.accent)
                .printRoundedRectangle(10, 30, 8, height - 60, 4);

            // 4. Avatar Section
            const avatarX = 130;
            const avatarY = height / 2;
            const avatarRadius = 75;

            canvas.setShadowColor(colors.accent)
                .setShadowBlur(20)
                .setColor(colors.accent)
                .printCircle(avatarX, avatarY, avatarRadius);

            canvas.setShadowBlur(0);
            canvas.printCircularImage(avatar, avatarX, avatarY, avatarRadius - 4);

            // 5. Typography
            const textX = 240;

            // Header
            canvas.setColor(colors.accent)
                .setTextFont('bold 24px "Outfit ExtraBold"')
                .printText("SES SEVİYESİ ATLADIN!", textX, 90);

            // Username
            const displayName = cleanUsername(uye.user.username).toUpperCase().substring(0, 15);
            canvas.setColor(colors.textMain)
                .setTextFont('bold 55px "Outfit Black"')
                .printText(displayName, textX, 150);

            // Rewards
            canvas.setColor(colors.textDim)
                .setTextFont('22px "Outfit SemiBold"')
                .printText("Kazanılanlar:", textX, 200);

            let coinReward = 1250 * nextLevel;
            canvas.setColor("#22c55e")
                .printText(`+${coinReward.toLocaleString()} Coin`, textX + 150, 200);

            canvas.setColor(colors.textDim)
                .printText("•", textX + 320, 200);

            canvas.setColor(colors.accent)
                .printText("+1 Altın", textX + 340, 200);

            // 6. Level Badge (Right)
            const levelX = width - 150;
            const levelY = height / 2;

            canvas.setColor("#111111")
                .printCircle(levelX, levelY, 80);

            canvas.setColor("#000000")
                .setShadowColor(colors.accent)
                .setShadowBlur(10)
                .printCircle(levelX, levelY, 70)
                .setShadowBlur(0);

            canvas.setColor(colors.textMain)
                .setTextAlign("center")
                .setTextFont('bold 75px "Outfit Black"')
                .printText(nextLevel.toString(), levelX, levelY + 28);

            canvas.setColor(colors.accent)
                .setTextFont('bold 18px "Outfit ExtraBold"')
                .printText("LEVEL", levelX, levelY - 45);

            let attach = new AttachmentBuilder(canvas.toBuffer(), { name: "levelup-black-gold.png" });
            let kanal = uye.guild.kanalBul("🔔┃level-up");

            if (kanal) {
                kanal.send({
                    content: `**Tebrikler!** ${uye} (**\` ${_getStat.voiceLevel} -> ${_getStat.voiceLevel + 1} \`**)`,
                    files: [attach]
                }).then(async (msg) => {
                    await client.Economy.updateBalance(uye.id, Number(1250 * (_getStat.voiceLevel + 1)), "add", 1);
                    await client.Economy.updateBalance(uye.id, Number(1), "add", 0);
                    msg.react(appEmoji("KonfetiGif")).catch(err => { });
                });
            } else {
                await client.Economy.updateBalance(uye.id, Number(1250 * (_getStat.voiceLevel + 1)), "add", 1);
                await client.Economy.updateBalance(uye.id, Number(1), "add", 0);
            }

            // Level up işlemi tamamlandı, fonksiyonu sonlandır
            return;
        }
    }
}

module.exports.config = {
    Event: "voiceStateUpdate"
}
module.exports.voiceXP = voiceXP;

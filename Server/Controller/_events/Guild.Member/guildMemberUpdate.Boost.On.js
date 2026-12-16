const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require('../../../../Global/Init/Embed');
const { AttachmentBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Dosya yolunu belirtiyoruz
const gifPath = path.resolve(__dirname, '../../../Voucher/Assets/img/ekrem-abi-kolpacino.gif');

// Bot çalıştığında GIF dosyasının varlığını kontrol ediyoruz
if (!fs.existsSync(gifPath)) {
    console.warn(`\x1b[33m[WARN]\x1b[0m GIF dosyası bulunamadı: ${gifPath}`);
} else {
    console.log(`GIF dosyası bulundu: ${gifPath}`);
}

module.exports = async (oldMember, newMember) => {
    // Boost başladı mı kontrol et (premiumSince null/undefined'dan bir Date objesine geçti)
    // oldMember.premiumSince null veya undefined iken, newMember.premiumSince bir Date objesi olduğunda boost başlamış demektir
    if ((!oldMember.premiumSince || oldMember.premiumSince === null) && newMember.premiumSince) {
        try {
            // Client ve Settings'i al
            const client = newMember.client || global.client;
            if (!client || !client.Economy) {
                console.error('[Boost.On] Client veya Economy bulunamadı!');
                return;
            }

            // Settings'ten kanallar bilgisini al
            const _findServer = await Settings.findOne({ guildID: (global.sistem || sistem).SERVER.ID });
            if (!_findServer) {
                console.error('[Boost.On] Server ayarları bulunamadı!');
                return;
            }

            const kanallar = _findServer.Ayarlar;

            await client.Economy.updateBalance(newMember.id, 1, "add", 0);

            const boostCoinOdulu = (kanallar && typeof kanallar.boostCoinOdulu === "number") ? kanallar.boostCoinOdulu : 500000;
            if (boostCoinOdulu > 0) {
                await client.Economy.updateBalance(newMember.id, boostCoinOdulu, "add", 1);
            }

            if (!kanallar || !kanallar.chatKanalı) {
                console.error('[Boost.On] Kanallar veya chatKanalı bulunamadı!');
                return;
            }

            let kanalBul = newMember.guild.kanalBul(kanallar.chatKanalı);

            if (kanalBul) {
                // Eğer GIF dosyası mevcut değilse uyarı mesajı gönder
                if (!fs.existsSync(gifPath)) {
                    console.warn(`\x1b[33m[WARN]\x1b[0m Boost basıldı, ancak GIF dosyası bulunamadığı için gönderilemiyor: ${gifPath}`);
                    kanalBul.send(`${newMember}, Sunucumuza takviye yaptığınız için teşekkür ederiz, ancak hediye GIF'imiz şu anda mevcut değil.`);
                } else {
                    // Eğer GIF dosyası mevcutsa gönder
                    const gifAttachment = new AttachmentBuilder(gifPath);
                    kanalBul.send({
                        content: `${newMember}, Sunucumuza takviye yaptığınız için teşekkür ederiz.
Bizde sana ufak bir hediye vermek istedik. **+1 Altın${boostCoinOdulu > 0 ? ` & +${boostCoinOdulu.toLocaleString()} Coin` : ''}**
Ayrıca sunucumuzda bulunan ${newMember.guild.channels.cache.filter(x => !x.name.includes("log") && (x.name.includes("rol-al") || x.name.includes("rol-alma"))).map(x => x).join(", ")} kanallarına göz atmayı unutma.`,
                        files: [gifAttachment]
                    }).then(x => {
                        setTimeout(() => {
                            x.delete().catch(err => { });
                        }, 750000);
                    });
                }
            }
        } catch (error) {
            console.error('[Boost.On] Boost işlemi sırasında hata:', error);
        }
    }
}

module.exports.config = {
    Event: "guildMemberUpdate"
}

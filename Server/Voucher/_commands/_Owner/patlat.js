const { Client, Message } = require("discord.js");
module.exports = {
    Isim: "patlat",
    Komut: ["patlat"],
    Kullanim: ".patlat",
    Aciklama: "Sunucu imhasına geri sayım şakası yapar.",
    Kategori: "eğlence",
    Extend: true,
    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        // Sadece sunucu sahibi veya ownerlar kullanabilsin
        const botOwners = [
            message.guild?.ownerId,
            ...(global.sistem?.OWNERS || []),
            "485837416670953484"
        ].filter(Boolean);
        const allowed = botOwners.includes(message.member.id);
        if (!allowed) return;

        let msg = await message.channel.send("Sunucu imhasına son: 10");
        for (let i = 9; i >= 0; i--) {
            await new Promise(res => setTimeout(res, 1000));
            await msg.edit(`Sunucu imhasına son: ${i}`);
        }
        await new Promise(res => setTimeout(res, 1000));
        await msg.edit("Sunucunun rolleri ve kanalları kaldırılıyor...");
    }
};

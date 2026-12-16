const { Client, Message } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const sistem = require("../../../../Global/Settings/_system.json");

const Camera = require("../../../../Global/Databases/Schemas/Camera.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const Streamer = require("../../../../Global/Databases/Schemas/Plugins/Streamer.Session");
const Meeting = require("../../../../Global/Databases/Schemas/Plugins/Client.Guilds.Meetings");
const Invite = require("../../../../Global/Databases/Schemas/Global.Guild.Invites");
const Loca = require("../../../../Global/Databases/Schemas/Plugins/Guild.Locas");

module.exports = {
    Isim: "statsifirla",
    Komut: ["stathsifirla", "schemasifirla", "datasifirla", "verisifirla"],
    Kullanim: "statsifirla <schema-adi>",
    Aciklama: "Belirtilen MongoDB koleksiyonundaki tüm verileri sıfırlar.",
    Kategori: "kurucu",
    Extend: true,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const owners = sistem.OWNERS || [];
        if (!owners.includes(message.author.id)) return;

        const schemaName = args[0] ? args[0].toLowerCase() : null;

        if (!schemaName) {
            return message.reply({
                embeds: [new genEmbed().setDescription(`Lütfen sıfırlanacak schema adını belirtin.\n\n**Örnek:** \`.statsifirla camera\`\n\n**Kullanılabilir Seçenekler:**\n\`camera\`, \`stats\`, \`streamer\`, \`meeting\`, \`invite\`, \`loca\``)]
            }).then(s => setTimeout(() => s.delete().catch(() => { }), 10000));
        }
        let targetModel;
        let displayName;
        switch (schemaName) {
            case "camera":
            case "cameraschema":
                targetModel = Camera;
                displayName = "Kamera (Camera)";
                break;
            case "stats":
            case "stat":
            case "statschema":
                targetModel = Stats;
                displayName = "İstatistik (Stats)";
                break;
            case "streamer":
            case "streamerschema":
                targetModel = Streamer;
                displayName = "Yayıncı (Streamer)";
                break;
            case "meeting":
            case "meetingschema":
                targetModel = Meeting;
                displayName = "Toplantı (Meeting)";
                break;
            case "invite":
            case "inviteschema":
                targetModel = Invite;
                displayName = "Davet (Invite)";
                break;
            case "loca":
            case "locaschema":
                targetModel = Loca;
                displayName = "Loca/Özel Oda";
                break;
            default:
                return message.reply({
                    embeds: [new genEmbed().setDescription(`Belirtilen schema bulunamadı veya bu komutla sıfırlanmaya uygun değil.\n\n**Desteklenenler:** \`camera\`, \`stats\`, \`streamer\`, \`meeting\`, \`invite\`, \`loca\``)]
                }).then(s => setTimeout(() => s.delete().catch(() => { }), 10000));
        }
        try {
            const result = await targetModel.deleteMany({});
            return message.reply({
                embeds: [new genEmbed().setDescription(`${appEmoji("wortex_Onay") || "✅"} **${displayName}** koleksiyonundaki tüm veriler başarıyla sıfırlandı. (Silinen belge sayısı: **${result.deletedCount}**)`)]
            });
        } catch (err) {
            console.error(err);
            return message.reply({
                embeds: [new genEmbed().setDescription(`${appEmoji("wortex_Iptal") || "❌"} Bir hata oluştu: \`${err.message}\``)]
            });
        }
    }
};

const { Client, Message } = require("discord.js");
const path = require('path');

module.exports = {
    Isim: "welcome-restart",
    Komut: ["w-r","wrest","welrest","welcome-r"],
    Kullanim: "",
    Aciklama: "",
    Kategori: "-",
    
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
    try {
        let load = await message.reply({content: ` Hoş geldin botları yeniden başlatılıyor. Lütfen bekleyin...`});
        
        // voiceWelcome modülünü yeniden yükle ve çalıştır
        const welcomePath = require('path').join(__dirname, '../../../Controller/_events/Welcome/voiceWelcome.js');
        delete require.cache[require.resolve(welcomePath)];
        const startWelcomeBots = require(welcomePath);
        await startWelcomeBots();
        
        await load.edit({
            content: `Başarıyla hoş geldin botları yeniden başlatıldı. ${message.guild.emojiGöster(emojiler.Onay) || "✅"}`
        });
        
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : "✅").catch(err => {});
        
        setTimeout(() => {
            load.delete().catch(err => {});
        }, 7500);
        
    } catch (error) {
        console.error('[Welcome Restart] Hata:', error);
        message.reply({
            content: ` Hoş geldin botları yeniden başlatılırken bir hata oluştu: ${error.message}`
        }).catch(() => {});
    }
  }
};
const { MessageFlags } = require("discord.js");
const { Client, ContextMenuInteraction, EmbedBuilder, ApplicationCommandType  } = require("discord.js");
const moment = require('moment')
moment.locale("tr");
const ms = require("ms");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
    name: "Beğen/Beğenme 👍",
    type: ApplicationCommandType.Message,
    /**
     *
     * @param {Client} client
     * @param {ContextMenuInteraction} interaction
     * @param {String[]} args
     */
    run: async (client, int, args) => {
        console.log(int.targetId)
        let message = int
        let check = await client.users.fetch(message.targetMessage.author.id)
        let member = message.guild.members.cache.get(check.id)
        let author = message.guild.members.cache.get(int.user.id)
        let author_data = await Users.findOne({_id: author.id})
        let member_data = await Users.findOne({_id: member.id})
        if(member.id == author.id) return int.followUp({content: `${message.guild.emojiGöster(emojiler.Iptal)} Kendinizi beğenemezsiniz.`, flags: MessageFlags.Ephemeral})

        if(member_data.Likes.includes(author.id)) {
            await Users.updateOne({_id: member.id}, {
                $pull: {Likes: author.id}
            }, {upsert: true})
            await int.followUp({content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${member} isimli üyeyin beğenisini kaldırdınız.`, flags: MessageFlags.Ephemeral})
        } else {
            await Users.updateOne({_id: member.id}, {
                $push: {Likes: author.id}
            }, {upsert: true})
            await int.followUp({content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${member} isimli üyeyi beğendiniz.`, flags: MessageFlags.Ephemeral})
        }
       
    }
};
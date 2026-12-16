const { MessageFlags } = require("discord.js");
const { Message, EmbedBuilder, ApplicationCommandOptionType } = require("discord.js");

module.exports = async (interaction) => { 
    if (interaction.isChatInputCommand()) {
       // await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

        const cmd = client.slashcommands.get(interaction.commandName);
        if (!cmd)
            return interaction.followUp({ content: "Komut bulunamadı!" });

        const args = [];

        for (let option of interaction.options.data) {
            if (option.type === ApplicationCommandOptionType.Subcommand) {
                if (option.name) args.push(option.name);
                option.options?.forEach((x) => {
                    if (x.value) args.push(x.value);
                });
            } else if (option.value) args.push(option.value);
        }
        interaction.member = interaction.guild.members.cache.get(interaction.user.id);

        cmd.run(client, interaction, args);
    }

    if (interaction.isContextMenuCommand() || interaction.isUserContextMenuCommand() || interaction.isMessageContextMenuCommand()) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const command = client.slashcommands.get(interaction.commandName);
        if (command) command.run(client, interaction);
    }

};

module.exports.config = {
    Event: "interactionCreate"
};

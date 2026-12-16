const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const WELCOME_BUTTONS = {
  staffCall: { name: "support", fallback: '🔔' },
  names: { name: "staff_1", fallback: '👤' },
  record: { name: "Manage", fallback: '📋' },
};

// Botun uygulama emojisi varsa kullanılır; yoksa yedek unicode emoji
function getAppEmojiOrDefault(guild, emoji) {
  return guild?.emojiGöster?.(emoji.name) || emoji.fallback;
}

function buildWelcomeButtonRow({ guild, memberId, includeStaffCall }) {
  const buttons = [];

  if (includeStaffCall) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`welcome_yetkili_${memberId}`)
        .setLabel('Yetkili Çağır')
        .setEmoji(getAppEmojiOrDefault(guild, WELCOME_BUTTONS.staffCall))
        .setStyle(ButtonStyle.Secondary),
    );
  }

  buttons.push(
    new ButtonBuilder()
      .setCustomId(`welcome_isimler_${memberId}`)
      .setLabel('İsimler')
      .setEmoji(getAppEmojiOrDefault(guild, WELCOME_BUTTONS.names))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`welcome_sicil_${memberId}`)
      .setLabel('Sicil Geçmişi')
      .setEmoji(getAppEmojiOrDefault(guild, WELCOME_BUTTONS.record))
      .setStyle(ButtonStyle.Secondary),
  );

  return new ActionRowBuilder().addComponents(buttons);
}

module.exports = { buildWelcomeButtonRow };

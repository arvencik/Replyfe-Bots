const { EmbedBuilder, Message, Client } = require('discord.js')

class genEmbed extends EmbedBuilder {
  constructor(...opt) {
    super(opt)
    const client = global.client;
    if (client) {
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (guild) {
        this.setAuthor({ name: guild.name, iconURL: guild.iconURL() })
        this.setColor("Random")
      } else {
        this.setColor("Random")
      }
    } else {
      this.setColor("Random")
    }
  }

  setAuthor(options, iconURL) {
    if (options === null) {
      this.data.author = undefined;
      return this;
    }

    // Handle two-parameter call: setAuthor(name, iconURL)
    if (iconURL !== undefined && typeof options === 'string') {
      this.data.author = { name: String(options), icon_url: iconURL };
      return this;
    }

    // Handle single parameter (string or object)
    if (typeof options === 'string') {
      options = { name: options };
    }

    const { name, url, iconURL: icon } = options;
    this.data.author = { name: String(name), url, icon_url: icon };
    return this;
  }

  setColor(color) {
    if (color === 'Random') color = Math.floor(Math.random() * 16777215);
    if (typeof color === 'string') {
      const colorMap = {
        'Default': 0x000000, 'White': 0xFFFFFF, 'Aqua': 0x1ABC9C, 'Green': 0x57F287,
        'Blue': 0x3498DB, 'Yellow': 0xFEE75C, 'Purple': 0x9B59B6, 'LuminousVividPink': 0xE91E63,
        'Fuchsia': 0xEB459E, 'Gold': 0xF1C40F, 'Orange': 0xE67E22, 'Red': 0xED4245,
        'Grey': 0x95A5A6, 'Navy': 0x34495E, 'DarkAqua': 0x11806A, 'DarkGreen': 0x1F8B4C,
        'DarkBlue': 0x206694, 'DarkPurple': 0x71368A, 'DarkVividPink': 0xAD1457,
        'DarkGold': 0xC27C0E, 'DarkOrange': 0xA84300, 'DarkRed': 0x992D22,
        'DarkGrey': 0x979C9F, 'DarkerGrey': 0x7F8C8D, 'LightGrey': 0xBCC0C0,
        'DarkNavy': 0x2C3E50, 'Blurple': 0x5865F2, 'Greyple': 0x99AAB5,
        'DarkButNotBlack': 0x2C2F33, 'NotQuiteBlack': 0x23272A,
        // Uppercase variants for compatibility
        'YELLOW': 0xFEE75C, 'GREEN': 0x57F287, 'BLUE': 0x3498DB, 'RED': 0xED4245,
        'CYAN': 0x1ABC9C, 'ORANGE': 0xE67E22, 'PURPLE': 0x9B59B6
      };
      if (colorMap[color] !== undefined) color = colorMap[color];
      else if (/^#?[0-9a-f]{6}$/i.test(color)) color = parseInt(color.replace('#', ''), 16);
      else color = 0x000000;
    }
    this.data.color = color;
    return this;
  }

  setDescription(description) {
    this.data.description = String(description);
    return this;
  }

  addField(name, value, inline) {
    return this.addFields([{ name: String(name), value: String(value), inline: inline !== undefined ? inline : false }]);
  }

  setFooter(options, iconURL) {
    if (options === null) {
      this.data.footer = undefined;
      return this;
    }

    // Handle two-parameter call: setFooter(text, iconURL)
    if (iconURL !== undefined) {
      this.data.footer = { text: String(options), icon_url: iconURL };
      return this;
    }

    // Handle single parameter (string or object)
    if (typeof options === 'string') {
      options = { text: options };
    }

    const { text, iconURL: icon } = options;
    this.data.footer = { text: String(text), icon_url: icon };
    return this;
  }

  setComponents(components) {
    this.data.components = components.map(component =>
      typeof component.toJSON === 'function' ? component.toJSON() : component
    );
    return this;
  }
}

module.exports = { genEmbed }

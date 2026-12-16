const express = require("express");

class UserController {
  constructor(app, clients) {
    this.clients = clients;
    this.app = app;
    this.routes();
  }

  routes() {
    this.app.route("/api/user").get(this.getUser.bind(this));
  }

  getGender(name) {
    if (!name) return "";

    const lowerCaseNames = name.split(" ").map((name) => name.toLowerCase());
    const Genders = require("../../../Settings/Genders.json");
    const genders = Genders.Names.filter((entry) =>
      lowerCaseNames.includes(entry.name.toLowerCase())
    ).map((entry) => entry.sex);

    if (genders.length === 0) return "";

    if (
      genders[0] === "U" &&
      genders.length === 2 &&
      (genders[1] === "E" || genders[1] === "K")
    ) {
      return genders[1] === "E" ? "Erkek" : "Kadın";
    } else if (genders.every((gender) => gender === "U")) {
      return "";
    } else if (genders.every((gender) => gender === "K")) {
      return "Kadın";
    } else if (genders.every((gender) => gender === "E")) {
      return "Erkek";
    } else {
      return genders[0] === "E" ? "Erkek" : "Kadın";
    }
  }

  isValidName(name) {
    const Genders = require("../../../Settings/Genders.json");
    return Genders.Names.some(
      (entry) => entry.name.toLowerCase() === name.toLowerCase()
    );
  }

  async getUser(req, res) {
    const userId = req.query.id;
    if (!userId) {
      return res.status(400).send({ message: "Bir id belirtmelisin." });
    }
  
    try {
      const user = await this.findUserById(userId);
      if (user) {
        const userInfo = {
          UserName: user.username,
          UserGlobalName: user.globalName || user.username,
          UserAvatar: user.displayAvatarURL({ size: 4096 }) || null,
          UserBanner: user.banner ? user.bannerURL({ size: 4096 }) : null,
          UserBio: user.bio || "",
        };

        const guilds = await Promise.all(
          this.clients.map(async (client) => {
            const guildsArray = [];
            const allMembers = await Promise.all(
              client.guilds.cache.map(async (guild) => {
                try {
                  const member = await guild.members.fetch(userId);
                  if (member) {
                    return {
                      guildName: guild.name,
                      displayName: member.displayName,
                      guildId: guild.id,
                    };
                  }
                } catch (error) {
                  if (error.code !== 10007) {
                    console.error(`Error fetching member in guild ${guild.id}:`, error);
                  }
                }
                return null;
              })
            );
            return allMembers.filter((guild) => guild !== null);
          })
        ).then(arr => arr.flat());

        // Continue with name and age counting, gender, etc.
        const nameCounts = guilds.reduce((counts, guild) => {
          const nameKey = guild.displayName.replace(/[^a-zA-ZğüşıöçĞÜŞİÖÇ]/g, "");
          counts[nameKey] = (counts[nameKey] || 0) + 1;
          return counts;
        }, {});

        let topNames = Object.entries(nameCounts).sort((a, b) => b[1] - a[1])
          .slice(0, 6).map(([name]) => name);

        topNames = topNames.filter(name => this.isValidName(name));

        const topName = topNames.length ? topNames[0] : "";

        const ageCounts = guilds.reduce((counts, guild) => {
          const age = guild.displayName.replace(/\D/g, "");
          if (age) {
            counts[age] = (counts[age] || 0) + 1;
          }
          return counts;
        }, {});

        let topAges = Object.entries(ageCounts).sort((a, b) => b[1] - a[1])
          .slice(0, 6).map(([age]) => age);
        const topAge = topAges.length ? topAges[0] : "";

        const cinsiyet = this.getGender(topName);

        res.status(200).json({
          UserInfo: userInfo,
          displayNames: guilds.map(g => g.displayName),
          WhereNow: null,
          LastSeen: {
            Message: [],
            Voice: []
          },
          TopName: topName || "",
          TopAge: topAge !== "" ? parseInt(topAge) : "",
          TopSex: cinsiyet || "",
          GuildStaff: [],
          Guilds: guilds
        });
      } else {
        res.status(404).send({ status: false, message: "Belirlenen üye bulunamadı." });
      }
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).send({ status: false, message: "Internal server error" });
    }
  }
  
  async findUserById(userId) {
    for (const client of this.clients) {
      const guilds = Array.from(client.guilds.cache.values());
      const members = await Promise.all(
        guilds.map(async (guild) => {
          try {
            const member = await guild.members.fetch(userId);
            if (member) {
              return member;
            }
          } catch (error) {
            if (error.code !== 10007) {
              console.error(`Error fetching member in guild ${guild.id}:`, error);
            }
          }
          return null;
        })
      );
      const user = members.find(member => member !== null);
      if (user) return user;
    }
    return null;
  }
}

module.exports = { UserController };

const { Client, Collection, GatewayIntentBits, Partials, ActivityType } = require("discord.js");
const fs = require('fs')
const { bgBlue, black, green } = require("chalk");
require('../Init/Env.Loader'); // .env kaldirildi, ayarlar _system.json'dan okunur
const _sistemCore = require("../Settings/_system.json");
require("../Settings/patchSistemOwners").applyOwnersPatch(_sistemCore);
if (process.env.TOKEN_ROLESYNC) _sistemCore.TOKENS.ROLESYNC = process.env.TOKEN_ROLESYNC;
if (process.env.TOKEN_VOUCHER) _sistemCore.TOKENS.Voucher = process.env.TOKEN_VOUCHER;
if (process.env.TOKEN_CONTROLLER) _sistemCore.TOKENS.CONTROLLER = process.env.TOKEN_CONTROLLER;
if (process.env.TOKEN_STATBOT) _sistemCore.TOKENS.STATBOT = process.env.TOKEN_STATBOT;
if (process.env.TOKEN_LOGGER) _sistemCore.TOKENS.LOGGER = process.env.TOKEN_LOGGER;
if (process.env.TOKEN_SECURITY_MAIN) _sistemCore.TOKENS.SECURITY.MAIN = process.env.TOKEN_SECURITY_MAIN;
if (process.env.TOKEN_SECURITY_ONE) _sistemCore.TOKENS.SECURITY.SEC_ONE = process.env.TOKEN_SECURITY_ONE;
if (process.env.TOKEN_SECURITY_TWO) _sistemCore.TOKENS.SECURITY.SEC_TWO = process.env.TOKEN_SECURITY_TWO;
if (process.env.TOKEN_SECURITY_DISTS) _sistemCore.TOKENS.SECURITY.DISTS = process.env.TOKEN_SECURITY_DISTS.split(',');
if (process.env.TOKEN_WELCOME_1) _sistemCore.TOKENS.WELCOME.WELCOMES[0] = process.env.TOKEN_WELCOME_1;
if (process.env.TOKEN_WELCOME_2) _sistemCore.TOKENS.WELCOME.WELCOMES[1] = process.env.TOKEN_WELCOME_2;
if (process.env.TOKEN_WELCOME_3) _sistemCore.TOKENS.WELCOME.WELCOMES[2] = process.env.TOKEN_WELCOME_3;
if (process.env.TOKEN_WELCOME_4) _sistemCore.TOKENS.WELCOME.WELCOMES[3] = process.env.TOKEN_WELCOME_4;
if (process.env.TOKEN_WELCOME_5) _sistemCore.TOKENS.WELCOME.WELCOMES[4] = process.env.TOKEN_WELCOME_5;
if (process.env.GEMINI_API_KEY) _sistemCore.GEMINI_API_KEY = process.env.GEMINI_API_KEY;
global.sistem = global.system = _sistemCore;
const { GUILD } = require('../../Global/Init/Settings');
const { glob } = require("glob");
const { promisify } = require("util");
const globPromise = promisify(glob);
require("../../Global/Functions/Dates"); // Load Dates to define tarihsel global function

class LOGGER extends Client {
    constructor(...options) {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent,
            ],
            partials: [
                Partials.Message,
                Partials.Channel,
                Partials.GuildMember,
            ],
            presence: {
                status: "invisible"
            }
        });

        Object.defineProperty(this, "location", { value: process.cwd() });
        this.sistem = this.system = require('../Settings/_system.json');
        GUILD.fetch(this.sistem.SERVER.ID)
        
        this.logger = require('../Functions/Logger');
    }

    async connect(token) {
        return super.login(token);
    }

    async fetchCommands() {
        return;
    }

    async fetchEvents() {
        const eventFiles = await globPromise(`${process.cwd()}/Server/Logger/_events/**/*.js`);
        eventFiles.forEach(value => {
            const file = require(value);
            if (!file.name) return;
            this.on(file.name, (...args) => file.run(this, ...args));
            this.logger.log(`${file.name} yüklendi.`, "event");
        });
    }
}

module.exports = LOGGER;

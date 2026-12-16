const { bgBlue, black, green } = require("chalk");
const mongoose = require('mongoose');

let connectPromise = null;
let connectionEventsBound = false;

const wait = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

function botName() {
    return global.client?.botName?.toUpperCase() || 'BOT';
}

function bindConnectionEvents() {
    if (connectionEventsBound) return;
    connectionEventsBound = true;

    mongoose.connection.on('disconnected', () => {
        if (global.__shuttingDown) return;
        console.warn(`[${botName()}] MongoDB bağlantısı kesildi; sürücü yeniden bağlanmayı deniyor...`);
    });

    mongoose.connection.on('reconnected', () => {
        console.log(`[${botName()}] MongoDB bağlantısı yeniden kuruldu.`);
    });
}

class Mongoose {
    static Connect(
        active = global.sistem?.Database?.Active,
        url = global.sistem?.Database?.MongoURL
    ) {
        if (!active) return Promise.resolve(null);
        if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose.connection);
        if (connectPromise) return connectPromise;

        mongoose.set('strictQuery', false);
        mongoose.set('bufferCommands', true);
        mongoose.set('bufferTimeoutMS', 30000);
        bindConnectionEvents();

        const options = {
            maxPoolSize: 20,
            minPoolSize: 5,
            maxIdleTimeMS: 300000,
            serverSelectionTimeoutMS: 10000,
            socketTimeoutMS: 60000,
            connectTimeoutMS: 15000,
            heartbeatFrequencyMS: 15000,
            retryWrites: true,
            w: 'majority',
            family: 4,
        };

        connectPromise = (async () => {
            while (mongoose.connection.readyState !== 1) {
                try {
                    await mongoose.connect(url, options);
                } catch (err) {
                    console.error(`[${botName()}] MongoDB veritabanına bağlanılamadı: ${err.message}`);
                    console.warn(`[${botName()}] 10 saniye sonra yeniden denenecek...`);
                    await wait(10000);
                }
            }

            if (global.client?.logger) {
                global.client.logger.log(`${black.bgHex('#D9A384')(botName())} MongoDB veritabanı bağlantısı kuruldu.`, "mongodb");
            } else {
                console.log(`${green('✓')} MongoDB veritabanı bağlantısı kuruldu.`);
            }

            return mongoose.connection;
        })().finally(() => {
            connectPromise = null;
        });

        return connectPromise;
    }
}

module.exports = { Mongoose }

require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const mysql = require('mysql2');
const QRCode = require('qrcode');
const puppeteer = require('puppeteer');
const { setIntervalAsync } = require('set-interval-async/dynamic'); // или 'set-interval-async' - импорт
const translate = require('google-translate-api-x');
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'ChatBotTests'
});

db.connect((err) => {
    if (err) {
        console.error('Ошибка подключения к MySQL:', err);
        process.exit(1);
    }
    console.log('Подключено к MySQL');
});

const token = process.env.BOT_TOKEN;
if (!token) {
    console.error('Токен не найден! Укажите BOT_TOKEN в файле .env');
    process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });

function isValidUrl(string) {
    try {
        const url = new URL(string);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (_) {
        return false;
    }
}

function updateUserLastMessage(chatId) {
    const now = new Date();
    const sql = 'INSERT INTO Users (id, lastMessage) VALUES (?, ?) ON DUPLICATE KEY UPDATE lastMessage = ?';
    db.query(sql, [chatId, now, now], (err) => {
        if (err) {
            console.error('Ошибка обновления lastMessage для пользователя', chatId, err);
        }
    });
}

async function sendRandomItemToUser(chatId) {
    return new Promise((resolve, reject) => {
        db.query('SELECT * FROM Items ORDER BY RAND() LIMIT 1', (err, results) => {
            if (err) {
                console.error('Ошибка получения случайного предмета:', err);
                reject(err);
                return;
            }
            if (results.length === 0) {
                bot.sendMessage(chatId, 'В базе данных нет предметов.')
                    .then(() => resolve())
                    .catch(reject);
                return;
            }
            const item = results[0];
            const reply = `(${item.id}) - ${item.name}: ${item.desc}`;
            bot.sendMessage(chatId, reply)
                .then(() => resolve())
                .catch(reject);
        });
    });
}

bot.on('message', (msg) => {
    const chatId = msg.chat.id;
    updateUserLastMessage(chatId);
});

bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Привет, октагон! Используйте /help для списка команд.');
});

bot.onText(/\/help/, (msg) => {
    const chatId = msg.chat.id;
    const helpText = `Доступные команды:
/help - показать это сообщение
/site - ссылка на сайт Октагона
/creator - информация об авторе
/randomItem - получить случайный предмет из БД
/getItemByID <ID> - получить предмет по ID
/deleteItem <ID> - удалить предмет по ID
!qr <текст или ссылка> - сгенерировать QR-код
!webscr <URL> - сделать скриншот сайта
/translate <язык> <текст> - перевести текст на указанный язык (например, /translate en Привет)`;
    bot.sendMessage(chatId, helpText);
});

bot.onText(/\/site/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Сайт Октагона: https://octagon.ru/');
});

bot.onText(/\/creator/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Автор: Иванов Никита Владимирович');
});

bot.onText(/\/randomItem/, (msg) => {
    const chatId = msg.chat.id;
    sendRandomItemToUser(chatId).catch(err => {
        console.error(err);
        bot.sendMessage(chatId, 'Ошибка при получении случайного предмета.');
    });
});

bot.onText(/\/getItemByID (.+)/, (msg, match) => {
    const chatId = msg.chat.id;
    const id = parseInt(match[1].trim());
    if (isNaN(id) || id <= 0) {
        bot.sendMessage(chatId, 'Пожалуйста, укажите корректный числовой ID. Пример: /getItemByID 3');
        return;
    }
    db.query('SELECT * FROM Items WHERE id = ?', [id], (err, results) => {
        if (err) {
            console.error(err);
            bot.sendMessage(chatId, 'Ошибка при поиске предмета.');
            return;
        }
        if (results.length === 0) {
            bot.sendMessage(chatId, 'Предмет с таким ID не найден.');
            return;
        }
        const item = results[0];
        const reply = `(${item.id}) - ${item.name}: ${item.desc}`;
        bot.sendMessage(chatId, reply);
    });
});

bot.onText(/\/deleteItem (.+)/, (msg, match) => {
    const chatId = msg.chat.id;
    const id = parseInt(match[1].trim());
    if (isNaN(id) || id <= 0) {
        bot.sendMessage(chatId, 'Пожалуйста, укажите корректный числовой ID. Пример: /deleteItem 5');
        return;
    }
    db.query('DELETE FROM Items WHERE id = ?', [id], (err, result) => {
        if (err) {
            console.error(err);
            bot.sendMessage(chatId, 'Ошибка при удалении предмета.');
            return;
        }
        if (result.affectedRows === 0) {
            bot.sendMessage(chatId, 'Ошибка: предмет с таким ID не найден.');
        } else {
            bot.sendMessage(chatId, `Удачно: предмет с ID ${id} удалён.`);
        }
    });
});

bot.onText(/!qr (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const text = match[1].trim();
    if (!text) {
        bot.sendMessage(chatId, 'Пожалуйста, укажите текст или ссылку для генерации QR-кода. Пример: !qr https://example.com');
        return;
    }
    try {
        const qrBuffer = await QRCode.toBuffer(text);
        await bot.sendPhoto(chatId, qrBuffer, {
            caption: `QR-код для: ${text}`
        });
    } catch (error) {
        console.error('Ошибка при генерации QR-кода:', error);
        bot.sendMessage(chatId, 'Не удалось сгенерировать QR-код. Проверьте введённые данные.');
    }
});

bot.onText(/!webscr (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const url = match[1].trim();
    if (!isValidUrl(url)) {
        bot.sendMessage(chatId, 'Пожалуйста, укажите корректный URL. Пример: !webscr https://example.com');
        return;
    }
    await bot.sendMessage(chatId, '⏳ Делаю скриншот, подождите...');
    try {
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
        const screenshotBuffer = await page.screenshot({ type: 'png', fullPage: false });
        await browser.close();
        await bot.sendPhoto(chatId, screenshotBuffer, { caption: `Скриншот: ${url}` });
    } catch (error) {
        console.error('Ошибка при создании скриншота:', error);
        bot.sendMessage(chatId, 'Не удалось сделать скриншот. Проверьте URL или попробуйте позже.');
    }
});

bot.onText(/\/translate (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const args = match[1].trim().split(' ');
    if (args.length < 2) {
        bot.sendMessage(chatId, 'Использование: /translate <код_языка> <текст>\nПример: /translate en Привет мир');
        return;
    }
    const targetLang = args[0];
    const text = args.slice(1).join(' ');
    try {
        const result = await translate(text, { to: targetLang });
        const reply = `Перевод (${targetLang}): ${result.text}`;
        bot.sendMessage(chatId, reply);
    } catch (error) {
        console.error('Ошибка перевода:', error);
        bot.sendMessage(chatId, 'Не удалось перевести текст. Проверьте язык или попробуйте позже.');
    }
});

async function checkAndSendRandomItems() {
    console.log('Запуск проверки пользователей...');
    const sql = 'SELECT id FROM Users WHERE lastMessage < NOW() - INTERVAL 2 DAY';
    db.query(sql, (err, rows) => {
        if (err) {
            console.error('Ошибка получения пользователей для рассылки:', err);
            return;
        }
        rows.forEach(row => {
            const userId = row.id;
            sendRandomItemToUser(userId).catch(err => {
                console.error(`Не удалось отправить randomItem пользователю ${userId}:`, err);
            });
        });
        console.log(`Проверка завершена. Отправлено сообщений: ${rows.length}`);
    });
}

function scheduleDailyTask() {
    const now = new Date();
    let target = new Date(now);
    target.setHours(13, 0, 0, 0);
    if (now >= target) {
        target.setDate(target.getDate() + 1);
    }

    const delayMs = target.getTime() - now.getTime();
    console.log(`Первый запуск таймера через ${Math.round(delayMs / 60000)} минут (в ${target.toLocaleString()})`);

    setTimeout(() => {
        checkAndSendRandomItems();
        setIntervalAsync(checkAndSendRandomItems, 24 * 60 * 60 * 1000);
    }, delayMs);
}

scheduleDailyTask();

console.log('Бот запущен и ожидает команды...');
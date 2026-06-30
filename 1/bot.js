require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const mysql = require('mysql2');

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
/getItemByID <ID> - получить предмет по ID (например, /getItemByID 3)
/deleteItem <ID> - удалить предмет по ID (например, /deleteItem 5)`;
    bot.sendMessage(chatId, helpText);
});

bot.onText(/\/site/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Сайт Октагона: https://octagon.ru/');
});

bot.onText(/\/creator/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Автор: Иванов Никита Владимирович'); // замените на своё ФИО
});

bot.onText(/\/randomItem/, (msg) => {
    const chatId = msg.chat.id;
    db.query('SELECT * FROM Items ORDER BY RAND() LIMIT 1', (err, results) => {
        if (err) {
            console.error(err);
            bot.sendMessage(chatId, 'Ошибка при получении случайного предмета.');
            return;
        }
        if (results.length === 0) {
            bot.sendMessage(chatId, 'В базе данных нет предметов.');
            return;
        }
        const item = results[0];
        const reply = `(${item.id}) - ${item.name}: ${item.desc}`;
        bot.sendMessage(chatId, reply);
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

console.log('Бот запущен и ожидает команды...');
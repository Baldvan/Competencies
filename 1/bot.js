require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');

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
/creator - информация об авторе`;
    bot.sendMessage(chatId, helpText);
});

bot.onText(/\/site/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Сайт Октагона: https://octagon.ru/');
});

bot.onText(/\/creator/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Автор: Иванов Никикта Владимирович'); 
});

console.log('Бот запущен и ожидает команды...');
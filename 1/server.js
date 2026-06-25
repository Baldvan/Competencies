const express = require('express');
const mysql = require('mysql2');
const app = express();
const PORT = 3000;

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'ChatBotTests'
});

db.connect((err) => {
    if (err) {
        console.error('Ошибка подключения к БД:', err);
        process.exit(1);
    }
    console.log('Подключено к MySQL');
});

app.get('/', (req, res) => {
    res.send('<h1>Привет, Октагон!</h1>');
});

app.get('/static', (req, res) => {
    res.json({ header: "Hello", body: "Octagon NodeJS Test" });
});

app.get('/dynamic', (req, res) => {
    const a = parseFloat(req.query.a);
    const b = parseFloat(req.query.b);
    const c = parseFloat(req.query.c);
    if (isNaN(a) || isNaN(b) || isNaN(c)) {
        return res.json({ header: "Error" });
    }
    const result = (a * b * c) / 3;
    res.json({ header: "Calculated", body: result.toString() });
});

app.get('/getAllItems', (req, res) => {
    db.query('SELECT * FROM Items', (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

app.post('/addItem', (req, res) => {
    const { name, desc } = req.query;
    if (!name || !desc || name.trim() === '' || desc.trim() === '') {
        return res.json(null);
    }
    const query = 'INSERT INTO Items (name, `desc`) VALUES (?, ?)';
    db.query(query, [name, desc], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json(null);
        }
        const newId = result.insertId;
        db.query('SELECT * FROM Items WHERE id = ?', [newId], (err2, rows) => {
            if (err2) {
                console.error(err2);
                return res.status(500).json(null);
            }
            res.json(rows[0]);
        });
    });
});

app.post('/deleteItem', (req, res) => {
    const id = parseInt(req.query.id);
    if (isNaN(id) || id <= 0) {
        return res.json(null);
    }
    const query = 'DELETE FROM Items WHERE id = ?';
    db.query(query, [id], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json(null);
        }
        if (result.affectedRows === 0) {
            return res.json({});
        }
        res.json({ success: true });
    });
});

app.post('/updateItem', (req, res) => {
    const id = parseInt(req.query.id);
    const { name, desc } = req.query;
    if (isNaN(id) || id <= 0 || !name || !desc || name.trim() === '' || desc.trim() === '') {
        return res.json(null);
    }
    db.query('SELECT * FROM Items WHERE id = ?', [id], (err, rows) => {
        if (err) {
            console.error(err);
            return res.status(500).json(null);
        }
        if (rows.length === 0) {
            return res.json({}); 
        }
        const updateQuery = 'UPDATE Items SET name = ?, `desc` = ? WHERE id = ?';
        db.query(updateQuery, [name, desc, id], (err2, result) => {
            if (err2) {
                console.error(err2);
                return res.status(500).json(null);
            }
            db.query('SELECT * FROM Items WHERE id = ?', [id], (err3, updatedRows) => {
                if (err3) {
                    console.error(err3);
                    return res.status(500).json(null);
                }
                res.json(updatedRows[0]);
            });
        });
    });
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});
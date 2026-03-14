const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const axios = require('axios');
const rateLimit = require('express-rate-limit');

// Task 8 packages
const morgan = require('morgan');
const NodeCache = require('node-cache');
const cron = require('node-cron');

const app = express();


// ---------------- Middleware ----------------

// Body parsing
app.use(bodyParser.urlencoded({ extended: true }));

// Logging middleware
app.use(morgan('dev'));

app.set('view engine', 'ejs');


// ---------------- MongoDB Connection ----------------

mongoose.connect("mongodb://127.0.0.1:27017/internshipDB")
.then(() => console.log("MongoDB Connected Successfully"))
.catch(err => console.log("MongoDB Connection Error:", err));


// ---------------- Schema ----------------

const userSchema = new mongoose.Schema({
    name: String,
    email: String,
    password: String
});

const User = mongoose.model("User", userSchema);


// ---------------- Rate Limiter ----------------

const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    message: "Too many requests. Please try again later."
});

app.use('/external-api', apiLimiter);


// ---------------- Cache ----------------

const cache = new NodeCache({ stdTTL: 60 });


// ---------------- Background Job ----------------

cron.schedule('* * * * *', () => {
    console.log("Background Job Running: Checking server status");
});


// ---------------- Home Route ----------------

app.get('/', (req, res) => {
    res.render('index', { error: null });
});


// ---------------- Register Route ----------------

app.post('/submit', async (req, res) => {

    const { name, email, password } = req.body;

    if (!name || name.length < 3) {
        return res.render('index', { error: "Name must be at least 3 characters long." });
    }

    if (!email || !email.includes("@")) {
        return res.render('index', { error: "Enter a valid email." });
    }

    if (!password || password.length < 6) {
        return res.render('index', { error: "Password must be at least 6 characters long." });
    }

    try {

        const newUser = new User({
            name,
            email,
            password
        });

        await newUser.save();

        console.log("User saved:", newUser);

        res.render('result', { user: newUser });

    } catch (error) {

        console.log(error);
        res.status(500).send("Database Error");

    }

});


// ---------------- API Route (Users with Cache) ----------------

app.get('/api/users', async (req, res) => {

    const cachedUsers = cache.get("users");

    if (cachedUsers) {
        console.log("Serving from cache");
        return res.json(cachedUsers);
    }

    try {

        const users = await User.find();

        cache.set("users", users);

        res.json(users);

    } catch (error) {

        res.status(500).json({ error: "Error fetching users" });

    }

});


// ---------------- External Joke API ----------------

app.get('/external-api/joke', async (req, res) => {

    try {

        const response = await axios.get(
            "https://official-joke-api.appspot.com/random_joke"
        );

        res.json(response.data);

    } catch (error) {

        res.status(500).json({ error: "Error fetching joke API" });

    }

});


// ---------------- Start Server ----------------

app.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});
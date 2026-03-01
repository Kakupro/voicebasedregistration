const express = require('express');
const cors = require('cors');
const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const port = 5000;

app.use(cors());
app.use(express.json());

// Initialize Database
const dbPath = path.resolve(__dirname, 'registrations.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Database connection error:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        db.run(`CREATE TABLE IF NOT EXISTS registrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_name TEXT,
            mobile_number TEXT,
            email TEXT,
            shop_name TEXT,
            address TEXT,
            pincode TEXT,
            preferred_language TEXT,
            raw_transcript TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);
    }
});

// Ollama Configuration
const OLLAMA_URL = 'http://127.0.0.1:11434/api/generate';
const OLLAMA_MODEL = 'llama3';

// Load Training Dataset
const trainingDataset = require('./training_dataset.json');

/**
 * SPECIAL DATASET TRAINING PROMPT (Few-Shot)
 */
const TRAINING_PROMPT = `
### TASK: SYSTEM TRAINED FOR MULTILINGUAL FIELD EXTRACTION
You are a highly trained AI registration clerk. Your extraction base is:
${JSON.stringify(trainingDataset, null, 2)}

### GUIDELINES:
1. Handle Hindi, English, and Hinglish.
2. Remove all filler words.
3. If the field is "mobile_number", return ONLY 10 digits.
4. If the field is "pincode", return ONLY 6 digits.
5. If the field is "preferred_language", return "hindi", "english", or "hinglish".
6. Return NO EXTRA TEXT. JUST THE VALUE.

### CURRENT INPUT:
TRANSCRIPT: "{transcript}"
EXTRACT FIELD: "{field}"

OUTPUT:
`;

app.get('/api/get-training-dataset', (req, res) => {
    res.json(trainingDataset);
});

app.post('/api/process-individual-field', async (req, res) => {
    const { transcript, field } = req.body;

    console.log(`Processing individual field: "${field}" for transcript: "${transcript}"`);

    if (!transcript || !field) {
        return res.status(400).json({ error: 'Data missing' });
    }

    try {
        const prompt = TRAINING_PROMPT
            .replace('{transcript}', transcript)
            .replace('{field}', field);

        const response = await axios.post(OLLAMA_URL, {
            model: OLLAMA_MODEL,
            prompt: prompt,
            stream: false
        }, { timeout: 30000 });

        const extractedValue = response.data.response.trim();

        // Validation: If LLM returns null or empty, handle it
        if (!extractedValue || extractedValue.length < 1 || extractedValue.toLowerCase().includes('null')) {
            return res.json({ extractedValue: null });
        }

        res.json({ extractedValue });
    } catch (err) {
        console.error('Ollama Error:', err.message);
        res.status(500).json({ error: 'Local AI failed' });
    }
});

app.post('/api/save-registration', (req, res) => {
    const { owner_name, mobile_number, email, shop_name, address, pincode, preferred_language } = req.body;

    const query = `INSERT INTO registrations (owner_name, mobile_number, email, shop_name, address, pincode, preferred_language) 
                   VALUES (?, ?, ?, ?, ?, ?, ?)`;

    db.run(query, [owner_name, mobile_number, email, shop_name, address, pincode, preferred_language], function (err) {
        if (err) {
            console.error('DB Insert Error:', err.message);
            return res.status(500).json({ error: 'Database save failed' });
        }
        res.json({ success: true, id: this.lastID });
    });
});

app.listen(port, () => {
    console.log(`Server (Agentic Trained Edition) running at http://localhost:5000`);
});
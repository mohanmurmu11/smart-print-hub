const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const port = process.env.PORT || 3000;

// Security code to make sure only YOUR shop PC can fetch print jobs
const SHOP_SECRET_KEY = "MY_SECRET_SHOP_PASSTHROUGH_CODE_123";

// Storage for uploaded customer files
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage: storage });

if (!fs.existsSync('public/uploads/')){
    fs.mkdirSync('public/uploads/', { recursive: true });
}

app.use(express.static(__dirname)); // Serves your index.html to customers
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use(express.json());

// This array holds the active print jobs waiting for your computer to pick up
let printQueue = [];

// 1. Customer uploads file from their phone (Mobile Data)
app.post('/print', upload.single('document'), (req, res) => {
    if (!req.file) return res.status(400).send('No file uploaded.');

    const newJob = {
        id: Date.now().toString(),
        fileName: req.file.filename,
        originalName: req.file.originalname,
        fileUrl: `${req.protocol}://${req.get('host')}/public/uploads/${req.file.filename}`,
        copies: req.body.copies || 1,
        color: req.body.color || 'bw',
        paperSize: req.body.paperSize || 'A4'
    };

    printQueue.push(newJob);
    console.log(`[Cloud] New job added to queue: ${newJob.originalName}`);
    res.json({ success: true, message: 'Uploaded! Waiting for printer authorization.' });
});

// 2. Your Shop PC checks this endpoint every few seconds to grab jobs
app.get('/api/get-jobs', (req, res) => {
    const apiKey = req.headers['x-shop-key'];
    if (apiKey !== SHOP_SECRET_KEY) {
        return res.status(401).send('Unauthorized PC connection.');
    }
    
    // Send all pending jobs to your shop PC, then clear the queue
    res.json(printQueue);
    printQueue = []; 
});

app.listen(port, () => {
    console.log(`Cloud Server successfully running on port ${port}`);
});
const express = require('express');
const app = express();
app.use(express.json());

const generateRoute = require('./routes/generate');
app.use('/api', generateRoute);

app.get('/api/health', (req, res) => res.send('OK'));

app.listen(5000, () => console.log('Server running on port 5000'));
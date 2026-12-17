require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
const port = process.env.PORT || 3001;

// Ollama exposes an OpenAI-compatible API at /v1 (default: http://localhost:11434/v1)
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';
const OLLAMA_MAX_TOKENS = Number(process.env.OLLAMA_MAX_TOKENS || 200);
const OLLAMA_TEMPERATURE = Number(process.env.OLLAMA_TEMPERATURE || 0);

const client = new OpenAI({ baseURL: OLLAMA_BASE_URL, apiKey: 'ollama' });

app.use(express.json());
app.use(cors());

app.post('/', async (req, res) => {
  const userMessage = req.body.message ?? req.body.userInput;
  if (!userMessage || typeof userMessage !== 'string') {
    return res.status(400).json({ error: 'Request body must include a non-empty "message" string.' });
  }

  try {
    const response = await client.chat.completions.create({
      model: OLLAMA_MODEL,
      messages: [
        {
          role: 'system',
          content:
            'You are a Catalog Copilot. Answer with JSON only. Example: User: create simple product offer named \'My SPO\'. Assistant: {"operation": "create", "entityType": "productOffer", "name": "MySPO"}',
        },
        { role: 'user', content: userMessage },
      ],
      max_tokens: OLLAMA_MAX_TOKENS,
      temperature: OLLAMA_TEMPERATURE,
    });

    const content = response.choices?.[0]?.message?.content;
    if (!content) {
      return res.status(502).json({ error: 'No response content returned from Ollama.' });
    }

    return res.json({ message: content });
  } catch (error) {
    console.error('Ollama request failed:', error);
    return res.status(500).json({ error: error.message || 'Ollama request failed.' });
  }
});

app.listen(port, () => {
  console.log(`Ollama Catalog Copilot listening on port ${port} (model: ${OLLAMA_MODEL}, server: ${OLLAMA_BASE_URL})`);
});
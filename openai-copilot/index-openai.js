require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
const port = process.env.PORT || 3001;

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const OPENAI_MAX_TOKENS = Number(process.env.OPENAI_MAX_TOKENS || 200);
const OPENAI_TEMPERATURE = Number(process.env.OPENAI_TEMPERATURE || 0);

if (!OPENAI_API_KEY) {
  console.warn('Missing required env var: OPENAI_API_KEY');
}

const client = new OpenAI({ apiKey: OPENAI_API_KEY });

app.use(express.json());
app.use(cors());

app.post('/', async (req, res) => {
  const userMessage = req.body.message ?? req.body.userInput;
  if (!userMessage || typeof userMessage !== 'string') {
    return res.status(400).json({ error: 'Request body must include a non-empty "message" string.' });
  }

  try {
    const response = await client.chat.completions.create({
      model: OPENAI_MODEL,
      messages: [
        {
          role: 'system',
          content:
            'You are Amdocs Catalog Copilot. Answer with JSON only. Example: User: create simple product offer named \'My SPO\'. Assistant: {"operation": "create", "entityType": "productOffer", "name": "MySPO"}',
        },
        { role: 'user', content: userMessage },
      ],
      max_tokens: OPENAI_MAX_TOKENS,
      temperature: OPENAI_TEMPERATURE,
    });

    const content = response.choices?.[0]?.message?.content;
    if (!content) {
      return res.status(502).json({ error: 'No response content returned from OpenAI.' });
    }

    return res.json({ message: content });
  } catch (error) {
    console.error('OpenAI request failed:', error);
    return res.status(500).json({ error: error.message || 'OpenAI request failed.' });
  }
});

app.listen(port, () => {
  console.log(`catalogone-ai (OpenAI) listening on port ${port}`);
});

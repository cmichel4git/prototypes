require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { AzureOpenAI } = require('openai');

const app = express();
const port = process.env.PORT || 3001;

const AZURE_OPENAI_ENDPOINT = process.env.AZURE_OPENAI_ENDPOINT;
const AZURE_OPENAI_API_KEY = process.env.AZURE_OPENAI_API_KEY;
const AZURE_OPENAI_DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT;
const AZURE_OPENAI_API_VERSION = process.env.AZURE_OPENAI_API_VERSION || '2024-06-01';
const OPENAI_MAX_TOKENS = Number(process.env.OPENAI_MAX_TOKENS || 200);
const OPENAI_TEMPERATURE = Number(process.env.OPENAI_TEMPERATURE || 0);

if (!AZURE_OPENAI_ENDPOINT || !AZURE_OPENAI_API_KEY || !AZURE_OPENAI_DEPLOYMENT) {
  console.warn(
    'Missing required Azure OpenAI env vars: AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, AZURE_OPENAI_DEPLOYMENT'
  );
}

const client = new AzureOpenAI({
  endpoint: AZURE_OPENAI_ENDPOINT,
  apiKey: AZURE_OPENAI_API_KEY,
  deployment: AZURE_OPENAI_DEPLOYMENT,
  apiVersion: AZURE_OPENAI_API_VERSION,
});

app.use(express.json());
app.use(cors());

app.post('/', async (req, res) => {
  const userMessage = req.body.message ?? req.body.userInput;
  if (!userMessage || typeof userMessage !== 'string') {
    return res.status(400).json({ error: 'Request body must include a non-empty "message" string.' });
  }

  try {
    const response = await client.chat.completions.create({
      model: AZURE_OPENAI_DEPLOYMENT,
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
      return res.status(502).json({ error: 'No response content returned from Azure OpenAI.' });
    }

    return res.json({ message: content });
  } catch (error) {
    console.error('Azure OpenAI request failed:', error);
    return res.status(500).json({ error: error.message || 'Azure OpenAI request failed.' });
  }
});

app.listen(port, () => {
  console.log(`catalogone-ai (Azure OpenAI) listening on port ${port}`);
});

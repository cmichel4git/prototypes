# OpenAI Catalog Copilot

A lightweight React + Express prototype that translates natural-language catalog requests into structured JSON using either **Azure OpenAI** or **OpenAI** Chat Completions.

## Project Structure

- `src/App.js` — React frontend that submits prompts to the backend and displays the copilot response or error state.
- `index-azure-openai.js` — Express server backed by Azure OpenAI (`AzureOpenAI` from `openai` v4).
- `index-openai.js` — Express server backed by OpenAI (`OpenAI` from `openai` v4).
- `.env.example` — Template for required environment variables.

## Prerequisites

- Node.js (v18+ recommended) and npm
- An active **Azure OpenAI** deployment or **OpenAI** API key

## Setup

1. Install dependencies:

   ```bash
   npm install --legacy-peer-deps
   ```

2. Create a `.env` file from the template:

   ```bash
   cp .env.example .env
   ```

3. Fill in `.env` for the provider you want to use:

   **Azure OpenAI** (`npm run server:azure`):
   - `AZURE_OPENAI_ENDPOINT` — e.g. `https://<resource-name>.openai.azure.com/`
   - `AZURE_OPENAI_API_KEY` — your Azure OpenAI key
   - `AZURE_OPENAI_DEPLOYMENT` — your chat model deployment name
   - `AZURE_OPENAI_API_VERSION` — defaults to `2024-06-01`

   **OpenAI** (`npm run server:openai`):
   - `OPENAI_API_KEY` — your OpenAI API key
   - `OPENAI_MODEL` — defaults to `gpt-4o-mini`

   **Optional**:
   - `PORT` — backend port (defaults to `3001`)
   - `REACT_APP_API_URL` — backend URL used by the React app (defaults to `http://localhost:3001/`)
   - `OPENAI_MAX_TOKENS` — defaults to `200`
   - `OPENAI_TEMPERATURE` — defaults to `0`

## Running Locally

Start the backend in one terminal:

```bash
npm run server:azure
# or
npm run server:openai
```

Start the React frontend in a second terminal:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000), enter a prompt (for example, `create simple product offer named 'My SPO'`), and click **Submit**.

## Scripts

- `npm start` — Run the React dev server on port `3000`
- `npm run build` — Build the React app for production
- `npm run server` / `npm run server:azure` — Start the Azure OpenAI Express server
- `npm run server:openai` — Start the OpenAI Express server

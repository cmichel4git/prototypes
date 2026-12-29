# Documents Local .NET

A local ASP.NET Core web app for browsing documents and asking questions against their extracted text. It uses the same local-first approach as `documents-local-mcp`, with a browser interface and source-linked matching excerpts instead of an MCP server.

## Features

- Recursively scans the `documents/` folder for supported files.
- Lists files, counts them by extension, and opens extracted text.
- Answers document-count questions, counts whole-word occurrences (with per-file totals), and ranks documents relevant to a topic.
- Accepts natural-language questions and ranks relevant text passages by keyword coverage and frequency, while ignoring common question words.
- Uses deterministic local keyword matching; it does not use an LLM, embeddings, or external services.
- Shows source filenames and excerpts; selecting a source opens that document's extracted text through the local API.
- Extracts text from common text formats, PDF, and DOCX.

Example questions:

- "How many documents are available?"
- "How many occurrences of the word invoice are there?"
- "Which documents relate to renewable energy?"

Supported extensions: `.txt`, `.md`, `.markdown`, `.json`, `.csv`, `.log`, `.xml`, `.yaml`, `.yml`, `.html`, `.htm`, `.pdf`, and `.docx`. Legacy `.doc` files are not supported.

## Run

Install the .NET 8 SDK, then from this folder:

```powershell
dotnet run
```

Open the localhost URL printed by ASP.NET Core. Put documents in `documents/`; the app scans the folder each time a question is asked, so new or changed files are picked up without restarting.

Set `LOCAL_MCP_DOCUMENTS_DIR` to use a different local folder:

```powershell
$env:LOCAL_MCP_DOCUMENTS_DIR = "C:\path\to\your\documents"
dotnet run
```

Alternatively, set `Documents:Path` in ASP.NET Core configuration. The environment variable takes precedence.

## API

- `GET /api/documents` — list supported files with relative path, type, size, and modification time. Optional `?extension=pdf`.
- `GET /api/documents/count` — total and per-extension counts. Optional `?extension=pdf`.
- `GET /api/documents/{filename}` — read extracted document text, capped at 10,000 characters.
- `POST /api/ask` — rank up to five relevant excerpts. Send `{"question":"..."}` as JSON.

The app rejects paths outside the documents directory and skips symbolic links while scanning.

Topic searches split extracted text into chunks of up to 1,200 characters, keep the best-matching passage per document, and return up to five source documents. Documents are rescanned for each question, so additions and edits are picked up without restarting the app.

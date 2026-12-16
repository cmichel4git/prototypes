# documents-local-mcp

A local [FastMCP](https://github.com/jlowin/fastmcp) server that scans a `documents/` folder and exposes tools to count documents, list them, read their extracted text, and search for information inside them. It is meant to be registered as an MCP server in Cursor (or any other MCP client) so an AI assistant can answer questions about your local documents.

## Features

- **Recursive scan** of a configurable documents folder (sub-folders included).
- **Text extraction** for plain-text formats, PDF, and Word files.
- **Four MCP tools**:

| Tool | Purpose | Arguments |
| --- | --- | --- |
| `count_documents` | Total number of supported documents, with a breakdown by extension | `extension` (optional, e.g. `.pdf`) |
| `list_documents` | Lists documents with relative path, extension, size, and modification time | `extension` (optional) |
| `search_documents` | Case-insensitive keyword search across all documents, returning match counts and line-numbered snippets | `query`, `case_sensitive` (default `false`), `max_results` (default `10`) |
| `read_document` | Returns the extracted text of one document | `filename` (relative path), `max_chars` (default `10000`) |

## Supported file types

- Text-based: `.txt`, `.md`, `.markdown`, `.json`, `.csv`, `.log`, `.xml`, `.yaml`, `.yml`, `.html`, `.htm`
- Documents: `.pdf` (via `pypdf`), `.docx` (via `python-docx`)

Other file types are ignored. Legacy `.doc` files are not supported.

## Project layout

```
documents-local-mcp/
├── documents/            # Put your documents here (sample.md is included)
├── src/local_mcp/
│   ├── __init__.py
│   ├── document_store.py # Scanning, text extraction, search
│   └── server.py         # FastMCP server and tool definitions
├── pyproject.toml
├── requirements.txt
└── README.md
```

## Requirements

- Python 3.10 or newer

## Installation

From the `documents-local-mcp` folder:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e .
```

On macOS/Linux, activate with `source .venv/bin/activate` instead.

This installs the `local-mcp` console command into `.venv`.

## Running

Start the server over stdio (this is what MCP clients do for you):

```powershell
local-mcp
```

Or run it directly without installing the entry point:

```powershell
python -m local_mcp.server
```

## Configuration

| Environment variable | Default | Description |
| --- | --- | --- |
| `LOCAL_MCP_DOCUMENTS_DIR` | `<project>/documents` | Folder to scan for documents. Created automatically if it does not exist. |

## Registering the server in Cursor

Add the server to `.cursor/mcp.json` in your workspace, or to `~/.cursor/mcp.json` for all workspaces. Replace the paths with your own:

```json
{
  "mcpServers": {
    "local-documents": {
      "command": "C:\\path\\to\\documents-local-mcp\\.venv\\Scripts\\local-mcp.exe",
      "env": {
        "LOCAL_MCP_DOCUMENTS_DIR": "C:\\path\\to\\documents-local-mcp\\documents"
      }
    }
  }
}
```

On macOS/Linux, use the `.venv/bin/local-mcp` path instead.

After saving, open **Cursor Settings → Tools & MCP** and make sure **local-documents** is enabled. Its four tools should then be available to the assistant.

## Example usage

Once connected, you can ask the assistant things like:

- "How many documents do I have?"
- "List all PDF files."
- "Search my documents for `invoice number`."
- "Read `reports/q3-summary.docx`."

## Security notes

- `read_document` only reads files inside the documents folder. Path traversal outside that folder is rejected.
- The server runs locally over stdio and does not open any network ports.

## Development

Install the project in editable mode (see [Installation](#installation)) and edit files under `src/local_mcp/`. Changes take effect the next time the MCP server is started. In Cursor, toggle the server off and on, or reload the window, to pick them up.

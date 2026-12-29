# Local RAG Chat

A local-first document chat app scaffolded from the .NET AI Chat Web App template. It uses Ollama for chat and embeddings, and persists document vectors in a SQLite database on disk.

## Requirements

- .NET 8 SDK
- [Ollama](https://ollama.com/) running locally
- The `llama3.2` chat model and `all-minilm` embedding model:

  ```powershell
  ollama pull llama3.2
  ollama pull all-minilm
  ```

## Run

The project includes example documents in `wwwroot/Data`, including the TrailMaster GPS Watch guide. Add `.pdf`, `.md`, `.markdown`, `.txt`, `.text`, `.json`, `.csv`, `.log`, `.xml`, `.yaml`, `.yml`, `.html`, or `.htm` files there, then run:

```powershell
dotnet run
```

Open the localhost URL printed by ASP.NET Core. The app reads and chunks documents when the first question is asked; changes to files are picked up after restarting the app. It stores embeddings in `vector-store.db` beside the project file. Inference and embeddings use the local Ollama service. Since `wwwroot` serves static files, documents in `Data` are also accessible at `/Data`; keep the app local or add authentication before exposing it to other users.

## Source citations

Answers grounded in search results include clickable citation cards with a short excerpt from each source (up to three documents per search). Selecting a Markdown or PDF citation opens its bundled viewer and searches for the excerpt; other supported file types open directly.

The default Ollama endpoint is `http://localhost:11434`. Override it using standard ASP.NET Core configuration, for example:

```powershell
$env:Ollama__Endpoint = "http://localhost:11434"
dotnet run
```

The chat model defaults to `llama3.2` and the 384-dimensional embedding model defaults to `all-minilm`; if you change the embedding model, update `IngestedChunk.VectorDimensions` to match and rebuild the vector store.

The vector store is local-only. Stop the app before deleting `vector-store.db` to force a fresh ingestion on the next run.

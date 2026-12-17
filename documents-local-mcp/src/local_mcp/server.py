"""FastMCP server exposing local document scanning and search tools."""

from __future__ import annotations

import os
from dataclasses import asdict
from pathlib import Path
from typing import Any

from fastmcp import FastMCP

from local_mcp.document_store import DocumentStore

DEFAULT_DOCUMENTS_DIR = Path(__file__).resolve().parents[2] / "documents"


def _get_documents_dir() -> Path:
    configured = os.environ.get("LOCAL_MCP_DOCUMENTS_DIR")
    return Path(configured) if configured else DEFAULT_DOCUMENTS_DIR


store = DocumentStore(_get_documents_dir())

mcp = FastMCP(
    name="local-documents-mcp",
    instructions=(
        "Local MCP server that scans the configured 'documents' folder and provides "
        "tools to count, list, read, and search information extracted from those documents."
    ),
)


@mcp.tool()
def count_documents(extension: str | None = None) -> dict[str, Any]:
    """Count the number of supported documents in the documents folder.

    Args:
        extension: Optional file extension filter (e.g. '.pdf', 'md', '.txt').
    """
    return store.count_documents(extension=extension)


@mcp.tool()
def list_documents(extension: str | None = None) -> dict[str, Any]:
    """List all supported documents in the documents folder with metadata.

    Args:
        extension: Optional file extension filter (e.g. '.pdf', 'md', '.txt').
    """
    docs = store.list_documents(extension=extension)
    return {
        "documents_dir": str(store.documents_dir),
        "count": len(docs),
        "documents": [asdict(doc) for doc in docs],
    }


@mcp.tool()
def search_documents(
    query: str,
    case_sensitive: bool = False,
    max_results: int = 10,
) -> dict[str, Any]:
    """Search for text across all documents in the documents folder.

    Args:
        query: The text or keyword to search for in extracted document contents.
        case_sensitive: Whether the search should be case-sensitive. Defaults to False.
        max_results: Maximum number of matching documents to return. Defaults to 10.
    """
    return store.search_documents(
        query=query,
        case_sensitive=case_sensitive,
        max_results=max_results,
    )


@mcp.tool()
def read_document(filename: str, max_chars: int = 10_000) -> dict[str, Any]:
    """Read extracted text from a specific document in the documents folder.

    Args:
        filename: Relative path of the document inside the documents folder.
        max_chars: Maximum number of characters to return. Defaults to 10000.
    """
    return store.read_document(filename=filename, max_chars=max_chars)


def main() -> None:
    """Run the FastMCP server."""
    mcp.run()


if __name__ == "__main__":
    main()

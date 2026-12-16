"""Document scanning, text extraction, and search utilities."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

TEXT_EXTENSIONS = {
    ".txt",
    ".md",
    ".markdown",
    ".json",
    ".csv",
    ".log",
    ".xml",
    ".yaml",
    ".yml",
    ".html",
    ".htm",
}

SUPPORTED_EXTENSIONS = TEXT_EXTENSIONS | {".pdf", ".docx"}


@dataclass(frozen=True)
class DocumentInfo:
    """Metadata describing a discovered document."""

    relative_path: str
    extension: str
    size_bytes: int
    modified_at: str


class DocumentStore:
    """Scans a local directory for documents and provides extraction and search."""

    def __init__(self, documents_dir: Path) -> None:
        self.documents_dir = documents_dir.resolve()
        self.documents_dir.mkdir(parents=True, exist_ok=True)

    def _normalize_extension(self, extension: str | None) -> str | None:
        if not extension:
            return None
        ext = extension.strip().lower()
        return ext if ext.startswith(".") else f".{ext}"

    def _iter_document_paths(self, extension: str | None = None) -> list[Path]:
        target_ext = self._normalize_extension(extension)
        paths: list[Path] = []
        for path in self.documents_dir.rglob("*"):
            if not path.is_file():
                continue
            ext = path.suffix.lower()
            if ext not in SUPPORTED_EXTENSIONS:
                continue
            if target_ext and ext != target_ext:
                continue
            paths.append(path)
        return sorted(paths)

    def _resolve_safe_path(self, relative_path: str) -> Path:
        candidate = (self.documents_dir / relative_path).resolve()
        if not candidate.is_relative_to(self.documents_dir):
            raise ValueError("Path must stay within the documents directory.")
        if not candidate.is_file():
            raise FileNotFoundError(f"Document not found: {relative_path}")
        if candidate.suffix.lower() not in SUPPORTED_EXTENSIONS:
            raise ValueError(f"Unsupported document type: {candidate.suffix}")
        return candidate

    def extract_text(self, path: Path) -> str:
        """Extract plain text content from a supported document."""
        ext = path.suffix.lower()

        if ext in TEXT_EXTENSIONS:
            return path.read_text(encoding="utf-8", errors="replace")

        if ext == ".pdf":
            try:
                from pypdf import PdfReader
            except ImportError as exc:
                raise RuntimeError(
                    "pypdf is required to read .pdf files. Install it with: pip install pypdf"
                ) from exc
            reader = PdfReader(str(path))
            return "\n".join(page.extract_text() or "" for page in reader.pages)

        if ext == ".docx":
            try:
                from docx import Document
            except ImportError as exc:
                raise RuntimeError(
                    "python-docx is required to read .docx files. Install it with: pip install python-docx"
                ) from exc
            doc = Document(str(path))
            return "\n".join(paragraph.text for paragraph in doc.paragraphs)

        raise ValueError(f"Unsupported document type: {ext}")

    def list_documents(self, extension: str | None = None) -> list[DocumentInfo]:
        """Return metadata for all supported documents in the folder."""
        results: list[DocumentInfo] = []
        for path in self._iter_document_paths(extension=extension):
            stat = path.stat()
            modified = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()
            results.append(
                DocumentInfo(
                    relative_path=path.relative_to(self.documents_dir).as_posix(),
                    extension=path.suffix.lower(),
                    size_bytes=stat.st_size,
                    modified_at=modified,
                )
            )
        return results

    def count_documents(self, extension: str | None = None) -> dict[str, Any]:
        """Count documents in the folder, with a breakdown by file extension."""
        docs = self.list_documents(extension=extension)
        by_extension = dict(sorted(Counter(doc.extension for doc in docs).items()))
        return {
            "documents_dir": str(self.documents_dir),
            "total_documents": len(docs),
            "by_extension": by_extension,
        }

    def read_document(self, filename: str, max_chars: int = 10_000) -> dict[str, Any]:
        """Read extracted text from a specific document."""
        path = self._resolve_safe_path(filename)
        text = self.extract_text(path)
        truncated = len(text) > max_chars
        return {
            "filename": path.relative_to(self.documents_dir).as_posix(),
            "total_chars": len(text),
            "truncated": truncated,
            "content": text[:max_chars],
        }

    def search_documents(
        self,
        query: str,
        *,
        case_sensitive: bool = False,
        max_results: int = 10,
        max_snippets_per_doc: int = 3,
    ) -> dict[str, Any]:
        """Search extracted text across all documents and return matching snippets."""
        if not query or not query.strip():
            raise ValueError("Search query must not be empty.")

        needle = query if case_sensitive else query.lower()
        matches: list[dict[str, Any]] = []
        errors: list[dict[str, str]] = []

        for path in self._iter_document_paths():
            rel_path = path.relative_to(self.documents_dir).as_posix()
            try:
                text = self.extract_text(path)
            except Exception as exc:  # noqa: BLE001
                errors.append({"filename": rel_path, "error": str(exc)})
                continue

            haystack = text if case_sensitive else text.lower()
            total_occurrences = haystack.count(needle)
            if total_occurrences == 0:
                continue

            snippets: list[dict[str, Any]] = []
            for line_number, line in enumerate(text.splitlines(), start=1):
                comparable = line if case_sensitive else line.lower()
                if needle in comparable:
                    snippets.append(
                        {
                            "line_number": line_number,
                            "text": line.strip()[:300],
                        }
                    )
                    if len(snippets) >= max_snippets_per_doc:
                        break

            matches.append(
                {
                    "filename": rel_path,
                    "match_count": total_occurrences,
                    "snippets": snippets,
                }
            )

        matches.sort(key=lambda item: item["match_count"], reverse=True)
        limited_matches = matches[:max_results]

        return {
            "query": query,
            "case_sensitive": case_sensitive,
            "matching_documents": len(matches),
            "results": limited_matches,
            "errors": errors,
        }

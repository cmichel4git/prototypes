using System.Text;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using UglyToad.PdfPig;

namespace DocumentsLocalWeb;

public sealed record DocumentInfo(
    string RelativePath,
    string Extension,
    long SizeBytes,
    DateTimeOffset ModifiedAt);

public sealed record DocumentContent(
    string Filename,
    int TotalChars,
    bool Truncated,
    string Content);

public sealed class DocumentStore
{
    private static readonly HashSet<string> TextExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".txt", ".md", ".markdown", ".json", ".csv", ".log",
        ".xml", ".yaml", ".yml", ".html", ".htm"
    };

    private static readonly HashSet<string> SupportedExtensions = new(TextExtensions, StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".docx"
    };

    public DocumentStore(string documentsDirectory)
    {
        DocumentsDirectory = Path.GetFullPath(documentsDirectory);
        Directory.CreateDirectory(DocumentsDirectory);
    }

    public string DocumentsDirectory { get; }

    public IReadOnlyList<DocumentInfo> ListDocuments(string? extension = null)
    {
        var targetExtension = NormalizeExtension(extension);
        return EnumerateFiles(DocumentsDirectory)
            .Where(path => SupportedExtensions.Contains(Path.GetExtension(path)))
            .Where(path => targetExtension is null ||
                           string.Equals(Path.GetExtension(path), targetExtension, StringComparison.OrdinalIgnoreCase))
            .Select(path =>
            {
                var info = new FileInfo(path);
                return new DocumentInfo(
                    Path.GetRelativePath(DocumentsDirectory, path).Replace(Path.DirectorySeparatorChar, '/'),
                    info.Extension.ToLowerInvariant(),
                    info.Length,
                    info.LastWriteTimeUtc);
            })
            .OrderBy(document => document.RelativePath, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    public object CountDocuments(string? extension = null)
    {
        var documents = ListDocuments(extension);
        var breakdown = documents
            .GroupBy(document => document.Extension, StringComparer.OrdinalIgnoreCase)
            .OrderBy(group => group.Key, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(group => group.Key, group => group.Count());

        return new
        {
            documents_dir = DocumentsDirectory,
            total_documents = documents.Count,
            by_extension = breakdown
        };
    }

    public DocumentContent ReadDocument(string relativePath, int maxCharacters = 10_000)
    {
        if (maxCharacters < 1 || maxCharacters > 100_000)
        {
            throw new ArgumentException("maxCharacters must be between 1 and 100000.");
        }

        var path = ResolveSafePath(relativePath);
        var text = ExtractText(path);
        return new DocumentContent(
            Path.GetRelativePath(DocumentsDirectory, path).Replace(Path.DirectorySeparatorChar, '/'),
            text.Length,
            text.Length > maxCharacters,
            text[..Math.Min(text.Length, maxCharacters)]);
    }

    public string ExtractText(string path)
    {
        var extension = Path.GetExtension(path);
        if (TextExtensions.Contains(extension))
        {
            return File.ReadAllText(path, new UTF8Encoding(false, false));
        }

        if (string.Equals(extension, ".pdf", StringComparison.OrdinalIgnoreCase))
        {
            using var document = PdfDocument.Open(path);
            return string.Join(Environment.NewLine, document.GetPages().Select(page => page.Text));
        }

        if (string.Equals(extension, ".docx", StringComparison.OrdinalIgnoreCase))
        {
            using var document = WordprocessingDocument.Open(path, false);
            var body = document.MainDocumentPart?.Document.Body
                ?? throw new InvalidDataException("The Word document does not contain a document body.");
            return string.Join(
                Environment.NewLine,
                body.Descendants<Paragraph>().Select(paragraph => paragraph.InnerText));
        }

        throw new ArgumentException($"Unsupported document type: {extension}");
    }

    private string ResolveSafePath(string relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
        {
            throw new ArgumentException("A document filename is required.");
        }

        var candidate = Path.GetFullPath(Path.Combine(DocumentsDirectory, relativePath));
        var rootWithSeparator = DocumentsDirectory.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        if (!candidate.StartsWith(rootWithSeparator, OperatingSystem.IsWindows()
                ? StringComparison.OrdinalIgnoreCase
                : StringComparison.Ordinal))
        {
            throw new ArgumentException("The document path must stay within the documents directory.");
        }

        if (!File.Exists(candidate))
        {
            throw new FileNotFoundException($"Document not found: {relativePath}");
        }

        if ((File.GetAttributes(candidate) & FileAttributes.ReparsePoint) != 0)
        {
            throw new ArgumentException("Symbolic links are not supported.");
        }

        var extension = Path.GetExtension(candidate);
        if (!SupportedExtensions.Contains(extension))
        {
            throw new ArgumentException($"Unsupported document type: {extension}");
        }

        return candidate;
    }

    private static IEnumerable<string> EnumerateFiles(string directory)
    {
        var pendingDirectories = new Stack<string>();
        pendingDirectories.Push(directory);

        while (pendingDirectories.TryPop(out var currentDirectory))
        {
            foreach (var file in Directory.EnumerateFiles(currentDirectory))
            {
                if ((File.GetAttributes(file) & FileAttributes.ReparsePoint) == 0)
                {
                    yield return file;
                }
            }

            foreach (var subdirectory in Directory.EnumerateDirectories(currentDirectory))
            {
                if ((File.GetAttributes(subdirectory) & FileAttributes.ReparsePoint) == 0)
                {
                    pendingDirectories.Push(subdirectory);
                }
            }
        }
    }

    private static string? NormalizeExtension(string? extension)
    {
        if (string.IsNullOrWhiteSpace(extension))
        {
            return null;
        }

        var normalized = extension.Trim().ToLowerInvariant();
        return normalized.StartsWith('.') ? normalized : $".{normalized}";
    }
}

using Microsoft.Extensions.DataIngestion;

namespace rag_dotnet.Services.Ingestion;

internal sealed class DocumentReader(DirectoryInfo rootDirectory) : IngestionDocumentReader
{
    private readonly MarkdownReader _markdownReader = new();
    private readonly PdfPigReader _pdfReader = new();

    public override Task<IngestionDocument> ReadAsync(FileInfo source, string identifier, string? mediaType = null, CancellationToken cancellationToken = default)
    {
        if (Path.IsPathFullyQualified(identifier))
        {
            // Normalize the identifier to its relative path
            identifier = Path.GetRelativePath(rootDirectory.FullName, identifier);
        }

        mediaType = GetCustomMediaType(source) ?? mediaType;
        return base.ReadAsync(source, identifier, mediaType, cancellationToken);
    }

    public override Task<IngestionDocument> ReadAsync(Stream source, string identifier, string mediaType, CancellationToken cancellationToken = default)
        => mediaType switch
        {
            "application/pdf" => _pdfReader.ReadAsync(source, identifier, mediaType, cancellationToken),
            "text/markdown" => _markdownReader.ReadAsync(source, identifier, mediaType, cancellationToken),
            "text/plain" => ReadPlainTextAsync(source, identifier, cancellationToken),
            _ => throw new InvalidOperationException($"Unsupported media type '{mediaType}'"),
        };

    private static string? GetCustomMediaType(FileInfo source)
        => source.Extension.ToLowerInvariant() switch
        {
            ".md" or ".markdown" => "text/markdown",
            ".txt" or ".text" or ".json" or ".csv" or ".log" or ".xml" or ".yaml" or ".yml" or
                ".html" or ".htm" => "text/plain",
            _ => null
        };

    private static async Task<IngestionDocument> ReadPlainTextAsync(
        Stream source,
        string identifier,
        CancellationToken cancellationToken)
    {
        using var reader = new StreamReader(source);
        var text = await reader.ReadToEndAsync(cancellationToken);
        var document = new IngestionDocument(identifier);
        var section = new IngestionDocumentSection();

        foreach (var paragraph in text.Split(["\r\n\r\n", "\n\n"], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            section.Elements.Add(new IngestionDocumentParagraph(paragraph) { Text = paragraph });
        }

        if (section.Elements.Count > 0)
        {
            document.Sections.Add(section);
        }

        return document;
    }
}

using System.Text;
using System.Text.RegularExpressions;

namespace DocumentsLocalWeb;

public sealed record AnswerSource(string Filename, string Excerpt, double Relevance);

public sealed record DocumentProcessingError(string Filename, string Error);

public sealed record DocumentOccurrence(string Filename, int Count);

public sealed record AnswerResponse(
    string Question,
    string Answer,
    int DocumentsSearched,
    int MatchingDocuments,
    IReadOnlyList<AnswerSource> Sources,
    IReadOnlyList<DocumentOccurrence> OccurrencesByDocument,
    IReadOnlyList<DocumentProcessingError> Errors);

public sealed class QuestionAnswerService(DocumentStore store)
{
    private static readonly Regex TokenPattern = new(@"[\p{L}\p{N}]{2,}", RegexOptions.Compiled);
    private static readonly Regex QuotedTermPattern = new("[\"“](?<term>[^\"”]+)[\"”]", RegexOptions.Compiled);
    private static readonly Regex OccurrenceTermPattern = new(
        @"\b(?:occurrences?|instances?)\s+(?:of|for)\s+(?:(?:the\s+)?word\s+)?(?<term>[\p{L}\p{N}_-]+)\b",
        RegexOptions.Compiled | RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly Regex TimesTermPattern = new(
        @"\bhow\s+many\s+times\s+(?:does|is)\s+(?:(?:the\s+)?word\s+)?(?<term>[\p{L}\p{N}_-]+)\s+(?:appear|occur|mentioned)\b",
        RegexOptions.Compiled | RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly Regex AllDocumentsCountPattern = new(
        @"\bhow\s+many\s+(?:(?:supported|available|total)\s+)?documents?\b|\bnumber\s+of\s+(?:(?:supported|available)\s+)?documents?\b|\bcount(?:ing)?\s+(?:the\s+)?documents?\b|\bdocuments?\s+(?:available|count)\b",
        RegexOptions.Compiled | RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly Regex TopicFilterPattern = new(
        @"\b(?:mention|contain|about|relate|related|relevant|discuss|cover|include|match)\b",
        RegexOptions.Compiled | RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly Regex DocumentLookupPattern = new(
        @"\b(?:which|what)\s+(?:documents?|files?)\b|\b(?:documents?|files?)\s+(?:about|mention|contain|relate|related|relevant|discuss|cover|include)\b",
        RegexOptions.Compiled | RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly HashSet<string> QuestionStopWords = new(StringComparer.Ordinal)
    {
        "a", "about", "after", "all", "also", "an", "and", "any", "are", "as", "at",
        "available", "be", "been", "before", "being", "between", "can", "could", "do",
        "does", "document", "documents", "file", "files", "find", "for", "from", "give",
        "has", "have", "how", "i", "in", "into", "is", "it", "many", "me", "of", "on",
        "one", "or", "please", "relate", "related", "relevant", "show", "some", "tell",
        "that", "the", "their", "there", "these", "this", "those", "to", "topic", "up",
        "was", "we", "what", "when", "where", "which", "who", "why", "with", "would",
        "you", "your"
    };

    public AnswerResponse Answer(string? question)
    {
        if (string.IsNullOrWhiteSpace(question))
        {
            throw new ArgumentException("Enter a question.");
        }

        if (question.Length > 1_000)
        {
            throw new ArgumentException("Questions must be 1000 characters or fewer.");
        }

        var documents = store.ListDocuments();
        if (TryGetOccurrenceTerm(question, out var countedTerm))
        {
            return CountTermOccurrences(question, countedTerm, documents);
        }

        if (IsAllDocumentsCountQuestion(question))
        {
            var noun = documents.Count == 1 ? "document" : "documents";
            return new AnswerResponse(
                question,
                $"There {(documents.Count == 1 ? "is" : "are")} {documents.Count} supported {noun} in your local library.",
                documents.Count,
                documents.Count,
                [],
                [],
                []);
        }

        var terms = TokenPattern.Matches(question)
            .Select(match => match.Value.ToLowerInvariant())
            .Where(term => !QuestionStopWords.Contains(term))
            .Distinct(StringComparer.Ordinal)
            .ToArray();
        if (terms.Length == 0)
        {
            throw new ArgumentException("Add a specific topic or word to search for.");
        }

        var errors = new List<DocumentProcessingError>();
        var ranked = new List<(AnswerSource Source, int Coverage, int Occurrences)>();
        var patterns = terms.Select(CreateTermPattern).ToArray();

        foreach (var document in documents)
        {
            try
            {
                var path = Path.Combine(
                    store.DocumentsDirectory,
                    document.RelativePath.Replace('/', Path.DirectorySeparatorChar));
                var text = store.ExtractText(path);
                foreach (var chunk in CreateChunks(text))
                {
                    var occurrenceCounts = patterns
                        .Select(pattern => pattern.Matches(chunk).Count)
                        .ToArray();
                    var coverage = occurrenceCounts.Count(count => count > 0);
                    var occurrences = occurrenceCounts.Sum();
                    if (occurrences == 0)
                    {
                        continue;
                    }

                    var score = coverage + Math.Log(1 + occurrences);
                    ranked.Add((
                        new AnswerSource(document.RelativePath, chunk, Math.Round(score, 2)),
                        coverage,
                        occurrences));
                }
            }
            catch (Exception exception) when (exception is IOException or ArgumentException)
            {
                errors.Add(new DocumentProcessingError(document.RelativePath, exception.Message));
            }
        }

        var bestPerDocument = ranked
            .GroupBy(item => item.Source.Filename, StringComparer.OrdinalIgnoreCase)
            .Select(group => group
                .OrderByDescending(item => item.Coverage)
                .ThenByDescending(item => item.Occurrences)
                .First())
            .OrderByDescending(item => item.Coverage)
            .ThenByDescending(item => item.Occurrences)
            .ThenBy(item => item.Source.Filename, StringComparer.OrdinalIgnoreCase)
            .ToArray();
        var sources = bestPerDocument.Take(5).Select(item => item.Source).ToArray();
        var isDocumentLookup = DocumentLookupPattern.IsMatch(question);
        var matchingVerb = bestPerDocument.Length == 1 ? "matches" : "match";
        var answer = sources.Length == 0
            ? "I couldn't find a matching passage in the available documents."
            : isDocumentLookup
                ? $"{bestPerDocument.Length} document{(bestPerDocument.Length == 1 ? "" : "s")} {matchingVerb} the topic. Here are the closest matches."
                : "Here are the passages that best match your question. Use the source names to open the original documents.";

        return new AnswerResponse(
            question,
            answer,
            documents.Count,
            bestPerDocument.Length,
            sources,
            [],
            errors);
    }

    private AnswerResponse CountTermOccurrences(
        string question,
        string term,
        IReadOnlyList<DocumentInfo> documents)
    {
        var pattern = CreateTermPattern(term);
        var occurrences = new List<DocumentOccurrence>();
        var sources = new List<AnswerSource>();
        var errors = new List<DocumentProcessingError>();
        var total = 0;

        foreach (var document in documents)
        {
            try
            {
                var path = Path.Combine(
                    store.DocumentsDirectory,
                    document.RelativePath.Replace('/', Path.DirectorySeparatorChar));
                var text = store.ExtractText(path);
                var matches = pattern.Matches(text);
                if (matches.Count == 0)
                {
                    continue;
                }

                total += matches.Count;
                occurrences.Add(new DocumentOccurrence(document.RelativePath, matches.Count));
                var excerpt = FindExcerpt(text, pattern);
                sources.Add(new AnswerSource(document.RelativePath, excerpt, matches.Count));
            }
            catch (Exception exception) when (exception is IOException or ArgumentException)
            {
                errors.Add(new DocumentProcessingError(document.RelativePath, exception.Message));
            }
        }

        var answer = $"Found {total} occurrence{(total == 1 ? "" : "s")} of \"{term}\" in " +
                     $"{occurrences.Count} document{(occurrences.Count == 1 ? "" : "s")}.";
        return new AnswerResponse(
            question,
            answer,
            documents.Count,
            occurrences.Count,
            sources.Take(5).ToArray(),
            occurrences,
            errors);
    }

    private static bool IsAllDocumentsCountQuestion(string question) =>
        AllDocumentsCountPattern.IsMatch(question) && !TopicFilterPattern.IsMatch(question);

    private static bool TryGetOccurrenceTerm(string question, out string term)
    {
        var quotedMatch = QuotedTermPattern.Match(question);
        if (quotedMatch.Success &&
            (question.Contains("occurrence", StringComparison.OrdinalIgnoreCase) ||
             question.Contains("instance", StringComparison.OrdinalIgnoreCase) ||
             question.Contains("how many times", StringComparison.OrdinalIgnoreCase)))
        {
            term = NormalizeCountTerm(quotedMatch.Groups["term"].Value);
            return term.Length > 0;
        }

        var match = OccurrenceTermPattern.Match(question);
        if (!match.Success)
        {
            match = TimesTermPattern.Match(question);
        }

        term = match.Success ? NormalizeCountTerm(match.Groups["term"].Value) : "";
        return term.Length > 0;
    }

    private static string NormalizeCountTerm(string term) =>
        string.Join(' ', term.Trim().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    private static Regex CreateTermPattern(string term)
    {
        var escapedTerm = string.Join(
            @"\s+",
            term.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Select(Regex.Escape));
        return new Regex(
            $@"(?<![\p{{L}}\p{{N}}_]){escapedTerm}(?![\p{{L}}\p{{N}}_])",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.Compiled);
    }

    private static string FindExcerpt(string text, Regex pattern)
    {
        var line = text.Split('\n')
            .Select(candidate => candidate.Trim())
            .FirstOrDefault(candidate => pattern.IsMatch(candidate));
        if (string.IsNullOrWhiteSpace(line))
        {
            return text[..Math.Min(text.Length, 400)];
        }

        return line[..Math.Min(line.Length, 400)];
    }

    private static IEnumerable<string> CreateChunks(string text)
    {
        const int maxChunkLength = 1_200;
        var current = new StringBuilder();

        foreach (var paragraph in text.Split('\n')
                     .Select(line => line.Trim())
                     .Where(line => line.Length > 0))
        {
            if (current.Length > 0 && current.Length + paragraph.Length + 1 > maxChunkLength)
            {
                yield return current.ToString();
                current.Clear();
            }

            var remaining = paragraph;
            while (remaining.Length > maxChunkLength)
            {
                if (current.Length > 0)
                {
                    yield return current.ToString();
                    current.Clear();
                }

                yield return remaining[..maxChunkLength];
                remaining = remaining[maxChunkLength..];
            }

            if (remaining.Length > 0)
            {
                if (current.Length > 0)
                {
                    current.Append(' ');
                }

                current.Append(remaining);
            }
        }

        if (current.Length > 0)
        {
            yield return current.ToString();
        }
    }
}

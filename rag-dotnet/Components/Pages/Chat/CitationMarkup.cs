using System.Net;
using System.Text.RegularExpressions;

namespace rag_dotnet.Components.Pages.Chat;

internal sealed record DocumentCitation(string File, string Quote);

internal static class CitationMarkup
{
    private static readonly Regex Pattern = new(
        @"<citation filename='(?<file>[^']*)'>(?<quote>.*?)</citation>",
        RegexOptions.CultureInvariant | RegexOptions.NonBacktracking | RegexOptions.Singleline);

    public static string Create(DocumentCitation citation) =>
        $"<citation filename='{Uri.EscapeDataString(citation.File)}'>{WebUtility.HtmlEncode(citation.Quote)}</citation>";

    public static IReadOnlyList<DocumentCitation> Parse(string text) =>
        Pattern.Matches(text)
            .Select(match => new DocumentCitation(
                Uri.UnescapeDataString(match.Groups["file"].Value),
                WebUtility.HtmlDecode(match.Groups["quote"].Value) ?? string.Empty))
            .ToArray();

    public static string Remove(string text) => Pattern.Replace(text, string.Empty).Trim();
}

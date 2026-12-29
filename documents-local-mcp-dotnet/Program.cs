using DocumentsLocalWeb;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();

var documentsDirectory =
    Environment.GetEnvironmentVariable("LOCAL_MCP_DOCUMENTS_DIR")
    ?? builder.Configuration["Documents:Path"]
    ?? Path.Combine(builder.Environment.ContentRootPath, "documents");

builder.Services.AddSingleton(new DocumentStore(documentsDirectory));
builder.Services.AddSingleton<QuestionAnswerService>();

var app = builder.Build();
app.UseExceptionHandler();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/documents", (string? extension, DocumentStore store) =>
    Results.Ok(new
    {
        documents_dir = store.DocumentsDirectory,
        documents = store.ListDocuments(extension)
    }));

app.MapGet("/api/documents/count", (string? extension, DocumentStore store) =>
    Results.Ok(store.CountDocuments(extension)));

app.MapGet("/api/documents/{**filename}", (string filename, DocumentStore store) =>
    ReadDocument(filename, store));

app.MapPost("/api/ask", (AskRequest request, QuestionAnswerService answerService) =>
    AskQuestion(request, answerService));

app.MapFallbackToFile("index.html");
app.Run();

static IResult ReadDocument(string filename, DocumentStore store)
{
    try
    {
        return Results.Ok(store.ReadDocument(filename));
    }
    catch (FileNotFoundException exception)
    {
        return Results.NotFound(new { error = exception.Message });
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
}

static IResult AskQuestion(AskRequest request, QuestionAnswerService answerService)
{
    try
    {
        return Results.Ok(answerService.Answer(request.Question));
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
}

public sealed record AskRequest(string? Question);

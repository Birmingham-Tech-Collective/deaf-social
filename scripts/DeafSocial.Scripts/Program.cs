using System.Diagnostics;

var command = args.FirstOrDefault();
if (command is null)
{
    Console.Error.WriteLine("Usage: dotnet run --project scripts/DeafSocial.Scripts -- <command>");
    Console.Error.WriteLine("Commands: stop-backend, status, reset-db");
    return 1;
}

return command switch
{
    "stop-backend" => await StopBackend(),
    "status"       => await Status(),
    "reset-db"     => await ResetDb(),
    _ => Error($"Unknown command: {command}. Valid commands: stop-backend, status, reset-db")
};

// ---------------------------------------------------------------------------

static async Task<int> StopBackend()
{
    Console.WriteLine("Stopping backend containers...");
    foreach (var name in new[] { "appdb", "minio", "google-places-wiremock" })
    {
        var id = await DockerOutput($"ps -q --filter name={name}");
        if (!string.IsNullOrEmpty(id))
        {
            await Docker($"stop {id}");
            Console.WriteLine($"  stopped {name}");
        }
        else
        {
            Console.WriteLine($"  {name} not running");
        }
    }
    Console.WriteLine("Done.");
    return 0;
}

static async Task<int> Status()
{
    Console.WriteLine("=== Docker containers ===");
    await Docker("ps -a --filter name=appdb --filter name=minio --filter name=wiremock " +
                 "--format \"table {{.Names}}\\t{{.Status}}\\t{{.Ports}}\"");

    Console.WriteLine();
    Console.WriteLine("=== Port checks ===");

    await CheckPort("API          ", 5075);
    await CheckPort("Aspire dash  ", 15005);
    await CheckPort("MinIO S3     ", 9000);
    await CheckPort("Mobile app   ", 8081);

    return 0;
}

static async Task<int> ResetDb()
{
    Console.WriteLine("=== Reset DB ===");

    var runningId = await DockerOutput("ps -q --filter name=appdb");
    if (!string.IsNullOrEmpty(runningId))
    {
        Console.WriteLine("Stopping appdb container...");
        await Docker($"stop {runningId}");
    }

    var anyId = await DockerOutput("ps -aq --filter name=appdb");
    if (!string.IsNullOrEmpty(anyId))
    {
        Console.WriteLine("Removing appdb container...");
        await Docker($"rm {anyId}");
    }

    var volumesOutput = await DockerOutput("volume ls --format {{.Name}}");
    var volume = volumesOutput
        .Split('\n', StringSplitOptions.RemoveEmptyEntries)
        .FirstOrDefault(v => v.Contains("appdb"));

    if (volume is not null)
    {
        Console.WriteLine($"Removing volume: {volume}");
        await Docker($"volume rm {volume}");
        Console.WriteLine("Done. Restart the backend to re-create the DB with seed data.");
    }
    else
    {
        Console.WriteLine("No appdb volume found — nothing to remove.");
    }

    return 0;
}

// ---------------------------------------------------------------------------

static async Task Docker(string args)
{
    var psi = new ProcessStartInfo("docker", args) { UseShellExecute = false };
    var proc = Process.Start(psi)!;
    await proc.WaitForExitAsync();
}

static async Task<string> DockerOutput(string args)
{
    var psi = new ProcessStartInfo("docker", args)
    {
        UseShellExecute = false,
        RedirectStandardOutput = true
    };
    var proc = Process.Start(psi)!;
    var output = await proc.StandardOutput.ReadToEndAsync();
    await proc.WaitForExitAsync();
    return output.Trim();
}

static async Task CheckPort(string label, int port)
{
    using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(1) };
    try
    {
        await http.GetAsync($"http://localhost:{port}/health");
        Console.WriteLine($"  [UP]   {label} → http://localhost:{port}");
    }
    catch
    {
        try
        {
            await http.GetAsync($"http://localhost:{port}");
            Console.WriteLine($"  [UP]   {label} → http://localhost:{port}");
        }
        catch
        {
            Console.WriteLine($"  [DOWN] {label} → http://localhost:{port}");
        }
    }
}

static int Error(string message)
{
    Console.Error.WriteLine(message);
    return 1;
}

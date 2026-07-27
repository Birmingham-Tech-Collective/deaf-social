Scaffold a new backend feature called "$ARGUMENTS" following the project's CQRS pattern. Do the following steps in order:

1. **Create the Application handler file** at `src/DeafSocial.Backend/DeafSocial.Application/Events/$ARGUMENTS.cs`

   This project does **not** use MediatR — handlers are plain classes injected directly into endpoints and called with `handler.Handle(...)`. Follow this exact structure (adapt Command/Query and response type to what makes sense for the feature):
   ```csharp
   using Ardalis.Result;
   using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
   using DeafSocial.Domain.Models;

   namespace DeafSocial.Application.Events;

   public static class $ARGUMENTS
   {
       public sealed record Command(/* params */, CurrentUser CurrentUser);

       public sealed record Response(/* fields */);

       public sealed class Handler(IEventRepository eventRepository)
       {
           public async Task<Result</* T */>> Handle(Command command, CancellationToken cancellationToken)
           {
               if (!command.CurrentUser.IsAuthenticated)
               {
                   return Result.Unauthorized();
               }

               // implementation

               return Result.Success(/* value */);
           }
       }
   }
   ```

   - Use `Command` for mutations, `Query` for reads (see `GetEvent.Query`)
   - Use primary constructor syntax for Handler dependencies (like `GetEvent.Handler`, `BookEvent.Handler`) — plain constructor + fields (like `CreateEvent.Handler`) also appears in the codebase but primary constructors are the more common current style; prefer them for new handlers
   - Return `Result.Unauthorized()` for auth checks, `Result.NotFound()` for missing entities, `Result.Conflict()` for duplicates, `Result.Invalid(new ValidationError(...))` for validation failures, `Result.Created(value)` for new resources
   - Define any request/response records inside the same static class

2. **Register the handler for DI** in `src/DeafSocial.Backend/DeafSocial.API/Program.cs`

   Add `builder.Services.AddScoped<$ARGUMENTS.Handler>();` alongside the other feature handlers (see the "Feature handlers — called directly from endpoints (no mediator indirection)" block).

3. **Add the endpoint** to `src/DeafSocial.Backend/DeafSocial.API/Endpoints/EventEndpoints.cs`

   - Register the route in `MapEventEndpoints()` with the appropriate HTTP verb, `.WithName()`, `.Produces<T>()`, and `.RequireAuthorization()` if needed
   - Add the private static handler method using `[FromBody]` for the request body, `[FromServices] CurrentUser`, `[FromServices] $ARGUMENTS.Handler`, and a `CancellationToken` parameter
   - Call `await handler.Handle(new $ARGUMENTS.Command(...), cancellationToken)` directly — there is no `ISender`/mediator to inject
   - Map the result with `result.ToHttpResult()`, or `result.ToHttpResult(x => $"/events/{x}")` for a 201 Created with a Location header
   - If this endpoint must be reachable without auth (guest access), it also needs a public route + matching `OPTIONS` route added in `infra/envs/dev/apigw.tf` **before** the catch-all route — see the root `CLAUDE.md` for the exact rule

4. **Create a handler unit test** at `src/DeafSocial.Backend/DeafSocial.Tests/Handlers/$ARGUMENTS` + `Tests.cs`

   Follow this structure:
   ```csharp
   using Ardalis.Result;
   using AutoFixture;
   using DeafSocial.Application.Events;
   using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
   using DeafSocial.Domain.Models;
   using Moq;
   using Shouldly;
   using DeafSocial.Tests.Support;

   namespace DeafSocial.Tests.Handlers;

   public class $ARGUMENTS Tests
   {
       private readonly IFixture _fixture;
       private readonly Mock<IEventRepository> _repository;
       private readonly $ARGUMENTS.Handler _sut;

       public $ARGUMENTS Tests()
       {
           _fixture = TestFixtureFactory.CreateAutoMoq();
           _repository = _fixture.Freeze<Mock<IEventRepository>>();
           _sut = _fixture.Create<$ARGUMENTS.Handler>();
       }

       [Fact]
       public async Task Handle_WhenUserNotAuthenticated_ReturnsUnauthorized()
       {
           var currentUser = _fixture.Build<CurrentUser>()
               .With(u => u.IsAuthenticated, false)
               .Create();

           var result = await _sut.Handle(
               new $ARGUMENTS.Command(/* ... */, currentUser),
               CancellationToken.None);

           result.Status.ShouldBe(ResultStatus.Unauthorized);
       }
   }
   ```

   - Use `TestFixtureFactory.CreateAutoMoq()` for handler tests
   - Use `_fixture.Freeze<Mock<T>>()` to inject mocks; if the handler depends on `IFeatureFlagService`, freeze it too and stub `IsEnabledAsync` to return `true` by default (see `CreateEventTests`)
   - Use Shouldly for assertions (`ShouldBe`, `ShouldNotBeNull`, etc.)
   - Test name format: `Handle_WhenCondition_ReturnsExpected`

5. **Add an endpoint integration test** to `src/DeafSocial.Backend/DeafSocial.Tests/Endpoints/EventEndpointTests.cs`

   - The test class takes `AppHostFixture fixture` via primary constructor and is decorated with `[Collection(nameof(AppHostCollection))]`
   - Use `fixture.ApiClient` (HttpClient with test auth) and `TestContext.Current.CancellationToken`
   - Assert `response.StatusCode` / `response.IsSuccessStatusCode` and deserialize with `ReadFromJsonAsync<$ARGUMENTS.Response>(...)`
   - Reuse the existing `CreateEventAsync()` helper at the bottom of the file if you need an event to exist first

After scaffolding, summarise what was created and any repository interface methods that need adding to `IEventRepository` (in `DeafSocial.Domain/Abstractions/Infrastructure/Repositories/IEventRepository.cs`) and implemented in `DeafSocial.Infrastructure/Postgres/Repositories/EventRepository.cs`.

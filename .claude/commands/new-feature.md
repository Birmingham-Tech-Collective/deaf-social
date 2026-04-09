Scaffold a new backend feature called "$ARGUMENTS" following the project's CQRS pattern. Do the following steps in order:

1. **Create the Application handler file** at `src/DeafSocial.Backend/DeafSocial.Application/Events/$ARGUMENTS.cs`

   Follow this exact structure (adapt Command/Query and response type to what makes sense for the feature):
   ```csharp
   using Ardalis.Result;
   using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
   using DeafSocial.Domain.Models;
   using MediatR;

   namespace DeafSocial.Application.Events;

   public static class $ARGUMENTS
   {
       public sealed record Command(/* params */, CurrentUser CurrentUser) : IRequest<Result</* T */>>;

       public sealed class Handler(IEventRepository eventRepository) : IRequestHandler<Command, Result</* T */>>
       {
           public async Task<Result</* T */>> Handle(Command command, CancellationToken cancellationToken)
           {
               if (!command.CurrentUser.IsAuthenticated)
                   return Result.Unauthorized();

               // implementation

               return Result.Success(/* value */);
           }
       }
   }
   ```

   - Use `Command` for mutations, `Query` for reads
   - Use primary constructor syntax for Handler dependencies (like `GetEvent.Handler`)
   - Return `Result.Unauthorized()` for auth checks, `Result.NotFound()` for missing entities, `Result.Conflict()` for duplicates, `Result.Created(value)` for new resources
   - Define any request/response records inside the same static class

2. **Add the endpoint** to `src/DeafSocial.Backend/DeafSocial.API/Endpoints/EventEndpoints.cs`

   - Register the route in `MapEventEndpoints()` with appropriate HTTP verb, `.WithName()`, `.Produces<T>()`, and `.RequireAuthorization()` if needed
   - Add the private static handler method using `[FromBody]`, `[FromServices] CurrentUser`, `[FromServices] ISender`
   - Map result with `result.ToHttpResult()` or `result.ToHttpResult(x => $"/events/{x}")` for 201 Created

3. **Create a handler unit test** at `src/DeafSocial.Backend/DeafSocial.Tests/Handlers/$ARGUMENTS` + `Tests.cs`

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
   - Use `_fixture.Freeze<Mock<T>>()` to inject mocks
   - Use Shouldly for assertions (`ShouldBe`, `ShouldNotBeNull`, etc.)
   - Test name format: `Handle_WhenCondition_ReturnsExpected`

4. **Add an endpoint integration test** to `src/DeafSocial.Backend/DeafSocial.Tests/Endpoints/EventEndpointTests.cs`

   - Use `fixture.ApiClient` (HttpClient with test auth)
   - Assert HTTP status codes and response payloads
   - Reuse the existing `CreateEventAsync()` helper if you need an event to exist first

After scaffolding, summarise what was created and any repository interface methods that need adding to `IEventRepository` (in `DeafSocial.Domain/Abstractions/Infrastructure/Repositories/IEventRepository.cs`) and implemented in `DeafSocial.Infrastructure/Postgres/Repositories/EventRepository.cs`.

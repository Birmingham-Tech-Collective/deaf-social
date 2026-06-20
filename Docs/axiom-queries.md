# Axiom log queries (APL)

Ready-to-use [APL](https://axiom.co/docs/apl/introduction) queries for the production
logs in the **`deaf-social-dev`** Axiom dataset.

## How logs are structured

Logs arrive via OpenTelemetry, so every field is queryable — you don't need to read
raw JSON. The fields you'll use most:

| Field | Where it comes from |
| --- | --- |
| `severity_text` | Log level: `Information`, `Warning`, `Error`, `Fatal` (top-level field) |
| `body` | The rendered log message |
| `['attributes'].SourceContext` | The logging category, e.g. `DeafSocial.Api` |
| `['attributes'].UserId` | Set on errors (via scope) and feature-flag / access logs |
| `['attributes'].CorrelationId` | Per-request id — ties all logs of one request together |
| `['attributes'].ErrorId` | Unique id returned to the client on a 500 |
| `['attributes'].Path` / `.Method` | The HTTP route and verb |
| `['attributes'].exception.type` / `.message` / `.stacktrace` | Structured exception detail |
| `service.name`, `resource.deployment.environment` | Service + environment |

> **Tip:** in the Axiom UI you can click any field value in a result row to insert its
> exact reference into the query bar — handy for fields not listed here.
>
> Custom attributes are nested under the `attributes` map, so they're written
> `['attributes'].FieldName`. Fields with braces/dots (e.g. `{OriginalFormat}`) need
> index notation: `['attributes']['{OriginalFormat}']`.

---

## Errors

All errors, newest first, with the fields that matter for triage:

```kql
['deaf-social-dev']
| where severity_text in ('Error', 'Fatal')
| project _time, severity_text, ['attributes'].SourceContext, ['attributes'].ErrorId, ['attributes'].Path, ['attributes'].exception.type, body
| order by _time desc
| limit 100
```

Include warnings too (e.g. the media-bucket startup warning) — just widen the filter:

```kql
| where severity_text in ('Warning', 'Error', 'Fatal')
```

Error counts grouped by source, to spot what's failing most:

```kql
['deaf-social-dev']
| where severity_text in ('Error', 'Fatal')
| summarize count() by ['attributes'].SourceContext, ['attributes'].exception.type
| order by count_ desc
```

---

## Activity for a given user

Replace `PUT-USER-ID-HERE` with the Cognito `sub` / user id.

All log lines for one user, newest first:

```kql
['deaf-social-dev']
| where ['attributes'].UserId == 'PUT-USER-ID-HERE'
| project _time, severity_text, ['attributes'].SourceContext, ['attributes'].Path, ['attributes'].Method, body
| order by _time desc
| limit 200
```

Only that user's errors:

```kql
['deaf-social-dev']
| where ['attributes'].UserId == 'PUT-USER-ID-HERE'
| where severity_text in ('Error', 'Fatal')
| project _time, ['attributes'].ErrorId, ['attributes'].Path, ['attributes'].exception.type, body
| order by _time desc
```

Busiest users in the last window (omit anonymous):

```kql
['deaf-social-dev']
| where isnotnull(['attributes'].UserId) and ['attributes'].UserId != 'anonymous'
| summarize count() by ['attributes'].UserId
| order by count_ desc
```

> **Caveat — partial coverage.** `UserId` is currently attached only to (a) unhandled
> exceptions (`ExceptionLoggingMiddleware`) and (b) feature-flag / access-denied logs.
> There is no global per-request user scope yet, so the queries above won't surface
> *every* log line for a user. To get full coverage, add a logging scope carrying
> `UserId` + `CorrelationId` in `UserMiddleware` so every log emitted during a request
> is stamped — then these queries become complete.

---

## Trace a single request

Given a `CorrelationId` (returned in the `X-Correlation-ID` response header and in 500
error bodies), see every log line for that one request in order:

```kql
['deaf-social-dev']
| where ['attributes'].CorrelationId == 'PUT-CORRELATION-ID-HERE'
| project _time, severity_text, ['attributes'].SourceContext, body
| order by _time asc
```

Or look up the request behind an `ErrorId` shown to a user:

```kql
['deaf-social-dev']
| where ['attributes'].ErrorId == 'PUT-ERROR-ID-HERE'
```

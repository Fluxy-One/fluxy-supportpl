# 0003. Hosting: one sleeping Cloud Run service, one container

- Status: accepted by the owner on 2026-12-18 for the first version; revisited at the first review
- Date: 2026-12-16, rewritten 2026-12-18

## Constraints set by the owner

- Google Cloud, region `europe-west1`. A Google Cloud service is used wherever one fits; nothing is hand-built in its place.
- The database is Cloud SQL for PostgreSQL.
- Instances sleep to zero. With almost no traffic, nothing is paid for idling.
- The first version carries only what it needs. No Redis, no Elasticsearch.
- Sign-in goes through a Google sign-in door, built the same way as the one in front of the Fluxy documentation portal.

## What the first version runs

One Cloud Run service, at most one instance, minimum zero, request-based billing.
One container from the stock Zammad image runs the web server and the background worker together.

| Part of a stock Zammad install | First version | Why |
| --- | --- | --- |
| Reverse proxy | not run | the web server serves its own static files (`RAILS_SERVE_STATIC_FILES`) |
| Websocket server | not run | the interface falls back to polling over HTTP |
| Memcached | not run | the cache lives in the container's files, shared by both processes |
| Elasticsearch | off | search is limited without it |
| Redis | not run | Zammad runs in its safe mode (`ZAMMAD_SAFE_MODE=1`), which ignores Redis |
| Scheduled pings | a warm-up ping every 5 minutes in working hours (`warm.tf`) | a cold start takes about 40 s; a ping costs a fraction of a second |

No Zammad file is changed for this.

## What running without Redis costs

- Live updates of the new interface (GraphQL subscriptions) are off. The current interface polls instead.
- The setting `auto_shutdown` is off: its watcher needs Redis. After a change of object attributes the service is
  restarted by rolling out a new revision.
- The setup wizard and its lock need Redis and are not used. The install script creates the first administrator itself.
- Zammad does not intend the web server to run in safe mode and blocks it for `rails server`.
  The web server is started with `puma` directly. A later Zammad version may close this path;
  every base update re-runs the trial below before it is rolled out.

## Measured

Trial in containers on an empty database, 2026-12-18, with the scripts in `fluxy/infra/scripts/`:

| What | Result |
| --- | --- |
| Install on an empty database | 93 s; a repeated run 26 s and changes nothing |
| Web server, first answer | 5 s |
| Ticket created through the API, queue of background jobs | created; 18 jobs processed, 0 failed |
| Memory of web server and worker together, right after start | 0.6 to 0.7 GiB |

First rollout, 2026-12-18:

| What | Result |
| --- | --- |
| Install job against Cloud SQL (smallest tier) | 3 min 35 s |
| New instance, start to listening | 41 s |
| Request to a warm instance | 0.3 to 0.5 s |

Cold start, 2026-12-18:

| What | Result |
| --- | --- |
| New instance on Cloud Run, start to ready | 40.5 to 40.6 s; second generation environment |
| Same on the first generation environment | 48.3 s, so the service stays on the second |
| Background worker started after the web server | 40.5 s, no gain, not kept |
| Same image on a workstation, one CPU | 4 s |
| Request that wakes the instance | waits for the start and gets its answer |
| Request that arrives while the instance starts | waits about 21 s, then gets HTTP 500: only one instance is allowed |

Cloud Run keeps an idle instance at its own discretion, so the ping lowers the odds of a cold start and does not remove them.

## Open, to be settled at the first review

| Question | Why it matters |
| --- | --- |
| Start time after a real sleep, memory under use | sizing and the first-request delay |
| Ping interval once mail is connected | it equals the longest mail delay; it is a setting, not a constant |
| Whether the background worker stays in the container or becomes a scheduled job | work outside a request gets no CPU |
| Attachments in Cloud Storage instead of the database | Zammad has an S3 storage provider |
| How the door tells Zammad who the user is | header-based single sign-on, or Zammad's own Google sign-in behind the door |

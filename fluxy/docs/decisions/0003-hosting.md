# 0003. Hosting: one sleeping Cloud Run service

- Status: constraints accepted; design proposed, waiting for the owner and for a trial run
- Date: 2026-12-16

## Constraints set by the owner

- Google Cloud, region `europe-west1`.
- The database is Cloud SQL for PostgreSQL.
- Instances sleep to zero. With almost no traffic, nothing is paid for idling.
- Sign-in goes through a Google sign-in door, built the same way as the one in front of the Fluxy documentation portal.

## Facts about Zammad that shape the design

- Four processes from one image: web server, websocket server, background worker, reverse proxy. An init step runs migrations.
- The websocket server and the background worker may run only once per installation.
- Redis and Memcached are required in container installs. Both hold temporary state only.
- The background worker fetches mail, sends delayed mail and runs escalations. It needs CPU to do so.
- Zammad documents package, Docker Compose, Kubernetes and source installs. Cloud Run is not among them.

## Proposed design

- One Cloud Run service, at most one instance, minimum zero.
  Containers: sign-in door (ingress), reverse proxy, web server, websocket server, background worker, Redis, Memcached.
- Request-based billing. An idle instance stays warm at no charge; CPU exists only while a request is in flight.
- A scheduled "long ping": a request held open for a set number of seconds, during which the background worker gets CPU.
- An open browser tab holds a websocket, so the instance stays awake while somebody works in the interface.
- Migrations run as a separate job at each rollout. A new revision is checked on a candidate address before it gets traffic.
- Attachments stay in the database at first. Elasticsearch is off at first; search and reports are limited without it.
- Infrastructure is Terraform in `fluxy/infra/`. Every resource carries `app` and `env` labels.

## Open, to be settled by a trial run

| Question | Why it matters |
| --- | --- |
| Cold start time and real memory of all containers | sizing and the first-request delay |
| Does the background worker survive CPU freezes between requests, and pick up mail right after waking | the whole billing idea rests on it |
| Length and interval of the long ping | cost against mail delay and escalation delay |
| Number of database connections | the smallest database tier has a low limit |
| Websocket through the door and the CDN | live interface |
| How the door tells Zammad who the user is | header-based single sign-on, or Zammad's own Google sign-in behind the door |

## Risk stated once

While the instance sleeps, mail is not fetched and escalations do not fire.
The delay equals the ping interval unless an incoming mail wakes the service by itself.

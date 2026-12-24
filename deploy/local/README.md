# Local foundation integration stack

This stack is isolated from the legacy demo. It starts the reference PDS, Tap in acknowledged WebSocket mode, the AppView worker/API, Postgres, and the web client. A disposable initializer creates a local `did:plc` root account and shares only its DID with the AppView; its session material stays in an isolated local Docker volume.

Run `make verify-integration` after copying `.env.example` to an untracked `.env` if you need overrides. The automated runner creates the local root, publishes an organization and event to its PDS, observes both through Tap and the AppView as provisional, updates the event with CID concurrency, deletes it, and waits for the tombstone. It then restarts the API and Tap worker and proves the entity count and cursor survive unchanged. It also verifies that the temporary namespace can never resolve as `official`.

The runner authenticates directly to its disposable PDS account so it can remain non-interactive. Browser OAuth consent is tested separately in staging because consent belongs to the account operator and must not be bypassed by the application.

The default Tap image is intentionally local-only. Pin `TAP_IMAGE` and `PDS_IMAGE` to reviewed multi-architecture digests before promoting the topology to staging.

## Suite gateway

`make suite-up` starts this stack behind an HTTPS gateway (Caddy with its own local CA), so the suite's other apps can sign in against it. It runs as its own Compose project, `dsa-slate-suite`, so it never touches the integration stack's volumes. Only the gateway publishes a host port, `127.0.0.1:9443`.

| Origin | Serves |
|---|---|
| `https://app.slate.localtest.me:9443` | Foundation web app and AppView |
| `https://pds.slate.localtest.me:9443` | PDS |
| `https://forum.slate.localtest.me:9443` | The forum, from container `forum:8080` on the `slate-suite` network |
| `https://meetings.slate.localtest.me:9443` | Meetings, from container `meetings-web:8080` on the `slate-suite` network |
| `https://membership.slate.localtest.me:9443` | The private membership service, from container `membership:8080` on the `slate-suite` network |

`localtest.me` is public DNS that resolves every name to `127.0.0.1`. The Foundation cannot use `.localhost` or `.test` names, because the PDS refuses OAuth client IDs under those TLDs. Containers never look these names up in public DNS; the gateway's network aliases answer them. Without internet access, add the five names to `/etc/hosts` as `127.0.0.1`. The PDS still needs the internet to reach `plc.directory`.

`make suite-up` prints:

- **The CA certificate path:** `${XDG_STATE_HOME:-~/.local/state}/dsa-slate/local-ca.crt`. Caddy creates a new CA whenever the stack starts from empty volumes.
- **The test handle:** `registry.test`, the stack's disposable root account. Its password is `LOCAL_ROOT_PASSWORD` in `docker-compose.yml`. Creating the account registers one `did:plc` on `plc.directory`, as the integration stack does.

`make suite-signin-check` signs that account in through the PDS's own sign-in and consent pages, follows the redirects back to a stub return URI on the forum's origin, and checks that the exchange returns exactly `{did, audience, authenticatedAt, expiresIn: 60}`.

`make suite-down` removes this stack's containers and volumes. It leaves the `slate-suite` network, because other repositories may still be attached to it.

The identity sign-in accepts return origins for the forum, meetings, membership and chat (`https://chat.localhost:8443`, dsa-signal's own local gateway). Set `OAUTH_IDENTITY_RETURN_ORIGINS` to change the list.

### Pointing another repository at this stack

1. **Join the network.** Run the app's container on the external Docker network `slate-suite`, under the name the gateway expects (`forum`, `meetings-web` or `membership`, on port 8080). Its origin is then the one in the table above. `make suite-up` creates the network; `docker network create slate-suite` creates it without the stack.
2. **Set the URLs.** Set `FOUNDATION_BASE_URL=https://app.slate.localtest.me:9443`, and set the app's own public origin to its suite origin.
3. **Trust the CA.** In every Node container that calls the Foundation, mount the CA certificate and point `NODE_EXTRA_CA_CERTS` at it. Without it, Node fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`.
4. **Browser.** Import the CA certificate into the browser, or accept its warning.

```yaml
services:
  forum:
    environment:
      FOUNDATION_BASE_URL: https://app.slate.localtest.me:9443
      NODE_EXTRA_CA_CERTS: /run/slate/local-ca.crt
    volumes:
      - ${XDG_STATE_HOME:-${HOME}/.local/state}/dsa-slate/local-ca.crt:/run/slate/local-ca.crt:ro
    networks:
      slate-suite:
        aliases: [forum]

networks:
  slate-suite:
    external: true
```

dsa-signal keeps its own gateway at `https://chat.localhost:8443`. Its control plane joins `slate-suite` and trusts the CA in the same way.

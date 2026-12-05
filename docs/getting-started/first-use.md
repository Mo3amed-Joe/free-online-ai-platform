# First use

Prerequisite: the platform is [installed](../installation/README.md) and running. For OS-specific commands, see the [cross-platform user guide](../USER-GUIDE.md).

![AI ecosystem connection map](../images/ecosystem-connection-map.svg)

## 1. Create the owner

1. Open the console (`./scripts/free-ai url`) and choose **Sign in**, then **Install Free Online AI Platform** (shown only while no owner exists).
2. Enter the one-time installer token from your private `.env` (`BOOTSTRAP_TOKEN`) and a workspace name.
3. The screen shows the workspace id, a username and a **one-time generated password**. Store them now; they are not shown again.
4. Sign in with those, then set a new password (minimum 12 characters) when asked.

## 2. Allow external systems

Open **Models** and, in **Platform-wide policy**, enable custom providers (and local models if you will connect a local runtime).

## 3. Connect a gateway or local runtime

Choose the correct source type before entering an endpoint. A direct provider issues an API key; a hosted gateway aggregates upstreams; a self-hosted gateway is software you operate; a local runtime serves models from your own hardware. A coding client is not automatically a model provider. See [the source-type comparison](../USER-GUIDE.md#3-understand-the-ecosystem-before-connecting-anything).

Open **AI Ecosystem**.

![Customer integration workflow](../diagrams/customer-integration-workflow.svg)

1. Optionally browse the **directory** (filter by type) to find what you want. Directory entries are information only.
2. Choose the system type, give it a name, enter the base URL (for example the `/v1` URL of your gateway or runtime) and, if it needs one, the API key.
3. **Test connection.** It performs a real request. On success, the models it reports are listed with a cost class.
4. **Enable.** Allowed only after a successful check.

![Model routing lifecycle](../images/model-routing-lifecycle.svg)

Every model starts as `UNKNOWN_COST` unless a source says otherwise, and is blocked from the free route until its cost is known. Editing the endpoint or key disables the connection and clears its check, so test again. **Disconnect** removes the stored key and disables the connection.

Local runtimes: **Detect local runtimes** lists what answers on known loopback ports. It starts and installs nothing and does not verify what answered.

## 4. Projects and agents

Create a project under **Projects**. Agents and workflow runs execute model-only steps through the gateway under the free-only policy. Tool execution, coding-agent task execution, media providers and the user-facing MCP management/approval console are incomplete; see the [feature matrix](../overview/status.md) for the exact boundary.

## 5. Usage and cost

Each routed request stores a usage record with its routing decision. A quota and cost dashboard is **not complete** yet.

Problems? See [Troubleshooting](../troubleshooting/README.md). The platform's PostgreSQL acceptance tests use a loopback mock upstream; a successful local acceptance run is not a claim that a named third-party provider has been verified.

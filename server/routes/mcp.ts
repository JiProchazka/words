import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'

/**
 * A small MCP server (Streamable HTTP) at POST /mcp. The tools are in server/utils/mcp.ts.
 * Every request must carry a user's API key (created on the Settings page):
 *   Authorization: Bearer <key>     (or  x-api-key: <key>)
 * The key identifies the user, so a request only sees and changes that user's decks.
 */
export default defineEventHandler(async (event) => {
  const userId = await userIdForApiKey(event)
  if (!userId) {
    setResponseHeader(event, 'WWW-Authenticate', 'Bearer realm="words"')
    throw createError({ statusCode: 401, statusMessage: 'Missing or wrong API key. Create one on the Settings page.' })
  }

  // Stateless: a fresh server and transport per request, plain JSON responses.
  const server = buildMcpServer(userId)
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  return transport.handleRequest(toWebRequest(event))
})

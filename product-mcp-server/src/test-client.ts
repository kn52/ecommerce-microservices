
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';

async function main() {
  const client = new Client({
    name: 'product-mcp-test-client',
    version: '1.0.0',
  });

  const transport = new StreamableHTTPClientTransport(
    new URL('http://localhost:3021/mcp'),
  );

  try {
    await client.connect(transport);

    console.log('Connected to Product MCP Server');

    // Discover available MCP tools
    const tools = await client.listTools();

    console.log('\nAvailable MCP Tools:');
    console.log(JSON.stringify(tools.tools, null, 2));

    // Call the product search tool
    const result = await client.callTool({
      name: 'search_products',
      arguments: {
        search: 'laptop',
        page: 1,
        limit: 5,
      },
    });

    console.log('\nProduct Search Result:');
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('MCP Client Error:', error);
  } finally {
    await client.close();
  }
}

main();

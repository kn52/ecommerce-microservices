
import express from 'express';
import {
  createMcpHandler,
  McpServer,
} from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import * as z from 'zod/v4';

const PORT = 3021;

const API_GATEWAY_URL =
  process.env.API_GATEWAY_URL ?? 'http://localhost:3005';

function createProductMcpServer() {
  const server = new McpServer({
    name: 'product-mcp-server',
    version: '1.0.0',
  });

  server.registerTool(
    'search_products',
    {
      description:
        'Search store products by keyword, price range, and stock availability.',
      inputSchema: z.object({
        search: z.string().optional(),
        minPrice: z.number().nonnegative().optional(),
        maxPrice: z.number().nonnegative().optional(),
        inStock: z.boolean().optional(),
        page: z.number().int().positive().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
    },
    async (filters) => {
      try {
        const query = new URLSearchParams();

        for (const [key, value] of Object.entries(filters)) {
          if (value !== undefined) {
            query.set(key, String(value));
          }
        }

        const response = await fetch(
          `${API_GATEWAY_URL}/products/search?${query.toString()}`,
        );

        if (!response.ok) {
          throw new Error(
            `Product API returned status ${response.status}`,
          );
        }

        const result = await response.json();

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result),
            },
          ],
        };
      } catch (error) {
        console.error('Product MCP Error:', error);

        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Unable to search products.',
            },
          ],
        };
      }
    },
  );

  return server;
}

const handler = createMcpHandler(createProductMcpServer);

const app = express();

app.all('/mcp', toNodeHandler(handler));

app.listen(PORT, () => {
  console.log(`Product MCP Server running on port ${PORT}`);
  console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
});


import express from 'express';
import {
  createMcpHandler,
  McpServer,
} from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import * as z from 'zod/v4';

const PORT = 3022;

const API_GATEWAY_URL =
  process.env.API_GATEWAY_URL ?? 'http://localhost:3005';

const handler = createMcpHandler((context) => {
  // Read the authenticated customer's JWT from the HTTP request.
  const authHeader =
    context.requestInfo?.headers.get('authorization');

  const token =
    authHeader?.startsWith('Bearer ')
      ? authHeader.substring(7)
      : undefined;

  const server = new McpServer({
    name: 'order-mcp-server',
    version: '1.0.0',
  });

  server.registerTool(
    'get_my_orders',
    {
      description:
        "Retrieve the authenticated customer's orders. Use this tool to track a specific order or view recent orders.",
      inputSchema: z.object({
        orderId: z.number().int().positive().optional(),
      }),
    },
    async ({ orderId }) => {
      if (!token) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Customer authentication is required.',
            },
          ],
        };
      }

      try {
        const response = await fetch(
          `${API_GATEWAY_URL}/orders`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (!response.ok) {
          throw new Error(
            `Order API returned status ${response.status}`,
          );
        }

        const result: unknown = await response.json();

        const orders = Array.isArray(result)
          ? result
          : (
              result as { data?: unknown }
            )?.data;

        if (!Array.isArray(orders)) {
          throw new Error('Unexpected order API response.');
        }

        const customerOrders = orderId !== undefined
          ? orders.filter(
              (order: { id: number }) => order.id === orderId,
            )
          : orders;

        const safeOrders = customerOrders.slice(0, 10).map(
          (order: Record<string, unknown>) => ({
            id: order.id,
            productId: order.productId,
            productName: order.productName,
            quantity: order.quantity,
            unitPrice: order.unitPrice,
            totalAmount: order.totalAmount,
            status: order.status,
            createdAt: order.createdAt,
          }),
        );

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                orders: safeOrders,
                message:
                  safeOrders.length === 0
                    ? 'No matching orders found for this customer.'
                    : 'Customer orders retrieved successfully.',
              }),
            },
          ],
        };
      } catch (error) {
        console.error('Order MCP Error:', error);

        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Unable to retrieve customer orders.',
            },
          ],
        };
      }
    },
  );

  return server;
});

const app = express();

app.all('/mcp', toNodeHandler(handler));

app.listen(PORT, () => {
  console.log(`Order MCP Server running on port ${PORT}`);
  console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
});

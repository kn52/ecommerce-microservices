
import {
  Injectable,
  Logger,
} from '@nestjs/common';

import { OrderMcpService } from '../mcp/order-mcp-client.service';

@Injectable()
export class OrderAgentService {
  private readonly logger = new Logger(OrderAgentService.name);

  constructor(
    private readonly orderMcpService: OrderMcpService,
  ) {}

  async executeTool(
    toolName: string,
    args: Record<string, unknown>,
    token: string,
  ) {
    if (toolName !== 'get_my_orders') {
      throw new Error(`Unsupported order tool: ${toolName}`);
    }

    const orderId =
      typeof args.orderId === 'number' &&
      Number.isInteger(args.orderId) &&
      args.orderId > 0
        ? args.orderId
        : undefined;

    this.logger.log(`Executing order tool: ${toolName}`);

    const result = await this.orderMcpService.getMyOrders(
      token,
      orderId,
    );

    const resultText = result.content
      .filter((item) => item.type === 'text')
      .map((item) => item.text)
      .join('\n');

    if (result.isError) {
      return {
        functionResponse: {
          name: toolName,
          response: {
            error: resultText || 'Unable to retrieve orders.',
          },
        },
      };
    }

    let data: unknown;

    try {
      data = JSON.parse(resultText);
    } catch {
      data = {
        error: 'Invalid response from Order MCP Server.',
      };
    }

    return {
      functionResponse: {
        name: toolName,
        response: data,
      },
    };
  }
}

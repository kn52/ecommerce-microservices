
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';

@Injectable()
export class McpClientService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(McpClientService.name);

  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.transport = null;
    }
  }

  private async connect() {
    try {
      this.client = new Client({
        name: 'shopmate-ai-agent',
        version: '1.0.0',
      });

      this.transport = new StreamableHTTPClientTransport(
        new URL('http://localhost:3021/mcp'),
      );

      await this.client.connect(this.transport);

      this.logger.log('Connected to Product MCP Server');

      const result = await this.client.listTools();

      this.logger.log(
        `Available MCP tools: ${result.tools
          .map((tool) => tool.name)
          .join(', ')}`,
      );
    } catch (error) {
      this.logger.error('MCP connection failed', error);
      this.client = null;
      this.transport = null;
      throw error;
    }
  }

  async listTools() {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'Product MCP Server is not connected.',
      );
    }

    return this.client.listTools();
  }

  async callTool(
    name: string,
    args: Record<string, unknown>,
  ) {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'Product MCP Server is not connected.',
      );
    }

    return this.client.callTool({
      name,
      arguments: args,
    });
  }
}

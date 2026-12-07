
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { McpClientService } from './mcp-client.service';

@Injectable()
export class OrderMcpService {
  private readonly mcpUrl: string;

  constructor(
    private readonly mcpClient: McpClientService,
    private readonly configService: ConfigService,
  ) {
    this.mcpUrl =
      this.configService.get<string>('ORDER_MCP_URL') ??
      'http://localhost:3022/mcp';
  }

  async listTools(token: string) {
    return this.mcpClient.listTools({
      url: this.mcpUrl,
      token,
    });
  }

  async getMyOrders(
    token: string,
    orderId?: number,
  ) {
    return this.mcpClient.callTool(
      {
        url: this.mcpUrl,
        token,
      },
      'get_my_orders',
      orderId !== undefined ? { orderId } : {},
    );
  }
}

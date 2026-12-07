
import { Module } from '@nestjs/common';

import { McpClientService } from './mcp-client.service';
import { ProductMcpService } from './product-mcp-client.service';
import { OrderMcpService } from './order-mcp-client.service';

@Module({
  providers: [
    McpClientService,
    ProductMcpService,
    OrderMcpService,
  ],
  exports: [
    ProductMcpService,
    OrderMcpService,
  ],
})
export class McpModule {}

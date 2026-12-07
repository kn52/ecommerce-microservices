
import { Module } from '@nestjs/common';

import { AgentService } from '../agent.service';
import { McpModule } from '../mcp/mcp.module';

import { ProductAgentService } from './product-agent.service';
import { OrderAgentService } from './order-agent.service';

@Module({
  imports: [McpModule],
  providers: [
    AgentService,
    ProductAgentService,
    OrderAgentService,
  ],
  exports: [AgentService],
})
export class AgentServicesModule {}

import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AiAgentController } from './ai-agent.controller';

@Module({
  imports: [HttpModule],
  controllers: [AiAgentController],
})
export class AiAgentModule {}
import { Module } from '@nestjs/common';
import { AgentController } from './agent.controller';
import { AgentServicesModule } from './services/service.module';

@Module({
  imports: [AgentServicesModule],
  controllers: [AgentController],
})
export class AgentModule {}
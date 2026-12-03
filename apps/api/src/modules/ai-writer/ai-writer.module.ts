import { Module } from '@nestjs/common';
import { AgentController } from './agent.controller';
import { PromptAgentService } from './prompt-agent.service';
import { AgentProcessor } from './agent.processor';
import { LeadsModule } from '../leads/leads.module';

@Module({
  imports: [LeadsModule],
  controllers: [AgentController],
  providers: [PromptAgentService, AgentProcessor],
  exports: [PromptAgentService],
})
export class AiWriterModule {}

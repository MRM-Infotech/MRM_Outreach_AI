import { Module } from '@nestjs/common';
import { AgentController } from './agent.controller';
import { PromptAgentService } from './prompt-agent.service';
<<<<<<< HEAD
=======
import { AgentProcessor } from './agent.processor';
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
import { LeadsModule } from '../leads/leads.module';

@Module({
  imports: [LeadsModule],
  controllers: [AgentController],
<<<<<<< HEAD
  providers: [PromptAgentService],
=======
  providers: [PromptAgentService, AgentProcessor],
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
  exports: [PromptAgentService],
})
export class AiWriterModule {}

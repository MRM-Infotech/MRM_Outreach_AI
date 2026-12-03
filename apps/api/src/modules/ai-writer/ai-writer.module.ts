import { Module } from '@nestjs/common';
import { AgentController } from './agent.controller';
import { PromptAgentService } from './prompt-agent.service';
<<<<<<< HEAD
<<<<<<< HEAD
=======
import { AgentProcessor } from './agent.processor';
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
=======
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)
import { LeadsModule } from '../leads/leads.module';

@Module({
  imports: [LeadsModule],
  controllers: [AgentController],
<<<<<<< HEAD
<<<<<<< HEAD
  providers: [PromptAgentService],
=======
  providers: [PromptAgentService, AgentProcessor],
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
=======
  providers: [PromptAgentService],
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)
  exports: [PromptAgentService],
})
export class AiWriterModule {}

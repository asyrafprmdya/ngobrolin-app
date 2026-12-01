import type { ChatService } from "./contract";
import { MockChatService } from "./mock";

export const chatService: ChatService = new MockChatService();
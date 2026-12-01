import type { ChatService } from "./contract";
import { ApiChatService } from "./api";

export const chatService: ChatService = new ApiChatService();

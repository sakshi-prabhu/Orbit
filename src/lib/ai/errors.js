// Errors from the AI services, shared by ollama.js, openai-compatible.js and model.js.
import "server-only";

// An error whose message is written for the user, so it's safe to show on the page.
export class AIError extends Error {}

// This service can't answer right now (its free limit is used up, it's down, or
// it can't be reached), but another one might: model.js then tries the next.
// retryAfterMs: how long the service said to wait, if it said.
export class ServiceUnavailable extends AIError {
  constructor(message, retryAfterMs = null) {
    super(message);
    this.retryAfterMs = retryAfterMs;
  }
}

// No service could answer at all, so nothing was done for the user.
export class NoServiceAnswered extends AIError {}

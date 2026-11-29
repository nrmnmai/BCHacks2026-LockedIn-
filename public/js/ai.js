// Calls LockedIn's AI (Gemini or Claude, via server.js). Falls back to built-in logic if AI is off or a call fails.
import { FALLBACK } from './ai-fallback.js';

let status = null;

/** { ai: bool, tavus: bool } — what the server has keys for. */
export async function serverStatus() {
  if (status) return status;
  try {
    const r = await fetch('/api/status');
    status = r.ok ? await r.json() : { ai: false, tavus: false };
  } catch {
    status = { ai: false, tavus: false };
  }
  return status;
}

/**
 * Run an AI task. Always resolves with a result: `_ai` is true when the AI (Gemini or Claude) produced it, false for the built-in fallback.
 * Tasks: soulSearch, dreamJob, dreamFollowUp, test, interviewQuestions, interviewAck, interviewScore, resumeReview,
 * resumeParse, jobAgent, applyPacket, rankNotes (the whitelist is TASKS in server/ai.js).
 */
export async function ai(task, input) {
  const s = await serverStatus();
  if (s.ai) {
    try {
      const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task, input }) });
      if (r.ok) {
        const { result, provider } = await r.json();
        if (result && typeof result === 'object') return { ...FALLBACK[task](input), ...result, _ai: true, _provider: provider };
      }
    } catch {
      // fall through to the built-in version
    }
  }
  return { ...FALLBACK[task](input), _ai: false };
}

const NAMES = { claude: 'Claude', gemini: 'Gemini' };
export const aiBadge = (res) =>
  res?._ai ? `<span class="ai-badge">✨ ${NAMES[res._provider] || 'AI'}</span>` : '<span class="ai-badge off">⚙️ built-in</span>';

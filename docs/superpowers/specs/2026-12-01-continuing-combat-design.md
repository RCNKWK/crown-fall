# Continuing combat and boss readiness

Implement the user's requested boss entry guidance, untimed simultaneous PvP, continuation across turns and job-specific skill effects.

The existing three-exchange turn segment remains. An unfinished battle is queued after three exchanges or the existing PvE pause action, then resumes automatically when a participant next receives a playable turn. PvP resumes on either participant's next turn and swaps the active/opponent presentation. Both participants stay committed until defeat. PvE retains shared enemy HP and releases the commitment if another player resolves that enemy. Prepared strikes and battle protection survive a pause. Choice locks are cleared at a segment boundary. Command exchange IDs continue increasing across segments to reject delayed actions from an earlier turn.

PvP pauses turn and match clocks while choices are pending, and accepts both choices regardless of elapsed wall time. The existing disconnected-player bot takeover remains available. The battle clock is replaced with readiness text.

Boss guidance uses the actual level-three and challenger-sigil rules, displays missing requirements, how to earn the sigil and the final boss location. Equipment and healing suggestions are explicitly preparation advice. Legacy sigil handling follows the current shared eligibility predicate.

Skill effects use the confirmed exchange, with distinct palettes and motion motifs for every job. They appear for both PvP fighters and PvE, never reveal a locked choice before resolution and support reduced motion. No new bitmap assets are needed.

Implementation choices above were selected by the agent within the requested scope.

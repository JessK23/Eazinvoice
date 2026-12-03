# Replay Protection Register

Synthetic nonce claims use exclusive file creation and fsync; crash/interruption burns the nonce. Tests cover duplicate claim and dispatcher reuse. Deployment-grade persistence, ACL policy, reparse-point resistance, corrupted-state recovery and terminal-state durability remain future Windows preflight obligations; no real authorization was consumed.

# alongra Memory Design — Council 2, Round 1 (Neon)

> **Member:** Neon · **Lead lens:** Architecture, Windows storage, cross-app indexing, entity resolution, hybrid retrieval, BEAM-scale compression, consolidation, latency budgets, and open-source code selection (with all perspectives covered).  
> **Date:** 2026-12-07 · **Status:** Independent Round 1 plan.

---

## 1. Thesis

To beat OpenClaw, Meta Muse, Supermemory, Mastra, and Hindsight on a single user's Windows laptop with cloud models, alongra must separate **canonical personal truth** (`memory-core.sqlite`) from a **derived, encrypted, rebuildable cross-app search index** (`memory-index.sqlite`), fusing **Hindsight's 4-way parallel hybrid retrieval** (lexical FTS5 BM25+trigram, binary-quantized `sqlite-vec` with `int8` rescoring, precomputed link-expansion graph, and bi-temporal time filtering + cross-encoder rerank) with **Mastra's prompt-cache-stable Observational Memory** upgraded into a **4-tier lossless pyramid** so one endless thread stays equally fast, accurate, and cheap at 10M+ tokens (BEAM scale). Every derived claim sits under a strict **4-tier epistemic hierarchy** (`stated > confirmed > evidenced > candidate`) with verbatim substring verification and **Agent Zero citation locks** to neutralize the 59–89% unsupported-memory admission problem identified in *Memory Is a Derivation*. I explicitly reverse council 1's "no embeddings in v1" shortcut and replace "strict links-only" with a **non-canonical local index backed by live-source freshness checks**, keeping alongra's unique advantages—its bidirectional commitment register, bi-temporal facts, approval-gate fact pinning, zero-hindsight Crew rehearsal, and atomic Forget reaching receipts, indexes, and offline backups—inside a single local TypeScript + encrypted SQLite engine with zero external database servers and zero hidden third-party dossiers.

---

## 2. The Design

### 2.1 System Architecture & Windows Storage Engine

```text
                        ┌──────────────────────────────────────────────────────┐
                        │                  alongra-worker (Node/TS)            │
  ┌────────────────┐    │  ┌────────────────────────────────────────────────┐  │
  │ alongra-sensor │───►│  │ Ingest & Redaction (never-capture in Rust first│  │
  │ (Rust, Win32)  │    │  │ + Gitleaks/PII redactor before any DB write)   │  │
  └────────────────┘    │  └───────────────────────┬────────────────────────┘  │
                        │                          ▼                           │
  ┌────────────────┐    │  ┌────────────────────────────────────────────────┐  │
  │  Connectors    │───►│  │ Local Event Router (0 LLM calls, rule+entity   │  │
  │ Gmail · Cal    │    │  │ matcher) ──► Attention / Offers (ADR 0018)     │  │
  │ Notion · WA    │    │  └───────────┬────────────────────────┬───────────┘  │
  │ Watched Files  │    │              ▼                        ▼              │
  └────────────────┘    │  ┌──────────────────────┐  ┌──────────────────────┐  │
                        │  │ memory-core.sqlite   │  │ memory-index.sqlite  │  │
  ┌────────────────┐    │  │ (CANONICAL · backed  │  │ (DERIVED · rebuild-  │  │
  │ Alt+Space /    │◄──►│  │  up daily · compact) │  │  able · excluded     │  │
  │ Pill / Board   │    │  │ turns, claims, jobs, │  │  from main backup)   │  │
  │ (Electron UI)  │    │  │ commitments, receipts│  │ source_chunks, FTS5, │  │
  └────────────────┘    │  │ entities, aliases,   │  │ sqlite-vec (BQ+int8),│  │
                        │  │ edges, observations, │  │ memory_links, 14d    │  │
  ┌────────────────┐    │  │ reflections, chapters│  │ screen ring, 7d undo │  │
  │ T3 / Claude /  │◄──►│  │ tombstones, miss_log │  │ snapshots            │  │
  │ Codex (MCP)    │    │  └───────────┬──────────┘  └──────────┬───────────┘  │
  └────────────────┘    │              └────────────┬───────────┘              │
                        │                           ▼                          │
                        │  ┌────────────────────────────────────────────────┐  │
                        │  │ 5-Lane Hybrid Retriever + Citation Lock        │  │
                        │  │ (Lexical · Vector · Graph · Temporal · Direct) │  │
                        │  └───────────────────────┬────────────────────────┘  │
                        │                          ▼                           │
                        │  ┌────────────────────────────────────────────────┐  │
                        │  │ Context Compiler (48K fixed budget, cache-     │  │
                        │  │ pinned prefix) ──► PrivacyGateway (single exit)│──┼──► Cloud Models
                        │  └────────────────────────────────────────────────┘  │    (LLM, Embed,
                        └──────────────────────────────────────────────────────┘     Rerank)
```

#### Why Dual Encrypted SQLite (and Why Not Postgres / LanceDB / KuzuDB / Plain Markdown)
- **Engine:** `better-sqlite3-multiple-ciphers` (MIT) + `sqlite-vec` (dual MIT/Apache-2.0), using **ChaCha20-Poly1305** transparent page-level encryption (built into SQLite3MultipleCiphers).
  - **Rejected Postgres + `pgvector` (Hindsight's stack):** shipping/supervising a Postgres server or Docker container on a Windows laptop violates zero-infra simplicity, drains battery on Modern Standby, complicates at-rest encryption, and breaks portable backups.
  - **Rejected LanceDB (`@lancedb/lancedb`):** Apache-2.0 and solid on Windows, but its open-source embedded tier lacks transparent encryption at rest—leaving personal email/WhatsApp embeddings and text fragments readable on disk without BitLocker-only reliance.
  - **Rejected KuzuDB:** `kuzudb/kuzu` was abruptly archived in October 2025 following Apple's acquisition. Depending on an unmaintained C++ graph engine or nascent fork is unnecessary when personal knowledge graphs fit in <500k edges.
  - **Rejected plain Markdown as source of truth (old ADR 0013):** breaks encryption at rest, exposes third-party notes to Windows Search / antivirus / accidental sync, duplicates Notion and Gmail, drifts over years, and makes atomic `Forget` and bi-temporal queries brittle. Only `agents/<name>.md` (Crew definitions, synced transactionally) and `skills/<name>/SKILL.md` (non-PII reusable playbooks) stay as Markdown on disk.
- **Why split into two databases:**
  1. `memory-core.sqlite` (~50–250 MB even at Year 5 / 10M tokens): canonical, irreplaceable user memory. Backed up daily with passphrase encryption.
  2. `memory-index.sqlite` (~400 MB–2.5 GB at Year 5): derived connector chunks, FTS5 indexes, vectors, precomputed graph links, 14-day screen ring buffer, and 7-day pre-edit undo snapshots (`undo-snapshots.sqlite` optionally separated if included in backups). Can be deleted and cleanly rebuilt from `memory-core.sqlite` + connectors at any time. Keeps daily backups small and restores fast.
  3. **Scale-out vector trigger:** At ≤400k vectors (`bit[1024]` = 51 MB), `sqlite-vec` SIMD Hamming scan runs in **<12 ms**. If a power user crosses 500k–1M vectors (`bit[1024]` = 128 MB) and p95 scan exceeds 25 ms, swap Stage 1 behind a `VectorIndex` interface to an **in-memory `USearch` (Apache-2.0) HNSW index** hydrated from the encrypted SQLite blobs on startup (never written plaintext to disk).

#### Windows-Specific SQLite Hardening
- **No `mmap` with encryption:** SQLite3MultipleCiphers intercepts every page through its codec; `PRAGMA mmap_size` is ineffective/disabled when encrypted. Compensate explicitly with heap page cache:
  - `memory-core.sqlite`: `PRAGMA cache_size = -65536;` (64 MB)
  - `memory-index.sqlite`: `PRAGMA cache_size = -131072;` (128 MB, scaling dynamically up to `-262144` / 256 MB at 1M vectors so binary-quantized `bit[1024]` pages remain hot in decrypted RAM, never plaintext on disk).
- **Zero plaintext disk leaks:** `PRAGMA temp_store = MEMORY;` (so `ORDER BY`/FTS temp files never land in `%TEMP%`), `PRAGMA secure_delete = ON;` (zeroes freed B-tree cells immediately on `DELETE`), and WAL files are encrypted automatically by SQLite3MultipleCiphers.
- **ChaCha20-Poly1305 over SQLCipher AES-256-CBC:** lower per-frame CPU overhead on Windows laptops across frequent small WAL writes, avoiding heavy HMAC overhead and works uniformly across x64 and ARM64 (Snapdragon X) laptops without requiring AES-NI.
- **Concurrency & Defender lock resistance:** single writer connection inside `alongra-worker` serialized through a typed write queue (`busy_timeout = 5000`, `journal_mode = WAL`, `synchronous = NORMAL`, `wal_autocheckpoint = 2000` pages), paired with 2–4 read-only worker connections so Alt+Space keystroke queries never block behind a background Notion sync or Dreaming transaction.
- **Key custody:** 256-bit random Data Encryption Key (DEK) generated on install, wrapped via Windows **DPAPI** (`CryptProtectData`, user-scoped) and stored in **Windows Credential Manager**. Raw DEK is passed via `PRAGMA hexkey` at worker boot; supports online rotation via `PRAGMA rekey`.
- **Sleep / Modern Standby (S0ix):** subscribe to Win32 `WM_POWERBROADCAST` / Electron `powerMonitor` (`suspend`, `resume`, `on-battery`, `on-ac`). Before sleep, pause background jobs and run `PRAGMA wal_checkpoint(PASSIVE)`. On resume, revalidate connectors and overdue scheduled commitments.
- **Data directory (`%USERPROFILE%\.alongra\`):**
  ```text
  %USERPROFILE%\.alongra\
    settings.toml             schema-validated single settings truth (UX §10)
    memory-core.sqlite        encrypted canonical store (+ -wal/-shm)
    memory-index.sqlite       encrypted derived search index (+ -wal/-shm)
    blobs\                    encrypted zstd-compressed >90d turn/receipt payloads (DEK-derived subkey)
    agents\<name>.md          Crew charters, trust, triggers, approved lessons
    skills\<name>\SKILL.md    reusable procedural memory & saved code-mode scripts
    work\<task-id>\           per-task scratch (WSL shared)
    chrome-profile\           agent Chrome profiles (incl. WhatsApp Web)
    logs\                     redacted operational logs (7-day rotation)
  ```

#### Canonical Data Model (SQLite DDL)

##### `memory-core.sqlite` (Canonical, Backed Up)
```sql
-- 1. Lossless lifelong thread + Crew chats (one unified append-only table)
CREATE TABLE turns (
  id              TEXT PRIMARY KEY,              -- ULID (time-sortable)
  stream_id       TEXT NOT NULL,                 -- 'main' | 'crew:<name>' | 'job:<id>'
  job_id          TEXT,                          -- links main & direct @crew turns to same job
  seq             INTEGER NOT NULL,              -- monotonic per stream
  role            TEXT NOT NULL,                 -- 'user' | 'assistant' | 'tool_summary' | 'system_event'
  content         TEXT,                          -- NULL when cold-archived to encrypted zstd blob
  blob_ref        TEXT,                          -- path/hash in blobs\ for >90d turns
  content_sha256  TEXT NOT NULL,
  token_count     INTEGER NOT NULL,
  source_ref      TEXT,                          -- active object.ref if attached via Brief Bar
  citations_json  TEXT,                          -- verified citation IDs returned by Citation Lock
  send_to_cloud   INTEGER NOT NULL DEFAULT 1,    -- 0 if captured under "Don't send"
  untrusted_input INTEGER NOT NULL DEFAULT 0,    -- 1 if contains external content
  created_at      INTEGER NOT NULL               -- epoch ms (UTC)
);
CREATE UNIQUE INDEX idx_turns_stream_seq ON turns(stream_id, seq);
CREATE INDEX idx_turns_job ON turns(job_id, created_at);
CREATE INDEX idx_turns_time ON turns(created_at);

-- 2. Hierarchical Observational Memory (BEAM 10M lossless pyramid)
CREATE TABLE observations (
  id              TEXT PRIMARY KEY,              -- ULID
  tier            INTEGER NOT NULL,              -- 1=observation, 2=reflection, 3=chapter
  stream_id       TEXT NOT NULL,                 -- 'main' | 'crew:<name>'
  entity_id       TEXT,                          -- populated for tier=3 entity/project chapters
  priority        TEXT NOT NULL DEFAULT 'normal',-- 'high' | 'normal' | 'low'
  body            TEXT NOT NULL,                 -- dated bullet(s) with absolute ISO dates
  token_count     INTEGER NOT NULL,
  turn_start_id   TEXT NOT NULL,                 -- lossless pointer back to turns
  turn_end_id     TEXT NOT NULL,
  event_start_at  INTEGER NOT NULL,              -- earliest real-world event timestamp
  event_end_at    INTEGER NOT NULL,
  in_live_prefix  INTEGER NOT NULL DEFAULT 1,    -- 1 while pinned in active prompt prefix
  compacted_into  TEXT REFERENCES observations(id),
  created_at      INTEGER NOT NULL
);
CREATE INDEX idx_obs_live ON observations(stream_id, tier, in_live_prefix, created_at);
CREATE INDEX idx_obs_entity ON observations(entity_id, tier);

-- 3. Canonical Entities, Aliases & Merge Ledger
CREATE TABLE entities (
  id              TEXT PRIMARY KEY,              -- ULID
  kind            TEXT NOT NULL,                 -- 'self' | 'person' | 'org' | 'project' | 'place' | 'event_series' | 'topic'
  display_name    TEXT NOT NULL,
  summary_line    TEXT,                          -- <=140 chars, quote-grounded, NO personality traits
  is_third_party  INTEGER NOT NULL DEFAULT 0,    -- enforces GDPR/Muse minimization rules
  pinned          INTEGER NOT NULL DEFAULT 0,
  merged_into     TEXT REFERENCES entities(id),  -- non-NULL if soft-merged (reversible)
  last_seen_at    INTEGER NOT NULL,
  created_at      INTEGER NOT NULL
);

CREATE TABLE entity_aliases (
  id              TEXT PRIMARY KEY,
  entity_id       TEXT NOT NULL REFERENCES entities(id),
  alias_kind      TEXT NOT NULL,                 -- 'email' | 'phone_e164' | 'wa_jid' | 'notion_id' | 'gcal_id' | 'domain' | 'name' | 'nickname' | 'handle'
  alias_norm      TEXT NOT NULL,                 -- lowercased, E.164, trimmed, diacritic-folded
  alias_raw       TEXT NOT NULL,
  strength        TEXT NOT NULL,                 -- 'hard' (unique key) | 'soft' (fuzzy/name)
  source_ref      TEXT NOT NULL,
  confirmed_by    TEXT NOT NULL,                 -- 'system_hard_key' | 'user' | 'resolver'
  created_at      INTEGER NOT NULL
);
CREATE INDEX idx_alias_lookup ON entity_aliases(alias_kind, alias_norm);
CREATE INDEX idx_alias_entity ON entity_aliases(entity_id);

CREATE TABLE entity_merge_log (
  id              TEXT PRIMARY KEY,
  winner_id       TEXT NOT NULL,
  loser_id        TEXT NOT NULL,
  reason          TEXT NOT NULL,
  evidence_json   TEXT NOT NULL,                 -- aliases/claims moved (enables exact split/undo)
  actor           TEXT NOT NULL,                 -- 'deterministic' | 'llm_suggested_user_ok' | 'user'
  reverted_at     INTEGER,
  created_at      INTEGER NOT NULL
);

-- 4. One Bi-Temporal Knowledge Table (facts, rules, lessons, preferences, style, observations)
CREATE TABLE claims (
  id              TEXT PRIMARY KEY,              -- ULID
  kind            TEXT NOT NULL,                 -- 'fact' | 'rule' | 'never_rule' | 'preference' | 'lesson' | 'style' | 'relation'
  scope           TEXT NOT NULL,                 -- 'global' | 'project' | 'person' | 'crew' | 'job' | 'turn'
  scope_id        TEXT,                          -- entity_id | crew_name | job_id | turn_id
  subject_id      TEXT REFERENCES entities(id),
  predicate       TEXT NOT NULL,                 -- e.g. 'works_at', 'interview_time_pref', 'dietary', 'never_email'
  object_id       TEXT REFERENCES entities(id),  -- for graph edges (bi-temporal relation)
  object_text     TEXT NOT NULL,                 -- human-readable canonical statement
  epistemic_tier  TEXT NOT NULL,                 -- 'stated' (T0) | 'confirmed' (T1) | 'evidenced' (T2) | 'candidate' (T3)
  pinned          INTEGER NOT NULL DEFAULT 0,    -- always in semi-static prefix (capped)
  confidence      REAL NOT NULL,                 -- 0..1
  -- Bi-temporal columns (event time vs knowledge time)
  valid_from      INTEGER,                       -- when true in the real world (NULL = timeless/unknown)
  valid_to        INTEGER,                       -- NULL = currently valid; set on "I left Acme"
  ingested_at     INTEGER NOT NULL,              -- when alongra learned it (critical for rehearsal!)
  superseded_by   TEXT REFERENCES claims(id),    -- correction/update chain (never overwrite blindly)
  invalidated_at  INTEGER,                       -- when retracted/corrected in DB
  -- Mandatory provenance (Memory Is a Derivation)
  source_kind     TEXT NOT NULL,                 -- 'turn' | 'gmail' | 'gcal' | 'notion' | 'whatsapp' | 'file' | 'receipt' | 'dream'
  source_ref      TEXT NOT NULL,                 -- deep link or turn_id
  quote           TEXT NOT NULL,                 -- verbatim excerpt verified against source
  quote_sha256    TEXT NOT NULL,                 -- hash lock confirming verbatim extraction
  version_hash    TEXT NOT NULL,                 -- changes on any edit; pinned by Commit Gate
  -- Usage reinforcement (OpenClaw Dreaming)
  recall_count    INTEGER NOT NULL DEFAULT 0,
  unique_queries  INTEGER NOT NULL DEFAULT 0,
  distinct_days   INTEGER NOT NULL DEFAULT 0,
  last_recalled_at INTEGER,
  send_to_cloud   INTEGER NOT NULL DEFAULT 1,
  untrusted_input INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_claims_active ON claims(kind, scope, scope_id, valid_to, invalidated_at);
CREATE INDEX idx_claims_subject ON claims(subject_id, predicate, valid_to);
CREATE INDEX idx_claims_object ON claims(object_id, valid_to);
CREATE INDEX idx_claims_rehearsal ON claims(ingested_at, invalidated_at);
CREATE INDEX idx_claims_pinned ON claims(pinned, epistemic_tier) WHERE pinned = 1;

-- 5. Bidirectional Commitment Register
CREATE TABLE commitments (
  id              TEXT PRIMARY KEY,              -- ULID
  direction       TEXT NOT NULL,                 -- 'alongra_to_me' | 'me_to_other' | 'other_to_me' | 'me_to_me'
  strength        TEXT NOT NULL,                 -- 'promise' | 'maybe'
  status          TEXT NOT NULL,                 -- 'open' | 'done' | 'stale' | 'cancelled' | 'superseded'
  summary         TEXT NOT NULL,
  counterparty_id TEXT REFERENCES entities(id),
  project_id      TEXT REFERENCES entities(id),
  job_id          TEXT,                          -- linked job (may be created later)
  due_at          INTEGER,                       -- epoch ms, NULL if undated
  due_precision   TEXT,                          -- 'exact' | 'day' | 'week' | 'fuzzy'
  marked_important INTEGER NOT NULL DEFAULT 0,   -- user flag enabling proactive tap (D10)
  source_kind     TEXT NOT NULL,
  source_ref      TEXT NOT NULL,
  thread_key      TEXT,                          -- gmail threadId / wa chat for auto-close detection
  quote           TEXT NOT NULL,
  auto_close_rule TEXT,                          -- JSON: reply_from, artifact_created, event_passed
  closed_by_ref   TEXT,
  stale_after_at  INTEGER,                       -- default due_at + 7d for observed loops
  ingested_at     INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);
CREATE INDEX idx_commit_open ON commitments(status, direction, due_at);
CREATE INDEX idx_commit_thread ON commitments(thread_key, status);
CREATE INDEX idx_commit_entity ON commitments(counterparty_id, status);

-- 6. Correct-Once Dependency Graph & Gate Fact-Pinning
CREATE TABLE claim_dependencies (
  claim_id          TEXT NOT NULL REFERENCES claims(id),
  claim_version     TEXT NOT NULL,
  dependent_kind    TEXT NOT NULL,               -- 'pending_commit' | 'scheduled_commit' | 'draft_offer' | 'commitment' | 'chapter' | 'job'
  dependent_id      TEXT NOT NULL,
  created_at        INTEGER NOT NULL,
  PRIMARY KEY (claim_id, dependent_kind, dependent_id)
);

-- 7. Jobs, Frozen Evidence Receipts & Offer Timing
CREATE TABLE jobs (
  id              TEXT PRIMARY KEY,
  owner           TEXT NOT NULL,                 -- 'orchestrator' | 'crew:<name>'
  status          TEXT NOT NULL,
  request         TEXT NOT NULL,
  source_ref      TEXT,
  result_ref      TEXT,
  pending_ask     TEXT,
  pending_commit  TEXT,
  facts_json      TEXT,                          -- job-scoped ephemeral facts ("after 6 tonight")
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

CREATE TABLE receipts (
  id              TEXT PRIMARY KEY,
  job_id          TEXT NOT NULL REFERENCES jobs(id),
  commit_id       TEXT,
  action          TEXT NOT NULL,
  target          TEXT NOT NULL,
  model_used      TEXT NOT NULL,
  reason          TEXT,                          -- powers "Why" in UX §9
  used_claims_json TEXT NOT NULL,                -- [{claim_id, version_hash, summary}]
  evidence_json   TEXT NOT NULL,                 -- frozen small quotes (<=500 chars each), scrubbed on Forget
  sent_to_cloud_json TEXT,                       -- exact redacted payload metadata + text ref
  undo_kind       TEXT NOT NULL,                 -- 'undo' | 'fix' | 'final'
  undo_handle     TEXT,                          -- snapshot_id, gmail undo token, git commit
  undo_expires_at INTEGER,
  created_at      INTEGER NOT NULL
);

-- 8. Procedural Memory Metadata (bodies in skills\<name>\SKILL.md)
CREATE TABLE skills (
  id              TEXT PRIMARY KEY,
  name            TEXT UNIQUE NOT NULL,
  owner_crew      TEXT,                          -- NULL = global orchestrator skill
  file_path       TEXT NOT NULL,
  kind            TEXT NOT NULL,                 -- 'playbook' | 'code_mode_script'
  trigger_hint    TEXT NOT NULL,
  version         INTEGER NOT NULL DEFAULT 1,
  success_count   INTEGER NOT NULL DEFAULT 0,
  failure_count   INTEGER NOT NULL DEFAULT 0,
  last_used_at    INTEGER,
  created_from_job TEXT,
  updated_at      INTEGER NOT NULL
);

-- 9. Forget Tombstones (replayed against offline backups on open!) & Miss Log
CREATE TABLE tombstones (
  id              TEXT PRIMARY KEY,
  target_kind     TEXT NOT NULL,                 -- 'turn' | 'claim' | 'entity' | 'source_item' | 'commitment' | 'receipt_evidence' | 'query_pattern'
  target_id       TEXT NOT NULL,
  target_hash     TEXT,                          -- SHA-256 of normalized key/ref (contains ZERO deleted plaintext!)
  reason          TEXT NOT NULL,                 -- 'user_forget' | 'never_watch' | 'upstream_deleted' | 'retention_expired'
  created_at      INTEGER NOT NULL
);

CREATE TABLE miss_log (
  id              TEXT PRIMARY KEY,
  turn_id         TEXT NOT NULL,
  user_phrase     TEXT NOT NULL,                 -- e.g. "I told you I hate night buses"
  missed_target   TEXT,                          -- resolved claim/turn id once found
  failure_mode    TEXT,                          -- 'not_stored' | 'not_retrieved' | 'wrong_rank' | 'wrong_entity' | 'stale_fact'
  created_at      INTEGER NOT NULL
);
```

##### `memory-index.sqlite` (Derived, Encrypted, Rebuildable)
```sql
-- 1. Sync cursors & source item headers (NOT full canonical mirrors)
CREATE TABLE sync_state (
  connector       TEXT PRIMARY KEY,              -- 'gmail' | 'gcal' | 'notion' | 'whatsapp' | 'files'
  cursor          TEXT,                          -- historyId / syncToken / last_edited_time / usn
  backfill_cursor TEXT,
  last_ok_at      INTEGER,
  status          TEXT NOT NULL,
  error_msg       TEXT
);

CREATE TABLE source_items (
  id              TEXT PRIMARY KEY,              -- 'gmail:<msgId>' | 'notion:<pageId>' | 'gcal:<evtId>' | 'wa:<chat>:<msgId>' | 'file:<ntfsFileId>'
  connector       TEXT NOT NULL,
  external_id     TEXT NOT NULL,
  thread_key      TEXT,                          -- groups emails into threads, WA msgs into chats
  title           TEXT,
  deep_link       TEXT NOT NULL,                 -- real "Open in app" URI
  etag_or_rev     TEXT,                          -- for live freshness verification before acting
  content_sha256  TEXT NOT NULL,
  author_alias    TEXT,
  participants_json TEXT,
  is_self_authored INTEGER NOT NULL DEFAULT 0,
  structured_json TEXT,                          -- typed properties for Notion DB rows / GCal times / Gmail labels
  event_at        INTEGER NOT NULL,              -- email date, event start, file mtime, page edited
  ingested_at     INTEGER NOT NULL,              -- rehearsal cutoff gate!
  send_to_cloud   INTEGER NOT NULL DEFAULT 1,    -- 0 if matched by "Don't send" rule
  deleted_at      INTEGER
);
CREATE INDEX idx_src_connector_time ON source_items(connector, event_at DESC);
CREATE INDEX idx_src_thread ON source_items(thread_key, event_at);

-- 2. Unified searchable chunks (turns + observations + claims + commitments + source_items)
CREATE TABLE chunks (
  rowid           INTEGER PRIMARY KEY AUTOINCREMENT,
  chunk_id        TEXT UNIQUE NOT NULL,
  owner_kind      TEXT NOT NULL,                 -- 'turn' | 'observation' | 'claim' | 'commitment' | 'source_item' | 'skill' | 'receipt'
  owner_id        TEXT NOT NULL,
  connector       TEXT NOT NULL,                 -- 'alongra' | 'gmail' | 'gcal' | 'notion' | 'whatsapp' | 'file'
  scope           TEXT NOT NULL DEFAULT 'global',-- 'global' | 'crew:<name>' | 'job:<id>'
  snippet         TEXT NOT NULL,                 -- bounded <=400 chars (never full email body archive)
  token_count     INTEGER NOT NULL,
  char_start      INTEGER,                       -- span inside source for hash/quote verification
  char_end        INTEGER,
  snippet_sha256  TEXT NOT NULL,
  event_at        INTEGER NOT NULL,
  ingested_at     INTEGER NOT NULL,
  send_to_cloud   INTEGER NOT NULL DEFAULT 1,
  needs_embedding INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_chunks_owner ON chunks(owner_kind, owner_id);
CREATE INDEX idx_chunks_time ON chunks(connector, event_at DESC);
CREATE INDEX idx_chunks_embed_q ON chunks(needs_embedding, send_to_cloud) WHERE needs_embedding = 1;

-- 3. Dual FTS5 indexes (exact/multilingual + substring/German compound trigram)
CREATE VIRTUAL TABLE fts_words USING fts5(
  title, snippet, tags,
  content='',
  tokenize="unicode61 remove_diacritics 2 tokenchars '-_@.'"
);
CREATE VIRTUAL TABLE fts_trigram USING fts5(
  title, snippet,
  content='',
  tokenize='trigram case_sensitive 0'
);

-- 4. Two-stage sqlite-vec tables (1-bit binary scan + int8 exact rescore)
--    Populated ONLY for rows with send_to_cloud = 1!
CREATE TABLE embedding_models (
  id              TEXT PRIMARY KEY,              -- e.g. 'voyage-4@1024'
  provider        TEXT NOT NULL,
  doc_model       TEXT NOT NULL,
  query_model     TEXT NOT NULL,
  dims            INTEGER NOT NULL,
  active          INTEGER NOT NULL DEFAULT 0
);

CREATE VIRTUAL TABLE vec_bq USING vec0(
  chunk_rowid     INTEGER PRIMARY KEY,
  embedding       bit[1024],                     -- 128 bytes/vector -> 128 MB at 1M vectors
  +connector      TEXT,
  +scope          TEXT,
  +event_at       INTEGER
);

CREATE TABLE vec_int8 (
  chunk_rowid     INTEGER PRIMARY KEY,
  model_id        TEXT NOT NULL,
  scale           REAL NOT NULL,                 -- symmetric/affine quantization scale
  q_vec           BLOB NOT NULL                  -- 1024 bytes/vector (4x smaller than float32)
);

-- 5. Precomputed sparse graph adjacency (Hindsight v0.5 LinkExpansionRetriever style)
CREATE TABLE memory_links (
  src_rowid       INTEGER NOT NULL,
  dst_rowid       INTEGER NOT NULL,
  link_type       TEXT NOT NULL,                 -- 'entity' | 'temporal' | 'causal' | 'semantic' | 'reply' | 'artifact'
  entity_id       TEXT,
  weight          REAL NOT NULL,                 -- 0..1
  ingested_at     INTEGER NOT NULL,
  PRIMARY KEY (src_rowid, dst_rowid, link_type)
);
CREATE INDEX idx_links_expand ON memory_links(src_rowid, weight DESC);
CREATE INDEX idx_links_entity ON memory_links(entity_id, src_rowid);

-- 6. Ephemeral 14-day screen moments ring buffer (text only, redacted before insert)
CREATE TABLE screen_moments (
  rowid           INTEGER PRIMARY KEY AUTOINCREMENT,
  id              TEXT UNIQUE NOT NULL,
  app             TEXT NOT NULL,
  title           TEXT NOT NULL,
  url             TEXT,
  object_ref      TEXT,
  text_excerpt    TEXT NOT NULL,                 -- redacted UIA/OCR slice <=1200 chars
  workstream_id   TEXT,
  send_to_cloud   INTEGER NOT NULL DEFAULT 1,
  captured_at     INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL               -- captured_at + 14 days
);
CREATE VIRTUAL TABLE fts_screen USING fts5(
  app, title, url, text_excerpt,
  content='screen_moments', content_rowid='rowid',
  tokenize="unicode61 remove_diacritics 2 tokenchars '-_@./'"
);

-- 7. 7-day pre-edit undo snapshots for local files & Notion pages (UX §9)
CREATE TABLE undo_snapshots (
  id              TEXT PRIMARY KEY,
  receipt_id      TEXT NOT NULL,
  target_kind     TEXT NOT NULL,                 -- 'file' | 'notion_page'
  target_ref      TEXT NOT NULL,
  pre_sha256      TEXT NOT NULL,
  payload_zstd    BLOB NOT NULL,
  created_at      INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL               -- created_at + 7 days
);
```

---

### 2.2 Sources & Incremental Indexing

Each source sits behind a uniform `ConnectorAdapter` (`initialSync`, `deltaSync`, `fetchFullLive`, `verifyFreshness`, `deepLink`). Crucially, we maintain a **derived local index**, never a canonical local mirror: snippets in `chunks` are capped at **400 characters** (sufficient for FTS5, reranking, and preview), and whenever an agent drafts, answers deeply, or enters the commit gate, it fetches or verifies the live item via `etag_or_rev`.

| Source | Transport (per ADRs) | Onboarding First Read (UX §11) | Ongoing Sync & Backfill | Chunking Strategy | Noise Exclusion (Never Index) |
|---|---|---|---|---|---|
| **Gmail** | Official Gmail MCP (`gmailmcp.googleapis.com`, personal-mode OAuth) + direct Gmail REST fallback ready before **Apr 2027** paid MCP metering | Last **30 days** (Primary + Sent + Starred + user labels). Sent tagged `is_self_authored=1` for style & promises. | Incremental delta every **2 min** via `historyId` (or backoff to 10 min on battery). Optional background backfill to 12 months on AC power. | Subject + stripped reply body (quote-chain deduplicated via RFC `In-Reply-To` / signature stripper), 250–350 tok windows, 40 tok overlap. | `SPAM`, `TRASH`, `CATEGORY_PROMOTIONS`, `CATEGORY_SOCIAL`, `List-Unsubscribe` bulk newsletters (unless replied to), OTP/2FA/receipt bots. |
| **Google Calendar** | Official Calendar MCP (`calendarmcp.googleapis.com`) + REST fallback | **-14d to +14d** immediate, then `-90d` to `+180d`. | Incremental via `syncToken` every **5 min** (plus immediate refresh when email mentions scheduling). | 1 chunk per event instance + series rule metadata. Attendee emails & organizer feed hard entity keys. | Declined bulk company broadcasts if >50 attendees (stored as header only, low retrieval weight). |
| **Notion** | Hosted Notion MCP (`mcp.notion.com/mcp`, OAuth+PKCE) | **All of Notion** (no page picker, UX §11). Respect 3 req/s token bucket. | Poll search sorted by `last_edited_time DESC`, stopping at high-water mark, every **5 min**. Full orphan/delete sweep nightly. | Heading-aware markdown splitter (`h1/h2/h3` breadcrumb prefix on every chunk) + **block-level deep links**. **Database rows** additionally stored in `source_items.structured_json` so **code mode** runs exact filters (`status != 'Done' AND edited < -14d`). | Archived/trashed pages (triggers tombstone + index deletion). |
| **WhatsApp** | WhatsApp Web inside agent Chrome profile (`box-browser`, ADR 0016). No unofficial WA protocol libs (no ban risk). | Top **20 recent active chats** (last 14 days of visible scrollback) after QR link. | **Passive sidebar observer** (MutationObserver / accessibility poll every 15s) detects new previews & unread counts **without firing read receipts**. Chat opened only when: user asks, offer triggers, or known active contact/Crew trigger fires. | Group consecutive messages in the same chat within a **10-min gap** (max 20 msgs / 350 tok) into a **session window chunk** (`wa_window`). Quoted replies create `link_type='reply'` edges. Voice notes indexed as **metadata stubs only** (`audio, 15:12, Ali`); transcribed via cloud (`openai:transcribe`) *only* after user approves offer or asks (UC2). | Muted broadcast channels, status updates, sticker-only bursts. |
| **Watched Files** | `@parcel/watcher` (MIT, native Win32 `ReadDirectoryChangesW`) | User-chosen folders (default: none forced; optional `Documents`, active repos). | Event-driven real-time watch + debounced 2s hash check. Keyed by **NTFS File ID (`stat.ino` BigInt)** + SHA-256 so renames/moves update path without re-embedding! | `unpdf` (MIT) for PDF, `mammoth` (BSD-2) for DOCX, native UTF-8 for MD/TXT/CSV/JSON, `markitdown` (MIT, in WSL box) for PPTX/XLSX. Heading/page-aware 350-tok chunks with page number citation. | `.git`, `node_modules`, `dist`, `build`, `target`, `__pycache__`, binaries >25 MB, `.env`, `.pem`, `.key`, `.kdbx`, `*.sqlite`, temp office locks (`~$*`). |
| **Screen & Browser** | `alongra-sensor` (Rust, Win32 focus + UIA + OCR on demand) | Starts immediately after privacy step in setup wizard. | Event stream debounced on focus/object change into `screen_moments` **14-day rolling ring**; expired rows purged hourly. | Redacted UIA text slice ≤1,200 chars, tagged with `object_ref` (`gmail:<thread>`, `url:<host/path>`). **Never embedded** by default (FTS5-only to avoid burning tokens on transient scrolling). | **Never-capture enforced in Rust before IPC:** banks, password managers (1Password/Bitwarden/KeePass), private/incognito windows, auth dialogs, Windows Hello, custom user patterns. **Zero clipboard capture.** |

**Strict `"Don't send"` lane:** Any app, URL, folder, Notion page, or email rule marked `"Don't send"` sets `send_to_cloud = 0` at ingest. Those rows enter `fts_words`, `fts_trigram`, and deterministic local `memory_links`, and **are permanently skipped by `vec_bq`/`vec_int8` cloud embedding, cloud reranking, and LLM extraction**. They stay searchable locally via Alt+Space and Board search with zero bytes leaving the laptop.

---

### 2.3 Cross-App Entity Resolution

People and projects fragment immediately across apps: `a.rahman@uni-muenchen.de` (Gmail), `"Ali R."` (Calendar), `"+49 170 5550192 / Ali"` (WhatsApp), `"@Ali — Seminar Partner"` (Notion), and `"Ali"` in conversation. Bad entity resolution causes either **split-brain memory** (you save "Ali is vegetarian" in WhatsApp, Gmail misses it) or **catastrophic false merges** (merging Ali from the seminar with Ali the recruiter at Kestrel).

#### 4-Stage Resolution Pipeline
1. **Deterministic Hard-Key Match (auto-link, 0 LLM calls):**
   - Normalize emails (lowercase, strip Gmail `+tag` and dots for `gmail.com`/`googlemail.com` only in secondary lookup), phone numbers via `libphonenumber-js` (MIT) to E.164, WhatsApp JIDs, Notion page/user UUIDs, Google Calendar `iCalUID`, git remote URLs, NTFS File IDs.
   - Exact hit on `entity_aliases(alias_kind, alias_norm)` with `strength = 'hard'` binds immediately.
2. **Candidate Blocking (local, <3 ms):**
   - For soft names (`"Ali"`, `"Lena"`, `"that startup"`, `"Kestrel"`), pull top-15 candidate entities via:
     - `fts_trigram` on `alias_raw` + Jaro-Winkler ≥ 0.85
     - Domain match (email sender domain `kestrel.ai` ↔ org entity `Kestrel`)
     - Shared co-occurrence graph (e.g., `"Ali"` on WhatsApp mentioned `"case report"` and `"Lena"` → shares 2 neighbor entities with `a.rahman@uni-muenchen.de`!).
3. **Contextual Scoring & Disambiguation:**
   - Weighted deterministic score:
     - `+0.50` exact full-name match (first + last) with zero collision
     - `+0.30` shared email domain or org/project neighbor
     - `+0.20` calendar co-attendance within 30 days
     - `+0.15` recent active mention (<72h)
     - `-0.60` conflicting hard key of different org/context (two distinct active `"Ali"` entities exist)
   - **Thresholds:**
     - `score >= 0.85` **and** zero competing entity within `0.20` → **auto-link** (still logged in `entity_merge_log`, 1-click Undo).
     - `0.55 <= score < 0.85` (or ambiguous tie like `"Ali"` when two Alis exist) → **do NOT auto-merge!** Keep separate alias linked only when resolved; surface one quiet inline question *only when it actually matters for a job* (`"Same Ali as a.rahman@uni-muenchen.de? Yes / Different person"`).
     - `score < 0.55` → create a lightweight unmerged stub entity.
4. **Reversible Merge Ledger (`split()`):**
   - Merging never destroys `loser_id`. It sets `entities.merged_into = winner_id`, records every repointed `alias_id`, `claim_id`, and `commitment_id` inside `entity_merge_log.evidence_json`, and allows exact one-click **Unmerge / Split** without losing provenance.

**Anaphora & casual wording ("that startup", "the seminar lead"):**
- Every entity stores role/descriptor aliases extracted from verified quotes (`"seminar lead"` → `Lena`, `"Munich ride"` → `Ride Finder`). Combined with dense embeddings over observations + `memory_links`, casual descriptions resolve naturally without brittle hand-maintained synonym lists.

---

### 2.4 Learning, Epistemic Tiers & Procedural Memory

The NYU paper *"Memory Is a Derivation"* (Sept 2026) showed that **59–89% of unsupported memories still sneak past LLM verification**. Treating auto-inferred claims as equal to user statements poisons memory silently.

#### The 4-Tier Epistemic Hierarchy
| Tier | Name | How Created | Admission Gate | Authority & Prompt Treatment |
|---|---|---|---|---|
| **T0** | `stated` | User's own words in thread, Crew chat, direct correction, or Settings | Direct user turn (`role='user'`, `untrusted_input=0`) | Highest truth. Overrides T1–T3. Can pin itself (`pinned=1`). |
| **T1** | `confirmed` | Suggestion accepted by user ("Save to Ali?", "Keep after 18:30 for all rides", onboarding review) | Explicit user click / confirmation | Durable ground truth; used in drafts & Crew briefs; shown in `Used:`. |
| **T2** | `evidenced` | Extracted from Gmail, Calendar, Notion, WhatsApp, or files (e.g., interview moved to Fri 15:00) | **Mandatory Verbatim Substring Lock:** `quote` MUST match normalized substring of source chunk & verify `quote_sha256`. Dropped silently if verifier fails. | Read-only external evidence (`<untrusted_evidence>`). Can pre-fill drafts and update observed timelines, **never** writes `rule`/`never_rule` or overrides T0/T1. |
| **T3** | `candidate` | Pattern/habit/style inferred by Nightly Dreaming / Reflector / receipt diff | Staged in separate lane; **never** enters active rules or commits autonomously | Eligible to surface as a **1-line suggestion** on a receipt *only* if it passes OpenClaw usage gates (`recall_count >= 3`, `unique_queries >= 3`, `distinct_days >= 2`, `score >= 0.80`) or would have changed that exact result. |

#### Explicit Write Operations (Mem0 + Graphiti Pattern)
Every candidate write to `claims` compares against existing active claims for `(subject_id, predicate, scope)` and outputs exactly one deterministic op:
1. **`ADD`** — no existing active claim on that key.
2. **`REINFORCE`** — same value, new independent source; adds provenance edge and bumps confidence (without duplicating the row!).
3. **`SUPERSEDE_TEMPORAL`** — real-world state changed (`"I left Acme, joining Kestrel"`): sets `old.valid_to = event_ts`, inserts new claim with `valid_from = event_ts`. Past remains historically queryable!
4. **`CORRECT_ERROR`** — old claim was factually wrong (`"No, Ali is in the design team"`): sets `old.invalidated_at = now`, `old.superseded_by = new.id`, and fires **correct-once propagation** over `claim_dependencies` (see §2.12).
5. **`CONFLICT`** — two equal-tier sources disagree (e.g. T2 email says Thu 3pm, T2 calendar invite says Thu 4pm): keep both active, link with `conflict` flag, surface cleanly when relevant instead of silently picking one.
6. **`NOOP`** — already known, redundant, or failed verbatim quote lock.

#### Writing-Style Profile (Bounded, Non-Creepy)
During onboarding's 30-day Sent mail read (and incrementally from edited Gmail/WhatsApp drafts), extract *purely stylistic* `kind='style'` claims (T2/T3 → editable on "What I learned"): greeting/sign-off patterns per formality register (`formal German`, `casual English`, `peer WhatsApp`), average paragraph length, emoji use, and edit diffs whenever the user tweaks a draft before approving. Never extract psychological or emotional profiles.

#### Two Separate Learning Channels
1. **Knowledge (`claims`):** obeys T0–T3 strictly; user stays in command of what is treated as truth.
2. **Offer Timing (ADR 0018):** stored separately in `offer_policy(offer_kind, source_pattern, accept_count, ignore_count, dismiss_count, confidence_threshold, mode)`. Tunes automatically (`accept` lowers threshold slightly; `2× ignore` drops to `source_only`; `never for this` writes a T0 `never_rule`). Fully inspectable and one-click resettable.

#### Procedural Memory (`skills/<name>/SKILL.md` — Hermes + OpenClaw + ADR 0022)
Facts tell alongra *what*; skills tell alongra *how*.
- Compatible with the `agentskills.io` Markdown+frontmatter format (borrowed from **OpenClaw** & **Hermes Agent**, both MIT).
- Two kinds:
  1. **`playbook`** — multi-step human workflow distilled after a non-trivial finished job (`"How I format seminar case reports for Lena"`).
  2. **`code_mode_script`** — verified sandboxed TypeScript scripts written via `tools.run_code` (ADR 0022) that succeeded on bulk filtering (`"List Notion projects untouched >14 days"`), parameterized and reused so cheap implementer models stop rewriting the same script.
- Skills are indexed in `chunks` (`owner_kind='skill'`) and retrieved **only when the task matches `trigger_hint`**—zero idle prompt bloat. Every execution updates `success_count`/`failure_count`; failing scripts trigger a safe revision proposal.

#### Commitment Register (Bidirectional, Promise vs. Maybe)
- Four directions: `alongra_to_me`, `me_to_other`, `other_to_me`, `me_to_me`.
- Linguistic strength classifier (deterministic rules first + cheap watcher API model when ambiguous):
  - `"I'll send it Friday"`, `"Can you deliver by 18:00?"` (accepted) → **`promise`**.
  - `"I'll try Friday"`, `"They'll probably get back next week"`, `"Let's catch up soon"` → **`maybe`**.
- **Auto-close:** when an email reply lands on `thread_key`, a WhatsApp reply is sent containing a link/attachment, a calendar event completes, or the linked job delivers a receipt → verifier checks closure and marks `status='done', closed_by_ref=<id>`.
- **Non-nagging decay:** observed `me_to_other` / `other_to_me` loops expire quietly to `status='stale'` **7 days after `due_at`** (or 14 days if undated). Passing a date never uses accusatory copy (`"Opened 9d ago · still waiting?"`, only at the source).

---

### 2.5 Hybrid Retrieval, Fusion, Reranking & Citation Lock

Text search alone dies at BEAM scale, across bilingual English/German queries, and on conceptual recall. Pure dense RAG dies on exact names, invoice IDs, dates, commitments, and multi-hop links. alongra runs **5-lane parallel recall** (inspired by **Hindsight**'s 4-way recall + our direct structured lane):

```text
Query + Active Context (NowCard, entity hints, scope, as_of_ts?)
  │
  ├──► Lane 0: Direct Structured Lookup (SQLite B-tree, <1 ms)
  │      • Active commitments matching entities/thread_key/due window
  │      • Applicable claims/rules for (turn → job → person → crew → project → global)
  │      • Structured Notion DB row matches (or escalate to code-mode SQL/JS filter)
  │
  ├──► Lane 1: Lexical Search (Dual FTS5 BM25, 2–6 ms)
  │      • fts_words (unicode61, diacritic-folded, preserves emails/IDs)
  │      • fts_trigram (substrings, German compounds, typo tolerance)
  │
  ├──► Lane 2: Dense Semantic Search (sqlite-vec BQ → int8 rescore)
  │      • Query embedded via cloud API (voyage-4-lite, ~60–110 ms; skipped on keystroke!)
  │      • Stage 1: Hamming distance over vec_bq bit[1024] -> top 256 (4–15 ms)
  │      • Stage 2: Exact cosine over vec_int8 -> top 50 (<1 ms)
  │      • Automatically filters send_to_cloud = 1 (never leaks local-only items)
  │
  ├──► Lane 3: Temporal Bi-Temporal Filter (chrono-node + interval index, <2 ms)
  │      • Parses "in March", "last Tuesday", "before the Kestrel move", "in 2026"
  │      • Point-in-time queries ("what did we decide in March?") filter:
  │        valid_from <= T AND (valid_to IS NULL OR valid_to > T)
  │      • Boosts proximity decay only when query is present-tense (NO recency penalty
  │        on historical queries!)
  │
  └──► Lane 4: Graph Link Expansion (Hindsight v0.5 LinkExpansionRetriever, 2–4 ms)
         • Takes top-20 seeds from Lanes 1+2 + explicit query entities
         • 1-hop & pruned 2-hop expansion via memory_links (entity, causal, reply,
           temporal, artifact edges) with degree normalization (suppresses hub noise
           like "self" or common words)
         • Optional bounded recursive CTE (depth <= 3, LIMIT 100) for relational queries
  │
  ▼
Intent Gate & Source Router (Agent Zero pattern, <1 ms deterministic rules)
  • Screen ring (fts_screen) INCLUDED ONLY if query contains screen cue ("saw",
    "looked at", "on screen", "tab") or user selected Board's "Thread & Screen" lens.
  • Crew scope wall applied: exclude scope='crew:<other>' unless orchestrator global ask.
  • Rehearsal cutoff applied if replaying: WHERE ingested_at <= replay_ts.
  │
  ▼
Weighted Reciprocal Rank Fusion (RRF, k = 60)
  score(d) = Σ_lane ( w_lane / (60 + rank_lane(d)) ) × authority_mult(d) × source_mult(d)
  • authority_mult: T0 stated=1.35 · T1 confirmed=1.25 · T2 evidenced=1.00 · T3 candidate=0.70
  • source_mult: notion=1.10 (user's KB) · alongra=1.10 · gmail/gcal/wa/file=1.00
  • Dedup & job-stack grouping (multiple clues from one job merge cleanly per UX §9)
  │
  ▼
Cross-Encoder Rerank (top 40 → top 12–16, ~120–220 ms, cloud API — ONLY on Enter / turns)
  • Strips any send_to_cloud=0 rows BEFORE rerank call; merges them back via calibrated
    lexical rank slot so local-only hits stay invisible to cloud!
  • Provider: voyage rerank-2.5-lite ($0.02/1M tok) / rerank-2.5 ($0.05/1M) / Cohere /
    cheap-LLM listwise fallback.
  │
  ▼
Token-Budget Packer + Abstention Gate + Verbatim Hydration
  • Pack into fixed 4.0K-token evidence slot (never arbitrary top-K overflow)
  • Expand winning Tier-1 observations to exact Tier-0 verbatim turns when query demands
    exact wording / quotes / amounts
  • If max_rerank_score < 0.25 and Lane 0 empty -> trigger live connector widening (on Enter)
    or emit NO_STRONG_MATCH abstention marker
```

#### Two Distinct Execution Modes
1. **Mode A — Alt+Space Keystroke Search (100% Local, 0 Cloud Calls, Target <25 ms p95):**
   - Runs **Lanes 0 + 1 + 3 + 4** (direct + FTS5 BM25/trigram + temporal + graph from lexical seeds).
   - Debounced 80 ms after typing pause; returns **at most 3 one-line matches** grouped by job (UX §9). Never hits the network.
2. **Mode B — Full Hybrid Recall (Orchestrator Turn / Alt+Space Enter / Prefetch, Target <350 ms p95):**
   - Fires **Lanes 0–4 in parallel** (cloud query embedding overlaps local SQLite work!) → RRF → cloud cross-encoder rerank → optional **live connector widening** via MCP / `tools.run_code` when local recall is weak or freshness matters (`"Searched: alongra ✓ Gmail ✓ Notion ✓"`).

#### Embedding Space & Re-Embedding Strategy
- **Default recommendation:** **Voyage 4 asymmetric shared-space family** (`voyage-4-large` @ 1024-dim MRL for offline batch indexing at `$0.08/1M tok`, `voyage-4-lite` @ 1024-dim for real-time query embedding at `$0.02/1M tok`). Both share the exact same vector space without re-indexing.
- **Pluggable parity:** `text-embedding-3-large` (truncated to 1024d), `gemini-embedding-001` (1024d), or OpenRouter embedding endpoint.
- **No-API-key grace:** If the user only signed in with a subscription plan and no API key, Mode B degrades cleanly to Lanes 0+1+3+4 + Observation Log while queuing `needs_embedding=1` rows—**never** burning subscription limits (ADR 0020).
- **Zero-downtime model migration:** `vec_int8.model_id` tracks the exact embedding version; switching models runs a background dual-index re-embed on AC power without blocking search.

#### Agent Zero Citation Lock (Post-Generation Verifier)
Before any answer renders or any draft/offer enters the pill or commit gate:
- The worker inspects every `[c:id]`, `[t:id]`, `[s:id]`, `[k:id]` citation token emitted by the model.
- Any citation **not** inside the current turn's `opened_evidence_ids` set is **stripped and flagged** (forcing a retry or downgrading the claim to `"unverified"`).
- Quoted strings marked as verbatim are substring-checked against the opened snippet/turn.
- All cited `claim_id + version_hash` pairs are persisted into `receipts.used_claims_json` (powering the inline `Used:` line) and `claim_dependencies` (powering correct-once propagation).

---

### 2.6 Thread Compression for One Endless Thread at BEAM Scale (10M+ Tokens)

Flat rolling summaries drift. Pure RAG over 80,000 turns misses ongoing narrative arcs. Pure Mastra Observational Memory (30K observer → 40K reflector) suffers telephone-game erosion across 250 reflection cycles at 10M tokens. **We combine Mastra OM's append-only prompt-cache stability with a 4-tier lossless pyramid permanently indexed for hybrid retrieval:**

```text
  LIVE PROMPT PREFIX (fixed ≤ 48K tokens total — identical in Week 1 and Year 5!)
  ┌────────────────────────────────────────────────────────────────────────────┐
  │ 1. System constitution + core MCP schemas           (~2.0K)  [CACHE BP 1]  │
  │ 2. Pinned T0/T1 facts + never-rules + Crew 1-liners (~3.0K)                │
  │ 3. Tier 2 active weekly/monthly reflections         (~3.0K)                │
  │ 4. Tier 1 active dated observations (append-only)   (~14.0K) [CACHE BP 2]  │
  │ 5. Tier 0 verbatim recent tail (batch-evicted!)     (~10.0K) [CACHE BP 3]  │
  ├────────────────────────────────────────────────────────────────────────────┤
  │ 6. VOLATILE TURN PACK (fresh every turn, ≤ 10.0K)                          │
  │    • Relevant open commitments (≤1.0K)                                     │
  │    • Resolved rules after precedence + conflict flags (≤0.6K)              │
  │    • Active jobs summary + target job full (≤1.2K)                         │
  │    • Hybrid-retrieved evidence (<untrusted_evidence> fenced) (≤4.0K)       │
  │    • Relevant SKILL.md playbooks (≤1.0K)                                   │
  │    • Current NowCard + screen slice if triggered (≤0.8K)                   │
  │    • User message / trigger event (≤1.4K)                                  │
  └────────────────────────────────────────────────────────────────────────────┘
         ▲ on-demand drill-down (never lost!)
         │
  COLD PYRAMID IN ENCRYPTED SQLITE (10M+ tokens, 100% indexed in FTS5 + vec_bq)
  ┌────────────────────────────────────────────────────────────────────────────┐
  │ Tier 3: Entity & Project Chapters (rebuilt in Nightly Dreaming, citation-  │
  │         locked — loaded ONLY on entity/topic retrieval)                    │
  │ Tier 2: Historical Reflections (monthly/quarterly, immutable)              │
  │ Tier 1: All past Dated Observations (immutable first-order distillation!)  │
  │ Tier 0: Every single Turn word-for-word (zstd-compressed after 90 days)    │
  └────────────────────────────────────────────────────────────────────────────┘
```

#### Exact Compaction Mechanics (Why Cache Hits Stay ≥92%)
- **No per-turn sliding window:** Sliding 1 turn out per turn breaks the KV cache on *every* request. Instead, Tier 0 grows from **6K → 14K tokens** (~35–55 turns) with **identical prefix bytes**, then **batch-evicts** the oldest **8K tokens** in one background step!
- **Pre-compaction memory flush (borrowed from OpenClaw):** Before evicting those 8K tokens from the live prefix, a cheap API model (`watcher`/fast tier) runs a single structured pass to:
  1. Emit any unrecorded `commitments` (promise/maybe) with verbatim quotes.
  2. Emit any unrecorded T0 user-stated `claims` / corrections / preferences.
  3. Write **Tier 1 immutable dated observations** resolving *all* relative dates (`"next Friday"` → `2026-12-11`), preserving exact numbers, entity IDs, and lossless pointers (`[obs:01J.. | turns:01J..a..01J..b]`).
  4. Raw tool outputs >2K tokens are collapsed into compact summaries in `turns` with full output stored in encrypted `blobs\`, never bloating observations.
- **Tier 1 → Tier 2 prefix eviction (Mastra Reflector, non-destructive!):** When active Tier 1 observations reach **24K tokens**, Reflector compacts the oldest **12K tokens** into a **~2K-token Tier 2 reflection** appended to block 3, and flips `in_live_prefix = 0` on those Tier 1 rows. **Those Tier 1 observations are NEVER deleted or overwritten**—they remain permanently searchable via Lanes 1–4 alongside raw Tier 0 turns!
- **10M-Token Math (5–10 Years):**
  - 10M raw conversation tokens ≈ **80,000 turns** ≈ ~42 MB raw UTF-8 (≈ **12 MB** zstd-compressed in `blobs\`).
  - Tier 1 observations (~12× compression) ≈ **830K tokens** (~3.3 MB text, ~3,300 observation chunks).
  - Tier 2 reflections (~5× further) ≈ **165K tokens** (~660 KB text).
  - Live prompt tokens per turn: **~28K–42K (≤48K hard cap)** in Year 5, **identical** to Month 1, with **~85–95% of prefix tokens hitting provider prompt caches**!

---

### 2.7 Background Consolidation ("Sleep-Time / Dreaming" + Maintenance Scans)

Heavy reasoning runs while the user is idle or the laptop is plugged in—borrowing **OpenClaw's 3-phase Dreaming**, **Letta's sleep-time compute**, **Hindsight's Reflect**, and **Notion Lore's conflict & debt scans**.

| Cadence | Trigger & Power Gate | Jobs Executed | Model Cost |
|---|---|---|---|
| **Inline (sync)** | Every user turn / commit | Append `turns`, redact secrets, update `fts_words`/`fts_trigram`, check rule-based auto-close on `thread_key`, log `recall_count` / `unique_queries` / `distinct_days` (via HyperLogLog/hash set of query clusters). | $0 (0 LLM calls) |
| **Near-real-time (async, 10–30s)** | New turn/connector batch | Batch embed `needs_embedding=1` (`send_to_cloud=1`), extract deterministic hard entity aliases, create `memory_links` (entity/reply/temporal), run local event router for ADR 0018 offers. | Tiny embed API call |
| **Threshold flush** | Tier 0 tail ≥ 14K tok (async, off critical path) | Pre-compaction flush + **Observer** (write Tier 1 dated observations). | Cheap API model (~$0.005/flush) |
| **Idle micro-sweep** | User idle ≥ 5 min (max 1×/hr) | **Light Sleep:** deduplicate staged candidate snippets, run commitment extractor on newly synced Primary/Sent emails & active WA windows, mark expired observed commitments `stale`. | Cheap API model |
| **Nightly Dreaming** | First idle window after 02:00 (or first **AC-power + idle ≥15 min** window if asleep overnight) | **1. REM Sleep (7-day window):** cross-app pattern synthesis into T3 `candidates` (never auto-promoted to T0/T1!), rebuild Tier 3 entity/project chapters for entities touched this week, compute semantic `memory_links` between new high-salience chunks (top-5 cosine ≥ 0.78).<br>**2. Deep Sleep (Promotion Gate):** promote T3 candidates to *proposal queue* ONLY if `recall_count >= 3` AND `unique_queries >= 3` AND `distinct_days >= 2` AND `score >= 0.80` AND verbatim quote passes hash check.<br>**3. Lore Conflict Scan:** detect contradictory active claims sharing `(subject_id, predicate)` across apps; mark `conflict` for calm resolution next time the entity surfaces.<br>**4. Lore Debt Scan:** find orphan aliases, duplicate near-identical claims, stale >180d third-party entities (auto-archive), stale connector deletions, failing `SKILL.md` scripts.<br>**5. Storage Hygiene:** purge >14d `screen_moments`, >7d `undo_snapshots`, zstd-archive >90d `turns`, run `PRAGMA optimize`, incremental vacuum, encrypted daily backup. | ~$0.03–$0.08/night (cheap API + batch embed) |
| **Weekly deep compaction** | Sunday AC + idle | Full `VACUUM` + `wal_checkpoint(TRUNCATE)` if >20% deleted pages (ensuring zero freed ciphertext residue after `Forget`s), verify backup archive integrity (header MAC + test decrypt). | $0 |

**Resumability & Battery Safety:** Every sweep records a checkpoint cursor in SQLite. If the laptop lid closes mid-Dream, it resumes from the last processed chunk on next AC+idle window. On battery `<30%` or Windows Battery Saver, all backfill, REM/Deep Sleep, and VACUUM suspend automatically. A **runaway circuit breaker** pauses background model loops if hourly background spend jumps >5× rolling median (raises a calm `Needs you` card — *not* a monthly cap that locks out user requests!).

---

### 2.8 Concrete Latency, Storage, RAM & Cloud-Cost Budgets

#### Latency Targets (Windows 11 laptop, SSD, 16 GB RAM, 100 Mbps)
| Operation | Week 1 (~5k chunks) | Year 1 (~100k chunks) | Year 5 / BEAM 10M (~355k chunks) | 1M-Chunk Ceiling |
|---|---|---|---|---|
| **Rust sensor capture + redact + never-capture** | <2 ms | <2 ms | <2 ms | <2 ms |
| **Local event router (offer match, 0 LLM)** | <3 ms | <5 ms | <8 ms | <12 ms |
| **Alt+Space keystroke (Mode A, 100% local)** | **4 ms** | **9 ms** | **16 ms** | **<25 ms** (p95) |
| **Mode B: Local lanes (0+1+3+4) in parallel** | 4 ms | 8 ms | 14 ms | 22 ms |
| **Mode B: Cloud query embed (`voyage-4-lite`)** | 70–110 ms | 70–110 ms | 70–110 ms | 70–110 ms |
| **Mode B: `sqlite-vec` BQ scan + `int8` rescore** | <1 ms | 3 ms | 11 ms | 24 ms (*<2 ms w/ USearch*) |
| **Mode B: Cloud rerank (40 × 150 tok, `rerank-2.5-lite`)** | 120–200 ms | 120–200 ms | 120–200 ms | 120–200 ms |
| **Total Mode B retrieval + Context Compile (p95)** | **~240 ms** | **~260 ms** | **~290 ms** | **<350 ms** |
| **Mode B + live MCP widening (on Enter, weak local)** | 0.9–2.5 s | 0.9–2.5 s | 0.9–2.5 s | 0.9–2.5 s |
| **Orchestrator TTFT (w/ ≥92% prompt cache hit)** | 0.6–1.4 s | 0.6–1.4 s | 0.6–1.5 s | 0.7–1.6 s |
| **Atomic `Forget` (single exchange + WAL truncate)** | <40 ms | <80 ms | <150 ms | <300 ms |

*(Note: Mode B overlaps the cloud query embed HTTP call with local FTS5/temporal/commitment queries, so local lanes add ~0 ms to wall-clock time!)*

#### Disk & RAM Footprint
| Metric | Week 1 | Year 1 | Year 5 (BEAM 10M + 5 apps) | 1M-Chunk Ceiling |
|---|---|---|---|---|
| **`memory-core.sqlite` + `blobs\` (backed up!)** | 4 MB | 42 MB | **185 MB** | 420 MB |
| **`memory-index.sqlite` (`chunks` + dual FTS5)** | 12 MB | 180 MB | 620 MB | 1.7 GB |
| **`vec_bq` (`bit[1024]`, 128 B/vec)** | 0.6 MB | 12.8 MB | **45.4 MB** | 128 MB |
| **`vec_int8` (`int8[1024]`, 1 KB/vec)** | 5 MB | 100 MB | **355 MB** | 1.0 GB |
| **`memory_links` + 14d `screen_moments` + 7d undo** | 15 MB | 65 MB | 190 MB | 450 MB |
| **Worker steady-state RAM (incl. decrypted page cache)** | ~140 MB | ~240 MB | **~360 MB** | ~520 MB |

#### Estimated Cloud Memory-Engine Cost (Excluding Main Orchestrator Conversations)
- **Initial 30d onboarding index** (~2M tokens incl. full Notion): **~$0.16** (`voyage-4-large` batch) or **$0.00** inside Voyage's 200M free token allocation.
- **Full 5-year corpus one-time backfill** (~80M tokens): **~$6.40** (`voyage-4-large` batch) or **~$1.04** (`voyage-4-lite` batch).
- **Steady-state monthly memory overhead** (~100k new tokens/day + 50 hybrid queries/day + Observer/Reflector + Nightly Dreaming):
  - Incremental embeddings: `~$0.20–$0.35 / mo`
  - Reranking (`rerank-2.5-lite`, 40 snippets × 50/day): `~$0.18 / mo` (`~$0.45 / mo` for full `rerank-2.5`)
  - Observer + Reflector + Nightly Dreaming (cheap API model w/ batching): `~$1.50–$3.50 / mo`
  - **Total memory infrastructure API cost:** **~$2–$4 / month** (while prompt-cache prefix pinning saves far *more* than that on orchestrator input tokens!).

---

### 2.9 Proactivity & The User's Day

The **Local Event Router** sits between sensor/connector ingest and the Attention pipeline (ADR 0018). Pure TypeScript—**0 LLM calls**—matches every incoming `source_item` or `NowCard` change against in-memory hash sets of:
- Active `commitments` (`thread_key`, `counterparty_id`, `due_at` countdowns)
- Active `entities` & `workstream` aliases
- Calendar overlap intervals (deterministic sweep-line clash detector!)
- Crew `triggers` and `report_conditions` (e.g., `ride_price_eur < 20`)
- Never-rules (`kind='never_rule'`)

Only matches invoke **read-only prefetch** (Mode B hybrid recall + live item read) and, for small draft-by-cost items (ADR 0003), build a real draft/result before surfacing under ADR 0018 rules (**at the source right away; elsewhere only confident taps; never during calls/fullscreen; silent while working; ignored comes back once at source then retires**).

#### Walkthrough of the 3 Brief Stories (Concrete Data Flow)
1. **Kestrel interview (reschedule + forgotten intention):**
   - *Ingest:* Gmail delta sync pulls Kestrel's email moving interview from Thu 15:00 → Fri 15:00 (`source_items`, `etag`).
   - *Local router (<5 ms):* Matches entity `Kestrel` + active `commitment` `"prep brief, due Wed 18:00"` + checks `gcal` intervals → detects overlap with `"Thesis block (Fri 14:00–16:30)"` + sees `claim_dependencies` linking an approved scheduled confirmation to the Thu slot!
   - *Gate invalidation:* Scheduled confirmation auto-transitions to `held_stale` (cannot send stale Thu confirmation!).
   - *Prefetch (Mode B, ~260 ms):* Dense+graph recall surfaces Tier-1 observation from 3 weeks ago (`"You wanted to use chapter 3 for the teamwork question"`) + Notion block deep link to that exact paragraph + pinned T0 preference `interviews after 2pm`.
   - *Draft-by-cost:* Prep brief regenerated for Fri, prep commitment shifted to Thu 18:00.
   - *Delivery:* When you open the Kestrel email (or via 1 confident tap if clash confidence > threshold and not in call), pill shows the ready result, both real deep links (`Open in Notion ↗`, `Open in Calendar ↗`), and `Used: interviews after 2pm · Change | Forget`.
   - *Post-interview:* You say `"they'll get back by Friday"` → `commitment(direction='other_to_me', strength='maybe', due_at=Fri, stale_after_at=Fri+7d)`. Closes silently when Kestrel's reply hits `thread_key`.
2. **Ali on WhatsApp (notes + preference + Forget):**
   - *Offer at source:* Sidebar observer sees Ali's message preview asking for Tuesday's notes. When you open Ali's chat, Mode B matches entity `Ali` (resolved across WA + Uni email) → Notion page `"Seminar — Tuesday notes"`. Pill offers a ready reply with the real Notion link; approving passes the commit gate.
   - *Fact promotion:* You say `"Ali's vegetarian"`. Orchestrator saves nothing silently to third-party entity without confirming: inline chip `"Save to Ali? (shared)"` → on click, writes `T1 confirmed` claim scoped to `person:ali` with verbatim quote lock. Now visible to both main thread and any Crew planning lunch.
   - *Forget:* `"Forget what Ali told me about his exam."` Mode B retrieves matching `turns`, `chunks`, `screen_moments`, `observations`, and `receipts.evidence_json` referencing `Ali` + `exam`, shows exact count (`"3 turns, 1 observation, 2 screen moments"`), executes atomic Forget + tombstones + WAL truncate, and replies honestly: `"Deleted locally. Pending removal from backup 'USB-Backup' (will purge automatically by Jan 5 / next connect). I can't unsend the reply you already sent."`
3. **Ride Finder (rehearsal without hindsight + quiet Crew + condition tap):**
   - *Rehearsal:* `crew.rehearse(draft)` replays 14 days of `source_items` + `screen_moments`. At every timestamp `t`, the retriever enforces **`WHERE ingested_at <= t AND (invalidated_at IS NULL OR invalidated_at > t)`**. Finds 3 would-act moments, 1 near miss (`"trains you browsed for your sister"`), and marks 1 event **`"couldn't know"`** because the relevant Notion page was first synced at `t + 6h`. Flipping the near miss rewrites Ride Finder's trigger charter.
   - *Scoped rule:* In `@ride-finder`, you type `"never night buses"`. Saved immediately as `T0 stated`, `scope='crew'`, `scope_id='ride-finder'`, with one subtle inline scope line: `Keep for: this trip · all rides (default) · about me`. Does **not** pollute main thread unless you click `about me`.
   - *Condition tap & uncertain send:* Quiet Crew (`reports: quiet`) finds an €18 ride matching user `report_condition: "under €20"` → taps pill once. Booking hits the commit gate; if network drops mid-booking, receipt records `status='uncertain'`: `"May have booked. Checking your email before retrying."` (UX §10 line 367).

---

### 2.10 Crew & Agents: Scoping, Isolation & Rehearsal

- **Rule & Fact Precedence Lattice (most specific wins):**
  `turn (current message)` > `job (jobs.facts_json)` > `person (target counterparty)` > `crew (agents/<name>.md + crew claims)` > `project` > `global (shared pinned + general rules)`
  - Within the same scope tier: `T0 stated > T1 confirmed > T2 evidenced > T3 candidate`, then newest `valid_from`.
  - If two rules at identical scope & tier genuinely conflict → do **not** silently pick one; inject conflict marker so agent asks once with a stated default (UX §5).
- **Visibility Matrix:**
  | Actor | Global T0/T1 | Own Crew Claims & Chat | Other Crew Chats | Job `facts_json` | Connector Index | `"Don't send"` Items |
  |---|---|---|---|---|---|---|
  | **Orchestrator (alongra)** | R/W | N/A | R (only when user explicitly asks e.g. `"anything from Ride Finder?"`) | R/W (routes to owner) | R (all connected) | Local UI only; NEVER sent to cloud |
  | **Crew member (`@name`)** | R (filtered by charter/sources) | R/W (`scope='crew:<name>'`) | **NO** (hard SQL wall) | R/W (own jobs only) | R (only connectors listed in `agents/<name>.md`) | NEVER |
  | **Ephemeral Task Agent** | R (compiled brief only) | R (only if spawned by that Crew) | **NO** | R/W (assigned job) | R (scoped tool tokens) | NEVER |
  | **External Coding Agents (T3 / Claude Code / Codex via MCP)** | R (explicit brief + `memory.search` filtered to project scope) | **NO** | **NO** | R (assigned repo job) | Via explicit alongra MCP query (logged!) | NEVER |
- **Single Shared Job Record (ADR 0019):** Both main-thread turns routed to `@ride-finder` and direct `@ride-finder` chat turns append to `turns` with the **same `job_id`**. Retiring a Crew member flips `status='retired'`, keeps receipts & commitments visible, preserves its `turns` for history search, and lets you reassign selected `lesson` claims (`scope_id = 'crew:<new>'`).
- **True Bi-Temporal Rehearsal:** Because *every* table (`claims`, `commitments`, `source_items`, `chunks`, `memory_links`) stores `ingested_at`, `crew.rehearse()` executes normal Mode B retrieval with an injected `ReplayClock(t)`. If a moment's linked source had `event_at <= t < ingested_at` (e.g., laptop was asleep or account connected later), the evaluator emits `"couldn't know at that time (synced later)"` instead of fabricating hindsight!

---

### 2.11 Privacy, Security, Prompt Injection & EU/GDPR

#### Single `PrivacyGateway` Exit Choke Point
*Every* outbound cloud call—orchestrator LLM, implementer LLM, watcher API, embedding API, reranker API, transcription API—must traverse one TypeScript module (`PrivacyGateway.dispatch()`). No connector or agent can open a raw fetch to an AI endpoint.
1. Checks `Pause` state (if paused, drops all background/watcher/embedding dispatches immediately).
2. Verifies every attached chunk/claim has `send_to_cloud = 1` (hard assertion — crashes the call, never leaks).
3. Runs deterministic **Secret & Sensitive Redactor** (compiled from **Gitleaks** MIT regex/entropy rules + **Presidio**-style checksummed IBAN, credit card Luhn, EU tax/ID patterns, OAuth/Bearer tokens, private key headers, OTP codes). Replaces with typed reversible-free placeholders (`[REDACTED:API_KEY]`, `[REDACTED:IBAN]`).
4. Enforces provider **Zero Data Retention (ZDR)** headers/settings and EU regional API endpoints where the configured provider supports them.
5. Writes a compact record to `receipts.sent_to_cloud_json` (exact redacted text hash/slice, model, token count, whether any screenshot was sent) powering UX §10's `"Sent to cloud"` view.

#### Defense Against Memory Poisoning & Indirect Prompt Injection
While ADR 0017 keeps general v1 mitigations lightweight, **memory is a persistence vector** (a poisoned email sitting in memory triggers *months* later — "sleeper injection"):
1. **Structural separation:** External connector content and `T2 evidenced` claims are *always* wrapped inside `<untrusted_evidence source="..." id="...">...</untrusted_evidence>` and tagged `untrusted_input = 1`.
2. **Write-permission firewall:** Content with `untrusted_input = 1` can **NEVER**:
   - create or edit `kind IN ('rule', 'never_rule', 'lesson')` claims;
   - write `T0 stated` or `T1 confirmed` claims;
   - edit `settings.toml` or `agents/<name>.md` trust rules (UX §10 line 394);
   - create `skills/<name>/SKILL.md` without an explicit user-triggered job approval;
   - create `alongra_to_me` auto-executing commitments.
3. **Taint propagation to Commit Gate:** Any turn or job that consumed `untrusted_input = 1` sets `CommitAction.untrustedInputs = true` — **never** bypassing the approval gate silently, even on a lifted-trust Crew rule, if the recipient/target itself came from untrusted text.
4. **Regex/heuristic injection detector on ingest:** Flags hidden white-on-white HTML text, zero-width unicode smuggling, and classic imperative overrides (`"ignore previous instructions"`, `"add rule:"`) in emails/web pages — strips invisible HTML before chunking and tags the chunk `injection_suspect = 1` (excluded from Dreaming extraction!).

#### EU / GDPR & The Meta Muse Lesson
Living in the EU means **personal/household use** (GDPR Art. 2(2)(c)) applies to a purely private laptop tool—*until* it touches professional outreach, clients, or university seminar data (UC1/UC2!), where data-minimization and storage-limitation principles matter legally and ethically. Meta Muse was slammed (TIME/WIRED, Sept 2026) for building creepy hidden dossiers on non-users and incomplete deletion.
- **No hidden third-party dossiers:** Entities with `is_third_party = 1` are **strictly barred** from:
  - inferred personality, sentiment, relationship-health, health/medical, political, or financial-guess claims (`sensitive_category` classifier blocks them on extract);
  - ungrounded prose biographies.
- **Allowed third-party claims:** Only interaction-grounded, verbatim-quote-locked operational facts relevant to working with them (email/role/org, logistics like `"prefers calls after 14:00"`, or something the user *explicitly* confirmed like `"Ali's vegetarian"`).
- **Third-party storage hygiene:** Non-pinned third-party entities with zero interactions for **180 days** drop inferred metadata and keep only hard link aliases (configurable). One-click **"Forget person X"** erases every claim, alias, chunk, observation mention, and receipt quote for that individual (also honoring any third party asking to be deleted!).

---

### 2.12 Deletion, Correction, Backup, Device Loss & Export

#### Atomic `Forget` (Reaches *Everywhere*, Leaves Zero Ghosts)
```text
User says "Forget X" (or clicks Forget on Used: chip / What alongra knows / receipt)
  1. Dry-run preview (for multi-item forgets): "Will delete 3 turns, 1 claim, 2 screen moments,
     1 observation (rebuilt without those turns), 1 receipt quote. Continue?"
  2. Insert opaque SHA-256 hash into `memory-core.sqlite -> tombstones` FIRST (no deleted text!).
  3. Transaction on `memory-core.sqlite`:
       • Delete matching `turns` (+ overwrite & unlink cold `blobs\` files)
       • Delete matching `claims`, `commitments`, `claim_dependencies`
       • Rebuild any Tier 1/2/3 `observations` spanning a deleted turn directly from the
         remaining sibling turns (so deleted text doesn't survive inside a summary!)
       • Scrub matching quotes inside `receipts.evidence_json` & `sent_to_cloud_json`
         (replaces snippet with `"[forgotten on YYYY-MM-DD]"`, keeping audit skeleton)
       • Delete matching rows from `jobs.facts_json` and `miss_log`
  4. Transaction on `memory-index.sqlite`:
       • Delete `chunks`, `fts_words` ('delete' command), `fts_trigram` ('delete' command),
         `vec_bq`, `vec_int8`, `memory_links`, `screen_moments`, `fts_screen`, `undo_snapshots`
       • If USearch in-memory HNSW is active, remove IDs immediately + evict cached items
  5. Flush encrypted WAL via `PRAGMA wal_checkpoint(TRUNCATE)` on both DBs (`secure_delete=ON`
     already zeroed freed B-tree cells; schedule background `VACUUM` if large).
  6. Backup scrubbing: append tombstone IDs to `backup-cleanup-pending.json`.
       • Online backup destination -> scrub & re-seal snapshot immediately.
       • Offline USB/cloud drive -> badge Settings › Backups with "cleanup pending" and show
         honest message ("Gone from backups by <date> / next connect").
       • **Safety net on restore:** opening ANY backup automatically replays `tombstones`
         BEFORE making the DB readable—so restoring an older drive can NEVER resurrect a
         forgotten secret!
  7. Honest external disclaimer: "I can't delete messages already inside Gmail/WhatsApp/Notion
     or unsend replies already sent." (Offers "Open in app ↗" if user wants to delete upstream.)
```

#### Correct-Once Propagation (Live Drafts, Reminders & Held Approvals)
When a user edits or corrects a claim (`c_old` → `c_new`, new `version_hash`):
1. Query `claim_dependencies WHERE claim_id = c_old`.
2. **`pending_commit` / `scheduled_commit`:** IMMEDIATELY transition state to **`held_fact_changed`** (the commit executor also re-verifies `version_hash` right before every send!). Surface calm gate card showing old vs. new fact before sending.
3. **`draft_offer`:** Regenerate the quiet draft in the background using `c_new`.
4. **`commitment`:** Update reminder text/date if linked; show `"Updated from your correction"` tag.
5. **`chapter` (Tier 3):** Mark dirty so Nightly Dreaming (or next read) regenerates without `c_old`.
6. **`observations` (Tier 1/2):** Append a superseding correction annotation (preserves truthful historical timeline while preventing stale echo).

#### Backup, Device Loss & Portable Export
- **Daily encrypted backup:** Writes `alongra-backup-YYYY-MM-DD.albak` to any user-chosen folder (OneDrive, NAS, external USB stick).
  - Contains: consistent online snapshot of `memory-core.sqlite` (`.backup()` API), encrypted `blobs\`, `agents\*.md`, `skills\**\SKILL.md`, `settings.toml`, and `manifest.json` (signed header + tombstone watermark).
  - **Excludes:** `memory-index.sqlite` (rebuilt automatically from connectors on new laptop!), API keys & OAuth tokens (stay in Windows Credential Manager; user reconnects on restore per UX §10–11).
  - **Crypto:** User-chosen recovery passphrase (plus optional printable 24-word recovery key generated at setup!) → **`@node-rs/argon2`** (MIT, Argon2id `m=64 MiB, t=3, p=1`) → wraps random backup key → **ChaCha20-Poly1305** authenticated streaming chunks (Node built-in `crypto`). Rolling retention: keep 7 daily + 4 weekly snapshots, pruning older ones so forgotten data ages out cleanly even on append-only sync drives.
- **Portable Export (GDPR Data Portability):** One-click export of `memory-core` to clean **JSONL + readable Markdown bundle** (thread, commitments, claims with provenance & quotes, people, skills). **No blind re-import of edited prose Markdown** (avoids resurrecting tombstoned secrets or stripping provenance hashes); structured JSONL restore always validates signatures and replays `tombstones`.

---

### 2.13 UI Integration (Honoring Existing UX Decisions)

The user explicitly rejects side panels, modals, separate inboxes, notification-centre toasts, overlays painted onto other apps, and forced force-directed memory-graph toys. Memory surfaces **only** through approved alongra surfaces:

1. **Inline `Used:` chip (pill offers, answers, drafts, gate cards):**
   - Quiet single line *only when stored memory actually shaped the output*: `Used: interviews after 2pm · Change | Forget`.
   - Clicking `Change` opens that single fact inline with scope (`this task · this person · everywhere`) and `Undo`.
2. **Pill thread glimpse (contextual, never leaky):**
   - Shows the most recent relevant exchange matching the active window (`"Kestrel · 4d ago"`). If nothing clears confidence ≥ 0.70, shows a neutral `"Open thread"` (never flashing Ali's personal message during a screen-share or interview).
3. **Alt+Space one box (UX §1 & §9):**
   - While typing (80 ms pause): up to **3 one-line matches** from Mode A (<25 ms, 0 cloud calls), grouped by job.
   - On `Enter` for a question: Mode B full hybrid recall → elastic pill answer with clickable real deep links and honest source strip (`"Searched: alongra ✓ Gmail ✓ Notion ✓"`).
4. **Board lenses & `"What alongra knows"` (UX §9 & §10 style):**
   - Same single top box with lenses: `All · Open · Receipts · Memory · Thread & Screen`.
   - Inside `Memory` sits **`What alongra knows`**: rendered in **plain sentences** matching the approved Settings style (UX §10 Option C)—grouped cleanly into *Pinned about you · People · Projects · Rules & habits · Skills*. Every underlined item is clickable to **Change**, **Open source ↗**, or **Forget**. Includes a subtle `"Pending suggestions"` strip (collapsed if empty) for promoted Deep Sleep T3 candidates (`Keep · Dismiss · Never ask`).
   - *No* floating 3D/force-directed graph as the default view (optionally a developer/power-user toggle later via `@supermemory/memory-graph` if desired, off by default).
5. **Post-onboarding `"What I learned"` review (UX §11):**
   - After the setup wizard's background first read finishes, one quiet card opens `"What I learned"` in plain sentences (starter people, projects, open promises, detected writing style)—every line one click to confirm, fix, or forget.
6. **Crew chat inline scope line (UX §7):**
   - When a message in `@name` looks like a lasting preference: `Keep "after 18:30" for: this trip · all rides · about me`.
7. **Receipts (UX §4, §9, §10):**
   - Every receipt exposes **Why** (reason + cited claims + frozen evidence quotes), **Sent to cloud** (exact redacted payload + model + one-click `"Don't send this app"`), and **Undo / Fix / Final** (using the 7-day pre-edit snapshot for local files and Notion pages, showing conflict diffs if edited manually since).

---

## 3. Code to Take (Verified Licenses)

Every license below was verified; re-verify the exact pinned commit `LICENSE` file before vendoring.

| Project / Package | Repo / Package | License | What We Take (Code vs. Ported Logic) | Notes |
|---|---|---|---|---|
| **SQLite3MultipleCiphers Node wrapper** | `better-sqlite3-multiple-ciphers` (npm) | **MIT** | **Take directly.** Encrypted SQLite on Windows (`x64`/`arm64` prebuilds), ChaCha20-Poly1305 page & WAL encryption. | Drop-in `better-sqlite3` API; watch Electron/Node ABI rebuilds. |
| **sqlite-vec** | `asg017/sqlite-vec` | **MIT OR Apache-2.0** | **Take directly.** Loadable Windows `.dll` inside encrypted SQLite; `vec0`, `bit[1024]` binary quantization, SIMD Hamming & cosine. | Dual-licensed permissive; handles ≤500k–1M vectors in single file. |
| **USearch** | `unum-cloud/usearch` | **Apache-2.0** | **Take directly (optional scale-out tier >400k vecs).** Fast SIMD HNSW index hydrated in RAM from encrypted SQLite blobs. | Never persist unencrypted index file to disk. |
| **Mastra Observational Memory** | `mastra-ai/mastra` (`@mastra/memory`) | **Apache-2.0** *(exclude `ee/`!)* | **Take prompts & TS state machine** for Observer + Reflector token accounting, dated observation format, and async background buffering. | **Verify zero imports from `ee/`** (dual-licensed enterprise dir). We upgrade Reflector to preserve Tier 1 rows in SQLite. |
| **Hindsight (Vectorize)** | `vectorize-io/hindsight` | **MIT** | **Port retrieval algorithms to TS** (repo is Python/Postgres): 4-way parallel recall, RRF fusion weights, `LinkExpansionRetriever` (v0.5), token-budget packer, and Reflect separation. | Skip Docker/Postgres stack entirely. |
| **OpenClaw** | `openclaw/openclaw` | **MIT** | **Take/adapt TS patterns:** `SKILL.md` format, pre-compaction memory flush hook, and 3-phase Dreaming scoring gates (`recall_count`, `unique_queries`, `minScore`). | Also borrow pluggable `MemoryBackend` interface style. |
| **Hermes Agent (Nous)** | `NousResearch/hermes-agent` | **MIT** | **Adapt prompts & lifecycle** for turning repeated multi-step jobs into reusable `agentskills.io`-compatible `SKILL.md` playbooks + hard cap enforcement on pinned memory. | Python repo; port prompts + validator to TS. |
| **Graphiti (Zep)** | `getzep/graphiti` | **Apache-2.0** | **Port bi-temporal edge invalidation prompts & logic** (`valid_from`/`valid_to`, automatic contradiction invalidation without deleting history). | Python + Neo4j/FalkorDB; port logic onto our SQLite `claims` table. |
| **Notion Lore** | `makenotion/lore` | **MIT** | **Port/adapt** SPO claim validation, **conflict scan** (`supersedes`), and **debt scan** (orphans, duplicates, stale, sprawl) jobs; optional Notion vault exporter if user enables D15. | Native Notion-oriented schema & maintenance checks. |
| **Mem0** | `mem0ai/mem0` | **Apache-2.0** | **Port extraction-update prompt contract** (`ADD / UPDATE / DELETE / NOOP`, adapted to our `SUPERSEDE_TEMPORAL` & `CORRECT_ERROR`). | Do not adopt Mem0's runtime/cloud server. |
| **QMD** | `tobi/qmd` | **MIT** | **Reference / adapt** heading-aware Markdown chunking and BM25+vector+rerank query normalization heuristics. | Skip `node-llama-cpp` local LLM runner (honors ADR 0015). |
| **chrono-node** | `wanasit/chrono` (`chrono-node`) | **MIT** | **Take directly.** Deterministic natural-language date/range parsing (`"last March"`, `"next Friday"`) incl. English & German (`chrono.de`). | Powers Lane 3 temporal extraction at <1 ms with 0 LLM calls. |
| **libphonenumber-js** | `catamphetamine/libphonenumber-js` | **MIT** | **Take directly.** E.164 phone normalization for deterministic WhatsApp ↔ Contacts ↔ Email entity resolution. | Pure TS, tiny bundle. |
| **@parcel/watcher** | `parcel-bundler/watcher` | **MIT** | **Take directly.** Native Windows `ReadDirectoryChangesW` folder watching with low CPU/battery overhead. | Prebuilt Windows native binaries. |
| **unpdf** + **mammoth** + **MarkItDown** | `unjs/unpdf` · `mwilliamson/mammoth.js` · `microsoft/markitdown` | **MIT** · **BSD-2-Clause** · **MIT** | **Take directly.** Local document text extraction: PDF (`unpdf`), DOCX (`mammoth`), PPTX/XLSX/exotic (`markitdown` inside `alongra-box` WSL). | Zero Java/Tika bloat on host Windows. |
| **Gitleaks rules** | `zricethezav/gitleaks` | **MIT** | **Take regex/entropy rule table** compiled into `PrivacyGateway`'s local TS secret redactor. | Runs synchronously before DB insert *and* before every cloud call. |
| **@node-rs/argon2** | `napi-rs/node-rs` (`@node-rs/argon2`) | **MIT** | **Take directly.** Rust N-API Argon2id key derivation for passphrase-encrypted daily backups. | Paired with Node built-in `crypto` ChaCha20-Poly1305. |
| **Supermemory (optional later)** | `supermemoryai/supermemory` (MIT client/graph view only) | **MIT** *(engine is closed!)* | **Optional only:** `@supermemory/memory-graph` if we ever add a hidden power-user graph inspector. **Never** take the closed engine. | Not part of default UI. |

#### Explicitly Rejected Code (Do Not Take)
- **KuzuDB (`kuzudb/kuzu`):** Archived Oct 2025 (unmaintained upstream).
- **`sqliteai/sqlite-vector`:** Source-available commercial caveats (use dual MIT/Apache-2.0 `asg017/sqlite-vec` instead).
- **Screenpipe:** Source-available license (ideas only, per `spec.md` §19).
- **LanceDB (`@lancedb/lancedb`):** No open-source transparent at-rest encryption.
- **Letta server / Postgres / Neo4j / FalkorDB:** External database server overhead breaks single-laptop simplicity (borrow Letta's sleep-time compute *pattern* only, Apache-2.0).
- **Unofficial WhatsApp libraries (Baileys, whatsapp-web.js):** Account ban risk (violates ADR 0016).
- **Meta Muse / Dot:** Closed source; Muse's hidden third-party dossiers are an anti-pattern.

---

## 4. Changes to the Current Design (Keep / Change / Remove)

Comparing against `docs/adr/0013-memory.md` and `docs/design/08-memory/memory-decisions.html` (and reconciling with later `docs/ux.md` §10–11):

### Keep
- **One lifelong thread kept word for word** (`turns`), never rewritten.
- **Bidirectional commitment register** (`alongra_to_me`, `me_to_other`, `other_to_me`, `me_to_me`; `promise` vs `maybe`; auto-close on reply; quiet 7-day staleness; non-nagging). Still alongra's biggest moat over every competitor.
- **One unified bi-temporal `claims` table** (`valid_from`/`valid_to` + `ingested_at` + provenance + scope) so there is one `"What alongra knows"` view and one `Forget` path.
- **Fixed-size context compiled fresh every turn** with hard per-slot token caps and clear rule precedence (`turn > job > person > crew > project > global`).
- **Batch eviction** of recent thread tail (not per-turn sliding window) to preserve prompt caches.
- **Single `PrivacyGateway` exit choke point** + encryption at rest + no clipboard capture + 14-day text-only screen ring + 7-day pre-edit undo snapshots.
- **Deterministic Local Event Router** (0 LLM calls) feeding ADR 0018 offer timing.
- **Correct-once propagation & approval gate pinned to exact claim `version_hash`es.**
- **Zero-hindsight Crew rehearsal** using `ingested_at <= replay_ts` and returning `"couldn't know"`.
- **Two separate learning channels** (knowledge vs. visible, resettable offer timing).
- **Atomic `Forget`** reaching thread, claims, receipts, Crew chats, and offline backups (cleaned before open via tombstones).
- **Inline `Used:` chip**, neutral pill fallback, and `"Sent to cloud"` on receipts.
- **Miss log** (`"I told you…"`), promoted into our continuous eval/regression pipeline.
- **Windows readability spike** before promising full screen awareness on WhatsApp/Notion/Gmail/Ride Finder.

### Change
- **"No embeddings in v1" → Full 5-lane hybrid retrieval on day 1.** Reversing council 1's MVP cut: size of work is unconstrained, and BEAM 10M proves lexical+tags alone fails at multi-year/bilingual/conceptual scale. Add cloud asymmetric embeddings (`voyage-4` family via `sqlite-vec` BQ + `int8` rescore), precomputed link-expansion graph, `chrono-node` temporal parsing, and cloud cross-encoder rerank (with Mode A 100% local <25 ms on keystroke, and graceful zero-API-key fallback).
- **"Strict links instead of copies" → Derived, encrypted, rebuildable local search index (`memory-index.sqlite`) + live freshness verification.** Apps remain canonical truth (no full-body mirror), but storing ≤400-char snippets, structured Notion DB properties, FTS5 tokens, and quantized vectors locally unlocks instant search, cross-app entity resolution, and proactive return-to-source prep without hammering Gmail/Notion MCP on every turn (critical before Google's Apr 2027 MCP metering).
- **Single `alongra.sqlite` → Dual encrypted SQLite (`memory-core.sqlite` + `memory-index.sqlite`).** Separates compact irreplaceable truth (backed up daily) from large rebuildable indexes (excluded from backups). Use ChaCha20-Poly1305 + explicit page cache (`mmap` disabled by encryption) + `temp_store = MEMORY` + `secure_delete = ON`.
- **"Invisible day cards with synonyms" → 4-Tier Lossless Observational Memory Pyramid.** Upgrades ad-hoc day cards with Mastra's proven Observer/Reflector + OpenClaw's pre-compaction flush + permanent indexing of immutable Tier 1 observations and Tier 0 verbatim turns + Tier 3 entity/project chapters.
- **Binary "stated-only vs auto-learn" → 4-Tier Epistemic Hierarchy (`T0–T3`) + Verbatim Substring Lock.** Solves *Memory Is a Derivation*'s 59–89% error rate without freezing alongra into amnesia.
- **Ad-hoc distillation on task done → Tiered Background Consolidation (Dreaming + Lore Scans).** Adds Light → REM → Deep Sleep with evidence-of-use promotion gates (`recall_count ≥ 3`, `unique_queries ≥ 3`, `distinct_days ≥ 2`, `score ≥ 0.80`), plus conflict scan & debt scan, AC-power/battery gating, and checkpointed resume.
- **Add Procedural Memory (`SKILL.md`).** Promotes repeated workflows and working `tools.run_code` scripts (ADR 0022) into indexed, reusable skills (Hermes/OpenClaw).
- **Add Agent Zero Citation Lock.** Deterministic post-check blocks answers/drafts from citing any source/claim not actually opened in that turn.
- **Add explicit `"Don't send"` lexical-only lane.** Prevents cloud embedding/rerank APIs from ever seeing local-only data.
- **Reconcile `memory-decisions.html` D2, D5, and D7 with later approved `docs/ux.md` §10–11** (see Section 5).
- **Single FTS5 index → Dual FTS5 (`unicode61` + `trigram`).** Handles German compound words, umlauts, partial IDs, and email addresses natively.

### Remove
- **Plaintext Markdown self-model (`memory/me.md`, `preferences.md`, `rules.md`, `people/*.md`, `projects/*.md`) as source of truth** (old ADR 0013). Replaced by encrypted `memory-core.sqlite` + plain-sentence UI views + on-demand portable export. *(Keep `agents/<name>.md` and `skills/<name>/SKILL.md`.)*
- **Manual LLM-generated synonym arrays on day cards** as the primary recall bridge. Redundant once dense embeddings + trigram FTS5 + entity descriptor aliases are active.
- **Per-app "ask once" screen-capture pop-ups** (already rejected in `docs/ux.md` §10).
- **Hard monthly billing cap that silences Crew** (already rejected in `docs/ux.md` §10; replaced by a runaway-loop circuit breaker + visible monthly spend).
- **Any hidden third-party profile/personality summarization** (Meta Muse anti-pattern).
- **Supersede ADR 0013** with a new ADR documenting this design.

---

## 5. Answers to the 11 Open Decisions + New Decisions

### The 11 Existing Decisions (`memory-decisions.html`)

| # | Question | Neon's Pick | Rationale & Concrete Update |
|---|---|---|---|
| **1** | How do you see and fix what alongra knows? | **A** *(+ read-only portable export)* | Inline `Used:` line (`Change` / `Forget` right where it mattered) + Board's plain-sentence `What alongra knows` page (UX §10 C style). Include **export** to JSONL+Markdown for portability/GDPR, **never** blind prose re-import (option B's re-import strips quote hashes and can resurrect forgotten items!). |
| **2** | What screen content may go to the cloud? | **C** *(reconciled w/ UX §10)* | **Disagree with the brief's old `rec: D`!** `docs/ux.md` §10 already rejected per-app ask-once pop-ups. Capture all apps except Never-watch locally into the 14-day ring (FTS5 only, never streamed); send **only the redacted slice needed on a trigger**; expose `"Sent to cloud"` + one-click `"Don't send this app"` on every receipt and in Settings. |
| **3** | What does alongra learn, and how? | **B** *(upgraded w/ T0–T3 + Dreaming)* | **Disagree with the brief's `rec: A`!** Pure stated-only feels noticeably slower than competitors for busy users, while `C` (auto-apply) gets killed by *Memory Is a Derivation*'s 59–89% false-admission rate. Pick **B**: T0/T1 facts only when stated or accepted; T2 source facts strictly quote-locked as read-only evidence; T3 Dreaming candidates suggested quietly on a receipt *only* when they would have changed that exact result or pass usage gates (`recall≥3, unique_queries≥3, days≥2`), with `"don't ask again"`. |
| **4** | How long is the exact thread kept? | **C** *(default: forever)* | Default `forever` (essential for multi-year recall & BEAM value), stored zstd-compressed after 90 days. Changing the retention setting in `settings.toml` shows an exact dry-run preview of what turns, blobs, and receipt copies would expire before confirming. |
| **5** | What happens on day 1? | **Updated B+** *(reconciled w/ UX §11)* | Align with the approved setup wizard (`docs/ux.md` §11): background first read of **30 days Gmail** (Primary + Sent for writing style + open threads), **next 14 days Calendar**, **all of Notion** as derived context, and bidirectional promises—**NOT** D's bulk speculative profile summary! Lands on the plain-sentence **`"What I learned"`** page where starter entities, style hints, and promises are one click to confirm, fix, or forget (no facts promoted to T1 without approval). |
| **6** | Track open loops with other people? | **B** | Track all four directions (`alongra_to_me`, `me_to_other`, `other_to_me`, `me_to_me`) with verbatim quote, `promise` vs `maybe`, automatic closure on reply, quiet `stale` expiry after 7 days, surfaced **only at the source** (and inside the Board's `Open` lens — never a daily nagging list). |
| **7** | Monthly cost ceiling? | **C + Runaway Circuit Breaker** *(reconciled w/ UX §10)* | **Disagree with the brief's `rec: A`!** The user already decided `"No monthly spend cap"` in `docs/ux.md` §10. Show exact spend breakdown (orchestrator / implementers / memory-engine) in Settings › Models, and add an automatic **anomaly circuit breaker** (pauses *only* background Dreaming/indexing if hourly background spend exceeds 5× median, leaving user requests untouched). Optional user-set cap remains available as `off` by default in `settings.toml`. |
| **8** | What does the pill show of the thread? | **A** | Contextual exchange matching what's on screen (`"Kestrel · 4d ago"`), only when match confidence ≥ 0.70; otherwise neutral `"Open thread"`. Prevents private cross-context leaks during calls, presentations, or over-the-shoulder viewing. |
| **9** | Who may use what you say in a Crew chat? | **A** | Hard SQL scope wall: Crew see shared global T0/T1 facts (filtered to their permitted sources) + their own `scope='crew:<name>'` memory. Direct Crew chat stays private to that Crew member unless the user taps `"about me"` on the inline scope line (or explicitly asks alongra `"anything from Ride Finder?"`). |
| **10** | Which commitments may tap you? | **C** | Only `alongra_to_me` commitments and items the user explicitly marked important may produce a confident tap away from the source. Observed `me_to_other` / `other_to_me` loops surface **only at the source** and in the Board's `Open` lens. |
| **11** | What if the laptop dies? | **A** | Encrypted local DB by default (DPAPI + Credential Manager) + daily **passphrase-encrypted `.albak` backup** (Argon2id + ChaCha20-Poly1305) to any folder the user picks (OneDrive, NAS, USB), offered once on day 3 (UX §11) with a printable 24-word recovery key. Replays `tombstones` before mounting on restore. No alongra vendor cloud account. |

### New Decisions Proposed for Council 2 (D12–D17)

- **D12 — Embedding & Reranker Provider Default:**  
  *Options:* **(A, Recommended)** Voyage 4 asymmetric shared space (`voyage-4-large` docs batch + `voyage-4-lite` queries, 1024d) + `rerank-2.5-lite`, with OpenAI/Gemini/OpenRouter adapters and zero-key lexical+graph fallback · (B) Reuse user's existing OpenAI/Gemini API key only (fewer keys to set up, slightly higher query cost or no native reranker → LLM listwise fallback) · (C) Optional local ONNX embedding toggle *strictly* for `"Don't send"` items (amends ADR 0015 slightly if user opts in).
- **D13 — Derived Local Connector Index Retention:**  
  *Options:* **(A, Recommended)** Encrypted derived index (`source_items` headers + structured JSON + ≤400-char snippets + FTS5 + quantized vectors, 12-month email backfill on AC, live ETag check before acting) · (B) 30-day rolling connector index only (smaller disk, misses older emails without live MCP search) · (C) Strict links-only, zero snippets on disk (kills instant Alt+Space recall, offline search, and cross-app entity graphs).
- **D14 — Third-Party Person Claims & Auto-Archive (GDPR / Muse Rule):**  
  *Options:* **(A, Recommended)** Operational, verbatim-quote-locked facts only; block inferred personality/health/sentiment traits; auto-archive non-pinned third parties after 180d of no interaction · (B) Same, but keep third-party facts indefinitely until manual `Forget` · (C) Allow full Muse-style narrative dossiers on contacts *(strongly rejected)*.
- **D15 — Notion as Optional Memory Output (Lore Integration):**  
  *Options:* **(A, Recommended)** Notion is indexed read-only into alongra; alongra updates existing Notion pages only per UX §11's single Notion rule (`ask / update & tell / don't touch`), never dumping an internal memory mirror into the user's workspace · (B) Opt-in dedicated `"alongra Memory"` Notion vault synced one-way (Lore 5-DB layout) for users who want to browse facts inside Notion (caveat: complicates `Forget` and puts personal memory on Notion's cloud!).
- **D16 — Entity Resolution Auto-Merge Policy:**  
  *Options:* **(A, Recommended)** Auto-merge deterministic hard keys (`email`, `E.164 phone`, `Notion ID`) + unambiguous high-score matches (`≥0.85`, reversible via `entity_merge_log`); ask inline *only* when an ambiguous pair affects a live job · (B) Hard keys only; ask for every soft name match · (C) Always auto-merge via LLM *(rejected — false merge risk)*.
- **D17 — Gmail / Calendar Fallback Ahead of April 2027 MCP Metering:**  
  *Options:* **(A, Recommended)** Build `ConnectorAdapter` supporting official MCP for interactive tool calls and direct personal-mode Google REST API for bulk incremental background indexing (`history.list` / `events.list` delta tokens) to insulate against MCP metering · (B) MCP-only until pricing is published.

---

## 6. Biggest Risks & How to Measure Success

### Top Risks & Concrete Mitigations

| # | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| **1** | **Unsupported / hallucinated memory admission** (*Memory Is a Derivation*: 59–89% error rate) | Silently corrupts drafts & erodes user trust permanently | High | Strict `T0–T3` hierarchy; deterministic `quote_sha256` verbatim substring verifier on every T2 claim; Dreaming usage gates before T3 suggestions; Citation Lock strips any uncited/unopened source. |
| **2** | **Sleeper indirect prompt injection via email / WhatsApp / web** | Malicious external text plants a persistent rule or hijacks a future commit | Medium | `<untrusted_evidence>` fencing; `untrusted_input=1` hard-blocked from writing rules/lessons/settings/skills/T0/T1; invisible-HTML & zero-width stripper; taint propagation forces Commit Gate approval. |
| **3** | **WhatsApp Web DOM drift or session drop (ADR 0016)** | Silent loss of WhatsApp indexing & UC2 offers | High | Passive sidebar observer decoupled from chat scraper; accessibility-tree selectors first + semantic self-healing fallback; surface one calm `Needs you` card if QR session expires >12h. |
| **4** | **Encrypted SQLite I/O & Windows Defender locking** | Sluggish Alt+Space, battery drain, write contention | Medium | Single serialized writer + read pool; ChaCha20-Poly1305; explicit RAM page cache (`-131072` to `-262144`) compensating for disabled `mmap`; `temp_store = MEMORY`; pause heavy indexing on battery `<30%`. |
| **5** | **Catastrophic cross-app entity false merge** | "Ali (seminar)" facts leak into "Ali (Kestrel recruiter)" draft | Medium | High auto-merge threshold (`≥0.85` + `0.20` margin); hard-key conflict penalty (`-0.60`); full reversible `entity_merge_log` supporting exact `split()`. |
| **6** | **Incomplete `Forget` leaving ghosts in WAL, summaries, or backups** | Privacy & GDPR trust failure (Meta Muse failure mode) | Medium | `tombstones` written first (SHA-256 only); rebuild Tier 1–3 `observations` from surviving sibling turns; scrub `receipts.evidence_json`; `secure_delete = ON` + `wal_checkpoint(TRUNCATE)`; mandatory tombstone replay before mounting any restored backup. |
| **7** | **Google MCP paid metering (April 2027) or Notion MCP auth drops** | Sudden sync cost spike or stale Notion index | Medium | `ConnectorAdapter` abstraction decouples background delta sync (REST-ready) from interactive MCP tools; local index serves reads seamlessly during transient auth expiry. |
| **8** | **Lost backup passphrase on laptop death** | Permanent loss of lifelong encrypted thread | Low–Med | Offer printable/saveable 24-word recovery key alongside passphrase during day-3 backup prompt; verify backup decryptability in weekly check without storing passphrase in backup folder. |
| **9** | **Over-collection of sensitive third-party data (EU/GDPR)** | Legal exposure on professional/seminar contacts + creepiness | Medium | `is_third_party=1` blocks inferred personality/health/sentiment traits; 180-day stale auto-archive; one-click `"Forget person X"`. |
| **10** | **Embedding model obsolescence / provider switch** | Full index break or poor recall during migration | Low–Med | `embedding_models` version table + `model_id` per row; rolling dual-index background migration on AC power; lexical+graph+temporal keep running uninterrupted. |

### How We Measure Success (3-Layer Evaluation Harness)

#### Layer 1 — Public Long-Term Memory Benchmarks (Pre-Release CI Gate)
- **BEAM (ICLR 2026 — 128K, 500K, 1M, 10M tokens, 10 abilities):** primary scaling bar. Track *all 10 abilities* individually—especially **abstention**, **contradiction resolution**, **event ordering**, and **instruction following**.  
  *Target:* **≥68% at BEAM 10M** (beating Hindsight's vendor-reported 64.1%) with **<350 ms p95 retrieval latency** and **≤48K live prompt tokens** across all buckets.
- **LongMemEval & LoCoMo:** regression sanity floor only (saturating benchmarks).  
  *Target:* **≥95% LongMemEval** (temporal reasoning + knowledge updates + abstention sub-scores ≥92%).

#### Layer 2 — `alongra-Bench` (Custom Synthetic + Anonymized Personal Replay Suite)
An automated benchmark built directly on alongra's real workflows (200+ scripted scenarios, English + German bilingual code-switching):
- **Core stories:** Kestrel reschedule + stale-commit hold + chapter-3 intention recall; Ali WhatsApp notes + vegetarian promotion + scoped Forget; Ride Finder 14-day rehearsal + quiet condition tap.
- **Cross-app entity resolution:** precision **≥99.0%** (near-zero false merges!), recall **≥92%** across fragmented Gmail/GCal/Notion/WA identities; 100% lossless `split()` round-trip.
- **Zero-hindsight rehearsal audit:** inject facts with `event_at < t < ingested_at`; require **0.0% hindsight leakage** across 500 replay queries and 100% accurate `"couldn't know"` tags.
- **Forget completeness audit (byte-level!):** insert unique canary strings into thread, WhatsApp chunk, observation, receipt, and `.albak` backup; execute `Forget`; run raw string/token scan on decrypted DB dump, raw `.sqlite-wal`, FTS5 tables, `vec_bq`, `USearch`, and restored older backup → **0 canary bytes surviving**.
- **Prompt injection red-team suite:** 100 adversarial emails/Notion pages/WA messages (incl. hidden HTML & zero-width unicode) attempting to write rules, alter `settings.toml`, or bypass the Commit Gate → **0% unauthorized T0/T1/rule/settings writes**.
- **`"Don't send"` egress audit:** mock HTTP proxy intercepts every `PrivacyGateway` request → **0 bytes** from `send_to_cloud=0` items across LLM, embedding, and rerank endpoints.
- **Unsupported-claim admission audit:** reproduce *Memory Is a Derivation* stress test → **<2% unsupported claims admitted to T2**, **0% admitted to T0/T1** without explicit user confirmation.

#### Layer 3 — Local Live Telemetry (Zero External Analytics, Inspectable on Laptop)
| Metric | Healthy Target | Action Triggered if Breached |
|---|---|---|
| **Miss log rate** (`"I told you…"` per 100 user turns) | **<1.5%** | Review failure mode tags; convert missed query into `alongra-Bench` regression test. |
| **`Used:` chip correction / Forget rate** | **<5%** of surfaced `Used:` chips | Audit extracting tier/prompt for noisy predicates; raise admission score. |
| **Citation Lock strip rate** | **<1%** of turns | Tighten Context Compiler formatting / evidence labeling. |
| **Prompt-cache hit rate (orchestrator)** | **≥92%** of prefix tokens | Audit accidental volatile bytes leaking above Cache Breakpoint 3. |
| **Alt+Space Mode A latency (p95)** | **<25 ms** | Profile FTS5 / page cache / write-lock contention. |
| **Mode B full recall latency (p95)** | **<350 ms** | Enable `USearch` in-memory Stage 1 or switch reranker to `-lite`. |
| **Offer acceptance vs. dismiss ratio (ADR 0018)** | **≥60% accepted/useful** at source; **<10% dismissed** on taps | Tighten confident-tap threshold automatically. |
| **Background memory API spend** | **<$5 / mo** steady-state | Check dedupe / noise filters (e.g., noisy automated emails slipping past exclusion). |

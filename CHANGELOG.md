# Changelog

## [4.44.18](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.17...v4.44.18) (2026-12-29)


### Features

* **mcp:** the hosted connector can write an agent's tests and auto-optimize a simulation: `list_simulation_plans`, `generate_agent_tests`, `get_test_generation`, `cancel_test_generation`, `estimate_auto_optimization`, `start_auto_optimization`, `get_auto_optimization`, `cancel_auto_optimization` and `answer_test_question`
* **mcp:** the two paid starts need `costConfirmed` and a `requestKey`: a repeated call with the same key starts nothing twice for 24 hours

## [4.44.17](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.16...v4.44.17) (2026-12-23)


### Bug Fixes

* **mcp:** `estimate_model_migration` no longer lists the hand-over-to-self question in `askTheCustomer` once `platformAnswers.handoverToSelf` was sent; the input description says the start is where the run takes it
* **mcp:** `creditNote`, when this credential cannot tell whether the credit covers the cap, points to the Billing page of the organization's settings instead of a key with billing:read
* **mcp:** `run.stage` and `run.catchingUpTo` say that after a continue, while the run goes back through stages it had done, both name the stage it was continued in
* **mcp:** `estimatedSpentUsdMicros` says it is the part of the spend charged at what was held because the provider returned no usage; `run.platformAnswers` says silenceFallback is not asked

## [4.44.16](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.15...v4.44.16) (2026-12-21)


### Features

* **mcp:** `get_model_migration` says why a run stopped at its time limit (`run.timeLimitStop`: reason, stage, stages done, what continuing costs at most, and a message to show) and how a run that stopped short went on (`run.statusNote`)
* **mcp:** `estimate_model_migration` gives a rough run length (`duration`), a `creditNote` in words, and `handoverToSelfPromptKeys`, and asks what the platform does when an agent hands over to itself
* **mcp:** `create_replay_set` says a PUT alone does not check the set and to make a new set once the upload link runs out; `get_replay_set` gives `awaitingUpload` (`fileReceived`, `nextStep`)
* **mcp:** after a continue, `run.catchingUpTo` names the stage the run is catching up to; `continue_model_migration` says calls that had answered are not sent again, only calls the provider had failed
* **mcp:** `estimatedSpentUsdMicros` says that it is usually 0

## [4.44.15](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.14...v4.44.15) (2026-12-20)


### Features

* **mcp:** every directory tool answers an error as one JSON object, `{ "error": { "code", "status", "message" } }`, with `retryAfterSeconds` and `details` when the API sends them; the plain words stay in `message`. So does a tool call when the client cannot be made (`client_init_failed`)
* **mcp:** an unexpected error from the API (`internal`, HTTP 500) says it is on Roark's side and, on a write, which read shows whether the change was made
* **mcp:** a write answered by another server error, such as a gateway's 502 or 504, says it is not known whether it was done and which read shows it
* **mcp:** `estimate_model_migration` and `start_model_migration` take `platformAnswers.handoverToSelf`
* **mcp:** `estimate_model_migration` describes `creditNotShownReason`; `get_model_migration` describes `estimatedSpentUsdMicros` (every call charged at a guess), `result.phase` and `result.evidence`

## [4.44.14](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.13...v4.44.14) (2026-12-20)


### Features

* **mcp:** `continue_model_migration` takes no `spendCapUsdMicros` when `run.resultOnlyFrom` is set: such a run only writes its result, makes no call and keeps its cap
* **mcp:** `finish_model_migration` describes finishing a running migration: it finishes as soon as the model in use has answered every request, with `run.finishRequestedAt` set meanwhile
* **mcp:** `get_model_migration` describes `run.failure.resultCause`, `run.finishRequestedAt`, `run.resultOnlyFrom`, each stop's `promptKey` and the scenario drops in `run.stageResults`; replay sets and estimates say when a set was checked by an earlier version of the check
* **mcp:** `estimate_model_migration` describes `creditCoversCap`: whether the credit holds the top of the estimate, with no amount, for a credential that may start a migration

### Bug Fixes

* **model-migration:** a connection error or timeout returns a coded error, `CONNECTION_ERROR`, that says to try again, and on a write names the read that checks whether the change was made (backport of #511)

## [4.44.13](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.12...v4.44.13) (2026-12-19)


### Features

* **mcp:** `get_model_migration` describes `result.downloads`, the files the result page offers, and the new `get_model_migration_download` returns a five-minute link to one of them (`GET /v1/model-migration/{migrationId}/download/{kind}`)

## [4.44.12](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.11...v4.44.12) (2026-12-18)


### Bug Fixes

* **mcp:** on the unpinned connector, a call that names no project acts on the credential's only project when `GET /v1/projects` lists exactly one, in every tool that takes a project. When it lists several the call is refused as in 4.44.11, and when the list fails, times out or cannot be read as exactly one project the call is refused with nothing sent. Pinned connectors and calls that name a project are unchanged

## [4.44.11](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.10...v4.44.11) (2026-12-18)


### Bug Fixes

* **mcp:** on the unpinned connector, every tool that takes a project refuses a call that names none, reads and writes alike, migration tools included, and sends nothing, as in 4.44.9. The refusal tells the client to ask the person which project they mean, pass it as `project`, and find the ids with `list_projects`. Pinned connectors and calls that name a project are unchanged

## [4.44.10](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.9...v4.44.10) (2026-12-18)


### Features

* **mcp:** answer a model migration result's open questions: `answer_model_migration_question` saves the customer's answer and, with the cost they confirmed, starts the re-run it needs; `clear_model_migration_answer` takes an answer back; `get_model_migration` describes the decisions, `result.resultVersion` and `run.answerRerunAnswers` ([#465](https://github.com/roarkhq/mcp-roark-analytics/issues/465))
* **mcp:** start a model migration with everything the page asks for: up to 13 settings, `helperReasoningEffort` per setting, `namedModels` on estimate and start, `simulationAnswers` on start, and an `askTheCustomer` list on the estimate ([#487](https://github.com/roarkhq/mcp-roark-analytics/issues/487))
* **mcp:** on the unpinned connector, a call that names no project is no longer refused for every tool: a read acts on the credential's default project (the one chosen at consent), and a write from any directory tool that takes a project goes ahead only when `GET /v1/projects` reads as exactly one project, else it is refused with nothing written ([#487](https://github.com/roarkhq/mcp-roark-analytics/issues/487))

## [4.44.9](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.8...v4.44.9) (2026-12-17)


### Features

* **mcp:** on the OAuth connector, the model migration tools (and their instruction sentence) are listed only for a credential that reaches a project where customer-api's `GET /v1/projects` reports `modelMigrationsAvailable`; a pinned connector needs its own project. The answer is kept five minutes per credential, and a failed read hides the tools and is asked again after thirty seconds. Local and non-OAuth servers follow the option alone.

## [4.44.8](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.7...v4.44.8) (2026-12-17)


### Features

* **mcp:** model migration tools on the directory surface, off unless the server is started with `--model-migration-tools` or `MCP_SERVER_MODEL_MIGRATION_TOOLS=true`; with it off, the tools and instructions are those of 4.44.7

### Build

* **publish:** this line publishes only by a manual dispatch, under the `release-4.44` dist-tag, at the commit named in `commit`; the GitHub release targets that commit and is never marked Latest

## [4.44.7](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.6...v4.44.7) (2026-12-01)


### Features

* **mcp:** run_simulation's inline plan takes flowSequences, flows run in order for one customer

## [4.44.6](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.5...v4.44.6) (2026-11-12)


### Bug Fixes

* **mcp:** an agent endpoint's value can be null, so list_agent_endpoints and create_agent_endpoint no longer fail output validation for outbound endpoints without a fixed number

## [4.44.5](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.4...v4.44.5) (2026-11-12)


### Bug Fixes

* **mcp:** tool inputs describe what values mean, defaults move into the schema, get_simulation_results names its fields, and search_docs declares its output

## [4.44.4](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.3...v4.44.4) (2026-11-12)


### Features

* **mcp:** answer on alias hostnames (MCP_OAUTH_RESOURCE_ALIASES) with OAuth metadata naming the host a client used

## [4.44.3](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.2...v4.44.3) (2026-11-12)


### Features

* **mcp:** server metadata (title, description, website, icons), behavior hints, output schemas and input descriptions for the directory tools

## [4.44.2](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.1...v4.44.2) (2026-11-04)


### Bug Fixes

* **mcp:** give run_simulation's variables and edgeCases a JSON Schema type (backport of [#238](https://github.com/roarkhq/mcp-roark-analytics/issues/238))

## [4.44.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.44.0...v4.44.1) (2026-11-01)


### Bug Fixes

* **mcp:** derive directory-tool SDK types from the client ([#226](https://github.com/roarkhq/mcp-roark-analytics/issues/226)) ([029890c](https://github.com/roarkhq/mcp-roark-analytics/commit/029890caa15d64f4a3cd2977444c50a75833baca))

## [4.44.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.43.0...v4.44.0) (2026-11-01)


### Features

* **mcp:** filter and sort list_calls by agent ([#224](https://github.com/roarkhq/mcp-roark-analytics/issues/224)) ([635d2b0](https://github.com/roarkhq/mcp-roark-analytics/commit/635d2b0f17d4e875855b60fe75b1a68c82202c15))

## [4.43.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.42.1...v4.43.0) (2026-10-31)


### Features

* **mcp:** named directory tools for the remote OAuth server ([#222](https://github.com/roarkhq/mcp-roark-analytics/issues/222)) ([d270691](https://github.com/roarkhq/mcp-roark-analytics/commit/d2706919d1b9f69be62b61ad650e7ae9180d4ec9))

## [4.42.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.42.0...v4.42.1) (2026-10-30)


### Documentation

* **concepts:** sync from app-roark-analytics@627cb44 ([#219](https://github.com/roarkhq/mcp-roark-analytics/issues/219)) ([4717ac4](https://github.com/roarkhq/mcp-roark-analytics/commit/4717ac46ed04f7b552d38ef0bfbacd2d50380e85))

## [4.42.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.41.0...v4.42.0) (2026-10-28)


### Features

* **mcp:** mcp update ([#216](https://github.com/roarkhq/mcp-roark-analytics/issues/216)) ([daee9d0](https://github.com/roarkhq/mcp-roark-analytics/commit/daee9d0c1b897d995736654fd383ba880747736b))

## [4.41.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.40.0...v4.41.0) (2026-10-28)


### Features

* **mcp:** mcp update ([#214](https://github.com/roarkhq/mcp-roark-analytics/issues/214)) ([1989018](https://github.com/roarkhq/mcp-roark-analytics/commit/1989018894f42fff58505cb987f08a4ef40c0e65))

## [4.40.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.39.0...v4.40.0) (2026-10-28)


### Features

* **mcp:** mcp update ([#212](https://github.com/roarkhq/mcp-roark-analytics/issues/212)) ([edfedd9](https://github.com/roarkhq/mcp-roark-analytics/commit/edfedd970c5d1e0f75fef0c59c831f5ede8190a4))

## [4.39.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.38.0...v4.39.0) (2026-10-28)


### Features

* **mcp:** mcp update ([#210](https://github.com/roarkhq/mcp-roark-analytics/issues/210)) ([481a79c](https://github.com/roarkhq/mcp-roark-analytics/commit/481a79cff8104a285d03e69d615f20588232ffca))

## [4.38.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.37.0...v4.38.0) (2026-10-27)


### Features

* **mcp:** mcp update ([#208](https://github.com/roarkhq/mcp-roark-analytics/issues/208)) ([0901c9a](https://github.com/roarkhq/mcp-roark-analytics/commit/0901c9ade97f123bfc51fcec693939c37914bc24))

## [4.37.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.36.2...v4.37.0) (2026-10-27)


### Features

* **mcp:** mcp update ([#206](https://github.com/roarkhq/mcp-roark-analytics/issues/206)) ([12fa91b](https://github.com/roarkhq/mcp-roark-analytics/commit/12fa91b61b57e5c9efd88be3670eb8376f17f83b))

## [4.36.2](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.36.1...v4.36.2) (2026-10-27)


### Documentation

* **concepts:** sync from app-roark-analytics@5b36aca ([#204](https://github.com/roarkhq/mcp-roark-analytics/issues/204)) ([bb7cd5b](https://github.com/roarkhq/mcp-roark-analytics/commit/bb7cd5bf48bc08d5f64b0e7c2af05810cb04cf86))

## [4.36.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.36.0...v4.36.1) (2026-10-27)


### Bug Fixes

* **deps:** raise the @roarkanalytics/sdk floor to 5.17.0 ([#202](https://github.com/roarkhq/mcp-roark-analytics/issues/202)) ([969b7d5](https://github.com/roarkhq/mcp-roark-analytics/commit/969b7d5439ea086acbf8d097f163696356c0cc22))

## [4.36.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.35.0...v4.36.0) (2026-10-26)


### Features

* **mcp:** mcp update ([#200](https://github.com/roarkhq/mcp-roark-analytics/issues/200)) ([6b415c7](https://github.com/roarkhq/mcp-roark-analytics/commit/6b415c7ebd06d188744ec99759f28422492cd5fc))

## [4.35.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.34.1...v4.35.0) (2026-10-25)


### Features

* **mcp:** mcp update ([#198](https://github.com/roarkhq/mcp-roark-analytics/issues/198)) ([9d93505](https://github.com/roarkhq/mcp-roark-analytics/commit/9d93505a31cbd6199a833772af90c6a4488facc0))

## [4.34.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.34.0...v4.34.1) (2026-10-25)


### Bug Fixes

* **server:** keep the version literal in server.ts, where publish checks it ([#196](https://github.com/roarkhq/mcp-roark-analytics/issues/196)) ([983fcb0](https://github.com/roarkhq/mcp-roark-analytics/commit/983fcb09829d845a0ce770c5198fa8ccf3ec93ba))

## [4.34.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.33.0...v4.34.0) (2026-10-25)


### Features

* **server:** send X-Roark-Client on every API request ([#194](https://github.com/roarkhq/mcp-roark-analytics/issues/194)) ([656279f](https://github.com/roarkhq/mcp-roark-analytics/commit/656279f965df20106c6cedcb782b3cb2d7dad35d))

## [4.33.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.32.1...v4.33.0) (2026-10-24)


### Features

* **mcp:** mcp update ([#192](https://github.com/roarkhq/mcp-roark-analytics/issues/192)) ([ae3cee6](https://github.com/roarkhq/mcp-roark-analytics/commit/ae3cee6feb8dc303c3b02f86a2faff007d7b97ed))

## [4.32.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.32.0...v4.32.1) (2026-10-22)


### Bug Fixes

* **deps:** raise the @roarkanalytics/sdk floor to 5.12.0 ([#190](https://github.com/roarkhq/mcp-roark-analytics/issues/190)) ([055dd4b](https://github.com/roarkhq/mcp-roark-analytics/commit/055dd4bc8f99bc10a6e474a5b3c6fa2903272037))

## [4.32.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.31.1...v4.32.0) (2026-10-22)


### Features

* **mcp:** mcp update ([#188](https://github.com/roarkhq/mcp-roark-analytics/issues/188)) ([47a33d5](https://github.com/roarkhq/mcp-roark-analytics/commit/47a33d54c536e248491a5ae15d26eb70f7fd6a83))

## [4.31.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.31.0...v4.31.1) (2026-10-21)


### Bug Fixes

* **deps:** raise the @roarkanalytics/sdk floor to 5.11.0 ([#186](https://github.com/roarkhq/mcp-roark-analytics/issues/186)) ([d16a2fa](https://github.com/roarkhq/mcp-roark-analytics/commit/d16a2faf22e472e01a45e6dcb6b6a8d65f92942d))

## [4.31.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.30.0...v4.31.0) (2026-10-21)


### Features

* **mcp:** mcp update ([#184](https://github.com/roarkhq/mcp-roark-analytics/issues/184)) ([5155372](https://github.com/roarkhq/mcp-roark-analytics/commit/51553726fe79bc8321bc3cffbe68eac4a4db52fc))

## [4.30.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.29.0...v4.30.0) (2026-10-21)


### Features

* **mcp:** mcp update ([#182](https://github.com/roarkhq/mcp-roark-analytics/issues/182)) ([71b08f9](https://github.com/roarkhq/mcp-roark-analytics/commit/71b08f9f1347e15ddc953dc5eb151cd30463851e))

## [4.29.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.28.0...v4.29.0) (2026-10-21)


### Features

* **mcp:** mcp update ([#180](https://github.com/roarkhq/mcp-roark-analytics/issues/180)) ([02e7660](https://github.com/roarkhq/mcp-roark-analytics/commit/02e7660461156346adbdd1a752bf57d6132c200e))

## [4.28.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.27.0...v4.28.0) (2026-10-21)


### Features

* **mcp:** mcp update ([#178](https://github.com/roarkhq/mcp-roark-analytics/issues/178)) ([5ec6c0c](https://github.com/roarkhq/mcp-roark-analytics/commit/5ec6c0c69c214b3bb1b032006767d7b2af0019c2))

## [4.27.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.26.0...v4.27.0) (2026-10-17)


### Features

* **mcp:** mcp update ([#174](https://github.com/roarkhq/mcp-roark-analytics/issues/174)) ([a02d2dc](https://github.com/roarkhq/mcp-roark-analytics/commit/a02d2dcbb6f5a6f1884156fe93b1a37aabcad879))

## [4.26.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.25.1...v4.26.0) (2026-10-17)


### Features

* **mcp:** mcp update ([#172](https://github.com/roarkhq/mcp-roark-analytics/issues/172)) ([e011a10](https://github.com/roarkhq/mcp-roark-analytics/commit/e011a10ef5a83797a4c6d1e400324f9920d897a3))

## [4.25.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.25.0...v4.25.1) (2026-10-16)


### Bug Fixes

* **deps:** raise the @roarkanalytics/sdk floor to 5.6.0 ([#170](https://github.com/roarkhq/mcp-roark-analytics/issues/170)) ([8d04dbb](https://github.com/roarkhq/mcp-roark-analytics/commit/8d04dbbafbd91c032a3ca81a464bb1b25b122026))

## [4.25.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.24.0...v4.25.0) (2026-10-16)


### Features

* **mcp:** mcp update ([#168](https://github.com/roarkhq/mcp-roark-analytics/issues/168)) ([b951809](https://github.com/roarkhq/mcp-roark-analytics/commit/b9518099cc0d1d596803e6673a4e5e5cd0126919))

## [4.24.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.23.1...v4.24.0) (2026-10-15)


### Features

* **mcp:** mcp update ([#166](https://github.com/roarkhq/mcp-roark-analytics/issues/166)) ([65f0f91](https://github.com/roarkhq/mcp-roark-analytics/commit/65f0f91333bff9fa0d479063b9696cd7b71a53d8))

## [4.23.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.23.0...v4.23.1) (2026-10-15)


### Bug Fixes

* **deps:** raise the @roarkanalytics/sdk floor to 5.4.0 ([#164](https://github.com/roarkhq/mcp-roark-analytics/issues/164)) ([77e5afe](https://github.com/roarkhq/mcp-roark-analytics/commit/77e5afefc9e5e42fa26b115a69b9484e1d52c7fa))

## [4.23.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.22.1...v4.23.0) (2026-10-14)


### Features

* **mcp:** mcp update ([#162](https://github.com/roarkhq/mcp-roark-analytics/issues/162)) ([0b6fd14](https://github.com/roarkhq/mcp-roark-analytics/commit/0b6fd1427abe6d8efcfbc3e58adad48b811d674a))

## [4.22.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.22.0...v4.22.1) (2026-10-12)


### Bug Fixes

* **deps:** raise the @roarkanalytics/sdk floor to 5.3.0 ([#160](https://github.com/roarkhq/mcp-roark-analytics/issues/160)) ([0353efe](https://github.com/roarkhq/mcp-roark-analytics/commit/0353efec66f31e0a7050ec625fc69bdc67de3326))

## [4.22.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.21.0...v4.22.0) (2026-10-12)


### Features

* **mcp:** mcp update ([#158](https://github.com/roarkhq/mcp-roark-analytics/issues/158)) ([92ee6be](https://github.com/roarkhq/mcp-roark-analytics/commit/92ee6beb6a07d22247bcca96e8e9ca73b5a6f086))

## [4.21.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.20.0...v4.21.0) (2026-10-11)


### Features

* **mcp:** mcp update ([#156](https://github.com/roarkhq/mcp-roark-analytics/issues/156)) ([947b418](https://github.com/roarkhq/mcp-roark-analytics/commit/947b41827278f3a083b30d9bb4aabdceb81b50ff))

## [4.20.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.19.0...v4.20.0) (2026-10-11)


### Features

* **mcp:** mcp update ([#154](https://github.com/roarkhq/mcp-roark-analytics/issues/154)) ([4f5a490](https://github.com/roarkhq/mcp-roark-analytics/commit/4f5a490a4a45e6ca349b3d27f5bce96e7ba537b9))

## [4.19.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.18.2...v4.19.0) (2026-10-07)


### Features

* **mcp:** mcp update ([#152](https://github.com/roarkhq/mcp-roark-analytics/issues/152)) ([5f4623e](https://github.com/roarkhq/mcp-roark-analytics/commit/5f4623e30c168000c1017ae01dbbd540bfdaf3f8))

## [4.18.2](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.18.1...v4.18.2) (2026-10-06)


### Documentation

* **skills:** teach the skills where a CI credential comes from ([#150](https://github.com/roarkhq/mcp-roark-analytics/issues/150)) ([91c5615](https://github.com/roarkhq/mcp-roark-analytics/commit/91c56159d2c40915bdff25690a39c855f7535d41))

## [4.18.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.18.0...v4.18.1) (2026-10-06)


### Bug Fixes

* **deps:** raise the @roarkanalytics/sdk floor to the release the credential tools need ([#148](https://github.com/roarkhq/mcp-roark-analytics/issues/148)) ([44f0db3](https://github.com/roarkhq/mcp-roark-analytics/commit/44f0db3dc19117a9da28822d64049fee57123143))

## [4.18.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.17.0...v4.18.0) (2026-10-05)


### Features

* **mcp:** mcp update ([#146](https://github.com/roarkhq/mcp-roark-analytics/issues/146)) ([4c1d41c](https://github.com/roarkhq/mcp-roark-analytics/commit/4c1d41c0458d693d109b004482ce1bc93186b292))

## [4.17.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.16.0...v4.17.0) (2026-10-03)


### Features

* **mcp:** mcp update ([#144](https://github.com/roarkhq/mcp-roark-analytics/issues/144)) ([c55f829](https://github.com/roarkhq/mcp-roark-analytics/commit/c55f8293e06d54da0c8dce6bebf500955bceaf63))

## [4.16.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.15.1...v4.16.0) (2026-10-02)


### Features

* **mcp:** mcp update ([#142](https://github.com/roarkhq/mcp-roark-analytics/issues/142)) ([aa713d7](https://github.com/roarkhq/mcp-roark-analytics/commit/aa713d7538a628d46dfddfc260bc23e75cbe0478))

## [4.15.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.15.0...v4.15.1) (2026-10-02)


### Documentation

* **concepts:** sync from app-roark-analytics@793e79a ([#140](https://github.com/roarkhq/mcp-roark-analytics/issues/140)) ([c720f18](https://github.com/roarkhq/mcp-roark-analytics/commit/c720f181f8b0fadc2e80ad7cc376103273cd1cd6))

## [4.15.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.14.0...v4.15.0) (2026-10-02)


### Features

* **mcp:** mcp update ([#138](https://github.com/roarkhq/mcp-roark-analytics/issues/138)) ([03e3088](https://github.com/roarkhq/mcp-roark-analytics/commit/03e3088522c3b6a8f49c0fa0c1881df0cde19f1f))

## [4.14.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.13.0...v4.14.0) (2026-10-02)


### Features

* **mcp:** mcp update ([#136](https://github.com/roarkhq/mcp-roark-analytics/issues/136)) ([81fa080](https://github.com/roarkhq/mcp-roark-analytics/commit/81fa080987d6ece2a58c551a93b8eaaca12414c6))

## [4.13.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.12.2...v4.13.0) (2026-09-29)


### Features

* **mcp:** mcp update ([#134](https://github.com/roarkhq/mcp-roark-analytics/issues/134)) ([a392d22](https://github.com/roarkhq/mcp-roark-analytics/commit/a392d220996945881498ff610f948d6524a04bfc))

## [4.12.2](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.12.1...v4.12.2) (2026-09-29)


### Bug Fixes

* **mcp:** the resource server accepted any bearer, valid or not ([#132](https://github.com/roarkhq/mcp-roark-analytics/issues/132)) ([eef8fbd](https://github.com/roarkhq/mcp-roark-analytics/commit/eef8fbdc837817a60dd45328eb72fa055a7ef99b))

## [4.12.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.12.0...v4.12.1) (2026-09-29)


### Bug Fixes

* **mcp:** every execute call failed, the Deno sandbox never started ([#130](https://github.com/roarkhq/mcp-roark-analytics/issues/130)) ([1918fad](https://github.com/roarkhq/mcp-roark-analytics/commit/1918fad06fdf331bfc66b0bb4f4a99c8489bfb18))

## [4.12.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.11.1...v4.12.0) (2026-09-29)


### Features

* **mcp:** mcp update ([#128](https://github.com/roarkhq/mcp-roark-analytics/issues/128)) ([6ce7a43](https://github.com/roarkhq/mcp-roark-analytics/commit/6ce7a437de7d27bada77463b2d3e55540a3bc9ca))

## [4.11.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.11.0...v4.11.1) (2026-09-29)


### Bug Fixes

* **oauth:** unbreak the build — take the pinned project off the request context ([#126](https://github.com/roarkhq/mcp-roark-analytics/issues/126)) ([af3cee5](https://github.com/roarkhq/mcp-roark-analytics/commit/af3cee5d811496458582b0192416614405a5d93c))

## [4.11.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.10.0...v4.11.0) (2026-09-29)


### Features

* **oauth:** remote OAuth resource-server mode for HTTP transport ([#74](https://github.com/roarkhq/mcp-roark-analytics/issues/74)) ([e9960d6](https://github.com/roarkhq/mcp-roark-analytics/commit/e9960d657b30e7d50977714b455b1e3ea700a999))

## [4.10.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.9.0...v4.10.0) (2026-09-29)


### Features

* **mcp:** mcp update ([#123](https://github.com/roarkhq/mcp-roark-analytics/issues/123)) ([2cbbfe7](https://github.com/roarkhq/mcp-roark-analytics/commit/2cbbfe7565264f4ddd671d5b043e9dac52c1d5ff))

## [4.9.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.8.0...v4.9.0) (2026-09-28)


### Features

* **mcp:** mcp update ([#121](https://github.com/roarkhq/mcp-roark-analytics/issues/121)) ([ad9fb64](https://github.com/roarkhq/mcp-roark-analytics/commit/ad9fb64cb93e161dc08bf2449ba7690e55e56e85))

## [4.8.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.7.0...v4.8.0) (2026-09-28)


### Features

* **mcp:** mcp update ([#119](https://github.com/roarkhq/mcp-roark-analytics/issues/119)) ([4906eff](https://github.com/roarkhq/mcp-roark-analytics/commit/4906eff6118ce63638d1a2869d5118f8b3f543ca))

## [4.7.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.6.0...v4.7.0) (2026-09-28)


### Features

* **mcp:** mcp update ([#117](https://github.com/roarkhq/mcp-roark-analytics/issues/117)) ([20952f8](https://github.com/roarkhq/mcp-roark-analytics/commit/20952f88d6d3745b47ca7099799fbf3311e591bf))

## [4.6.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.5.1...v4.6.0) (2026-09-25)


### Features

* **mcp:** mcp update ([#115](https://github.com/roarkhq/mcp-roark-analytics/issues/115)) ([1cd08c5](https://github.com/roarkhq/mcp-roark-analytics/commit/1cd08c5bf6f0b3fba75793ae2f5c3766449bb6a0))

## [4.5.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.5.0...v4.5.1) (2026-09-24)


### Documentation

* **concepts:** sync from app-roark-analytics@e65b8b3 ([#113](https://github.com/roarkhq/mcp-roark-analytics/issues/113)) ([3283cd0](https://github.com/roarkhq/mcp-roark-analytics/commit/3283cd0197da61d169ea4ec2a0bed5569c4c43a6))

## [4.5.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.4.0...v4.5.0) (2026-09-24)


### Features

* **mcp:** mcp update ([#111](https://github.com/roarkhq/mcp-roark-analytics/issues/111)) ([af5d228](https://github.com/roarkhq/mcp-roark-analytics/commit/af5d2283da0d35b020656f0d30859ad89724ff28))

## [4.4.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.3.1...v4.4.0) (2026-09-23)


### Features

* **mcp:** mcp update ([#109](https://github.com/roarkhq/mcp-roark-analytics/issues/109)) ([0097715](https://github.com/roarkhq/mcp-roark-analytics/commit/00977153ec0c3a38920923579a98420373efade5))

## [4.3.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.3.0...v4.3.1) (2026-09-23)


### Bug Fixes

* **deps:** require @roarkanalytics/sdk ^4.3.0 ([#107](https://github.com/roarkhq/mcp-roark-analytics/issues/107)) ([9e7591b](https://github.com/roarkhq/mcp-roark-analytics/commit/9e7591bff148b3c26d2aa8ed68ed90c39f32d898))

## [4.3.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.2.1...v4.3.0) (2026-09-23)


### Features

* **mcp:** mcp update ([#105](https://github.com/roarkhq/mcp-roark-analytics/issues/105)) ([7f792ee](https://github.com/roarkhq/mcp-roark-analytics/commit/7f792eec1f39b9ced9e0ba9bf0850c8cf9d8cec5))

## [4.2.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.2.0...v4.2.1) (2026-09-23)


### Bug Fixes

* **deps:** require @roarkanalytics/sdk ^4.2.0 ([#103](https://github.com/roarkhq/mcp-roark-analytics/issues/103)) ([eb95a56](https://github.com/roarkhq/mcp-roark-analytics/commit/eb95a56d0abc012da9462555d32163de81b14939))

## [4.2.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.1.0...v4.2.0) (2026-09-23)


### Features

* **mcp:** mcp update ([#101](https://github.com/roarkhq/mcp-roark-analytics/issues/101)) ([f7f40a9](https://github.com/roarkhq/mcp-roark-analytics/commit/f7f40a9a4e2a2fe456f024875ce793235c9cf72d))

## [4.1.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.0.1...v4.1.0) (2026-09-22)


### Features

* **mcp:** mcp update ([#99](https://github.com/roarkhq/mcp-roark-analytics/issues/99)) ([b3e7452](https://github.com/roarkhq/mcp-roark-analytics/commit/b3e74525aaaef05c8850074bec8d1fb081bc38ab))

## [4.0.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v4.0.0...v4.0.1) (2026-09-21)


### Bug Fixes

* **deps:** require @roarkanalytics/sdk ^4.0.0 ([#96](https://github.com/roarkhq/mcp-roark-analytics/issues/96)) ([e56c47a](https://github.com/roarkhq/mcp-roark-analytics/commit/e56c47a95db6f74422290b6cbe5ac443e8d89d8e))

## [4.0.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.35.0...v4.0.0) (2026-09-21)


### ⚠ BREAKING CHANGES

* **mcp:** removes or renames tool groups and tools. Agents and prompts naming the old tools will fail.

### Features

* **mcp:** mcp update ([#94](https://github.com/roarkhq/mcp-roark-analytics/issues/94)) ([5718b9a](https://github.com/roarkhq/mcp-roark-analytics/commit/5718b9a28c3efc43d0f59f03c83f19f555d0d59c))

## [3.35.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.34.1...v3.35.0) (2026-09-18)


### Features

* **mcp:** mcp update ([#92](https://github.com/roarkhq/mcp-roark-analytics/issues/92)) ([9379560](https://github.com/roarkhq/mcp-roark-analytics/commit/9379560f86ac11499b93d4a25f95473481b48550))

## [3.34.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.34.0...v3.34.1) (2026-09-18)


### Documentation

* **concepts:** sync from app-roark-analytics@58bf52d ([#90](https://github.com/roarkhq/mcp-roark-analytics/issues/90)) ([550f2d6](https://github.com/roarkhq/mcp-roark-analytics/commit/550f2d6b3e689fc91c3c6e9673f4842dd5fa6c14))

## [3.34.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.33.0...v3.34.0) (2026-09-17)


### Features

* **mcp:** mcp update ([#88](https://github.com/roarkhq/mcp-roark-analytics/issues/88)) ([3f9be61](https://github.com/roarkhq/mcp-roark-analytics/commit/3f9be614f9b4f6188d366a038c77446ec2f54341))

## [3.33.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.32.0...v3.33.0) (2026-09-16)


### Features

* **mcp:** mcp update ([#86](https://github.com/roarkhq/mcp-roark-analytics/issues/86)) ([e0386e6](https://github.com/roarkhq/mcp-roark-analytics/commit/e0386e692f873d552a60f39cc5627c94d0eec625))

## [3.32.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.31.0...v3.32.0) (2026-09-16)


### Features

* **mcp:** mcp update ([#84](https://github.com/roarkhq/mcp-roark-analytics/issues/84)) ([6a3a99c](https://github.com/roarkhq/mcp-roark-analytics/commit/6a3a99c5d62ea7dc239f788c0b117baa007f9003))

## [3.31.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.30.1...v3.31.0) (2026-09-16)


### Features

* **mcp:** mcp update ([#82](https://github.com/roarkhq/mcp-roark-analytics/issues/82)) ([bc64225](https://github.com/roarkhq/mcp-roark-analytics/commit/bc64225c9a1f7188fbfa6320bac4b2155ca5eb5b))

## [3.30.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.30.0...v3.30.1) (2026-09-16)


### Documentation

* **concepts:** sync from app-roark-analytics@0ae704d ([#44](https://github.com/roarkhq/mcp-roark-analytics/issues/44)) ([c848fbd](https://github.com/roarkhq/mcp-roark-analytics/commit/c848fbd45be310854a030e39c80f2b041fbfc351))

## [3.30.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.29.0...v3.30.0) (2026-09-16)


### Features

* **mcp:** mcp update ([#79](https://github.com/roarkhq/mcp-roark-analytics/issues/79)) ([b546ed2](https://github.com/roarkhq/mcp-roark-analytics/commit/b546ed2e735bc68316cf74ed9666d2f78b0d25e3))

## [3.29.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.28.0...v3.29.0) (2026-09-16)


### Features

* **mcp:** mcp update ([#77](https://github.com/roarkhq/mcp-roark-analytics/issues/77)) ([dcda983](https://github.com/roarkhq/mcp-roark-analytics/commit/dcda983ebf53a7a8f9ea7c200f0191e622568bb5))

## [3.28.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.27.0...v3.28.0) (2026-09-15)


### Features

* **mcp:** mcp update ([#75](https://github.com/roarkhq/mcp-roark-analytics/issues/75)) ([ca6a89b](https://github.com/roarkhq/mcp-roark-analytics/commit/ca6a89be56a1b750422eb34e402fdb1db4e2ccc4))

## [3.27.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.26.0...v3.27.0) (2026-09-14)


### Features

* **mcp:** mcp update ([#72](https://github.com/roarkhq/mcp-roark-analytics/issues/72)) ([37d132e](https://github.com/roarkhq/mcp-roark-analytics/commit/37d132edcee4c9cedb4751d863ebeb2ed101c430))

## [3.26.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.25.0...v3.26.0) (2026-09-11)


### Features

* **mcp:** mcp update ([#70](https://github.com/roarkhq/mcp-roark-analytics/issues/70)) ([702349e](https://github.com/roarkhq/mcp-roark-analytics/commit/702349ed331a0ce5d26cc72c8cc78b308a8b1d5c))

## [3.25.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.24.0...v3.25.0) (2026-09-11)


### Features

* **mcp:** mcp update ([#68](https://github.com/roarkhq/mcp-roark-analytics/issues/68)) ([e49a917](https://github.com/roarkhq/mcp-roark-analytics/commit/e49a917c89b065c74aa859baa2aa86dff3e806bf))

## [3.24.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.23.0...v3.24.0) (2026-09-11)


### Features

* **mcp:** mcp update ([#66](https://github.com/roarkhq/mcp-roark-analytics/issues/66)) ([5239538](https://github.com/roarkhq/mcp-roark-analytics/commit/52395382f3fedfba4c8277c70af7e7c01fcadb03))

## [3.23.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.22.0...v3.23.0) (2026-09-10)


### Features

* **mcp:** mcp update ([#64](https://github.com/roarkhq/mcp-roark-analytics/issues/64)) ([c83ad6b](https://github.com/roarkhq/mcp-roark-analytics/commit/c83ad6b135f7a2bba60020520f35d24c3c5f7810))

## [3.22.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.21.0...v3.22.0) (2026-09-10)


### Features

* **mcp:** mcp update ([#62](https://github.com/roarkhq/mcp-roark-analytics/issues/62)) ([dbef668](https://github.com/roarkhq/mcp-roark-analytics/commit/dbef66888bd400641bee51999bc7d89b5938eb78))

## [3.21.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.20.0...v3.21.0) (2026-09-10)


### Features

* **mcp:** mcp update ([#60](https://github.com/roarkhq/mcp-roark-analytics/issues/60)) ([f3db061](https://github.com/roarkhq/mcp-roark-analytics/commit/f3db061f7b76a8a7706564d38c30755a18e55766))

## [3.20.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.19.1...v3.20.0) (2026-09-10)


### Features

* **mcp:** mcp update ([#58](https://github.com/roarkhq/mcp-roark-analytics/issues/58)) ([53130bd](https://github.com/roarkhq/mcp-roark-analytics/commit/53130bd58cd8ab5ba90fb12ffee6c6fe0054336c))

## [3.19.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.19.0...v3.19.1) (2026-09-10)


### Documentation

* document installing the skills into non-Claude agents ([#45](https://github.com/roarkhq/mcp-roark-analytics/issues/45)) ([46a08df](https://github.com/roarkhq/mcp-roark-analytics/commit/46a08dfac7d89d9e7bfbbd269ba7305c7489ff59))

## [3.19.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.18.0...v3.19.0) (2026-09-10)


### Features

* **mcp:** mcp update ([#54](https://github.com/roarkhq/mcp-roark-analytics/issues/54)) ([539b740](https://github.com/roarkhq/mcp-roark-analytics/commit/539b74041c9ae44d8510d9c221c25affb0f52bdc))

## [3.18.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.17.0...v3.18.0) (2026-09-09)


### Features

* **mcp:** mcp update ([#52](https://github.com/roarkhq/mcp-roark-analytics/issues/52)) ([f69d97d](https://github.com/roarkhq/mcp-roark-analytics/commit/f69d97d6dd24132569d040cb4dbc0952f1a4cac4))

## [3.17.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.16.0...v3.17.0) (2026-09-09)


### Features

* **mcp:** mcp update ([#50](https://github.com/roarkhq/mcp-roark-analytics/issues/50)) ([50f475c](https://github.com/roarkhq/mcp-roark-analytics/commit/50f475c8e8b4ea4ca369119427dd3515b4490a46))

## [3.16.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.15.0...v3.16.0) (2026-09-09)


### Features

* **mcp:** mcp update ([#48](https://github.com/roarkhq/mcp-roark-analytics/issues/48)) ([7c34cdb](https://github.com/roarkhq/mcp-roark-analytics/commit/7c34cdb889945d386688dc5d10840c172f6b562a))

## [3.15.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.14.3...v3.15.0) (2026-09-09)


### Features

* **mcp:** mcp update ([#46](https://github.com/roarkhq/mcp-roark-analytics/issues/46)) ([cfd5c77](https://github.com/roarkhq/mcp-roark-analytics/commit/cfd5c7706bf206b3ce20fcad4894d495a20ef2c1))

## [3.14.3](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.14.2...v3.14.3) (2026-09-08)


### Documentation

* **skills:** point the skills at the shared concepts ([#42](https://github.com/roarkhq/mcp-roark-analytics/issues/42)) ([2f4a55b](https://github.com/roarkhq/mcp-roark-analytics/commit/2f4a55b84466ad2ecfc83b871a7bb3238b34d160))

## [3.14.2](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.14.1...v3.14.2) (2026-09-08)


### Documentation

* **concepts:** sync from app-roark-analytics@e6bdbe8 ([#38](https://github.com/roarkhq/mcp-roark-analytics/issues/38)) ([2654683](https://github.com/roarkhq/mcp-roark-analytics/commit/2654683e946ff4f476e0677e15d7c70419248944))

## [3.14.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.14.0...v3.14.1) (2026-09-08)


### Bug Fixes

* **skills:** add the AGENT_DTMF step type and correct the agent-role rule ([#39](https://github.com/roarkhq/mcp-roark-analytics/issues/39)) ([a5d0a91](https://github.com/roarkhq/mcp-roark-analytics/commit/a5d0a91a6b7705d426c25195e4c4f600f823b94a))

## [3.14.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.13.0...v3.14.0) (2026-09-08)


### Features

* **mcp:** mcp update ([#36](https://github.com/roarkhq/mcp-roark-analytics/issues/36)) ([316e6ae](https://github.com/roarkhq/mcp-roark-analytics/commit/316e6ae88e2efe08a96d329f76c4b5da43532bc4))

## [3.13.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.12.1...v3.13.0) (2026-09-08)


### Features

* **mcp:** mcp update ([#34](https://github.com/roarkhq/mcp-roark-analytics/issues/34)) ([e09a7e3](https://github.com/roarkhq/mcp-roark-analytics/commit/e09a7e37dbc16ca192650122b7ff664b7a7d8b90))

## [3.12.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.12.0...v3.12.1) (2026-09-07)


### Bug Fixes

* **mcp:** run code execution locally ([#32](https://github.com/roarkhq/mcp-roark-analytics/issues/32)) ([c29256d](https://github.com/roarkhq/mcp-roark-analytics/commit/c29256d357e72dc596e2107800d2ece2eafc4d7e))

## [3.12.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.11.0...v3.12.0) (2026-09-07)


### Features

* **plugin:** bundle Roark MCP with skills ([#30](https://github.com/roarkhq/mcp-roark-analytics/issues/30)) ([4588916](https://github.com/roarkhq/mcp-roark-analytics/commit/4588916fc29e9b38b2ce4cf014efb0a1a2d0cc82))

## [3.11.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.10.0...v3.11.0) (2026-09-07)


### Features

* **mcp:** mcp update ([#24](https://github.com/roarkhq/mcp-roark-analytics/issues/24)) ([2223a44](https://github.com/roarkhq/mcp-roark-analytics/commit/2223a443f45028d6ec4998bc14079ca57d2a06e9))

## [3.10.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.9.0...v3.10.0) (2026-09-07)


### Features

* **skills:** expand skill set (IVR/DTMF, live monitoring, primitives) and fix verified API errors ([#22](https://github.com/roarkhq/mcp-roark-analytics/issues/22)) ([1febec9](https://github.com/roarkhq/mcp-roark-analytics/commit/1febec98d94207b564f117ca999f314c9a3f7dde))

## [3.9.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.8.0...v3.9.0) (2026-09-07)


### Features

* **skills:** gate-ci + conventions ([#14](https://github.com/roarkhq/mcp-roark-analytics/issues/14)) ([c578610](https://github.com/roarkhq/mcp-roark-analytics/commit/c57861064a9664248aa83b54efa0f604bdf871c7))

## [3.8.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.7.0...v3.8.0) (2026-09-07)


### Features

* **skills:** manage-config-as-code ([#13](https://github.com/roarkhq/mcp-roark-analytics/issues/13)) ([b2fc7c8](https://github.com/roarkhq/mcp-roark-analytics/commit/b2fc7c8f86d69347168a62a7387e114e31fed0b3))

## [3.7.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.6.1...v3.7.0) (2026-09-07)


### Features

* **skills:** Roark agent-skills package ([#5](https://github.com/roarkhq/mcp-roark-analytics/issues/5)) ([69dedff](https://github.com/roarkhq/mcp-roark-analytics/commit/69dedff13b176d895a5ec26a49048f0f847ef591))

## [3.6.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.6.0...v3.6.1) (2026-09-04)


### Bug Fixes

* **docs-search:** search the index we ship, not the one that stopped tracking us ([#21](https://github.com/roarkhq/mcp-roark-analytics/issues/21)) ([681c30c](https://github.com/roarkhq/mcp-roark-analytics/commit/681c30c058ce21d58bd6e067b45e7b3ddddddf05))

## [3.6.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.5.0...v3.6.0) (2026-09-03)


### Features

* **mcp:** mcp update ([#19](https://github.com/roarkhq/mcp-roark-analytics/issues/19)) ([73b1ff6](https://github.com/roarkhq/mcp-roark-analytics/commit/73b1ff6f13c0e6df367ff8e7dcec367d455d2358))

## [3.5.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.4.0...v3.5.0) (2026-09-03)


### Features

* **mcp:** mcp update ([#17](https://github.com/roarkhq/mcp-roark-analytics/issues/17)) ([e4f9c17](https://github.com/roarkhq/mcp-roark-analytics/commit/e4f9c176c23e7bbcd889d6af49c8eeeafd54058f))

## [3.4.0](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.3.1...v3.4.0) (2026-09-03)


### Features

* **mcp:** mcp update ([#3](https://github.com/roarkhq/mcp-roark-analytics/issues/3)) ([080f893](https://github.com/roarkhq/mcp-roark-analytics/commit/080f89325dd391e71a1824f7079a8be56273fb8b))

## [3.3.1](https://github.com/roarkhq/mcp-roark-analytics/compare/v3.3.0...v3.3.1) (2026-09-03)


### Bug Fixes

* **release:** bump src/server.ts on release + skip Claude review on release PRs ([147c75a](https://github.com/roarkhq/mcp-roark-analytics/commit/147c75a0a913ced7c1c07c223ce5c9f740e97ec3))
* **release:** bump src/server.ts version + skip Claude review on release PRs ([db85a84](https://github.com/roarkhq/mcp-roark-analytics/commit/db85a842760e9481b4ecbd149389697f1ac7e2bf))


### Chores

* regenerate local-docs-search.ts to pick up a param-doc update ([de20494](https://github.com/roarkhq/mcp-roark-analytics/commit/de20494324482c79f17da89c71acb31f28479252))
* regenerate local-docs-search.ts to pick up a param-doc update ([ed22852](https://github.com/roarkhq/mcp-roark-analytics/commit/ed228529e99975037adaa1f519297b24e108acaf))

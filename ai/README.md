# Media Upload System - Organized AI Kit

This folder is now organized as a build-ready kit for the offline assignment:

- Assignment requirements (normalized)
- Layered implementation skills
- Agent playbooks for orchestration and testing
- A practical execution blueprint

## Folder Structure

```text
ai/
├── README.md
├── IMPLEMENTATION_BLUEPRINT.md
├── assignment/
│   └── offline-assignment-summary.md
├── skills/
│   ├── chunked-upload/SKILL.md
│   ├── file-validation/SKILL.md
│   ├── react-native-upload/SKILL.md
│   ├── symfony-upload-api/SKILL.md
│   └── upload-monitoring/SKILL.md
└── agents/
    ├── upload-coordinator.md
    ├── upload-test-agent.md
    └── resumable-upload-agent.md
```

## Recommended Build Order

1. `skills/symfony-upload-api/SKILL.md`
2. `skills/file-validation/SKILL.md`
3. `skills/chunked-upload/SKILL.md`
4. `skills/react-native-upload/SKILL.md`
5. `skills/upload-monitoring/SKILL.md`
6. `agents/upload-test-agent.md`
7. `agents/resumable-upload-agent.md` (advanced)

## What To Read First

1. `assignment/offline-assignment-summary.md` to align scope
2. `IMPLEMENTATION_BLUEPRINT.md` to execute phase by phase
3. `agents/upload-coordinator.md` if you want full orchestration prompts

## Requirement Coverage Map

| Requirement Area | Primary Source |
|---|---|
| Web upload UX and chunking | `skills/chunked-upload/SKILL.md` |
| Mobile upload and permissions | `skills/react-native-upload/SKILL.md` |
| Symfony APIs and chunk assembly | `skills/symfony-upload-api/SKILL.md` |
| Validation and security checks | `skills/file-validation/SKILL.md` |
| Logging and monitoring | `skills/upload-monitoring/SKILL.md` |
| Unit, E2E, stress test strategy | `agents/upload-test-agent.md` |
| Resume after restart/crash | `agents/resumable-upload-agent.md` |

## Notes

- The original PDF assignment remains at workspace root.
- This kit is now path-consistent and ready to drive actual implementation.

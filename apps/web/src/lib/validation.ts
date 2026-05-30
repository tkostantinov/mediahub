import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILES_PER_BATCH,
} from '@mediahub/contracts';

export function validateIncomingFiles(
  incoming: File[],
  existingCount: number
): { accepted: File[]; messages: string[] } {
  const accepted: File[] = [];
  const messages: string[] = [];
  const remainingSlots = Math.max(0, MAX_FILES_PER_BATCH - existingCount);

  if (incoming.length > remainingSlots) {
    messages.push(`Only ${remainingSlots} more file(s) can be added.`);
  }

  for (const file of incoming.slice(0, remainingSlots)) {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      messages.push(`${file.name}: file too large`);
      continue;
    }

    if (!(file.type.startsWith('image/') || file.type.startsWith('video/'))) {
      messages.push(`${file.name}: invalid type`);
      continue;
    }

    accepted.push(file);
  }

  return { accepted, messages };
}

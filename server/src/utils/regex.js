export function escapeRegex(input = '', maxLength = 80) {
  const trimmed = String(input).trim().slice(0, maxLength);
  return trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function EventDescription({ text }: { text: string }) {
  return <div className="mt-4 max-w-2xl whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground sm:text-base">{text.split(/(https?:\/\/[^\s<>"']+)/gi).map((part, index) => index % 2 ? <a key={index} className="text-accent underline underline-offset-4" href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part)}</div>;
}

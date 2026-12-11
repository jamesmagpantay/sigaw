/** A refusal with a message meant for the person using the app (job already taken, wrong city). Other errors get a generic text. */
export class JobError extends Error {}

export const jobMessage = (e: unknown): string => (e instanceof JobError ? e.message : 'That did not save. Check your connection and try again.')

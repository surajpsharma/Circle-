/** Usernames are only listed once someone types this much of one. */
export const MIN_SEARCH = 2;

export const searchTerm = (text: string) => text.toLowerCase().replace(/[^a-z0-9_]/g, "");

/** "Starts with" pattern; "_" would otherwise match any character. */
export const startsWith = (term: string) => `${term.replace(/_/g, "\\_")}%`;

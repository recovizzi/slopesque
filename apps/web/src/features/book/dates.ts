// The book app's short dates, as it writes them everywhere: « 18 janv. ». Light: the chat's card reads it.
export const shortDay = (at: Date) => at.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
